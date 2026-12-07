from datetime import date, datetime, timedelta

import pytest

from waypoint.runlog import job_run, log_run, tokens_on, usage_by_day


def test_log_run_writes_a_row(conn):
    rid = log_run(conn, job="smoke", feature_id="K2", tokens_in=10, tokens_out=5, result="ok")
    row = conn.execute("SELECT * FROM runs WHERE id=?", (rid,)).fetchone()
    assert (row["job"], row["feature_id"], row["tokens_in"], row["result"]) == ("smoke", "K2", 10, "ok")
    assert row["ts"].endswith("Z")


def test_tokens_on_counts_only_that_local_day(conn):
    tz = datetime.now().astimezone().tzinfo
    morning = datetime(2026, 12, 3, 9, 0, tzinfo=tz)
    log_run(
        conn, job="a", feature_id="K6", tokens_in=100, tokens_out=20, cache_read=5, cache_write=7, now=morning
    )
    log_run(conn, job="b", feature_id="K6", tokens_in=1000, now=morning - timedelta(days=1))
    # 23:30 local is already the next day in UTC west of Greenwich; it still counts locally.
    log_run(conn, job="c", feature_id="K6", tokens_in=1, now=datetime(2026, 12, 3, 23, 30, tzinfo=tz))
    log_run(conn, job="d", feature_id="K6", tokens_in=10_000, now=datetime(2026, 12, 4, 0, 30, tzinfo=tz))
    assert tokens_on(conn, date(2026, 12, 3)) == 133


def test_job_run_logs_success_with_duration(conn):
    with job_run(conn, "sync", "O1") as rec:
        rec.result = "3 events"
    row = conn.execute("SELECT * FROM runs ORDER BY id DESC LIMIT 1").fetchone()
    assert row["result"] == "3 events" and row["error"] is None and row["duration_ms"] >= 0


def test_job_run_logs_error_and_reraises(conn):
    with pytest.raises(RuntimeError):
        with job_run(conn, "sync", "O1"):
            raise RuntimeError("boom")
    row = conn.execute("SELECT * FROM runs ORDER BY id DESC LIMIT 1").fetchone()
    assert row["error"] == "RuntimeError: boom"


def test_long_result_is_truncated(conn):
    rid = log_run(conn, job="x", feature_id="K2", result="a" * 5000)
    assert len(conn.execute("SELECT result FROM runs WHERE id=?", (rid,)).fetchone()[0]) == 2000


def test_attempt_columns_and_api_spend(conn):
    from waypoint.runlog import api_spend_on

    tz = datetime.now().astimezone().tzinfo
    noon = datetime(2026, 12, 3, 12, 0, tzinfo=tz)
    rid = log_run(
        conn,
        job="triage",
        feature_id="C1",
        backend="claude",
        error="limit",
        error_kind="limit",
        cooldown_until_ms=1_765_000_000_000,
        call_id="c1",
        now=noon,
    )
    cols = "SELECT error_kind, cooldown_until_ms, call_id FROM runs WHERE id=?"
    row = conn.execute(cols, (rid,)).fetchone()
    assert tuple(row) == ("limit", 1_765_000_000_000, "c1")
    log_run(conn, job="triage", feature_id="C1", backend="anthropic", est_cost_usd=0.002, now=noon)
    log_run(conn, job="triage", feature_id="C1", backend="anthropic", est_cost_usd=0.003, now=noon)
    log_run(conn, job="triage", feature_id="C1", backend="claude", est_cost_usd=0.5, now=noon)
    yesterday = noon - timedelta(days=1)
    log_run(conn, job="t", feature_id="C1", backend="anthropic", est_cost_usd=1.0, now=yesterday)
    assert api_spend_on(conn, date(2026, 12, 3)) == pytest.approx(0.005)
    assert api_spend_on(conn, date(2026, 12, 4)) == 0


def test_usage_groups_by_local_day_and_job(conn):
    tz = datetime.now().astimezone().tzinfo
    d1, d2 = date(2026, 12, 5), date(2026, 12, 6)
    at = lambda d, h: datetime(d.year, d.month, d.day, h, 0, tzinfo=tz)  # noqa: E731
    log_run(conn, job="triage", feature_id="C1", tokens_in=1000, tokens_out=200, now=at(d1, 9))
    log_run(conn, job="triage", feature_id="C1", tokens_in=500, now=at(d2, 9))
    log_run(
        conn,
        job="draft_reply",
        feature_id="C3",
        tokens_in=300,
        backend="anthropic",
        est_cost_usd=0.012,
        now=at(d2, 23),
    )
    log_run(conn, job="sync_gmail", feature_id="O1", result="3 threads changed", now=at(d2, 10))
    assert usage_by_day(conn, [d1, d2, date(2026, 12, 7)]) == [
        {"date": "2026-12-05", "tokens": 1200, "api_usd": 0.0, "jobs": {"triage": 1200}},
        {"date": "2026-12-06", "tokens": 800, "api_usd": 0.012, "jobs": {"triage": 500, "draft_reply": 300}},
        {"date": "2026-12-07", "tokens": 0, "api_usd": 0.0, "jobs": {}},
    ]
