from datetime import date, datetime
from zoneinfo import ZoneInfo

import pytest
from google_fixtures import FakeApi, calendar_item, event

from waypoint.calendar import free_blocks, sync_calendar, week

NY = ZoneInfo("America/New_York")
DAY = date(2026, 12, 7)  # a Monday
LIST = "calendar/v3/users/me/calendarList"


def events_path(cid: str) -> str:
    from urllib.parse import quote

    return f"calendar/v3/calendars/{quote(cid, safe='')}/events"


def at(h: int, m: int = 0, day: date = DAY) -> datetime:
    return datetime(day.year, day.month, day.day, h, m, tzinfo=NY)


def ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def ev(start: datetime, end: datetime, **kw) -> dict:
    return {
        "start_ms": ms(start),
        "end_ms": ms(end),
        "all_day": 0,
        "status": "confirmed",
        "transparent": 0,
        "declined": 0,
        **kw,
    }


def routes(primary_events: list, work_events: list | None = None) -> dict:
    return {
        LIST: {
            "items": [
                calendar_item("me@example.com", "Me", primary=True),
                calendar_item("work@group.calendar.google.com", "Work"),
                calendar_item("en.usa#holiday@group.v.calendar.google.com", "Holidays", selected=False),
            ]
        },
        events_path("me@example.com"): {"items": primary_events},
        events_path("work@group.calendar.google.com"): {"items": work_events or []},
    }


def stored(conn):
    return {r["id"]: dict(r) for r in conn.execute("SELECT * FROM events")}


def test_calendar_window_replaces_events(conn):
    api = FakeApi(
        routes(
            [
                event("e1", "2026-12-07T10:00:00-05:00", "2026-12-07T11:00:00-05:00"),
                event("e2", "2026-12-08", "2026-12-09", summary="Holiday trip"),
            ],
            [event("w1", "2026-12-09T13:00:00-05:00", "2026-12-09T14:00:00-05:00")],
        )
    )
    assert sync_calendar(conn, api, date(2026, 12, 5), tz=NY) == (2, 3)
    params = dict(api.calls)[events_path("me@example.com")]
    # Monday of last week to five weeks after this Monday (2026-12-05 is a Saturday).
    assert params["timeMin"] == "2026-11-23T00:00:00-05:00"
    assert params["timeMax"] == "2027-01-04T00:00:00-05:00"
    assert params["singleEvents"] == "true"
    got = stored(conn)
    assert got["e1"]["start_ms"] == ms(at(10)) and got["e1"]["all_day"] == 0
    assert got["e2"]["all_day"] == 1 and got["e2"]["start_ms"] == ms(at(0, day=date(2026, 12, 8)))
    api = FakeApi(routes([event("e3", "2026-12-07T15:00:00-05:00", "2026-12-07T16:00:00-05:00")]))
    assert sync_calendar(conn, api, date(2026, 12, 5), tz=NY) == (2, 1)
    assert set(stored(conn)) == {"e3"}


def test_unselected_calendars_are_skipped(conn):
    api = FakeApi(routes([]))
    sync_calendar(conn, api, date(2026, 12, 5), tz=NY)
    assert events_path("en.usa#holiday@group.v.calendar.google.com") not in api.paths()
    cals = {r["summary"]: (r["selected"], r["is_primary"]) for r in conn.execute("SELECT * FROM calendars")}
    assert cals == {"Me": (1, 1), "Work": (1, 0), "Holidays": (0, 0)}


def test_declined_and_transparent_are_stored_as_such(conn):
    api = FakeApi(
        routes(
            [
                event(
                    "d",
                    "2026-12-07T10:00:00-05:00",
                    "2026-12-07T11:00:00-05:00",
                    attendees=[{"email": "me@example.com", "self": True, "responseStatus": "declined"}],
                ),
                event(
                    "t", "2026-12-07T12:00:00-05:00", "2026-12-07T13:00:00-05:00", transparency="transparent"
                ),
            ]
        )
    )
    sync_calendar(conn, api, date(2026, 12, 5), tz=NY)
    got = stored(conn)
    assert (got["d"]["declined"], got["t"]["transparent"]) == (1, 1)


FULL_DAY = [(at(8), at(22))]


