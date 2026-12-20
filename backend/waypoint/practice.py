"""F1 (DEC3): one practice timer for Prep, Today and Calendar. Sessions live in prep_sessions."""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException

from waypoint.db import connect
from waypoint.deps import Conn
from waypoint.prep import stats, timer

router = APIRouter(prefix="/api/practice")
log = logging.getLogger(__name__)


def _now_ms() -> int:
    return int(time.time() * 1000)


def _week_range_ms(now_ms: int) -> tuple[int, int]:
    local = datetime.fromtimestamp(now_ms / 1000).astimezone()
    lo = (local - timedelta(days=local.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    return int(lo.timestamp() * 1000), int((lo + timedelta(days=7)).timestamp() * 1000)


def body(conn, now_ms: int, from_ms: int | None = None, to_ms: int | None = None) -> dict:
    lo, hi = _week_range_ms(now_ms)
    lo = lo if from_ms is None else from_ms
    hi = hi if to_ms is None else to_ms
    rows = conn.execute(
        "SELECT start_ms, end_ms, minutes FROM prep_sessions WHERE start_ms >= ? AND start_ms < ? "
        "ORDER BY start_ms",
        (lo, hi),
    ).fetchall()
    sessions = [{"start_ms": r["start_ms"], "end_ms": r["end_ms"], "minutes": r["minutes"]} for r in rows]
    v = timer.view(conn, now_ms)
    closed = v["closed"]
    if closed and lo <= closed["start_ms"] < hi:
        sessions.append(closed)
    today = datetime.fromtimestamp(now_ms / 1000).astimezone().date()
    return {
        "running": v["running"],
        "started_ms": v["started_ms"],
        "cap_minutes": timer.CAP_MINUTES,
        "week": stats.week_minutes(conn, today),
        "sessions": sessions,
    }


@router.get("")
def get_practice(conn: Conn, from_ms: int | None = None, to_ms: int | None = None) -> dict:
    return body(conn, _now_ms(), from_ms, to_ms)


@router.post("/start")
def start_practice(conn: Conn) -> dict:
    now = _now_ms()
    try:
        timer.start(conn, now)
    except timer.TimerError as e:
        raise HTTPException(409, str(e)) from None
    return body(conn, now)


@router.post("/stop")
def stop_practice(conn: Conn) -> dict:
    now = _now_ms()
    try:
        session = timer.stop(conn, now)
    except timer.TimerError as e:
        raise HTTPException(409, str(e)) from None
    return {"session": session, **body(conn, now)}


def _check(db_path: Path) -> None:
    conn = connect(db_path)
    try:
        timer.close_overdue(conn, _now_ms())
    finally:
        conn.close()


async def loop(db_path: Path, every: float = 60) -> None:
    """Closes a forgotten timer once a minute. Errors are logged as a count only."""
    errors = 0
    while True:
        try:
            await asyncio.to_thread(_check, db_path)
        except Exception:
            errors += 1
            log.warning("practice timer check failed (%d so far)", errors)
        await asyncio.sleep(every)
