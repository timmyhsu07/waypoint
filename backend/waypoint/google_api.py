"""The one client for Gmail and Calendar calls: GET only, and only the paths below (hardening §0 rule 5).

Its Gmail and Calendar scopes are read-only too, so even a mistake here can't send, change or delete mail
or events. The Sheets scope (G2) is used only by sheets.py.
"""

from __future__ import annotations

import re
import sqlite3
from typing import Any, Protocol

BASE = "https://www.googleapis.com/"
TIMEOUT_S = 20

ALLOWED = [
    re.compile(p)
    for p in (
        r"gmail/v1/users/me/profile",
        r"gmail/v1/users/me/threads",
        r"gmail/v1/users/me/threads/[A-Za-z0-9]+",
        r"gmail/v1/users/me/history",
        r"calendar/v3/users/me/calendarList",
        r"calendar/v3/calendars/[^/?#]+/events",
    )
]


class GoogleError(Exception):
    def __init__(self, status: int, reason: str) -> None:
        super().__init__(f"{status} {reason}")
        self.status = status
        self.reason = reason


class Session(Protocol):
    def get(self, url: str, params: dict | None = None, timeout: float | None = None) -> Any: ...


def _reason(resp: Any) -> str:
    try:
        err = resp.json().get("error", {})
    except ValueError:
        return "error"
    if isinstance(err, str):
        return err
    errors = err.get("errors") or [{}]
    return str(errors[0].get("reason") or err.get("status") or "error")


class GoogleApi:
    """GoogleApi(AuthorizedSession(creds)).get("gmail/v1/users/me/profile") -> the JSON body."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, path: str, params: dict | None = None) -> dict:
        if not any(p.fullmatch(path) for p in ALLOWED):
            raise ValueError("Google path not allowed")
        resp = self._session.get(BASE + path, params=params, timeout=TIMEOUT_S)
        if resp.status_code >= 400:
            raise GoogleError(resp.status_code, _reason(resp))
        return resp.json()


def get_state(conn: sqlite3.Connection, key: str) -> str | None:
    """Sync state kept beside the synced data: history_id, last_sync (ms), last_error."""
    row = conn.execute("SELECT value FROM google_state WHERE key = ?", (key,)).fetchone()
    return row[0] if row else None


def set_state(conn: sqlite3.Connection, key: str, value: str | None, *, commit: bool = True) -> None:
    if value is None:
        conn.execute("DELETE FROM google_state WHERE key = ?", (key,))
    else:
        conn.execute(
            "INSERT INTO google_state (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
    if commit:
        conn.commit()
