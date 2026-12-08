"""H1, H2, H4: /api/prep. Reading changes nothing; logging an attempt is a POST."""

from __future__ import annotations

import time
from datetime import date
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, Field

from waypoint.db import connect
from waypoint.deps import Conn
from waypoint.prep import obsidian, stats, store, timer
from waypoint.prep.leetcode import fill_details
from waypoint.prep.vault_settings import vault_settings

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
        "timer": timer.state(conn),
        "notes": store.note_slugs(conn),
    }


@router.post("/sync")
def sync(conn: Conn) -> dict:
    """Read the vault's problem notes (read only) and take its done state."""
    vs = vault_settings(conn)
    if not (vs.vault / vs.folder).is_dir():
        raise HTTPException(404, "No vault at the set path")
    notes, counts = obsidian.read_vault(vs.vault, vs.folder)
    result = obsidian.import_notes(conn, notes, int(time.time() * 1000))
    return {"read": counts["read"], "skipped": counts["skipped"] + counts["unreadable"], **result}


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
