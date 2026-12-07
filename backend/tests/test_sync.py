import threading
import time
from datetime import date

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
from waypoint.sync import PAUSE_S, Syncer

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
        {"job": "sync_gmail", "feature_id": "O1", "result": "1 threads changed", "error": None},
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
        settings.db_path, connected(tmp_path), lambda c: FakeApi({**gmail_routes(T1), **CAL}), clock=clock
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
    syncer = Syncer(settings.db_path, connected(tmp_path), lambda c: FakeApi({**gmail_routes(T1), **CAL}))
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
