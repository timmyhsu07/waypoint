"""K9 cooldowns, kept in SQLite so a restart doesn't hammer a provider that is at its limit.

A key is a provider (`claude`: the whole account waits) or a model spec (`claude:sonnet`: only that model).
"""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import datetime

from waypoint.llm.models import Model


@dataclass
class Cooldown:
    key: str
    kind: str
    until: datetime
    reason: str


def _ms(moment: datetime) -> int:
    return int(moment.timestamp() * 1000)


def _row(r: sqlite3.Row, now: datetime) -> Cooldown:
    return Cooldown(
        r["key"], r["kind"], datetime.fromtimestamp(r["until_ms"] / 1000, tz=now.tzinfo), r["reason"]
    )


def put(conn: sqlite3.Connection, key: str, kind: str, until: datetime, reason: str) -> None:
    """Start or extend a cooldown; an earlier end never shortens one already running."""
    conn.execute(
        """INSERT INTO cooldowns (key, kind, until_ms, reason) VALUES (?, ?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, until_ms = excluded.until_ms,
                                          reason = excluded.reason
           WHERE excluded.until_ms > cooldowns.until_ms""",
        (key, kind, _ms(until), reason),
    )
    conn.commit()


def active(conn: sqlite3.Connection, now: datetime) -> list[Cooldown]:
    rows = conn.execute(
        "SELECT * FROM cooldowns WHERE until_ms > ? ORDER BY until_ms, key", (_ms(now),)
    ).fetchall()
    return [_row(r, now) for r in rows]


def blocking(conn: sqlite3.Connection, model: Model, now: datetime) -> Cooldown | None:
    """The cooldown that stops this model now: its provider's first, then its own."""
    for key in (model.provider, model.spec):
        r = conn.execute("SELECT * FROM cooldowns WHERE key = ? AND until_ms > ?", (key, _ms(now))).fetchone()
        if r is not None:
            return _row(r, now)
    return None


def clear(conn: sqlite3.Connection, provider: str) -> None:
    conn.execute(
        "DELETE FROM cooldowns WHERE key = ? OR substr(key, 1, ?) = ?",
        (provider, len(provider) + 1, provider + ":"),
    )
    conn.commit()
