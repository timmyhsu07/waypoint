from datetime import UTC, datetime, timedelta

from waypoint.runlog import log_run


def _runs(conn, n):
    t0 = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
    for i in range(n):
        log_run(conn, job=f"job{i}", feature_id="K2", result=f"r{i}", now=t0 + timedelta(minutes=i))


def test_runs_newest_first_and_capped(client, settings):
    from waypoint.db import connect

    conn = connect(settings.db_path)
    try:
        _runs(conn, 8)
        log_run(
            conn, job="triage", feature_id="C1", error="Claude Pro at its limit", call_id="c1", tokens_in=9
        )
    finally:
        conn.close()
    r = client.get("/api/runs?limit=6")
    assert r.status_code == 200
    runs = r.json()["runs"]
    assert [x["job"] for x in runs] == ["triage", "job7", "job6", "job5", "job4", "job3"]
    assert runs[0]["ok"] is False and runs[0]["error"] == "Claude Pro at its limit" and runs[0]["tokens"] == 9
    assert runs[1]["ok"] is True and runs[1]["result"] == "r7"
    assert set(runs[0]) == {"ts", "job", "feature_id", "model", "tokens", "result", "error", "ok"}


def test_runs_limit_is_bounded(client):
    assert client.get("/api/runs?limit=0").status_code == 422
    assert client.get("/api/runs?limit=21").status_code == 422
    assert client.get("/api/runs").json() == {"runs": []}
