"""D4: a task's priority from its due date, its importance and the days since it was last touched.

Plain code, no model. Overdue work ranks above everything due today; a task nobody touched in a while drifts
up so it doesn't rot. Ties: earlier due first (no due date last), then the older task, then the lower id.
"""

from datetime import date, datetime, tzinfo

IMPORTANCE_POINTS = {1: 0, 2: 15, 3: 30}


def priority(due: date | None, importance: int, touched: date, today: date) -> int:
    if due is None:
        due_points = 0
    else:
        left = (due - today).days
        due_points = 100 + 5 * min(-left, 10) if left < 0 else max(0, 100 - 12 * left)
    stale = max(0, (today - touched).days)
    return due_points + IMPORTANCE_POINTS[importance] + min(20, 2 * stale)


def is_hot(due: date | None, importance: int, today: date) -> bool:
    """Overdue, due today or tomorrow, or high importance: drawn in the accent color."""
    return importance == 3 or (due is not None and (due - today).days <= 1)


def _local_date(ms: int, tz: tzinfo | None) -> date:
    return datetime.fromtimestamp(ms / 1000, tz).date()


def scored(tasks: list[dict], today: date, tz: tzinfo | None = None) -> list[dict]:
    """The tasks with score and hot added, in the order given."""
    out = []
    for t in tasks:
        due = date.fromisoformat(t["due"]) if t["due"] else None
        touched = _local_date(t["touched_ms"], tz)
        score = priority(due, t["importance"], touched, today)
        out.append({**t, "score": score, "hot": is_hot(due, t["importance"], today)})
    return out


def rank(tasks: list[dict], today: date, tz: tzinfo | None = None) -> list[dict]:
    """The tasks with score and hot added, highest priority first."""
    return sorted(
        scored(tasks, today, tz),
        key=lambda t: (-t["score"], t["due"] is None, t["due"] or "", t["created_ms"], t["id"]),
    )
