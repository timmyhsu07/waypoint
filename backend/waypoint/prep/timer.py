"""V7-P1: the practice timer. The running start is kept in settings, so it survives restarts."""

from __future__ import annotations

import json
import sqlite3

from waypoint.runlog import log_run

KEY = "prep_timer_started_ms"
CAP_MINUTES = 240  # a forgotten timer closes at 4 hours
CAP_MS = CAP_MINUTES * 60000


class TimerError(Exception):
    """Start while running, or stop while stopped."""


def started_ms(conn: sqlite3.Connection) -> int | None:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (KEY,)).fetchone()
    return json.loads(row["value"]) if row else None


def state(conn: sqlite3.Connection) -> dict:
    started = started_ms(conn)
    return {"running": started is not None, "started_ms": started}


def _close(conn: sqlite3.Connection, now_ms: int, only_overdue: bool) -> dict | None:
    """Claims the running start (one delete, so two closers save one session) and saves it."""
    started = started_ms(conn)
    if started is None or (only_overdue and now_ms - started <= CAP_MS):
        if started is None and not only_overdue:
            raise TimerError("The timer is not running")
        return None
    if conn.execute("DELETE FROM settings WHERE key = ?", (KEY,)).rowcount == 0:
        if only_overdue:
            return None
        raise TimerError("The timer is not running")
    capped = now_ms - started > CAP_MS
    end_ms = started + CAP_MS if capped else now_ms
    minutes = min(CAP_MINUTES, int((end_ms - started) / 60000 + 0.5))  # half up: 1:30 and 2:30 give 2 and 3
    session = None
    if minutes >= 1:
        conn.execute(
            "INSERT INTO prep_sessions (start_ms, end_ms, minutes) VALUES (?, ?, ?)",
            (started, end_ms, minutes),
        )
        session = {"start_ms": started, "end_ms": end_ms, "minutes": minutes}
    conn.commit()
    if capped:
        log_run(conn, job="practice_timer", feature_id="SP-T3", result="closed at 4 h")
        conn.commit()
    return session


def start(conn: sqlite3.Connection, now_ms: int) -> dict:
    close_overdue(conn, now_ms)  # a forgotten session is closed before a new one starts
    # OR IGNORE: of two starts at once, the second is refused rather than failing on the key.
    cur = conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (KEY, json.dumps(now_ms)))
    conn.commit()
    if cur.rowcount == 0:
        raise TimerError("The timer is already running")
    return state(conn)


def stop(conn: sqlite3.Connection, now_ms: int) -> dict | None:
    """Ends the timer (at most 4 h); returns the saved session, or None when it ran under a minute."""
    return _close(conn, now_ms, only_overdue=False)


def close_overdue(conn: sqlite3.Connection, now_ms: int) -> dict | None:
    """Closes a timer running over 4 h the same way; None when there is nothing to close."""
    return _close(conn, now_ms, only_overdue=True)


def view(conn: sqlite3.Connection, now_ms: int) -> dict:
    """The state as GET shows it. Read only: a timer past 4 h shows stopped, with its would-be session."""
    started = started_ms(conn)
    if started is not None and now_ms - started > CAP_MS:
        closed = {"start_ms": started, "end_ms": started + CAP_MS, "minutes": CAP_MINUTES, "closed": True}
        return {"running": False, "started_ms": None, "closed": closed}
    return {"running": started is not None, "started_ms": started, "closed": None}
