"""H1: problems, attempts and the due list. An attempt goes through the review schedule as it is stored."""

from __future__ import annotations

import json
import re
import sqlite3
import time
from datetime import date

from waypoint.prep.patterns import PATTERNS, patterns_for
from waypoint.prep.schedule import next_review

DUE_ROWS = 5
DOUBLE_SUBMIT_MS = 60_000
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,99}")
PROBLEM_URL = re.compile(
    r"(?:https?://)?(?:www\.)?(?:leetcode\.com|neetcode\.io)/problems/([^/?#]+)(?:[/?#].*)?"
)


def slug_from(text: str) -> str | None:
    """A problem slug from a bare slug or a leetcode.com or neetcode.io problem URL; None otherwise."""
    text = text.strip().lower()
    m = PROBLEM_URL.fullmatch(text)
    slug = m.group(1) if m else text
    return slug if SLUG.fullmatch(slug) else None


def url_for(slug: str) -> str:
    return f"https://leetcode.com/problems/{slug}/"


def _title(slug: str) -> str:
    return " ".join(w.capitalize() for w in slug.split("-"))


def _problem_dict(row: sqlite3.Row) -> dict:
    d = dict(row)
    tags = json.loads(d.pop("lc_tags") or "[]")
    override = d.pop("patterns")
    d["tags"] = tags
    d["patterns"] = json.loads(override) if override is not None else patterns_for(tags, d["title"])
    d["patterns_set"] = override is not None
    d["done"] = d["done_ms"] is not None
    return d


def all_problems(conn: sqlite3.Connection) -> list[dict]:
    return [_problem_dict(r) for r in conn.execute("SELECT * FROM problems ORDER BY slug")]


def problem(conn: sqlite3.Connection, slug: str) -> dict | None:
    row = conn.execute("SELECT * FROM problems WHERE slug = ?", (slug,)).fetchone()
    return _problem_dict(row) if row else None


def resolve_slug(conn: sqlite3.Connection, slug: str) -> str:
    """A NeetCode slug that differs from LeetCode's becomes the LeetCode slug of the note that links it."""
    if conn.execute("SELECT 1 FROM prep_notes WHERE slug = ?", (slug,)).fetchone():
        return slug
    row = conn.execute("SELECT slug FROM prep_notes WHERE neet_slug = ? ORDER BY slug", (slug,)).fetchone()
    return row["slug"] if row else slug


def mark_done(conn: sqlite3.Connection, slug: str, now_ms: int) -> None:
    """Mark a problem done; a problem already done keeps its first time."""
    conn.execute("UPDATE problems SET done_ms = ? WHERE slug = ? AND done_ms IS NULL", (now_ms, slug))
    conn.commit()


def note_slugs(conn: sqlite3.Connection) -> list[str]:
    return [r["slug"] for r in conn.execute("SELECT slug FROM prep_notes ORDER BY slug")]


def ensure_problem(
    conn: sqlite3.Connection,
    slug: str,
    title: str | None = None,
    difficulty: str | None = None,
    tags: list[str] | None = None,
) -> dict:
    """The problem, added if new; details given here fill in what it lacks."""
    slug = resolve_slug(conn, slug)
    conn.execute(
        "INSERT OR IGNORE INTO problems (slug, title, url, added_ms) VALUES (?, ?, ?, ?)",
        (slug, title or _title(slug), url_for(slug), int(time.time() * 1000)),
    )
    if title:
        conn.execute("UPDATE problems SET title = ? WHERE slug = ?", (title, slug))
    if difficulty:
        conn.execute("UPDATE problems SET difficulty = ? WHERE slug = ?", (difficulty, slug))
    if tags is not None:
        conn.execute("UPDATE problems SET lc_tags = ? WHERE slug = ?", (json.dumps(tags), slug))
    conn.commit()
    return problem(conn, slug)


