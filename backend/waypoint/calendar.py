"""B1: calendars and events in SQLite, and free time computed in code.

Each sync refetches every calendar shown in Google Calendar (`selected`) over a fixed window, from Monday
of last week to five weeks after this Monday, with recurring events expanded (`singleEvents`). Google
refuses a sync token together with a time range, and without a range recurring events expand without
bound, so the window is replaced whole in one transaction. Times are the Mac's local time zone.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import sqlite3
from datetime import date, datetime, time, timedelta, tzinfo
from urllib.parse import quote

from fastapi import APIRouter, Request

from waypoint.deps import Conn
from waypoint.google_api import GoogleApi
from waypoint.google_auth import ACCOUNT

DAY_START, DAY_END = 8, 22
MIN_FREE_MS = 30 * 60 * 1000
BACK_DAYS, AHEAD_DAYS = 7, 35


def local_at(day: date, hour: int = 0, tz: tzinfo | None = None, minute: int = 0) -> datetime:
    """That wall-clock time on that day, aware: in tz, or in the Mac's zone (DST-correct) when tz is None."""
    if tz is not None:
        return datetime.combine(day, time(hour, minute), tzinfo=tz)
    return datetime.combine(day, time(hour, minute)).astimezone()


def _ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def _dt(ms: int, tz: tzinfo | None = None) -> datetime:
    return (
        datetime.fromtimestamp(ms / 1000, tz)
        if tz is not None
        else datetime.fromtimestamp(ms / 1000).astimezone()
    )


def monday_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def window(today: date) -> tuple[date, date]:
    monday = monday_of(today)
    return monday - timedelta(days=BACK_DAYS), monday + timedelta(days=AHEAD_DAYS)


def _paged(api: GoogleApi, path: str, params: dict) -> list[dict]:
    items, page = [], None
    while True:
        body = api.get(path, {**params, "pageToken": page} if page else params)
        items.extend(body.get("items") or [])
        page = body.get("nextPageToken")
        if not page:
            return items


def _when(t: dict, tz: tzinfo | None) -> tuple[str, int, bool]:
    if t.get("dateTime"):
        return t["dateTime"], _ms(datetime.fromisoformat(t["dateTime"])), False
    d = date.fromisoformat(t["date"])
    return t["date"], _ms(local_at(d, 0, tz)), True


def _event_row(calendar_id: str, e: dict, tz: tzinfo | None) -> dict:
    start, start_ms, all_day = _when(e["start"], tz)
    end, end_ms, _ = _when(e["end"], tz)
    me = [a for a in e.get("attendees") or [] if a.get("self")]
    return {
        "calendar_id": calendar_id,
        "id": e["id"],
        "summary": e.get("summary") or "Busy",
        "location": e.get("location") or "",
        "start": start,
        "end": end,
        "start_ms": start_ms,
        "end_ms": end_ms,
        "all_day": int(all_day),
        "status": e.get("status") or "confirmed",
        "transparent": int(e.get("transparency") == "transparent"),
        "declined": int(any(a.get("responseStatus") == "declined" for a in me)),
        "html_link": e.get("htmlLink"),
    }


def sync_calendar(
    conn: sqlite3.Connection, api: GoogleApi, today: date, tz: tzinfo | None = None
) -> tuple[int, int]:
    """Replaces calendars and the window's events; returns (calendars synced, events). Raises GoogleError,
    changing nothing."""
    cals = _paged(api, "calendar/v3/users/me/calendarList", {})
    lo, hi = window(today)
    params = {
        "singleEvents": "true",
        "showDeleted": "false",
        "timeMin": local_at(lo, 0, tz).isoformat(),
        "timeMax": local_at(hi, 0, tz).isoformat(),
        "maxResults": 2500,
    }
    shown = [c for c in cals if c.get("selected")]
    rows = [
        _event_row(c["id"], e, tz)
        for c in shown
        for e in _paged(api, f"calendar/v3/calendars/{quote(c['id'], safe='')}/events", params)
    ]
    with conn:
        conn.execute("DELETE FROM calendars")
        conn.executemany(
            "INSERT INTO calendars (id, summary, color, is_primary, selected) VALUES (?, ?, ?, ?, ?)",
            [
                (
                    c["id"],
                    c.get("summaryOverride") or c.get("summary") or "",
                    c.get("backgroundColor"),
                    int(bool(c.get("primary"))),
                    int(bool(c.get("selected"))),
                )
                for c in cals
            ],
        )
        conn.execute("DELETE FROM events")
        conn.executemany(
            "INSERT OR REPLACE INTO events (calendar_id, id, summary, location, start, end, start_ms, end_ms,"
            " all_day, status, transparent, declined, html_link) VALUES (:calendar_id, :id, :summary,"
            " :location, :start, :end, :start_ms, :end_ms, :all_day, :status, :transparent, :declined,"
            " :html_link)",
            rows,
        )
    return len(shown), len(rows)


