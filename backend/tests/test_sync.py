import threading
import time
from datetime import date, datetime

from google.auth.exceptions import RefreshError
from google_fixtures import (
    FakeApi,
    MemoryStore,
    calendar_item,
    gmail_routes,
    make_auth,
    message,
    offline_auth,
    stored,
    thread,
)

from waypoint.db import connect
from waypoint.google_api import GoogleError, get_state, set_state
from waypoint.runlog import log_run
from waypoint.sync import DAILY_STEP_S, PAUSE_S, RETRY_S, SYNC_EVERY_S, Syncer, daily_plan, stale_ms

T1 = thread("t1", message("m1", "t1", subject="Secret subject line"))
CAL = {
    "calendar/v3/users/me/calendarList": {
        "items": [
            calendar_item("me@example.com", "Me", primary=True),
            calendar_item("work@example.com", "Work"),
        ]
    },
    "calendar/v3/calendars/me%40example.com/events": {"items": []},
    "calendar/v3/calendars/work%40example.com/events": {"items": []},
}


def in_2026() -> datetime:
    """A moment when the 3-minute sync still runs (it ends on 2027-01-01)."""
    return datetime(2026, 12, 5, 12, 0)


def connected(tmp_path):
    return make_auth(tmp_path, store=MemoryStore(stored()))


def runs(conn):
    return [dict(r) for r in conn.execute("SELECT job, feature_id, result, error FROM runs ORDER BY id")]


def wait_idle(syncer: Syncer) -> None:
    deadline = time.monotonic() + 3
    while syncer.running:
        assert time.monotonic() < deadline, "sync never finished"
        time.sleep(0.01)


def test_each_sync_is_a_run(conn, settings, tmp_path):
    api = FakeApi({**gmail_routes(T1), **CAL})
    Syncer(
        settings.db_path, connected(tmp_path), lambda creds: api, today=lambda: date(2026, 12, 5)
    ).run_once()
    assert runs(conn) == [
        {"job": "sync_gmail", "feature_id": "O1", "result": "1 thread changed", "error": None},
        {"job": "sync_calendar", "feature_id": "O1", "result": "2 calendars, 0 events", "error": None},
    ]
    dump = " ".join(str(v) for r in conn.execute("SELECT * FROM runs") for v in tuple(r))
    assert "Secret subject" not in dump
    assert get_state(conn, "last_sync") is not None
    assert get_state(conn, "last_error") is None


def test_sync_when_not_connected_says_so(client, settings):
    made = []
    client.app.state.api_factory = lambda creds: made.append(1)
    client.app.state.syncer.run_once()
    body = client.get("/api/google/status").json()
    assert body["last_error"] == "Google not connected"
    assert body["last_sync"] is None
    assert made == []
    c = connect(settings.db_path)
    try:
        assert runs(c) == []
    finally:
        c.close()


def test_a_failed_sync_says_why_and_logs_no_content(conn, settings, tmp_path):
    routes = {**gmail_routes(T1), **CAL}
    routes["gmail/v1/users/me/profile"] = GoogleError(500, "backendError")
    Syncer(settings.db_path, connected(tmp_path), lambda creds: FakeApi(routes)).run_once()
    assert get_state(conn, "last_error") == "Sync failed: backendError"
    got = runs(conn)
    assert got[0]["error"] == "GoogleError: 500 backendError"
    assert got[1]["error"] is None  # the calendar still synced


def test_network_errors_are_logged_by_name_only(conn, settings, tmp_path):
    class Boom(Exception):
        pass

    def explode(params):
        raise Boom("https://www.googleapis.com/gmail/v1/users/me/threads/t1?format=metadata")

    routes = {**gmail_routes(T1), **CAL, "gmail/v1/users/me/profile": explode}
    Syncer(settings.db_path, connected(tmp_path), lambda creds: FakeApi(routes)).run_once()
    assert runs(conn)[0]["error"] == "SyncFailed: Boom"
    assert get_state(conn, "last_error") == "Sync failed: Boom"


def test_a_refused_grant_mid_sync_disconnects(conn, settings, tmp_path):
    auth = connected(tmp_path)
    routes = {**gmail_routes(T1), **CAL}
    routes["gmail/v1/users/me/profile"] = RefreshError("invalid_grant: Token has been expired or revoked.")
    api = FakeApi(routes)
    Syncer(settings.db_path, auth, lambda creds: api).run_once()
    assert auth.status()["connected"] is False
    assert get_state(conn, "last_error") == "Google not connected"
    assert not any(p.startswith("calendar/") for p in api.paths())


