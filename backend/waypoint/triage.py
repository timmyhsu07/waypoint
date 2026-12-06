"""C1, O2, O3: inbox triage. Each inbox thread gets Needs reply, FYI or Ignore for its newest message, from
rules first and then from one batched model call, so each message is triaged once. Labels live only in SQLite;
nothing is written to Gmail. Nothing here logs a subject, sender, snippet or body.

Rules, in order (O2): I replied last → FYI; my rule for the sender → its label; Gmail's Promotions or Social
category → Ignore; a no-reply sender → FYI. A correction labels the thread "by me" and saves a rule for the
sender's address, which relabels that sender's other threads at once.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import json
import re
import sqlite3
import time
from collections.abc import Mapping
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Path, Response
from pydantic import BaseModel

from waypoint.deps import Conn
from waypoint.google_auth import ACCOUNT

LABELS = ("reply", "fyi", "ignore")
TRIAGE_DAYS = 7
DAY_MS = 86_400_000
GMAIL_IGNORE = frozenset({"CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL"})
NO_REPLY = re.compile(r"^(no-?reply|do-?not-?reply|notifications?)$", re.I)
# Not triaged for its newest message (and synced since migration 12, which added last_id).
UNTRIAGED = "last_id IS NOT NULL AND (triage_id IS NULL OR triage_id != last_id)"
ThreadId = Annotated[str, Path(pattern=r"^[A-Za-z0-9]{1,40}$")]  # as mail.ThreadId


def shown(row: Mapping[str, Any], now_ms: int) -> tuple[str | None, str | None]:
    """The label a list row shows and who set it: the label set for the thread's newest message; else
    `new` while that message is under TRIAGE_DAYS old (it waits for triage); else nothing."""
    if row["last_id"] is None:
        return None, None  # synced before triage existed: the next sync fills it in
    if row["triage_id"] == row["last_id"]:
        return row["triage"], row["triage_by"]
    if row["date_ms"] >= now_ms - TRIAGE_DAYS * DAY_MS:
        return "new", None
    return None, None


def _sender(addr: str | None) -> str:
    return (addr or "").strip().lower()


def rule_for(row: Mapping[str, Any], rules: Mapping[str, str]) -> tuple[str, str] | None:
    """(label, triage_by) from the first rule that matches the thread, or None: the model decides."""
    if row["mine_last"]:
        return "fyi", "replied"
    sender = _sender(row["from_addr"])
    if sender in rules:
        return rules[sender], "rule"
    if set(json.loads(row["labels"] or "[]")) & GMAIL_IGNORE:
        return "ignore", "gmail"
    if NO_REPLY.match(sender.partition("@")[0]):
        return "fyi", "noreply"
    return None


def _rules(conn: sqlite3.Connection) -> dict[str, str]:
    return {r[0]: r[1] for r in conn.execute("SELECT sender, label FROM mail_rules")}


def apply_rules(conn: sqlite3.Connection) -> int:
    """Labels every untriaged thread a rule matches; returns how many. Zero tokens."""
    rules = _rules(conn)
    rows = conn.execute(
        f"SELECT thread_id, from_addr, labels, mine_last, last_id FROM mail_threads WHERE {UNTRIAGED}"
    ).fetchall()
    n = 0
    with conn:
        for r in rows:
            hit = rule_for(r, rules)
            if hit is None:
                continue
            n += conn.execute(
                "UPDATE mail_threads SET triage = ?, triage_by = ?, triage_id = last_id"
                " WHERE thread_id = ? AND last_id = ?",
                (*hit, r["thread_id"], r["last_id"]),
            ).rowcount
    return n


def correct(conn: sqlite3.Connection, thread_id: str, label: str, now_ms: int) -> dict:
    """O2: my label for the thread's newest message, and a rule for its sender (never my own address).
    The rule relabels the sender's other threads, except where I replied last or labeled the newest message
    myself. KeyError: no such thread; ValueError: not a label."""
    if label not in LABELS:
        raise ValueError(label)
    row = conn.execute("SELECT from_addr FROM mail_threads WHERE thread_id = ?", (thread_id,)).fetchone()
    if row is None:
        raise KeyError(thread_id)
    sender = _sender(row["from_addr"])
    rule, relabeled = None, 0
    with conn:
        conn.execute(
            "UPDATE mail_threads SET triage = ?, triage_by = 'me', triage_id = last_id WHERE thread_id = ?",
            (label, thread_id),
        )
        if sender and sender != ACCOUNT.lower():
            conn.execute(
                "INSERT INTO mail_rules (sender, label, created_ms) VALUES (?, ?, ?)"
                " ON CONFLICT(sender) DO UPDATE SET label = excluded.label, created_ms = excluded.created_ms",
                (sender, label, now_ms),
            )
            rid = conn.execute("SELECT id FROM mail_rules WHERE sender = ?", (sender,)).fetchone()[0]
            rule = {"id": rid, "sender": sender, "label": label}
            relabeled = conn.execute(
                "UPDATE mail_threads SET triage = ?, triage_by = 'rule', triage_id = last_id"
                " WHERE lower(trim(from_addr)) = ? AND thread_id != ? AND last_id IS NOT NULL"
                " AND mine_last = 0 AND NOT (triage_id IS last_id"
                " AND (triage_by = 'me' OR (triage_by = 'rule' AND triage = ?)))",
                (label, sender, thread_id, label),
            ).rowcount
    return {"triage": label, "triage_by": "me", "rule": rule, "relabeled": relabeled}


def delete_rule(conn: sqlite3.Connection, rule_id: int) -> bool:
    """Removes the rule; the threads it labeled are triaged again (other rules now, the model next round)."""
    row = conn.execute("SELECT sender FROM mail_rules WHERE id = ?", (rule_id,)).fetchone()
    if row is None:
        return False
    with conn:
        conn.execute("DELETE FROM mail_rules WHERE id = ?", (rule_id,))
        conn.execute(
            "UPDATE mail_threads SET triage = NULL, triage_by = NULL, triage_id = NULL"
            " WHERE triage_by = 'rule' AND lower(trim(from_addr)) = ?",
            (row["sender"],),
        )
    apply_rules(conn)
    return True


def now_ms() -> int:
    return int(time.time() * 1000)


router = APIRouter(prefix="/api/mail")


class Correction(BaseModel):
    label: Literal["reply", "fyi", "ignore"]


@router.post("/threads/{thread_id}/triage")
def set_triage(thread_id: ThreadId, body: Correction, conn: Conn) -> dict:
    try:
        return correct(conn, thread_id, body.label, now_ms())
    except KeyError:
        raise HTTPException(404, "No such thread in the inbox") from None


@router.get("/rules")
def list_rules(conn: Conn) -> dict:
    rows = conn.execute(
        "SELECT id, sender, label, created_ms FROM mail_rules ORDER BY created_ms DESC, id DESC"
    )
    return {"rules": [dict(r) for r in rows]}


@router.delete("/rules/{rule_id}", status_code=204)
def remove_rule(rule_id: Annotated[int, Path(ge=1)], conn: Conn) -> Response:
    if not delete_rule(conn, rule_id):
        raise HTTPException(404, "No such rule")
    return Response(status_code=204)
