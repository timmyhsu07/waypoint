"""N4 (0.19): the due dates written in Notes, for Today and the Calendar.

A line whose parts are split by `->` and one of them, but the first, is a month and a day ("Algorithms -> DP
review -> December 15") is due that day. The pages are read from their files, each once per change, so a page
edited outside Waypoint counts too. `frontend/src/gallery/kit/dues.ts` reads the page being typed the same
way; both are tested on `dues.cases.json`. The lines are personal: nothing here logs them.
"""

import re
from datetime import date, timedelta
from pathlib import Path

from fastapi import APIRouter, Request

from waypoint.notes import BadPath, Notes, _today
from waypoint.todo_pages import END, START

LATE_DAYS = 45  # a date without a year this far back is late; further back it is next year's
ROWS = 100
MONTHS = ("january february march april may june july august september october november december").split()
DATE = re.compile(r"\s*([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?\s*", re.I | re.A)
DONE = re.compile(r"- \[x\]", re.I)
OPEN = re.compile(r"^- \[ \] ?")
HOLDER = re.compile(r"\[[^\]]+\]")


def date_of(text: str, today: date) -> date | None:
    """December 15, Dec 15 or Dec. 15th; without a year the nearest one, still to come or just late."""
    if not (m := DATE.fullmatch(text)):
        return None
    word = m[1].lower()
    month = next((i for i, x in enumerate(MONTHS, 1) if x.startswith(word)), 9 if word == "sept" else 0)
    if not month:
        return None
    for year in (today.year - 1, today.year, today.year + 1):
        try:
            at = date(year, month, int(m[2]))
        except ValueError:  # February 29 of most years, or no such day
            continue
        if at >= today - timedelta(days=LATE_DAYS):
            return at
    return None


def lines_due(text: str, today: date) -> list[dict]:
    """The lines with a date, in the page's order; not one that is done, or still holds a [placeholder]."""
    out, mine = [], True
    for n, line in enumerate(text.split("\n")):
        if START in line or END in line:  # Waypoint's own to do list: those show as to dos already
            mine = END in line
            continue
        parts = [p.strip() for p in line.split("->")]
        dates = ((i, d) for i, p in enumerate(parts) if i and (d := date_of(p, today)))
        at, when = next(dates, (0, None))
        if not mine or when is None or DONE.match(parts[0]):
            continue
        first = OPEN.sub("", parts[0])
        if HOLDER.search(" ".join([first, *parts[1:at]])):
            continue
        what = ", ".join(p for i, p in enumerate(parts) if i not in (0, at) and p) or first
        out.append({"line": n, "what": what, "from": first, "when": parts[at], "date": when})
    return out


# The pages' texts are read again only when a file changed: by path, its time and size.
_seen: dict[Path, tuple[tuple[int, int], str]] = {}


def dues(notes: Notes, today: date) -> list[dict]:
    """Every page's, soonest first."""
    out = []
    for p in notes.list():
        key, mark = notes.root / p["path"], (p["mtime_ms"], p["bytes"])
        if (hit := _seen.get(key)) is None or hit[0] != mark:
            try:
                text = notes.read(p["path"])["text"]
            except (BadPath, OSError):  # gone since the list was made
                continue
            # Only the lines that can hold one, so the pages themselves are not kept in memory.
            kept = (x if any(k in x for k in ("->", START, END)) else "" for x in text.split("\n"))
            hit = _seen[key] = (mark, "\n".join(kept))
        out += [{"path": p["path"], **d} for d in lines_due(hit[1], today)]
    return sorted(out, key=lambda d: (d["date"], d["path"], d["line"]))[:ROWS]


router = APIRouter(prefix="/api/notes")


@router.get("/dues")
def get_dues(request: Request) -> dict:
    return {"dues": dues(request.app.state.notes, _today())}