def test_offline_says_google_did_not_answer(conn, settings, tmp_path):
    auth = offline_auth(tmp_path)
    Syncer(settings.db_path, auth, lambda creds: FakeApi({})).run_once()
    assert get_state(conn, "last_error") == "Sync failed: Google did not answer"
    assert auth.status()["connected"] is True


def test_if_older_than_skips_a_fresh_sync(client, settings, tmp_path):
    client.app.state.syncer._now = in_2026
    client.app.state.google = connected(tmp_path)
    client.app.state.api_factory = lambda creds: FakeApi({**gmail_routes(T1), **CAL})
    c = connect(settings.db_path)
    try:
        set_state(c, "last_sync", str(int(time.time() * 1000)))
        r = client.post("/api/google/sync", params={"if_older_than": 60})
        assert (r.status_code, r.json()) == (202, {"started": False})
        set_state(c, "last_sync", str(int(time.time() * 1000) - 61_000))
        assert client.post("/api/google/sync", params={"if_older_than": 60}).json() == {"started": True}
        wait_idle(client.app.state.syncer)
        assert client.post("/api/google/sync").json() == {"started": True}  # on demand ignores freshness
        wait_idle(client.app.state.syncer)
    finally:
        c.close()


def test_one_sync_at_a_time(settings, tmp_path, conn):
    release = threading.Event()

    def slow(creds):
        release.wait(3)
        return FakeApi({**gmail_routes(T1), **CAL})

    syncer = Syncer(settings.db_path, connected(tmp_path), slow)
    assert syncer.trigger() is True
    assert syncer.trigger() is False
    assert syncer.running is True
    release.set()
    wait_idle(syncer)
    assert len(runs(conn)) == 2


def test_sync_runs_triage_before_last_sync(conn, settings, tmp_path):
    seen = []

    def after(c):
        seen.append((get_state(c, "last_sync"), c.execute("SELECT COUNT(*) FROM mail_threads").fetchone()[0]))

    api = FakeApi({**gmail_routes(T1), **CAL})
    Syncer(settings.db_path, connected(tmp_path), lambda creds: api, after=after).run_once()
    # After the mail is stored, and before last_sync moves (the UI reloads when it does).
    assert seen == [(None, 1)]
    assert get_state(conn, "last_sync") is not None


def test_a_triage_failure_does_not_fail_the_sync(conn, settings, tmp_path):
    def after(c):
        raise RuntimeError("boom")

    api = FakeApi({**gmail_routes(T1), **CAL})
    Syncer(settings.db_path, connected(tmp_path), lambda creds: api, after=after).run_once()
    assert get_state(conn, "last_sync") is not None
    assert get_state(conn, "last_error") is None


class Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_a_pause_skips_the_timed_sync_until_it_runs_out(settings, tmp_path, conn):
    clock = Clock()
    syncer = Syncer(
        settings.db_path,
        connected(tmp_path),
        lambda c: FakeApi({**gmail_routes(T1), **CAL}),
        clock=clock,
        now=in_2026,
    )
    assert syncer.pause(True) is False
    assert syncer.paused is True
    assert syncer.tick() is False  # the 3-minute loop's step
    assert syncer.running is False and runs(conn) == []
    clock.t += PAUSE_S - 1
    assert syncer.paused is True
    clock.t += 2  # not renewed: a page that went away (a crash) can't keep the sync off
    assert syncer.paused is False
    assert syncer.tick() is True
    wait_idle(syncer)


def test_a_renewed_pause_lasts(settings, tmp_path):
    clock = Clock()
    syncer = Syncer(settings.db_path, connected(tmp_path), lambda c: FakeApi({}), clock=clock)
    syncer.pause(True)
    clock.t += PAUSE_S - 10
    syncer.pause(True)
    clock.t += 20
    assert syncer.paused is True


def test_resuming_syncs_at_once_only_when_the_last_is_over_a_minute_old(settings, tmp_path, conn):
    syncer = Syncer(
        settings.db_path, connected(tmp_path), lambda c: FakeApi({**gmail_routes(T1), **CAL}), now=in_2026
    )
    syncer.pause(True)
    set_state(conn, "last_sync", str(int(time.time() * 1000) - 30_000))
    assert syncer.pause(False) is False
    assert syncer.paused is False
    syncer.pause(True)
    set_state(conn, "last_sync", str(int(time.time() * 1000) - 61_000))
    assert syncer.pause(False) is True
    wait_idle(syncer)


