"""H1, H2, H4: /api/prep. Reading changes nothing; logging an attempt is a POST."""

from __future__ import annotations

import time
from datetime import date
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, Field

from waypoint.db import connect
from waypoint.deps import Conn
from waypoint.prep import stats, store, timer
from waypoint.prep.leetcode import fill_details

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
    }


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