def is_busy(e: dict) -> bool:
    """Counts against free time: not all-day, not cancelled, not marked free, not declined."""
    return not e["all_day"] and e["status"] != "cancelled" and not e["transparent"] and not e["declined"]


def free_blocks(events: list[dict], day: date, tz: tzinfo | None = None) -> list[tuple[datetime, datetime]]:
    """Gaps of at least 30 minutes between busy events, between 08:00 and 22:00 that day."""
    lo, hi = _ms(local_at(day, DAY_START, tz)), _ms(local_at(day, DAY_END, tz))
    busy = sorted(
        (max(e["start_ms"], lo), min(e["end_ms"], hi))
        for e in events
        if is_busy(e) and e["end_ms"] > lo and e["start_ms"] < hi
    )
    free, cursor = [], lo
    for start, end in busy:
        if start - cursor >= MIN_FREE_MS:
            free.append((cursor, start))
        cursor = max(cursor, end)
    if hi - cursor >= MIN_FREE_MS:
        free.append((cursor, hi))
    return [(_dt(a, tz), _dt(b, tz)) for a, b in free]


def _event_out(e: sqlite3.Row, cals: dict, tz: tzinfo | None) -> dict:
    cal = cals.get(e["calendar_id"])
    timed = not e["all_day"]
    return {
        "id": e["id"],
        "calendar_id": e["calendar_id"],
        "calendar": cal["summary"] if cal else "",
        "color": cal["color"] if cal else None,
        "summary": e["summary"],
        "location": e["location"],
        "start": _dt(e["start_ms"], tz).isoformat() if timed else e["start"],
        "end": _dt(e["end_ms"], tz).isoformat() if timed else e["end"],
        "all_day": bool(e["all_day"]),
        "status": e["status"],
        "transparent": bool(e["transparent"]),
        "declined": bool(e["declined"]),
    }


def calendars_by_id(conn: sqlite3.Connection) -> dict:
    return {r["id"]: r for r in conn.execute("SELECT * FROM calendars")}


def day_view(conn: sqlite3.Connection, day: date, cals: dict, tz: tzinfo | None = None) -> dict:
    """One day: its events (all-day first) and its free blocks between 08:00 and 22:00."""
    lo, hi = _ms(local_at(day, 0, tz)), _ms(local_at(day + timedelta(days=1), 0, tz))
    rows = conn.execute(
        "SELECT * FROM events WHERE start_ms < ? AND end_ms > ? ORDER BY all_day DESC, start_ms, id",
        (hi, lo),
    ).fetchall()
    return {
        "date": day.isoformat(),
        "events": [_event_out(e, cals, tz) for e in rows],
        "free": [
            {"start": a.isoformat(), "end": b.isoformat()}
            for a, b in free_blocks([dict(r) for r in rows], day, tz)
        ],
    }


def next_event(conn: sqlite3.Connection, now: datetime, cals: dict, tz: tzinfo | None = None) -> dict | None:
    """The first timed event from now that I haven't declined."""
    nxt = conn.execute(
        "SELECT * FROM events WHERE all_day = 0 AND status != 'cancelled' AND declined = 0 AND start_ms >= ?"
        " ORDER BY start_ms, id LIMIT 1",
        (_ms(now),),
    ).fetchone()
    return _event_out(nxt, cals, tz) if nxt else None


def week(
    conn: sqlite3.Connection, start: date, *, now: datetime | None = None, tz: tzinfo | None = None
) -> dict:
    """Seven days from start: each day's events and free blocks, and the next event from now."""
    cals = calendars_by_id(conn)
    return {
        "start": start.isoformat(),
        "days": [day_view(conn, start + timedelta(days=i), cals, tz) for i in range(7)],
        "next_event": next_event(conn, now or datetime.now().astimezone(), cals, tz),
    }


CALENDAR_MATCH = "https://calendar.google.com/*"


def calendar_url(email: str) -> str:
    """Google Calendar for the account, for a new tab (B4)."""
    return f"https://calendar.google.com/calendar/r?authuser={quote(email, safe='')}"


router = APIRouter(prefix="/api/calendar")


@router.get("/week")
def get_week(conn: Conn, start: date | None = None) -> dict:
    return week(conn, start or monday_of(date.today()))


@router.post("/open")
async def open_calendar(request: Request) -> dict:
    """B4: shows Google Calendar: its most recent tab, or a new one for the account (the extension's show)."""
    answer = await request.app.state.tabs.request(
        "show", match=CALENDAR_MATCH, title_hint=None, hash=None, url=calendar_url(ACCOUNT)
    )
    return {"ok": True, "created": bool(answer.get("created"))}