@pytest.mark.parametrize(
    "events, free",
    [
        pytest.param([], FULL_DAY, id="empty day"),
        pytest.param([ev(at(0), at(0, day=date(2026, 12, 8)), all_day=1)], FULL_DAY, id="all-day ignored"),
        pytest.param([ev(at(10), at(11), transparent=1)], FULL_DAY, id="transparent ignored"),
        pytest.param([ev(at(10), at(11), declined=1)], FULL_DAY, id="declined ignored"),
        pytest.param([ev(at(10), at(11), status="cancelled")], FULL_DAY, id="cancelled ignored"),
        pytest.param(
            [ev(at(10), at(11)), ev(at(10, 30), at(12))],
            [(at(8), at(10)), (at(12), at(22))],
            id="overlap merged",
        ),
        pytest.param([ev(at(7), at(9))], [(at(9), at(22))], id="before 08:00 clipped"),
        pytest.param(
            [ev(at(23, day=date(2026, 12, 6)), at(8, 45)), ev(at(21), at(1, day=date(2026, 12, 8)))],
            [(at(8, 45), at(21))],
            id="past midnight clipped",
        ),
        pytest.param(
            [ev(at(8, 20), at(12)), ev(at(12, 10), at(21, 40))], [], id="blocks under 30 min dropped"
        ),
    ],
)
def test_free_blocks(events, free):
    assert free_blocks(events, DAY, NY) == free


def test_week_endpoint_shape(client, settings):
    from waypoint.db import connect

    today = date.today()
    monday = date.fromordinal(today.toordinal() - today.weekday())
    start = f"{monday.isoformat()}T10:00:00"
    local = datetime.fromisoformat(start).astimezone().isoformat()
    end = datetime.fromisoformat(f"{monday.isoformat()}T11:00:00").astimezone().isoformat()
    c = connect(settings.db_path)
    try:
        sync_calendar(c, FakeApi(routes([event("e1", local, end)])), today)
    finally:
        c.close()
    body = client.get("/api/calendar/week", params={"start": monday.isoformat()}).json()
    assert [d["date"] for d in body["days"]][0] == monday.isoformat()
    assert len(body["days"]) == 7
    first = body["days"][0]
    assert set(first) == {"date", "events", "free"}
    assert [e["id"] for e in first["events"]] == ["e1"]
    assert set(first["events"][0]) >= {
        "id",
        "calendar",
        "color",
        "summary",
        "location",
        "start",
        "end",
        "all_day",
        "declined",
        "transparent",
        "status",
    }
    assert {"start", "end"} == set(first["free"][0])
    assert "next_event" in body
    assert client.get("/api/calendar/week", params={"start": "not-a-date"}).status_code == 422


def test_next_event_skips_declined_and_all_day(conn):
    api = FakeApi(
        routes(
            [
                event("past", "2026-12-07T09:00:00-05:00", "2026-12-07T09:30:00-05:00"),
                event("allday", "2026-12-07", "2026-12-08"),
                event(
                    "no",
                    "2026-12-07T13:00:00-05:00",
                    "2026-12-07T14:00:00-05:00",
                    attendees=[{"self": True, "responseStatus": "declined"}],
                ),
                event("next", "2026-12-07T15:00:00-05:00", "2026-12-07T16:00:00-05:00", summary="Lab sync"),
            ]
        )
    )
    sync_calendar(conn, api, DAY, tz=NY)
    body = week(conn, DAY, now=at(12), tz=NY)
    assert body["next_event"]["id"] == "next"
    assert body["next_event"]["start"] == at(15).isoformat()


def test_calendar_open_relays_a_show_command(client, settings):
    from tab_fixtures import post_in_thread, sock

    with sock(client, settings) as ws:
        t, out = post_in_thread(client, "/api/calendar/open")
        msg = ws.receive_json()
        assert {k: v for k, v in msg.items() if k != "id"} == {
            "type": "show",
            "match": "https://calendar.google.com/*",
            "title_hint": None,
            "hash": None,
            "url": "https://calendar.google.com/calendar/r?authuser=timmyhsu07%40gmail.com",
        }
        ws.send_json({"type": "result", "id": msg["id"], "ok": True, "created": False})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()) == (200, {"ok": True, "created": False})
    r = client.post("/api/calendar/open")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")
