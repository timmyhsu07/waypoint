"""C1, O2, O3: inbox triage. Each inbox thread gets Needs reply, FYI or Ignore for its newest message, from
rules first and then from one batched model call, so each message is triaged once. Labels live only in SQLite;
nothing is written to Gmail. Nothing here logs a subject, sender, snippet or body.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

TRIAGE_DAYS = 7
DAY_MS = 86_400_000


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
