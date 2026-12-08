from datetime import UTC, date, datetime, timedelta

from waypoint.prep.stats import week_minutes

UTC = UTC
TODAY = date(2026, 12, 9)  # a Wednesday; the week runs Mon 12-07 to Sun 12-13


def ms(y, m, d, h=12):
    return int(datetime(y, m, d, h, tzinfo=UTC).timestamp() * 1000)


def session(conn, start, minutes):
    conn.execute(
        "INSERT INTO prep_sessions (start_ms, end_ms, minutes) VALUES (?, ?, ?)",
        (start, start + minutes * 60000, minutes),
    )


def test_week_minutes_adds_sessions_that_start_in_the_week(conn):
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 0
    session(conn, ms(2026, 12, 6, 23), 40)  # Sunday before: out
    session(conn, ms(2026, 12, 7, 0), 30)  # Monday 00:00: in
    session(conn, ms(2026, 12, 13, 23), 20)  # Sunday night: in
    session(conn, ms(2026, 12, 14, 0), 50)  # next Monday: out
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 50
    assert week_minutes(conn, TODAY + timedelta(days=7), UTC)["minutes"] == 50


def test_week_minutes_still_counts_attempts(conn):
    conn.execute(
        "INSERT INTO problems (slug, title, difficulty, url, added_ms) VALUES ('a', 'A', 'Easy', 'u', 0)"
    )
    conn.execute(
        "INSERT INTO attempts (slug, at_ms, verdict, source, minutes)"
        " VALUES ('a', ?, 'Accepted', 'manual', 25)",
        (ms(2026, 12, 8),),
    )
    session(conn, ms(2026, 12, 9), 35)
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 60
