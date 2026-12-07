"""O4 + A1: the Today digest, built by code from SQLite with zero model calls."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

from google_fixtures import FakeApi, calendar_item, event, gmail_routes, message, thread

from waypoint.calendar import sync_calendar, week
from waypoint.mail import sync_gmail
from waypoint.today import digest

NY = ZoneInfo("America/New_York")
TODAY = date(2026, 12, 5)  # a Saturday
NOW = datetime(2026, 12, 5, 10, 0, tzinfo=NY)


def ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def add_task(conn, title: str, due: str | None = None, *, done_at: datetime | None = None) -> int:
    t = ms(NOW)
    cur = conn.execute(
        "INSERT INTO tasks (title, due, importance, status, created_ms, touched_ms, done_ms)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (title, due, 2, "done" if done_at else "open", t, t, ms(done_at) if done_at else None),
    )
    conn.commit()
    return cur.lastrowid


def test_digest_ranks_tasks_and_lists_deadlines(conn):
    late = add_task(conn, "late", "2026-12-03")
    today = add_task(conn, "today", "2026-12-05")
    d11 = add_task(conn, "in six days", "2026-12-11")
    d12 = add_task(conn, "in seven days", "2026-12-12")
    none = add_task(conn, "no due date")
    d = digest(conn, NOW, NY)
    assert d["date"] == "2026-12-05"
    assert [t["id"] for t in d["deadlines"]] == [late, today, d11]
    assert [(t["id"], t["score"]) for t in d["tasks"]] == [
        (late, 125),
        (today, 115),
        (d11, 43),
        (d12, 31),
        (none, 15),
    ]


def test_done_today_counts_local_midnight_to_midnight(conn):
    add_task(conn, "yesterday", done_at=datetime(2026, 12, 4, 23, 59, tzinfo=NY))
    early = add_task(conn, "just after midnight", done_at=datetime(2026, 12, 5, 0, 1, tzinfo=NY))
    later = add_task(conn, "this morning", done_at=datetime(2026, 12, 5, 9, 0, tzinfo=NY))
    open_one = add_task(conn, "still open")
    d = digest(conn, NOW, NY)
    assert [t["id"] for t in d["done_today"]] == [later, early]
    assert [t["id"] for t in d["tasks"]] == [open_one]


def calendar_routes(items: list) -> dict:
    return {
        "calendar/v3/users/me/calendarList": {"items": [calendar_item("me@example.com", "Me", primary=True)]},
        "calendar/v3/calendars/me%40example.com/events": {"items": items},
    }


def test_digest_has_today_and_the_next_event(conn):
    items = [
        event("morning", "2026-12-05T09:00:00-05:00", "2026-12-05T10:00:00-05:00"),
        event("lab", "2026-12-05T13:00:00-05:00", "2026-12-05T14:00:00-05:00", summary="Lab sync"),
        event("monday", "2026-12-07T09:00:00-05:00", "2026-12-07T10:00:00-05:00"),
    ]
    sync_calendar(conn, FakeApi(calendar_routes(items)), TODAY, tz=NY)
    d = digest(conn, NOW, NY)
    assert d["day"]["date"] == "2026-12-05"
    assert [e["id"] for e in d["day"]["events"]] == ["morning", "lab"]
    assert d["day"] == week(conn, date(2026, 11, 30), now=NOW, tz=NY)["days"][5]
    assert "free" not in d["day"]
    assert d["next_event"]["id"] == "lab"


def test_mail_that_needs_a_reply_newest_five(conn):
    now = ms(NOW)
    recent = [
        thread(
            f"n{i}", message(f"mn{i}", f"n{i}", labels=("INBOX", "UNREAD"), date_ms=now - (10 - i) * 60_000)
        )
        for i in range(7)
    ]
    old = thread("old", message("mold", "old", labels=("INBOX", "UNREAD"), date_ms=now - 8 * DAY_MS))
    read = thread("r0", message("mr0", "r0", labels=("INBOX",), date_ms=now - 60_000))
    sync_gmail(conn, FakeApi(gmail_routes(*recent, old, read)))
    for tid, label in (("n0", "reply"), ("n1", "fyi"), ("n2", "ignore"), ("r0", "fyi")):
        conn.execute(
            "UPDATE mail_threads SET triage = ?, triage_by = 'model', triage_id = last_id"
            " WHERE thread_id = ?",
            (label, tid),
        )
    conn.commit()
    d = digest(conn, NOW, NY)
    assert d["unread"] == 8
    # Labeled Needs reply, or not triaged yet and under 7 days old (new); never Ignore, FYI or old mail.
    assert d["needs_reply"] == 5
    assert [(m["thread_id"], m["triage"]) for m in d["mail"]] == [
        ("n6", "new"),
        ("n5", "new"),
        ("n4", "new"),
        ("n3", "new"),
        ("n0", "reply"),
    ]
    assert set(d["mail"][0]) == {"thread_id", "subject", "from_name", "from_addr", "date_ms", "triage"}


def test_today_makes_no_model_call_and_no_google_call(client, settings, monkeypatch):
    import waypoint.llm.backends.claude_cli as claude_cli
    from waypoint.db import connect
    from waypoint.llm.router import Router

    def boom(*args, **kwargs):
        raise AssertionError("Today must not call a model or Google")

    monkeypatch.setattr(claude_cli, "run_subprocess", boom)
    monkeypatch.setattr(Router, "call", boom)
    client.app.state.api_factory = boom
    r = client.get("/api/today")
    assert r.status_code == 200
    keys = {
        "date",
        "tasks",
        "done_today",
        "deadlines",
        "day",
        "next_event",
        "unread",
        "needs_reply",
        "mail",
        "prep",
        "apps",
    }
    assert set(r.json()) == keys
    c = connect(settings.db_path)
    try:
        assert c.execute("SELECT COUNT(*) FROM runs").fetchone()[0] == 0
    finally:
        c.close()


DAY_MS = 86_400_000


def add_app(conn, company: str, stage: str = "open", deadline: str | None = None, days_ago: float = 0) -> int:
    t = ms(NOW)
    cur = conn.execute(
        "INSERT INTO applications (company, role, stage, deadline, created_ms, stage_ms)"
        " VALUES (?, ?, ?, ?, ?, ?)",
        (company, "Intern", stage, deadline, t, int(t - days_ago * DAY_MS)),
    )
    conn.commit()
    return cur.lastrowid


def test_today_lists_stale_and_due_applications(conn):
    late = add_app(conn, "A", deadline="2026-12-03")  # 2 days ago: shown as overdue
    six = add_app(conn, "B", deadline="2026-12-11")
    add_app(conn, "C", deadline="2026-12-12")  # 7 days out
    add_app(conn, "D")  # no deadline
    add_app(conn, "H", stage="applied", deadline="2026-12-04")  # applied: no longer a deadline to meet
    add_app(conn, "E", stage="applied", days_ago=13.9)
    fourteen = add_app(conn, "F", stage="interview", days_ago=14)
    add_app(conn, "G", stage="rejected", days_ago=30)
    twenty = add_app(conn, "I", stage="oa", days_ago=20.5)
    apps = digest(conn, NOW, NY)["apps"]
    assert apps["due"] == [
        {"id": late, "company": "A", "role": "Intern", "deadline": "2026-12-03"},
        {"id": six, "company": "B", "role": "Intern", "deadline": "2026-12-11"},
    ]
    assert apps["stale"] == [
        {"id": twenty, "company": "I", "role": "Intern", "stage": "oa", "days": 20},
        {"id": fourteen, "company": "F", "role": "Intern", "stage": "interview", "days": 14},
    ]
    for n in range(6):
        add_app(conn, f"Z{n}", stage="applied", days_ago=40 + n)
    assert len(digest(conn, NOW, NY)["apps"]["stale"]) == 5
