"""B1: calendars and events in SQLite.

Each sync refetches every calendar shown in Google Calendar (`selected`) over a fixed window, from Monday
of last week to five weeks after this Monday, with recurring events expanded (`singleEvents`). Google
refuses a sync token together with a time range, and without a range recurring events expand without
bound, so the window is replaced whole in one transaction. Times are the Mac's local time zone.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import re
import sqlite3
import time as clock
from datetime import date, datetime, time, timedelta, tzinfo
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, StrictBool

from waypoint.deps import Conn
from waypoint.google_api import GoogleApi
from waypoint.google_auth import NOT_CONNECTED

BACK_DAYS, AHEAD_DAYS = 7, 35

# C2: what I removed from Waypoint, one event or its whole series, is left out of every read of `events`.
NOT_HIDDEN = (
    "NOT EXISTS (SELECT 1 FROM event_hidden h WHERE h.calendar_id = events.calendar_id"
    " AND (h.event_id = events.id OR h.series = events.series))"
)
# Google splits a series when "this and following" is edited; the later part's ID ends like this.
_SPLIT = re.compile(r"_R\d{8}(T\d{6}Z?)?$")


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
        "series": _SPLIT.sub("", e["recurringEventId"]) if e.get("recurringEventId") else None,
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
            " all_day, status, transparent, declined, html_link, series) VALUES (:calendar_id, :id, :summary,"
            " :location, :start, :end, :start_ms, :end_ms, :all_day, :status, :transparent, :declined,"
            " :html_link, :series)",
            rows,
        )
    return len(shown), len(rows)


def _event_out(e: sqlite3.Row, cals: dict, tz: tzinfo | None, done: bool = False) -> dict:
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
        "done": done,
        "repeats": e["series"] is not None,
    }


def _done_keys(conn: sqlite3.Connection) -> set[tuple[str, str]]:
    return {(r[0], r[1]) for r in conn.execute("SELECT calendar_id, event_id FROM event_done")}


def calendars_by_id(conn: sqlite3.Connection) -> dict:
    return {r["id"]: r for r in conn.execute("SELECT * FROM calendars")}


def day_view(conn: sqlite3.Connection, day: date, cals: dict, tz: tzinfo | None = None) -> dict:
    """One day: its events, all-day first."""
    lo, hi = _ms(local_at(day, 0, tz)), _ms(local_at(day + timedelta(days=1), 0, tz))
    rows = conn.execute(
        f"SELECT * FROM events WHERE start_ms < ? AND end_ms > ? AND {NOT_HIDDEN}"
        " ORDER BY all_day DESC, start_ms, id",
        (hi, lo),
    ).fetchall()
    done = _done_keys(conn)
    return {
        "date": day.isoformat(),
        "events": [_event_out(e, cals, tz, (e["calendar_id"], e["id"]) in done) for e in rows],
    }


def next_event(conn: sqlite3.Connection, now: datetime, cals: dict, tz: tzinfo | None = None) -> dict | None:
    """The first timed event from now that I haven't declined."""
    nxt = conn.execute(
        "SELECT * FROM events WHERE all_day = 0 AND status != 'cancelled' AND declined = 0 AND start_ms >= ?"
        f" AND {NOT_HIDDEN} ORDER BY start_ms, id LIMIT 1",
        (_ms(now),),
    ).fetchone()
    if nxt is None:
        return None
    return _event_out(nxt, cals, tz, (nxt["calendar_id"], nxt["id"]) in _done_keys(conn))


def week(
    conn: sqlite3.Connection,
    start: date,
    *,
    days: int = 7,
    now: datetime | None = None,
    tz: tzinfo | None = None,
) -> dict:
    """`days` days from start (a week, or B7's month grid of up to 6 weeks): each day's events, and the next
    event from now."""
    cals = calendars_by_id(conn)
    return {
        "start": start.isoformat(),
        "days": [day_view(conn, start + timedelta(days=i), cals, tz) for i in range(days)],
        "next_event": next_event(conn, now or datetime.now().astimezone(), cals, tz),
    }


