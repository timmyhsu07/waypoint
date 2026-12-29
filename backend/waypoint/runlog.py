"""K2 run log: one row per model call or scheduled job, with tokens, cost, time and outcome."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from time import monotonic

MAX_TEXT = 2000
TS_FORMAT = "%Y-%m-%dT%H:%M:%SZ"


def _utc_ts(moment: datetime) -> str:
    # A naive datetime is taken as local time, as datetime.astimezone() does.
    return moment.astimezone(UTC).strftime(TS_FORMAT)


def _clip(text: str | None) -> str | None:
    return None if text is None else text[:MAX_TEXT]


def log_run(
    conn: sqlite3.Connection,
    *,
    job: str,
    feature_id: str,
    backend: str | None = None,
    model: str | None = None,
    tokens_in: int = 0,
    tokens_out: int = 0,
    cache_read: int = 0,
    cache_write: int = 0,
    est_cost_usd: float = 0.0,
    duration_ms: int | None = None,
    result: str | None = None,
    error: str | None = None,
    now: datetime | None = None,
    error_kind: str | None = None,
    cooldown_until_ms: int | None = None,
    call_id: str | None = None,
) -> int:
    ts = _utc_ts(now or datetime.now(UTC))
    cur = conn.execute(
        """INSERT INTO runs (ts, job, feature_id, backend, model, tokens_in, tokens_out, cache_read,
                             cache_write, est_cost_usd, duration_ms, result, error, error_kind,
                             cooldown_until_ms, call_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            ts,
            job,
            feature_id,
            backend,
            model,
            tokens_in,
            tokens_out,
            cache_read,
            cache_write,
            est_cost_usd,
            duration_ms,
            _clip(result),
            _clip(error),
            error_kind,
            cooldown_until_ms,
            call_id,
        ),
    )
    conn.commit()
    return cur.lastrowid


def _day_bounds(day: date) -> tuple[str, str]:
    start = datetime.combine(day, time.min)
    return _utc_ts(start), _utc_ts(start + timedelta(days=1))


def tokens_on(conn: sqlite3.Connection, day: date) -> int:
    """All tokens (in, out, cache read, cache write) logged on this local calendar day."""
    row = conn.execute(
        """SELECT COALESCE(SUM(tokens_in + tokens_out + cache_read + cache_write), 0)
           FROM runs WHERE ts >= ? AND ts < ?""",
        _day_bounds(day),
    ).fetchone()
    return row[0]


def api_spend_on(conn: sqlite3.Connection, day: date) -> float:
    """Estimated Anthropic API dollars logged on this local calendar day (the Z16 spend cap)."""
    row = conn.execute(
        """SELECT COALESCE(SUM(est_cost_usd), 0) FROM runs
           WHERE backend = 'anthropic' AND ts >= ? AND ts < ?""",
        _day_bounds(day),
    ).fetchone()
    return float(row[0])


def usage_by_day(conn: sqlite3.Connection, days: list[date]) -> list[dict]:
    """K11: each local day's tokens (as the daily cap counts them), API dollars and tokens per job."""
    out = []
    for day in days:
        bounds = _day_bounds(day)
        rows = conn.execute(
            """SELECT job, SUM(tokens_in + tokens_out + cache_read + cache_write) AS tokens
               FROM runs WHERE ts >= ? AND ts < ? GROUP BY job HAVING tokens > 0 ORDER BY tokens DESC""",
            bounds,
        ).fetchall()
        jobs = {r["job"]: r["tokens"] for r in rows}
        out.append(
            {
                "date": day.isoformat(),
                "tokens": sum(jobs.values()),
                "api_usd": round(api_spend_on(conn, day), 6),
                "jobs": jobs,
            }
        )
    return out


@dataclass
class JobRecord:
    result: str | None = None


@contextmanager
def job_run(conn: sqlite3.Connection, job: str, feature_id: str) -> Iterator[JobRecord]:
    """Log one row for the job when the block exits; on an exception, log it and re-raise."""
    rec = JobRecord()
    started = monotonic()

    def elapsed_ms() -> int:
        return int((monotonic() - started) * 1000)

    try:
        yield rec
    except Exception as e:
        # A route's refusal reads as its own words, not as "409: ...".
        why = getattr(e, "detail", None) or e
        log_run(
            conn,
            job=job,
            feature_id=feature_id,
            duration_ms=elapsed_ms(),
            result=rec.result,
            error=f"{type(e).__name__}: {why}",
        )
        raise
    log_run(conn, job=job, feature_id=feature_id, duration_ms=elapsed_ms(), result=rec.result)
