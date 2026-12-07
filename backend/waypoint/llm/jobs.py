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
        # C1: ~17 tokens a label (423 for a batch of 25, live); the API gets no headroom over this cap.
        Job("triage", "C1", HAIKU_FIRST, 700),
        Job("parse_event", "B5", HAIKU_FIRST, 200),
        Job("shutdown", "A2", HAIKU_FIRST, 400),
        Job("draft_reply", "C2", (*SONNET_FIRST, "claude:haiku"), 600),
        Job("chat", "J1", SONNET_FIRST, 1500),
        # G7: reading zero2sudo's story frames needs a model that reads images.
        Job("story_internships", "G7", ("chatgpt:default",), 1500),
        Job("test", "K8", (*HAIKU_FIRST, "chatgpt:default", "gemini:default"), 50),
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


def check_order(specs) -> tuple[str, ...]:
    """A job's order as the picker may save it: 1-4 known specs, none twice. ValueError says what's wrong."""
    if not isinstance(specs, list) or not specs:
        raise ValueError("Pick at least one model")
    if len(specs) > MAX_ORDER:
        raise ValueError(f"At most {MAX_ORDER} models")
    seen: set[str] = set()
    for spec in specs:
        try:
            if not isinstance(spec, str):
                raise ValueError
            parse_spec(spec)
        except ValueError:
            raise ValueError(f"Unknown model {str(spec)[:60]}") from None
        if spec in seen:
            raise ValueError(f"{spec} is in the list twice")
        seen.add(spec)
    return tuple(specs)


def saved_order(conn: sqlite3.Connection, name: str) -> tuple[str, ...] | None:
    """The job's saved order when there is a valid one; the test job never has one."""
    if name == "test":
        return None
    try:
        return check_order(_setting(conn, ORDER_KEY + name))
    except ValueError:
        return None


def set_order(conn: sqlite3.Connection, name: str, specs) -> tuple[str, ...]:
    """K10: save a job's order over its built-in one."""
    if name not in JOBS:
        raise ValueError("No such job")
    if name == "test":
        raise ValueError("The Test job's models can't be changed")
    order = check_order(specs)
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (ORDER_KEY + name, json.dumps(list(order))),
    )
    conn.commit()
    return order


def reset_order(conn: sqlite3.Connection, name: str) -> None:
    """K10: back to the built-in order."""
    conn.execute("DELETE FROM settings WHERE key = ?", (ORDER_KEY + name,))
    conn.commit()


def order_for(conn: sqlite3.Connection, name: str) -> tuple[str, ...]:
    return saved_order(conn, name) or JOBS[name].order


def daily_cap(conn: sqlite3.Connection, default: int) -> int:
    v = _setting(conn, CAP_KEY)
    ok = isinstance(v, int) and not isinstance(v, bool) and CAP_MIN <= v <= CAP_MAX
    return v if ok else default


CAP_ERROR = f"Pick {CAP_MIN:,} to {CAP_MAX:,} tokens, in steps of {CAP_STEP:,}"


def set_daily_cap(conn: sqlite3.Connection, tokens) -> int:
    """K2: the daily token cap, over WAYPOINT_DAILY_TOKEN_CAP. It counts from the next call."""
    ok = isinstance(tokens, int) and not isinstance(tokens, bool) and CAP_MIN <= tokens <= CAP_MAX
    if not ok or tokens % CAP_STEP:
        raise ValueError(CAP_ERROR)
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (CAP_KEY, json.dumps(tokens)),
    )
    conn.commit()
    return tokens
