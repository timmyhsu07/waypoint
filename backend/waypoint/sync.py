"""O1: the sync loop. Gmail, then calendars, every 180 s, on demand, and when Waypoint is shown if the last
sync is over a minute old. One sync at a time, on a thread with its own SQLite connection.

While Waypoint.app is minimized the 180 s sync pauses (memory only). The app renews the pause every few
minutes, so a pause it stops renewing (a crash) runs out after PAUSE_S; coming back syncs at once if the
last sync is over a minute old.

Each service's sync is one K2 run (jobs sync_gmail and sync_calendar, feature O1) whose error text is a
Google reason or an exception's class name, never a URL or message content. A refused grant (revoked,
expired, password changed) signs Waypoint out, so the loop stops calling Google until I connect again.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import asyncio
import sqlite3
import threading
import time
from collections.abc import Callable
from datetime import date
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Query, Request
from google.auth.exceptions import RefreshError, TransportError
from pydantic import BaseModel, StrictBool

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
FEATURE = "O1"


class SyncFailed(Exception):
    """A failure whose text is safe to log: an exception class name, never its message."""


class GrantRefused(Exception):
    pass


def now_ms() -> int:
    return int(time.time() * 1000)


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
    ) -> None:
        self.db_path = db_path
        self._auth = auth
        self._api_factory = api_factory
        self._today = today
        self._after = after  # C1: triage, once the mail is stored and before last_sync moves
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None
        self._clock = clock
        self._paused_until = 0.0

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

    def trigger(self, if_older_than: float | None = None) -> bool:
        """Starts a sync on its own thread; False if one is running or the last is fresher than asked."""
        with self._lock:
            if self.running or (if_older_than is not None and self._fresh(if_older_than)):
                return False
            self._thread = threading.Thread(target=self.run_once, name="google-sync", daemon=True)
            self._thread.start()
        return True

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
        """The loop's step: a sync unless paused."""
        return False if self.paused else self.trigger()

    def run_once(self) -> None:
        conn = connect(self.db_path)
        try:
            self._run(conn)
        finally:
            conn.close()

    def _run(self, conn: sqlite3.Connection) -> None:
        try:
            api = self._api_factory(self.auth.credentials())
        except NotConnected:
            set_state(conn, "last_error", NOT_CONNECTED)
            return
        except (RefreshError, TransportError):  # TransportError: offline while the token needs a refresh
            set_state(conn, "last_error", "Sync failed: Google did not answer")
            return
        errors = []
        for job, step in (("sync_gmail", self._gmail), ("sync_calendar", self._calendar)):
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
        set_state(conn, "last_sync", str(now_ms()), commit=False)
        set_state(conn, "last_error", f"Sync failed: {errors[0]}" if errors else None)

    @staticmethod
    def _gmail(conn: sqlite3.Connection, api: GoogleApi) -> str:
        return f"{sync_gmail(conn, api)} threads changed"

    def _calendar(self, conn: sqlite3.Connection, api: GoogleApi) -> str:
        cals, events = sync_calendar(conn, api, self._today())
        return f"{cals} calendars, {events} events"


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
        await asyncio.sleep(SYNC_EVERY_S)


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
    }


@router.post("/sync", status_code=202)
def google_sync(
    request: Request, if_older_than: Annotated[float | None, Query(ge=0, le=86_400)] = None
) -> dict:
    return {"started": request.app.state.syncer.trigger(if_older_than)}


class PauseIn(BaseModel):
    paused: StrictBool


@router.post("/sync/pause")
def google_sync_pause(request: Request, body: PauseIn) -> dict:
    """Waypoint.app was minimized (paused) or came back; it renews a pause while it stays minimized."""
    syncer: Syncer = request.app.state.syncer
    started = syncer.pause(body.paused)
    return {"paused": syncer.paused, "started": started}
