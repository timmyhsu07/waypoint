"""O4 + A1: the Today digest. A template filled by code from SQLite alone: no model call, no Google call.

It holds what the Today page shows: open tasks ranked by priority (D4), the ones done today, deadlines in the
next 7 days (overdue included), today's events (B1), the next event, and the unread count with
the newest unread threads, and LeetCode reviews due (H2).
"Today" is the local date; done today means local midnight to midnight.
"""

from datetime import datetime, timedelta, tzinfo

from fastapi import APIRouter

from waypoint import triage
from waypoint.calendar import calendars_by_id, day_view, local_at, next_event
from waypoint.deps import Conn
from waypoint.prep import store as prep
from waypoint.priority import rank, scored
from waypoint.tasks import task_rows

DEADLINE_DAYS = 6
MAIL_ROWS = 5


def _ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def digest(conn, now: datetime, tz: tzinfo | None = None) -> dict:
    today = now.astimezone(tz).date()
    lo, hi = _ms(local_at(today, 0, tz)), _ms(local_at(today + timedelta(days=1), 0, tz))
    tasks = rank(task_rows(conn, "WHERE t.status = 'open'"), today, tz)
    done_today = scored(
        task_rows(
            conn,
            "WHERE t.status = 'done' AND t.done_ms >= ? AND t.done_ms < ? ORDER BY t.done_ms DESC, t.id DESC",
            (lo, hi),
        ),
        today,
        tz,
    )
    last = (today + timedelta(days=DEADLINE_DAYS)).isoformat()
    # sorted() is stable: tasks due the same day keep their priority order.
    deadlines = sorted((t for t in tasks if t["due"] and t["due"] <= last), key=lambda t: t["due"])
    unread = conn.execute("SELECT COUNT(*) FROM mail_threads WHERE unread = 1").fetchone()[0]
    # DEC5: flagged threads that are still in the inbox.
    priority = conn.execute(
        "SELECT COUNT(*) FROM mail_flags f JOIN mail_threads t ON t.thread_id = f.thread_id"
    ).fetchone()[0]
    # C1: mail that needs a reply, including new mail triage hasn't reached yet.
    reply_count, mail = triage.needs_reply(conn, _ms(now), MAIL_ROWS)
    cals = calendars_by_id(conn)
    due = prep.due(conn, today)
    first = due["items"][0] if due["items"] else None
    return {
        "date": today.isoformat(),
        "tasks": tasks,
        "done_today": done_today,
        "deadlines": deadlines,
        "day": day_view(conn, today, cals, tz),
        "next_event": next_event(conn, now, cals, tz),
        "unread": unread,
        "needs_reply": reply_count,
        "priority": priority,
        "mail": mail,
        "prep": {
            "due": len(due["items"]) + due["more"],
            "first": {k: first[k] for k in ("slug", "title", "url")} if first else None,
        },
    }


router = APIRouter(prefix="/api/today")


@router.get("")
def get_today(conn: Conn) -> dict:
    return digest(conn, datetime.now().astimezone())
