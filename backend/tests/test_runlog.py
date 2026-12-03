from datetime import date, datetime, timedelta

import pytest

from waypoint.runlog import job_run, log_run, tokens_on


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
