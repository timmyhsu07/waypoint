"""H1: the review schedule (docs/plan-prep.md). A problem's first Accepted is due tomorrow; each review
on a due problem moves it on, repeats its step or starts it over."""

from __future__ import annotations

from datetime import date, timedelta

STEPS = [1, 3, 7, 14, 30]
KEPT = len(STEPS)  # past the 30-day step: a light check every 60 days
KEEP_DAYS = 60


def interval(step: int) -> int:
    return KEEP_DAYS if step >= KEPT else STEPS[step]


def next_review(review: dict | None, attempt: dict, today: date) -> dict | None:
    """The review row after this attempt, or None when the schedule doesn't change.

    Only an attempt on a due problem is a review. Accepted with confidence 3-4 (or none, as from a sync)
    moves to the next step; Accepted with 1-2 repeats the step; anything else, or a hint, starts over."""
    accepted = attempt["verdict"] == "Accepted"
    if review is None:
        if not accepted:
            return None
        return {"step": 0, "due_date": (today + timedelta(days=1)).isoformat(), "last_result": "pass"}
    if review["due_date"] > today.isoformat():
        return None
    confidence = attempt.get("confidence")
    if not accepted or attempt.get("hint"):
        step, result = 0, "reset"
    elif confidence is not None and confidence <= 2:
        step, result = review["step"], "repeat"
    else:
        step, result = min(review["step"] + 1, KEPT), "pass"
    due_date = (today + timedelta(days=interval(step))).isoformat()
    return {"step": step, "due_date": due_date, "last_result": result}
