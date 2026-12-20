"""V7-P1: the practice timer. Code only."""

from datetime import date

import pytest

from waypoint.prep import stats, timer

MIN = 60000
T0 = 1_780_000_000_000


def test_start_then_double_start_is_refused(conn):
    assert timer.start(conn, T0) == {"running": True, "started_ms": T0}
    with pytest.raises(timer.TimerError):
        timer.start(conn, T0 + 1)


def test_stop_saves_rounded_minutes(conn):
    timer.start(conn, T0)
    s = timer.stop(conn, T0 + 25 * MIN + 40000)
    assert s["minutes"] == 26
    assert timer.state(conn) == {"running": False, "started_ms": None}
    timer.start(conn, T0)
    assert timer.stop(conn, T0 + 2 * MIN + 30000)["minutes"] == 3  # half up, not to even
    with pytest.raises(timer.TimerError):
        timer.stop(conn, T0 + 3 * MIN)


def test_under_a_minute_saves_nothing(conn):
    timer.start(conn, T0)
    assert timer.stop(conn, T0 + 29000) is None
    assert conn.execute("SELECT COUNT(*) FROM prep_sessions").fetchone()[0] == 0


def test_forgotten_timer_is_capped(conn):
    timer.start(conn, T0)
    assert timer.stop(conn, T0 + 20 * 60 * MIN)["minutes"] == 240


def test_stop_without_start_is_refused(conn):
    with pytest.raises(timer.TimerError):
        timer.stop(conn, T0)


def test_week_total_includes_a_stopped_session(conn):
    now = int(__import__("time").time() * 1000)
    timer.start(conn, now - 30 * MIN)
    timer.stop(conn, now)
    assert stats.week_minutes(conn, date.today())["minutes"] >= 30


def test_routes(client):
    assert client.get("/api/prep").json()["timer"] == {"running": False, "started_ms": None, "closed": None}
    assert client.post("/api/prep/timer/stop").status_code == 409
    assert client.post("/api/prep/timer/start").status_code == 200
    assert client.post("/api/prep/timer/start").status_code == 409
    assert client.get("/api/prep").json()["timer"]["running"] is True
    assert client.post("/api/prep/timer/stop").json() == {"session": None}
