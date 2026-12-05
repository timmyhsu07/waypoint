"""K6 jobs: which models each job tries, in order, and its output cap. Saved settings override the order
(the K10 picker) and the daily token cap (K2's buttons); the built-in values below are the defaults."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass

from waypoint.llm.models import parse_spec

HAIKU_FIRST = ("claude:haiku", "anthropic:claude-haiku-5-5")
SONNET_FIRST = ("claude:sonnet", "anthropic:claude-sonnet-5-5")
MAX_ORDER = 4
ORDER_KEY = "llm.order."
CAP_KEY = "llm.daily_token_cap"
CAP_MIN, CAP_MAX, CAP_STEP = 10_000, 1_000_000, 10_000


@dataclass(frozen=True)
class Job:
    name: str
    feature_id: str
    order: tuple[str, ...]
    max_output_tokens: int


JOBS: dict[str, Job] = {
    j.name: j
    for j in (
        Job("triage", "C1", HAIKU_FIRST, 400),
        Job("parse_event", "B5", HAIKU_FIRST, 200),
        Job("shutdown", "A2", HAIKU_FIRST, 400),
        Job("draft_reply", "C2", (*SONNET_FIRST, "claude:haiku"), 600),
        Job("chat", "J1", SONNET_FIRST, 1500),
        Job("test", "K8", HAIKU_FIRST, 50),
    )
}


def _setting(conn: sqlite3.Connection, key: str):
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    if row is None:
        return None
    try:
        return json.loads(row[0])
    except json.JSONDecodeError:
        return None


def _valid_order(specs) -> bool:
    if (
        not isinstance(specs, list)
        or not 1 <= len(specs) <= MAX_ORDER
        or len(set(map(str, specs))) != len(specs)
    ):
        return False
    try:
        for s in specs:
            parse_spec(s)
    except (ValueError, TypeError):
        return False
    return True


def saved_order(conn: sqlite3.Connection, name: str) -> tuple[str, ...] | None:
    """The job's saved order when there is a valid one; the test job never has one."""
    specs = _setting(conn, ORDER_KEY + name)
    return tuple(specs) if name != "test" and _valid_order(specs) else None


def order_for(conn: sqlite3.Connection, name: str) -> tuple[str, ...]:
    return saved_order(conn, name) or JOBS[name].order


def daily_cap(conn: sqlite3.Connection, default: int) -> int:
    v = _setting(conn, CAP_KEY)
    ok = isinstance(v, int) and not isinstance(v, bool) and CAP_MIN <= v <= CAP_MAX
    return v if ok else default
