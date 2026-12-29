"""O1: the sync loop. Gmail, then calendars, every 180 s, on demand, and when Waypoint is shown if the last
sync is over a minute old. One sync at a time, on a thread with its own SQLite connection.

From DAILY_FROM on (Y1, 0.19) the timed sync is one a day, at `sync_daily_at` (midnight, as the day changes):
Gmail, calendars and the Prep notes. The day it ran for is saved, so a restart doesn't run it again; a day
missed while the Mac slept or was off runs at the next step of the loop, once; a sync that failed (offline
at midnight) is tried again every RETRY_S. Showing Waypoint then starts no sync; asking for one does.

While Waypoint.app is minimized the 180 s sync pauses (memory only). The app renews the pause every few
minutes, so a pause it stops renewing (a crash) runs out after PAUSE_S; coming back syncs at once if the
last sync is over a minute old.

Each service's sync is one K2 run (jobs sync_gmail and sync_calendar, feature O1) whose error text is a
Google reason or an exception's class name, never a URL or message content. A refused grant (revoked,
expired, password changed) signs Waypoint out, so the loop stops calling Google until I connect again.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import asyncio
import json
import re
import sqlite3
import threading
import time
from collections.abc import Callable
from datetime import date, datetime, timedelta
from datetime import time as day_time
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from google.auth.exceptions import RefreshError, TransportError
from pydantic import BaseModel, Field, StrictBool

from waypoint.calendar import sync_calendar
from waypoint.db import connect
from waypoint.deps import Conn
from waypoint.google_api import GoogleApi, GoogleError, get_state, set_state
from waypoint.google_auth import NOT_CONNECTED, GoogleAuth, NotConnected, is_invalid_grant
from waypoint.mail import sync_gmail
from waypoint.runlog import job_run

SYNC_EVERY_S = 180
PAUSE_S = 900  # Waypoint.app renews it every 300 s while minimized
RESUME_IF_OLDER_THAN_S = 60
DAILY_FROM = date(2027, 1, 1)
DAILY_AT = "00:00"
DAILY_STEP_S = 20  # how late after its time the daily sync can start
RETRY_S = 900
ON_KEY, AT_KEY = "sync_daily_on", "sync_daily_at"
FEATURE = "O1"
Part = Literal["gmail", "calendar"]


class SyncFailed(Exception):
    """A failure whose text is safe to log: an exception class name, never its message."""


class GrantRefused(Exception):
    pass


def now_ms() -> int:
    return int(time.time() * 1000)


def _saved(conn: sqlite3.Connection, key: str, default):
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    try:
        value = json.loads(row[0]) if row else default
    except json.JSONDecodeError:
        return default
    return value if type(value) is type(default) else default


def parse_at(text: str) -> day_time | None:
    """ "HH:MM" on a 24-hour clock, or None."""
    m = re.fullmatch(r"([01]\d|2[0-3]):([0-5]\d)", text)
    return day_time(int(m[1]), int(m[2])) if m else None


def daily_plan(conn: sqlite3.Connection, now: datetime) -> dict:
    """What the daily sync does next, at `now` (the Mac's own clock, no zone): whether it has started
    replacing the 3-minute sync, its switch and time, if one is owed now, and the next one."""
    on = _saved(conn, ON_KEY, True)
    text = _saved(conn, AT_KEY, DAILY_AT)
    at = parse_at(text) or day_time(0, 0)
    day = now.date()
    # ISO days compare as text, so a clock set back runs nothing twice.
    ran = get_state(conn, "daily_day") or ""
    due = on and day >= DAILY_FROM and now.time() >= at and ran < day.isoformat()
    following = max(day if now.time() < at else day + timedelta(days=1), DAILY_FROM)
    return {
        "started": day >= DAILY_FROM,
        "from": DAILY_FROM.isoformat(),
        "on": on,
        "at": at.strftime("%H:%M"),
        "due": due,
        "next": None if not on else (now if due else datetime.combine(following, at)).isoformat(),
    }


def stale_ms(plan: dict) -> int | None:
    """How old the last sync can be before something is wrong; None when nothing syncs by itself."""
    if not plan["started"]:
        return 15 * 60_000
    return 26 * 3_600_000 if plan["on"] else None


class Syncer:
    def __init__(
        self,
        db_path: Path,
        auth: GoogleAuth | Callable[[], GoogleAuth],
        api_factory: Callable,
        *,
        today: Callable[[], date] = date.today,
        after: Callable[[sqlite3.Connection], object] | None = None,
        clock: Callable[[], float] = time.monotonic,
        now: Callable[[], datetime] = datetime.now,
        daily: Callable[[sqlite3.Connection], object] | None = None,
    ) -> None:
        self.db_path = db_path
        self._auth = auth
        self._api_factory = api_factory
        self._today = today
        self._after = after  # C1: triage, once the mail is stored and before last_sync moves
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None
        self.part: Part | None = None  # what the running sync is of; None: both
        self._clock = clock
        self._paused_until = 0.0
        self._now = now
        self._daily = daily  # Y1: the Prep notes, once a day before Google
        self._tried: tuple[datetime, float] | None = None  # the last daily try, on both clocks

    @property
    def auth(self) -> GoogleAuth:
        return self._auth if isinstance(self._auth, GoogleAuth) else self._auth()

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def _fresh(self, seconds: float) -> bool:
        conn = connect(self.db_path)
        try:
            last = get_state(conn, "last_sync")
        finally:
            conn.close()
        return last is not None and now_ms() - int(last) < seconds * 1000

    def trigger(self, if_older_than: float | None = None, only: Part | None = None) -> bool:
        """Starts a sync on its own thread, of both services or `only` one (Y2); False if one is running or
        the last is fresher than asked. A sync that depends on an age is one nobody clicked for: from
        DAILY_FROM on it never starts."""
        if if_older_than is not None and self._now().date() >= DAILY_FROM:
            return False
        with self._lock:
            if self.running or (if_older_than is not None and self._fresh(if_older_than)):
                return False
            self.part = only
            self._start(lambda: self.run_once(only))
        return True

    def _start(self, target: Callable[[], None]) -> None:
        self._thread = threading.Thread(target=target, name="google-sync", daemon=True)
        self._thread.start()

    def daily(self) -> dict:
        conn = connect(self.db_path)
        try:
            return daily_plan(conn, self._now())
        finally:
            conn.close()

    def run_daily(self) -> None:
        """The day's sync. The day counts as done once Google answered without an error."""
        conn = connect(self.db_path)
        try:
            day = self._now().date().isoformat()
            if self._daily is not None and get_state(conn, "daily_prep") != day:
                try:
                    with job_run(conn, "sync_prep", "Y1") as rec:
                        rec.result = _named(self._daily, conn)
                except Exception:  # its run says why; it must not hold up Google's part
                    pass
                set_state(conn, "daily_prep", day)
            self._run(conn)
            if get_state(conn, "last_error") is None:
                set_state(conn, "daily_day", day)
        finally:
            conn.close()

    @property
    def paused(self) -> bool:
        return self._clock() < self._paused_until

    def pause(self, paused: bool) -> bool:
        """Pauses the timed sync for PAUSE_S (again on each call), or ends the pause and syncs at once if the
        last sync is over a minute old. True if that started a sync."""
        if paused:
            self._paused_until = self._clock() + PAUSE_S
            return False
        self._paused_until = 0.0
        return self.trigger(RESUME_IF_OLDER_THAN_S)

    def tick(self) -> bool:
        """The loop's step. Before DAILY_FROM: a sync unless paused. After: the day's sync when it is owed,
        also while minimized, since once a day is all it costs."""
        now = self._now()
        if now.date() < DAILY_FROM:
            return False if self.paused else self.trigger()
        # Either clock ends the wait: one stands still while the Mac sleeps, the other can be set back.
        early = (
            self._tried is not None
            and self._tried[0].date() == now.date()
            and self._clock() - self._tried[1] < RETRY_S
            and abs((now - self._tried[0]).total_seconds()) < RETRY_S
        )
        if early or not self.daily()["due"]:
            return False
        with self._lock:
            if self.running:
                return False
            self._tried = (now, self._clock())
            self.part = None
            self._start(self.run_daily)
        return True

    def step_s(self) -> float:
        """How long the loop sleeps. The first of January must not wait for the end of a 3-minute step."""
        now = self._now()
        if now.date() >= DAILY_FROM:
            return DAILY_STEP_S
        left = (datetime.combine(DAILY_FROM, day_time(0, 0)) - now).total_seconds()
        return min(SYNC_EVERY_S, max(1.0, left))

    def run_once(self, only: Part | None = None) -> None:
        conn = connect(self.db_path)
        try:
            self._run(conn, only)
        finally:
            conn.close()

    def _run(self, conn: sqlite3.Connection, only: Part | None = None) -> None:
        try:
            api = self._api_factory(self.auth.credentials())
        except NotConnected:
            set_state(conn, "last_error", NOT_CONNECTED)
            return
        except (RefreshError, TransportError):  # TransportError: offline while the token needs a refresh
            set_state(conn, "last_error", "Sync failed: Google did not answer")
            return
        errors = []
        steps = {"sync_gmail": self._gmail, "sync_calendar": self._calendar}
        for job, step in steps.items():
            if only is not None and job != f"sync_{only}":
                # A sync of one service must not hide that the other one's last sync failed.
                if (was := last_run(conn, job)) and was["error"]:
                    errors.append(was["error"])
                continue
            try:
                with job_run(conn, job, FEATURE) as rec:
                    rec.result = _safely(step, conn, api)
            except GrantRefused:
                self.auth.lost()
                set_state(conn, "last_error", NOT_CONNECTED)
                return
            except GoogleError as e:
                errors.append(e.reason)
            except SyncFailed as e:
                errors.append(str(e))
        if self._after is not None:
            try:
                self._after(conn)
            except Exception:  # triage keeps its own error state; it never fails the sync
                pass
        if only is None:
            set_state(conn, "last_sync", str(now_ms()), commit=False)
        set_state(conn, "last_error", f"Sync failed: {errors[0]}" if errors else None)

    @staticmethod
    def _gmail(conn: sqlite3.Connection, api: GoogleApi) -> str:
        n = sync_gmail(conn, api)
        return f"{n} thread{'' if n == 1 else 's'} changed"

    def _calendar(self, conn: sqlite3.Connection, api: GoogleApi) -> str:
        cals, events = sync_calendar(conn, api, self._today())
        return f"{cals} calendar{'' if cals == 1 else 's'}, {events} event{'' if events == 1 else 's'}"


def last_run(conn: sqlite3.Connection, job: str) -> dict | None:
    """The job's last run: when it ended, what it said, or why it failed, without the exception's class."""
    row = conn.execute(
        "SELECT ts, result, error FROM runs WHERE job = ? ORDER BY id DESC LIMIT 1", (job,)
    ).fetchone()
    if row is None:
        return None
    at = datetime.fromisoformat(row["ts"].replace("Z", "+00:00"))
    why = row["error"].split(": ", 1)[-1] if row["error"] else None
    return {"at_ms": int(at.timestamp() * 1000), "text": row["result"], "error": why}


def _named(step: Callable, conn: sqlite3.Connection) -> str | None:
    """A failure by its class name only: a path in its text can name a note. A route's own words are fixed."""
    try:
        return step(conn)
    except HTTPException as e:
        raise SyncFailed(str(e.detail)) from e
    except Exception as e:
        raise SyncFailed(type(e).__name__) from None


def _safely(step: Callable, conn: sqlite3.Connection, api: GoogleApi) -> str:
    try:
        return step(conn, api)
    except GoogleError:
        raise
    except RefreshError as e:
        if is_invalid_grant(e):
            raise GrantRefused() from None
        raise SyncFailed("RefreshError") from None
    except Exception as e:
        # Network errors put the request URL in their message: keep only the class name.
        raise SyncFailed(type(e).__name__) from None


async def loop(syncer: Syncer) -> None:
    while True:
        syncer.tick()
        await asyncio.sleep(syncer.step_s())


router = APIRouter(prefix="/api/google")


@router.get("/status")
def google_status(request: Request, conn: Conn) -> dict:
    syncer: Syncer = request.app.state.syncer
    last = get_state(conn, "last_sync")
    return {
        **syncer.auth.status(),
        "syncing": syncer.running,
        "paused": syncer.paused,
        "last_sync": int(last) if last else None,
        "last_error": get_state(conn, "last_error"),
        "daily": syncer.daily(),
    }


class DailyIn(BaseModel):
    on: StrictBool | None = None
    at: str | None = Field(default=None, max_length=5)


@router.put("/daily")
def put_daily(request: Request, body: DailyIn, conn: Conn) -> dict:
    """The daily sync's switch and time."""
    if body.at is not None and parse_at(body.at) is None:
        raise HTTPException(422, "A time looks like 00:00 or 18:30")
    with conn:
        for key, value in ((ON_KEY, body.on), (AT_KEY, body.at)):
            if value is not None:
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES (?, ?)"
                    " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (key, json.dumps(value)),
                )
    return request.app.state.syncer.daily()


@router.post("/sync", status_code=202)
def google_sync(
    request: Request,
    if_older_than: Annotated[float | None, Query(ge=0, le=86_400)] = None,
    only: Part | None = None,
) -> dict:
    return {"started": request.app.state.syncer.trigger(if_older_than, only)}


class PauseIn(BaseModel):
    paused: StrictBool


@router.post("/sync/pause")
def google_sync_pause(request: Request, body: PauseIn) -> dict:
    """Waypoint.app was minimized (paused) or came back; it renews a pause while it stays minimized."""
    syncer: Syncer = request.app.state.syncer
    started = syncer.pause(body.paused)
    return {"paused": syncer.paused, "started": started}