CALENDAR_MATCH = "https://calendar.google.com/*"


def calendar_url(email: str) -> str:
    """Google Calendar for the account, for a new tab (B4)."""
    return f"https://calendar.google.com/calendar/r?authuser={quote(email, safe='')}"


router = APIRouter(prefix="/api/calendar")


@router.get("/week")
def get_week(conn: Conn, start: date | None = None, days: Annotated[int, Query(ge=1, le=42)] = 7) -> dict:
    return week(conn, start or monday_of(date.today()), days=days)


class DoneBody(BaseModel):
    calendar_id: str
    event_id: str
    done: bool


@router.put("/done")
def set_done(body: DoneBody, conn: Conn) -> dict:
    """Marks an event done or not. The mark has its own table, so a sync keeps it."""
    row = conn.execute(
        "SELECT 1 FROM events WHERE calendar_id = ? AND id = ?", (body.calendar_id, body.event_id)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "No such event")
    with conn:
        if body.done:
            conn.execute(
                "INSERT INTO event_done (calendar_id, event_id, done_ms) VALUES (?, ?, ?)"
                " ON CONFLICT(calendar_id, event_id) DO UPDATE SET done_ms = excluded.done_ms",
                (body.calendar_id, body.event_id, int(clock.time() * 1000)),
            )
        else:
            conn.execute(
                "DELETE FROM event_done WHERE calendar_id = ? AND event_id = ?",
                (body.calendar_id, body.event_id),
            )
    return {"calendar_id": body.calendar_id, "event_id": body.event_id, "done": body.done}


class HideBody(BaseModel):
    calendar_id: str
    event_id: str
    every: StrictBool = False


def hidden(conn: sqlite3.Connection) -> list[dict]:
    """What I removed, newest first, to put back."""
    rows = conn.execute("SELECT * FROM event_hidden ORDER BY hidden_ms DESC, id DESC")
    return [
        {"id": r["id"], "summary": r["summary"], "start": r["start"], "every": r["series"] is not None}
        for r in rows
    ]


@router.get("/hidden")
def get_hidden(conn: Conn) -> dict:
    return {"hidden": hidden(conn)}


@router.post("/hidden", status_code=201)
def hide_event(body: HideBody, conn: Conn) -> dict:
    """C2: removes an event from Waypoint, or every one of a repeating event. Google keeps it."""
    row = conn.execute(
        "SELECT * FROM events WHERE calendar_id = ? AND id = ?", (body.calendar_id, body.event_id)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "No such event")
    if body.every and row["series"] is None:
        raise HTTPException(409, "This event does not repeat")
    event_id, series = (None, row["series"]) if body.every else (row["id"], None)
    with conn:
        conn.execute(
            "INSERT OR IGNORE INTO event_hidden (calendar_id, event_id, series, summary, start, hidden_ms)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (row["calendar_id"], event_id, series, row["summary"], row["start"], int(clock.time() * 1000)),
        )
    kept = conn.execute(
        "SELECT id FROM event_hidden WHERE calendar_id = ? AND event_id IS ? AND series IS ?",
        (row["calendar_id"], event_id, series),
    ).fetchone()
    return {"id": kept["id"]}


@router.delete("/hidden/{row_id}", status_code=204)
def put_back(row_id: int, conn: Conn) -> None:
    with conn:
        if conn.execute("DELETE FROM event_hidden WHERE id = ?", (row_id,)).rowcount == 0:
            raise HTTPException(404, "Not removed")


@router.post("/open")
async def open_calendar(request: Request) -> dict:
    """B4: shows Google Calendar: its most recent tab, or a new one for the account (the extension's show)."""
    account = request.app.state.google.account()
    if account is None:
        raise HTTPException(409, NOT_CONNECTED)
    answer = await request.app.state.tabs.request(
        "show", match=CALENDAR_MATCH, title_hint=None, hash=None, url=calendar_url(account)
    )
    return {"ok": True, "created": bool(answer.get("created"))}
