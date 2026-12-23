"""H2 pattern coverage, from the attempts and the vault's notes, and H4 weekly hours."""

from __future__ import annotations

import sqlite3
from datetime import date, datetime, timedelta, tzinfo

from waypoint.prep import store
from waypoint.prep.patterns import CATEGORIES, PATTERNS

MIN_SOLVED = 3
MIN_CONFIDENCE = 2.5
STALE_DAYS = 21
WEEK_TARGET = [720, 900]  # 12 to 15 hours, in minutes


def _local_date(ms: int, tz: tzinfo | None) -> date:
    return datetime.fromtimestamp(ms / 1000, tz).date()


def coverage(conn: sqlite3.Connection, today: date, tz: tzinfo | None = None) -> list[dict]:
    """Every pattern with problems solved, its size, average confidence and last practice; weakest first.
    Size: the problems in the notes of its categories, plus those solved that are in none of them.
    Weak: fewer than 3 solved, an average confidence under 2.5, or no practice in 21 days."""
    patterns_of = {p["slug"]: p["patterns"] for p in store.all_problems(conn)}
    rows = {
        p: {"pattern": p, "solved": set(), "noted": set(), "confidences": [], "last_ms": None}
        for p in PATTERNS
    }
    for n in conn.execute("SELECT slug, category FROM prep_notes"):
        pattern = CATEGORIES.get((n["category"] or "").strip().lower())
        if pattern:
            rows[pattern]["noted"].add(n["slug"])
    for a in conn.execute("SELECT slug, verdict, confidence, at_ms FROM attempts"):
        for p in patterns_of.get(a["slug"], []):
            r = rows[p]
            if a["verdict"] == "Accepted":
                r["solved"].add(a["slug"])
            if a["confidence"] is not None:
                r["confidences"].append(a["confidence"])
            r["last_ms"] = max(r["last_ms"] or 0, a["at_ms"])
    out = []
    for r in rows.values():
        c = r["confidences"]
        avg = round(sum(c) / len(c), 2) if c else None
        last = r["last_ms"]
        stale = last is None or (today - _local_date(last, tz)).days > STALE_DAYS
        weak = len(r["solved"]) < MIN_SOLVED or (avg is not None and avg < MIN_CONFIDENCE) or stale
        out.append(
            {
                "pattern": r["pattern"],
                "solved": len(r["solved"]),
                "total": len(r["noted"] | r["solved"]),
                "avg_confidence": avg,
                "last_ms": last,
                "weak": weak,
            }
        )
    # sorted() is stable, so ties keep PATTERNS order.
    return sorted(out, key=_weakness)


def _weakness(row: dict) -> tuple:
    """Sort key: weak first, then share solved, confidence (none is lowest) and oldest practice."""
    share = row["solved"] / row["total"] if row["total"] else 0
    confidence = row["avg_confidence"] if row["avg_confidence"] is not None else 0
    return (not row["weak"], share, confidence, row["last_ms"] or 0)


def week_minutes(conn: sqlite3.Connection, today: date, tz: tzinfo | None = None) -> dict:
    """Minutes logged this ISO week (Monday to Sunday, local time) against the 12-15 hour target."""
    monday = today - timedelta(days=today.weekday())
    lo = datetime(monday.year, monday.month, monday.day, tzinfo=tz)
    hi = lo + timedelta(days=7)
    if tz is None:
        lo, hi = lo.astimezone(), hi.astimezone()
    minutes = conn.execute(
        "SELECT COALESCE(SUM(minutes), 0) FROM attempts WHERE at_ms >= ? AND at_ms < ?",
        (int(lo.timestamp() * 1000), int(hi.timestamp() * 1000)),
    ).fetchone()[0]
    minutes += conn.execute(
        "SELECT COALESCE(SUM(minutes), 0) FROM prep_sessions WHERE start_ms >= ? AND start_ms < ?",
        (int(lo.timestamp() * 1000), int(hi.timestamp() * 1000)),
    ).fetchone()[0]
    year, week, _ = today.isocalendar()
    return {"week": f"{year}-W{week:02d}", "minutes": minutes, "target": WEEK_TARGET}