def test_pause_route_and_status(client, tmp_path):
    client.app.state.google = connected(tmp_path)
    client.app.state.api_factory = lambda creds: FakeApi({**gmail_routes(T1), **CAL})
    assert client.get("/api/google/status").json()["paused"] is False
    r = client.post("/api/google/sync/pause", json={"paused": True})
    assert (r.status_code, r.json()) == (200, {"paused": True, "started": False})
    assert client.get("/api/google/status").json()["paused"] is True
    r = client.post("/api/google/sync/pause", json={"paused": False})
    assert r.json()["paused"] is False
    wait_idle(client.app.state.syncer)
    assert client.post("/api/google/sync/pause", json={"paused": "yes"}).status_code == 422
    assert client.post("/api/google/sync/pause", json={}).status_code == 422


class Wall:
    """The Mac's clock on the wall, set by the test."""

    def __init__(self, *at: int) -> None:
        self.at = datetime(*at)

    def __call__(self) -> datetime:
        return self.at


def daily_syncer(settings, tmp_path, wall, clock=None, api=None, prep=None):
    return Syncer(
        settings.db_path,
        connected(tmp_path),
        api or (lambda c: FakeApi({**gmail_routes(T1), **CAL})),
        now=wall,
        clock=clock or Clock(),
        daily=prep or (lambda c: "3 notes read"),
    )


def jobs(conn) -> list[str]:
    return [r["job"] for r in runs(conn)]


ONE_DAY = ["sync_prep", "sync_gmail", "sync_calendar"]


def test_the_three_minute_sync_runs_until_the_new_year(settings, tmp_path, conn):
    wall = Wall(2026, 12, 31, 23, 59, 30)
    s = daily_syncer(settings, tmp_path, wall)
    assert s.tick() is True
    wait_idle(s)
    assert jobs(conn) == ["sync_gmail", "sync_calendar"]
    assert s.step_s() == 30  # up to midnight, not past it
    wall.at = datetime(2026, 12, 31, 12, 0)
    assert s.step_s() == SYNC_EVERY_S


def test_from_the_new_year_it_syncs_once_as_the_day_changes(settings, tmp_path, conn):
    wall, clock = Wall(2027, 1, 1, 0, 0, 0), Clock()
    s = daily_syncer(settings, tmp_path, wall, clock)
    assert s.step_s() == DAILY_STEP_S
    assert s.tick() is True
    wait_idle(s)
    assert jobs(conn) == ONE_DAY
    for hour in (0, 9, 23):  # the rest of the day, long after any retry
        clock.t += RETRY_S + 1
        wall.at = datetime(2027, 1, 1, hour, 30)
        assert s.tick() is False
    wall.at = datetime(2027, 1, 2, 0, 0, 5)
    assert s.tick() is True
    wait_idle(s)
    assert jobs(conn) == ONE_DAY * 2


def test_a_restart_does_not_run_the_day_again(settings, tmp_path, conn):
    wall = Wall(2027, 1, 4, 0, 0, 3)
    s = daily_syncer(settings, tmp_path, wall)
    s.tick()
    wait_idle(s)
    assert daily_syncer(settings, tmp_path, wall).tick() is False
    assert jobs(conn) == ONE_DAY


def test_a_night_asleep_is_made_up_once_after_waking(settings, tmp_path, conn):
    wall, clock = Wall(2027, 1, 4, 0, 0, 3), Clock()
    s = daily_syncer(settings, tmp_path, wall, clock)
    s.tick()
    wait_idle(s)
    wall.at, clock.t = datetime(2027, 1, 7, 8, 12), clock.t + 5  # asleep for three days: one sync, not three
    assert s.tick() is True
    wait_idle(s)
    clock.t += RETRY_S + 1
    assert s.tick() is False
    assert jobs(conn) == ONE_DAY * 2


def test_a_clock_set_back_runs_nothing_twice(settings, tmp_path, conn):
    wall, clock = Wall(2027, 1, 5, 0, 1), Clock()
    s = daily_syncer(settings, tmp_path, wall, clock)
    s.tick()
    wait_idle(s)
    clock.t += RETRY_S + 1
    wall.at = datetime(2027, 1, 4, 23, 50)
    assert s.tick() is False
    wall.at = datetime(2027, 1, 5, 0, 0)
    assert s.tick() is False


def test_offline_at_midnight_is_tried_again(settings, tmp_path, conn):
    answers = [GoogleError(500, "backendError"), None]

    def api(creds):
        wrong = answers.pop(0)
        routes = {**gmail_routes(T1), **CAL}
        return FakeApi(routes | {"gmail/v1/users/me/profile": wrong} if wrong else routes)

    wall, clock = Wall(2027, 1, 4, 0, 0, 3), Clock()
    s = daily_syncer(settings, tmp_path, wall, clock, api)
    s.tick()
    wait_idle(s)
    clock.t += DAILY_STEP_S
    assert s.tick() is False  # not at every step
    clock.t += RETRY_S
    assert s.tick() is True
    wait_idle(s)
    clock.t += RETRY_S + 1
    assert s.tick() is False
    assert jobs(conn).count("sync_prep") == 1  # the part that worked is not repeated


