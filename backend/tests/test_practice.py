"""F1: /api/practice and the 4 h cap. Code only."""

import pytest

from waypoint import practice
from waypoint.prep import timer

MIN = 60000
H = 60 * MIN
T0 = 1_780_000_000_000


def count(conn, table):
    return conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


def test_round_trip_and_conflicts(client):
    assert client.post("/api/practice/stop").status_code == 409
    b = client.post("/api/practice/start").json()
    assert b["running"] and b["cap_minutes"] == 240
    assert client.post("/api/practice/start").status_code == 409
    r = client.post("/api/practice/stop").json()
    assert r["running"] is False and "week" in r and "session" in r


def test_old_routes_share_state(client):
    assert client.post("/api/prep/timer/start").status_code == 200
    assert client.get("/api/practice").json()["running"] is True
    assert client.post("/api/practice/stop").status_code == 200
    assert client.post("/api/prep/timer/stop").status_code == 409


def test_five_hours_stops_at_240_with_one_log_row(conn):
    timer.start(conn, T0)
    s = timer.stop(conn, T0 + 5 * H)
    assert s == {"start_ms": T0, "end_ms": T0 + 4 * H, "minutes": 240}
    rows = conn.execute("SELECT feature_id, result FROM runs WHERE job = 'practice_timer'").fetchall()
    assert [(r[0], r[1]) for r in rows] == [("SP-T3", "closed at 4 h")]


def test_view_writes_nothing(conn):
    timer.start(conn, T0)
    v = timer.view(conn, T0 + 5 * H)
    assert v["running"] is False and v["closed"]["minutes"] == 240
    assert count(conn, "prep_sessions") == 0
    assert timer.started_ms(conn) == T0
    assert practice.body(conn, T0 + 5 * H, 0, T0 + 10 * H)["sessions"][-1]["closed"] is True


def test_close_overdue_writes_once(conn):
    timer.start(conn, T0)
    assert timer.close_overdue(conn, T0 + 3 * H) is None
    assert timer.close_overdue(conn, T0 + 5 * H)["minutes"] == 240
    assert timer.close_overdue(conn, T0 + 5 * H) is None
    assert count(conn, "prep_sessions") == 1 and count(conn, "runs") == 1


def test_start_closes_a_forgotten_run(conn):
    timer.start(conn, T0)
    timer.start(conn, T0 + 6 * H)
    assert count(conn, "prep_sessions") == 1
    assert timer.started_ms(conn) == T0 + 6 * H
    with pytest.raises(timer.TimerError):
        timer.start(conn, T0 + 6 * H + 1)


def test_range_filter(conn):
    for start in (T0, T0 + 10 * H):
        timer.start(conn, start)
        timer.stop(conn, start + 30 * MIN)
    b = practice.body(conn, T0 + 20 * H, T0 + H, T0 + 11 * H)
    assert [s["start_ms"] for s in b["sessions"]] == [T0 + 10 * H]
    both = practice.body(conn, T0 + 20 * H, T0, T0 + 11 * H)
    assert [s["start_ms"] for s in both["sessions"]] == [T0, T0 + 10 * H]
