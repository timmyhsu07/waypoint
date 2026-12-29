"""H1, H2, H4: /api/prep. Reading changes nothing; logging an attempt is a POST."""

from __future__ import annotations

import json
import time
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, Field

from waypoint.db import connect
from waypoint.deps import Conn
from waypoint.prep import obsidian, probability, stats, store, timer
from waypoint.prep.leetcode import fill_details
from waypoint.prep.vault_settings import folder_in_vault, valid_vault, vault_settings
from waypoint.runlog import job_run
from waypoint.sync import SyncFailed

router = APIRouter(prefix="/api/prep")

Verdict = Literal[
    "Accepted",
    "Wrong Answer",
    "Time Limit Exceeded",
    "Memory Limit Exceeded",
    "Output Limit Exceeded",
    "Runtime Error",
    "Compile Error",
]


class AttemptIn(BaseModel):
    problem: str = Field(max_length=300)  # a slug or a leetcode.com/problems/... URL
    verdict: Verdict
    minutes: int | None = Field(None, ge=1, le=600)
    confidence: int | None = Field(None, ge=1, le=4)
    hint: bool = False
    note: str | None = Field(None, max_length=500)
    lang: str | None = Field(None, max_length=30)


class QuestionIn(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    topic: str = Field(max_length=40)
    result: Literal["right", "wrong", "hint"]
    minutes: int | None = Field(None, ge=1, le=600)
    confidence: int | None = Field(None, ge=1, le=4)


class PatternsIn(BaseModel):
    patterns: list[str] | None


@router.get("")
def get_prep(conn: Conn) -> dict:
    today = date.today()
    due = store.due(conn, today)
    return {
        "due": due["items"],
        "more": due["more"],
        "recent": store.recent(conn),
        "coverage": stats.coverage(conn, today),
        "week": stats.week_minutes(conn, today),
        "timer": timer.view(conn, int(time.time() * 1000)),
        "notes": store.note_slugs(conn),
        "probability": {
            "recent": probability.recent(conn),
            "topics": probability.topics(conn),
            "all_topics": probability.TOPICS,
        },
    }


def _write_on(conn) -> bool:
    row = conn.execute("SELECT value FROM settings WHERE key = 'prep_vault_write'").fetchone()
    try:
        return bool(row) and json.loads(row[0]) is True
    except json.JSONDecodeError:
        return False


def _done_slugs(conn) -> set[str]:
    return {r["slug"] for r in conn.execute("SELECT slug FROM problems WHERE done_ms IS NOT NULL")}


def _vault(conn, data_dir):
    vs = vault_settings(conn)
    if not valid_vault(vs.vault, data_dir):
        raise HTTPException(409, "Not an Obsidian vault at the set path")
    if not folder_in_vault(vs.vault, vs.folder) or not (vs.vault / vs.folder).is_dir():
        raise HTTPException(404, "No vault at the set path")
    return vs


@router.post("/sync")
def sync(conn: Conn, request: Request) -> dict:
    """Read the vault's problem notes and take its done state; with write-back on, set status: done in
    the notes whose problem is done here (P3b). One run in the log, so the Sync page knows when (Y2)."""
    with job_run(conn, "sync_prep", "P3b") as rec:
        try:
            got = sync_notes(conn, request.app.state.settings.data_dir)
        except HTTPException:
            raise
        except Exception as e:  # a path in its text can name a note
            raise SyncFailed(type(e).__name__) from None
        rec.result = sync_said(got)
    return got


def sync_said(got: dict) -> str:
    """Counts only: a note's name stays out of the run log."""
    wrote = f", {got['written']} written" if got["written"] else ""
    return f"{got['read']} notes read, {got['done_from_vault']} marked done{wrote}"


def sync_notes(conn, data_dir) -> dict:
    """The same, for the button and for the daily sync (Y1)."""
    vs = _vault(conn, data_dir)
    notes, counts = obsidian.read_vault(vs.vault, vs.folder)
    result = obsidian.import_notes(conn, notes, int(time.time() * 1000))
    changes = obsidian.plan_done(vs.vault, vs.folder, notes, _done_slugs(conn))
    out = {
        "read": counts["read"],
        "skipped": counts["skipped"] + counts["unreadable"],
        **result,
        "written": 0,
        "skipped_changed": 0,
        "skipped_no_frontmatter": 0,
        "would_write": 0,
    }
    if _write_on(conn):
        out |= obsidian.write_done(
            vs.vault,
            vs.folder,
            changes,
            obsidian.read_versions(notes),
            data_dir,
        )
    else:
        out["would_write"] = len(changes)
    return out


@router.get("/sync/preview")
def sync_preview(conn: Conn, request: Request) -> dict:
    vs = _vault(conn, request.app.state.settings.data_dir)
    notes, _ = obsidian.read_vault(vs.vault, vs.folder)
    return {
        # As a sync would see it: Waypoint's done plus what the vault itself marks done (imported first).
        "changes": obsidian.plan_done(
            vs.vault, vs.folder, notes, _done_slugs(conn) | {n["slug"] for n in notes if n["done"]}
        ),
        "write": _write_on(conn),
    }


class VaultIn(BaseModel):
    vault: str = Field(max_length=500)
    folder: str = Field(max_length=200)


@router.put("/vault")
def put_vault(body: VaultIn, conn: Conn, request: Request) -> dict:
    """The only way to set the vault: it must be a real Obsidian vault, and the folder inside it."""
    path = Path(body.vault).expanduser()
    if not valid_vault(path, request.app.state.settings.data_dir):
        raise HTTPException(409, "Not an Obsidian vault at the set path")
    if not folder_in_vault(path, body.folder):
        raise HTTPException(422, "The folder must be inside the vault")
    if not (path / body.folder).is_dir():
        raise HTTPException(422, "No such folder in the vault")
    for key, value in (("obsidian_vault", body.vault), ("obsidian_folder", body.folder)):
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?)"
            " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, json.dumps(value)),
        )
    conn.commit()
    return {"vault": body.vault, "folder": body.folder}