def test_offline_at_midnight_then_asleep_syncs_at_wake(settings, tmp_path, conn):
    answers = [GoogleError(500, "backendError"), None]

    def api(creds):
        wrong = answers.pop(0)
        routes = {**gmail_routes(T1), **CAL}
        return FakeApi(routes | {"gmail/v1/users/me/profile": wrong} if wrong else routes)

    wall, clock = Wall(2027, 1, 4, 0, 0, 3), Clock()
    s = daily_syncer(settings, tmp_path, wall, clock, api)
    s.tick()
    wait_idle(s)
    # The lid was closed until 8: the same day, and the clock that counts waking time has hardly moved.
    wall.at, clock.t = datetime(2027, 1, 4, 8, 0), clock.t + 5
    assert s.tick() is True
    wait_idle(s)
    assert s.daily()["due"] is False


def test_a_failing_prep_sync_does_not_stop_google_and_names_no_note(settings, tmp_path, conn):
    def broken(c):
        raise OSError("/Users/me/Vault/Two Sum.md")

    s = daily_syncer(settings, tmp_path, Wall(2027, 1, 4, 0, 1), prep=broken)
    s.tick()
    wait_idle(s)
    assert jobs(conn) == ONE_DAY
    assert "Two Sum" not in str(runs(conn))
    assert daily_plan(conn, datetime(2027, 1, 4, 9, 0))["due"] is False


def test_from_the_new_year_showing_waypoint_starts_no_sync(settings, tmp_path, conn):
    s = daily_syncer(settings, tmp_path, Wall(2027, 1, 4, 15, 0))
    assert s.trigger(60) is False
    s.pause(True)
    assert s.pause(False) is False
    assert s.trigger() is True  # a click still does
    wait_idle(s)


def test_the_daily_sync_runs_while_minimized(settings, tmp_path, conn):
    s = daily_syncer(settings, tmp_path, Wall(2027, 1, 4, 0, 1))
    s.pause(True)
    assert s.tick() is True
    wait_idle(s)


def test_how_old_a_sync_may_be(conn):
    assert stale_ms(daily_plan(conn, datetime(2026, 12, 28, 9, 0))) == 15 * 60_000
    assert stale_ms(daily_plan(conn, datetime(2027, 1, 4, 9, 0))) == 26 * 3_600_000
    assert stale_ms({"started": True, "on": False}) is None


def test_the_daily_time_and_switch(client, conn):
    client.app.state.syncer._now = Wall(2026, 12, 28, 20, 0)
    assert client.get("/api/google/status").json()["daily"] == {
        "started": False,
        "from": "2027-01-01",
        "on": True,
        "at": "00:00",
        "due": False,
        "next": "2027-01-01T00:00:00",
    }
    r = client.put("/api/google/daily", json={"at": "07:30"})
    assert (r.status_code, r.json()["at"], r.json()["next"]) == (200, "07:30", "2027-01-01T07:30:00")
    for bad in ("7:30", "24:00", "12:60", "noon", ""):
        assert client.put("/api/google/daily", json={"at": bad}).status_code == 422
    assert daily_plan(conn, datetime(2027, 1, 4, 7, 29))["due"] is False
    assert daily_plan(conn, datetime(2027, 1, 4, 7, 30))["due"] is True
    assert client.put("/api/google/daily", json={"on": False}).json()["next"] is None
    assert daily_plan(conn, datetime(2027, 1, 4, 7, 30))["due"] is False


def test_one_service_syncs_alone(conn, settings, tmp_path):
    syncer = Syncer(
        settings.db_path,
        connected(tmp_path),
        lambda creds: FakeApi({**gmail_routes(T1), **CAL}),
        now=in_2026,
    )
    assert syncer.trigger(only="calendar") is True
    assert syncer.part == "calendar"
    wait_idle(syncer)
    assert jobs(conn) == ["sync_calendar"]
    assert get_state(conn, "last_sync") is None  # that says when both were synced
    log_run(conn, job="sync_gmail", feature_id="O1", error="GoogleError: Google is busy")
    syncer.run_once("calendar")
    assert get_state(conn, "last_error") == "Sync failed: Google is busy"  # the other one still waits
    syncer.run_once()
    assert get_state(conn, "last_error") is None and get_state(conn, "last_sync") is not None