def add_attempt(conn: sqlite3.Connection, attempt: dict, today: date) -> dict | None:
    """Store an attempt (slug, at_ms, verdict, source, and optionally lang, minutes, confidence, hint, note)
    and apply the review schedule. None when it repeats one logged by hand within the last minute."""
    slug, at_ms = attempt["slug"], attempt["at_ms"]
    if attempt["source"] == "manual":
        dup = conn.execute(
            "SELECT 1 FROM attempts WHERE slug = ? AND verdict = ? AND source = 'manual'"
            " AND abs(at_ms - ?) < ?",
            (slug, attempt["verdict"], at_ms, DOUBLE_SUBMIT_MS),
        ).fetchone()
        if dup:
            return None
    cur = conn.execute(
        "INSERT INTO attempts (slug, at_ms, verdict, lang, source, minutes, confidence, hint, note)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            slug,
            at_ms,
            attempt["verdict"],
            attempt.get("lang"),
            attempt["source"],
            attempt.get("minutes"),
            attempt.get("confidence"),
            int(bool(attempt.get("hint"))),
            attempt.get("note"),
        ),
    )
    row = conn.execute("SELECT step, due_date FROM reviews WHERE slug = ?", (slug,)).fetchone()
    nxt = next_review(dict(row) if row else None, attempt, today)
    if nxt is not None:
        conn.execute(
            "INSERT INTO reviews (slug, step, due_date, last_result) VALUES (?, ?, ?, ?)"
            " ON CONFLICT(slug) DO UPDATE SET step = excluded.step, due_date = excluded.due_date,"
            " last_result = excluded.last_result",
            (slug, nxt["step"], nxt["due_date"], nxt["last_result"]),
        )
    conn.commit()
    saved = dict(conn.execute("SELECT * FROM attempts WHERE id = ?", (cur.lastrowid,)).fetchone())
    saved["hint"] = bool(saved["hint"])
    return saved


def due(conn: sqlite3.Connection, today: date) -> dict:
    """Due reviews, oldest first, at most 5, and how many more there are."""
    rows = conn.execute(
        "SELECT r.slug, r.step, r.due_date, p.title, p.difficulty, p.url, p.done_ms IS NOT NULL AS done"
        " FROM reviews r"
        " JOIN problems p ON p.slug = r.slug WHERE r.due_date <= ? ORDER BY r.due_date, r.slug",
        (today.isoformat(),),
    ).fetchall()
    items = []
    for r in rows[:DUE_ROWS]:
        d = dict(r)
        # ST-G4: what the styles show on a due row: its patterns and the last attempt's confidence.
        d["patterns"] = problem(conn, d["slug"])["patterns"]
        last = conn.execute(
            "SELECT confidence FROM attempts WHERE slug = ? ORDER BY at_ms DESC, id DESC LIMIT 1",
            (d["slug"],),
        ).fetchone()
        d["confidence"] = last["confidence"] if last else None
        items.append(d)
    return {"items": items, "more": max(0, len(rows) - DUE_ROWS)}


def recent(conn: sqlite3.Connection, limit: int = 30) -> list[dict]:
    """Attempts, newest first, with their problem's title, difficulty and patterns."""
    rows = conn.execute(
        "SELECT a.*, p.title, p.difficulty, p.done_ms IS NOT NULL AS done FROM attempts a"
        " JOIN problems p ON p.slug = a.slug"
        " ORDER BY a.at_ms DESC, a.id DESC LIMIT ?",
        (limit,),
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["hint"] = bool(d["hint"])
        d["done"] = bool(d["done"])
        d["patterns"] = problem(conn, d["slug"])["patterns"]
        out.append(d)
    return out


def set_patterns(conn: sqlite3.Connection, slug: str, patterns: list[str] | None) -> dict:
    """Override a problem's patterns (in PATTERNS order), or None to go back to its tags."""
    if patterns is not None:
        unknown = [p for p in patterns if p not in PATTERNS]
        if unknown:
            raise ValueError(f"Unknown pattern: {unknown[0]}")
        patterns = [p for p in PATTERNS if p in patterns]
    value = json.dumps(patterns) if patterns is not None else None
    conn.execute("UPDATE problems SET patterns = ? WHERE slug = ?", (value, slug))
    conn.commit()
    return problem(conn, slug)
