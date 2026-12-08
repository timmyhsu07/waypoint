from datetime import date, datetime
from zoneinfo import ZoneInfo

from google_fixtures import FakeApi, calendar_item, event

from waypoint.calendar import sync_calendar, week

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
    assert set(first) == {"date", "events"}  # no free time (B1, cut 2026-12-07)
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
            "url": "https://calendar.google.com/calendar/r?authuser=me%40example.com",
        }
        ws.send_json({"type": "result", "id": msg["id"], "ok": True, "created": False})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()) == (200, {"ok": True, "created": False})
    r = client.post("/api/calendar/open")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")


def test_week_endpoint_takes_up_to_42_days(client):
    body = client.get("/api/calendar/week", params={"start": "2026-11-30", "days": 42}).json()
    assert [d["date"] for d in body["days"]][::41] == ["2026-11-30", "2027-01-10"]
    assert len(client.get("/api/calendar/week", params={"start": "2026-11-30"}).json()["days"]) == 7
    for bad in (0, 43):
        r = client.get("/api/calendar/week", params={"start": "2026-11-30", "days": bad})
        assert r.status_code == 422


def test_done_flag_survives_a_sync_and_unknown_is_404(client, settings):
    from waypoint.db import connect

    today = date.today()
    monday = date.fromordinal(today.toordinal() - today.weekday())
    start = datetime.fromisoformat(f"{monday.isoformat()}T10:00:00").astimezone().isoformat()
    end = datetime.fromisoformat(f"{monday.isoformat()}T11:00:00").astimezone().isoformat()
    c = connect(settings.db_path)
    try:
        sync_calendar(c, FakeApi(routes([event("e1", start, end)])), today)
        body = {"calendar_id": "me@example.com", "event_id": "e1", "done": True}
        assert client.put("/api/calendar/done", json=body).status_code == 200
        sync_calendar(c, FakeApi(routes([event("e1", start, end)])), today)
    finally:
        c.close()
    week_ = client.get("/api/calendar/week", params={"start": monday.isoformat()}).json()
    flags = [e["done"] for d in week_["days"] for e in d["events"]]
    assert flags == [True]
    body["done"] = False
    client.put("/api/calendar/done", json=body)
    week_ = client.get("/api/calendar/week", params={"start": monday.isoformat()}).json()
    assert [e["done"] for d in week_["days"] for e in d["events"]] == [False]
    body["event_id"] = "nope"
    assert client.put("/api/calendar/done", json=body).status_code == 404
