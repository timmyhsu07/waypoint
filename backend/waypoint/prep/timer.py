"""V7-P1: the practice timer. The running start is kept in settings, so it survives restarts."""

from __future__ import annotations

import json
import sqlite3

KEY = "prep_timer_started_ms"
CAP_MINUTES = 360  # a forgotten timer


class TimerError(Exception):
    """Start while running, or stop while stopped."""


def started_ms(conn: sqlite3.Connection) -> int | None:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (KEY,)).fetchone()
    return json.loads(row["value"]) if row else None


def state(conn: sqlite3.Connection) -> dict:
    started = started_ms(conn)
    return {"running": started is not None, "started_ms": started}


def start(conn: sqlite3.Connection, now_ms: int) -> dict:
    # OR IGNORE: of two starts at once, the second is refused rather than failing on the key.
    cur = conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (KEY, json.dumps(now_ms)))
    conn.commit()
    if cur.rowcount == 0:
        raise TimerError("The timer is already running")
    return state(conn)


def stop(conn: sqlite3.Connection, now_ms: int) -> dict | None:
    """Ends the timer; returns the saved session, or None when it ran under a minute."""
    started = started_ms(conn)
    if started is None:
        raise TimerError("The timer is not running")
    # The delete claims the run first, so two stops at once save one session.
    if conn.execute("DELETE FROM settings WHERE key = ?", (KEY,)).rowcount == 0:
        raise TimerError("The timer is not running")
    minutes = min(CAP_MINUTES, int((now_ms - started) / 60000 + 0.5))  # half up: 1:30 and 2:30 give 2 and 3
    session = None
    if minutes >= 1:
        conn.execute(
            "INSERT INTO prep_sessions (start_ms, end_ms, minutes) VALUES (?, ?, ?)",
            (started, now_ms, minutes),
        )
        session = {"start_ms": started, "end_ms": now_ms, "minutes": minutes}
    conn.commit()
    return session
