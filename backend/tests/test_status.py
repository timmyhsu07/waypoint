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


def test_status_reports_each_part(client):
    s = client.get("/api/status").json()
    stale = s["google"].pop("stale_ms")  # 15 minutes, or 26 hours once the sync is daily (Y1)
    assert stale in (15 * 60_000, 26 * 3_600_000)
    assert s["google"] == {"connected": False, "last_sync": None, "last_error": None, "syncing": False}
    assert s["windows"] == {"count": 0, "pushed_ms": None}
    assert s["extension"] == {"connected": False}
    assert set(s["model"]) == {"ok", "text"}
    assert isinstance(s["model"]["ok"], bool) and s["model"]["text"]


def test_a_window_push_sets_pushed_ms(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    w = client.get("/api/status").json()["windows"]
    assert w["count"] == 1 and isinstance(w["pushed_ms"], int)


def test_model_names_who_can_be_called_or_why_not():
    from waypoint.status import _model

    pro_out = {"text": "Claude Pro at its limit until 3:00 PM"}
    pro = {"id": "claude", "name": "Claude Pro", "connected": True, "cooldown": None}
    api = {"id": "anthropic", "name": "Anthropic API", "connected": False, "cooldown": None}
    assert _model([pro, api]) == {"ok": True, "text": "Claude Pro"}
    assert _model([{**pro, "cooldown": pro_out}, api]) == {
        "ok": False,
        "text": "Claude Pro at its limit until 3:00 PM",
    }
    assert _model([{**pro, "cooldown": pro_out}, {**api, "connected": True}]) == {
        "ok": True,
        "text": "Anthropic API",
    }
    assert _model([{**pro, "connected": False}, api]) == {"ok": False, "text": "No model"}
