"""Probability practice questions: what was asked, its topic, how it went and how sure I was."""

from __future__ import annotations

import sqlite3

TOPICS = [
    "Counting",
    "Conditional",
    "Expectation",
    "Distributions",
    "Markov chains",
    "Games and stopping",
    "Geometry",
    "Other",
]
RECENT_ROWS = 12
DOUBLE_SUBMIT_MS = 60_000


def add(conn: sqlite3.Connection, q: dict) -> dict | None:
    """Log one try at a question; None when the same one was logged with the same result within a minute."""
    question = " ".join(q["question"].split())
    twice = conn.execute(
        "SELECT 1 FROM prob_log WHERE question = ? COLLATE NOCASE AND result = ? AND at_ms > ?",
        (question, q["result"], q["at_ms"] - DOUBLE_SUBMIT_MS),
    ).fetchone()
    if twice:
        return None
    cur = conn.execute(
        "INSERT INTO prob_log (question, topic, at_ms, minutes, result, confidence)"
        " VALUES (?, ?, ?, ?, ?, ?)",
        (question, q["topic"], q["at_ms"], q["minutes"], q["result"], q["confidence"]),
    )
    conn.commit()
    return dict(conn.execute("SELECT * FROM prob_log WHERE id = ?", (cur.lastrowid,)).fetchone())


def remove(conn: sqlite3.Connection, row_id: int) -> bool:
    gone = conn.execute("DELETE FROM prob_log WHERE id = ?", (row_id,)).rowcount
    conn.commit()
    return gone > 0


def recent(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute("SELECT * FROM prob_log ORDER BY at_ms DESC, id DESC LIMIT ?", (RECENT_ROWS,))
    return [dict(r) for r in rows]


def topics(conn: sqlite3.Connection) -> list[dict]:
    """Each topic with a question in it, weakest first. A question counts once, by its last try."""
    last: dict[str, sqlite3.Row] = {}
    for r in conn.execute("SELECT question, topic, result FROM prob_log ORDER BY at_ms, id"):
        last[r["question"].casefold()] = r
    out = []
    for t in TOPICS:
        mine = [r for r in last.values() if r["topic"] == t]
        if mine:
            out.append({"topic": t, "right": sum(r["result"] == "right" for r in mine), "total": len(mine)})
    return sorted(out, key=lambda x: (x["right"] / x["total"], -x["total"]))