class WriteIn(BaseModel):
    on: bool


@router.put("/sync/write")
def put_sync_write(body: WriteIn, conn: Conn) -> dict:
    conn.execute(
        "INSERT INTO settings (key, value) VALUES ('prep_vault_write', ?)"
        " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (json.dumps(body.on),),
    )
    conn.commit()
    return {"write": body.on}


@router.get("/notes/{slug}")
def get_note(slug: str, conn: Conn) -> dict:
    row = conn.execute(
        "SELECT n.title, n.number, n.category, n.done, n.body, p.done_ms FROM prep_notes n"
        " LEFT JOIN problems p ON p.slug = n.slug WHERE n.slug = ?",
        (slug,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "No such note")
    out = dict(row)
    out["done"] = bool(out["done"]) or out.pop("done_ms") is not None
    out.pop("done_ms", None)
    return out


@router.post("/problems/{slug}/done")
def post_done(slug: str, conn: Conn) -> dict:
    slug = store.resolve_slug(conn, slug)
    if store.problem(conn, slug) is None:
        raise HTTPException(404, "No such problem")
    store.mark_done(conn, slug, int(time.time() * 1000))
    return store.problem(conn, slug)


@router.post("/timer/start")
def start_timer(conn: Conn) -> dict:
    try:
        return timer.start(conn, int(time.time() * 1000))
    except timer.TimerError as e:
        raise HTTPException(409, str(e)) from None


@router.post("/timer/stop")
def stop_timer(conn: Conn) -> dict:
    try:
        session = timer.stop(conn, int(time.time() * 1000))
    except timer.TimerError as e:
        raise HTTPException(409, str(e)) from None
    return {"session": session}


def _look_up(db_path, client, slug: str) -> None:
    conn = connect(db_path)
    try:
        fill_details(conn, client, slug)
    finally:
        conn.close()


@router.post("/attempts", status_code=201)
def post_attempt(body: AttemptIn, conn: Conn, request: Request, background: BackgroundTasks) -> dict:
    slug = store.slug_from(body.problem)
    if slug is None:
        raise HTTPException(422, "Use a LeetCode or NeetCode problem URL")
    slug = store.resolve_slug(conn, slug)
    store.ensure_problem(conn, slug)
    attempt = body.model_dump(exclude={"problem"}) | {
        "slug": slug,
        "at_ms": int(time.time() * 1000),
        "source": "manual",
    }
    saved = store.add_attempt(conn, attempt, date.today())
    if saved is None:
        raise HTTPException(409, "Already logged")
    client = request.app.state.leetcode
    if client is not None and store.problem(conn, slug)["difficulty"] is None:
        # After the response: the lookup can take up to 10 s and logging must not wait for it.
        background.add_task(_look_up, request.app.state.settings.db_path, client, slug)
    return saved


@router.put("/problems/{slug}/patterns")
def put_patterns(slug: str, body: PatternsIn, conn: Conn) -> dict:
    if store.problem(conn, slug) is None:
        raise HTTPException(404, "No such problem")
    try:
        return store.set_patterns(conn, slug, body.patterns)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None


@router.post("/probability", status_code=201)
def post_question(body: QuestionIn, conn: Conn) -> dict:
    if not body.question.strip():
        raise HTTPException(422, "Write the question in a few words")
    if body.topic not in probability.TOPICS:
        raise HTTPException(422, "No such topic")
    saved = probability.add(conn, body.model_dump() | {"at_ms": int(time.time() * 1000)})
    if saved is None:
        raise HTTPException(409, "Already logged")
    return saved


@router.delete("/probability/{row_id}", status_code=204)
def delete_question(row_id: int, conn: Conn) -> None:
    if not probability.remove(conn, row_id):
        raise HTTPException(404, "No such question")
