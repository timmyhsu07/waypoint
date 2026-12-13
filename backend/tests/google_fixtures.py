"""Synthetic Google stand-ins for the tests: no network, no Keychain, no real mail."""

from __future__ import annotations

import base64
import json
import time
from pathlib import Path

from google.auth.exceptions import TransportError

from waypoint.google_api import GoogleError
from waypoint.google_auth import ACCOUNT_FILE, SCOPES, GoogleAuth

TOKEN = {
    "token": "ya29.fake-access-token",
    "refresh_token": "1//fake-refresh-token",
    "client_id": "fake-client.apps.googleusercontent.com",
    "client_secret": "fake-client-secret",
    "token_uri": "https://oauth2.googleapis.com/token",
    "scopes": SCOPES,
}
CLIENT = {
    "installed": {
        "client_id": "fake-client.apps.googleusercontent.com",
        "client_secret": "fake-client-secret",
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
        "redirect_uris": ["http://localhost"],
    }
}
ACCOUNT = "me@example.com"  # a dummy address; the real one is never in the repo
SECRETS = ("ya29.", "1//", "fake-client-secret")


class MemoryStore:
    def __init__(self, data: dict | None = None) -> None:
        self.data = data
        self.saves = 0

    def load(self) -> dict | None:
        return self.data

    def save(self, token: dict) -> None:
        self.data = token
        self.saves += 1

    def clear(self) -> None:
        self.data = None


def stored(token: dict | None = None, email: str = ACCOUNT) -> dict:
    return {"creds": dict(token or TOKEN), "email": email}


def make_auth(
    tmp_path: Path,
    *,
    client: bool = True,
    store: MemoryStore | None = None,
    flow=None,
    email: str = ACCOUNT,
    refresh=None,
    revoked: list | None = None,
    account: str | None = ACCOUNT,
) -> GoogleAuth:
    tmp_path.mkdir(parents=True, exist_ok=True)
    path = tmp_path / "google-client.json"
    if account is not None:
        (tmp_path / ACCOUNT_FILE).write_text(account + "\n")
    if client:
        path.write_text(json.dumps(CLIENT))
    return GoogleAuth(
        path,
        store if store is not None else MemoryStore(),
        flow or (lambda cfg, scopes: dict(TOKEN)),
        fetch_email=lambda creds: email,
        refresh=refresh or (lambda creds: None),
        revoke=revoked.append if revoked is not None else (lambda token: None),
        account_path=tmp_path / ACCOUNT_FILE,
    )


def settle(auth: GoogleAuth, timeout: float = 3.0) -> dict:
    """Waits for a sign-in started by connect() to finish; returns the status."""
    deadline = time.monotonic() + timeout
    while auth.status()["connecting"]:
        if time.monotonic() > deadline:
            raise AssertionError("sign-in never finished")
        time.sleep(0.01)
    return auth.status()


# --- Gmail and Calendar responses (all synthetic) ---------------------------------------------------


def b64(data: str | bytes, charset: str = "utf-8") -> str:
    raw = data.encode(charset) if isinstance(data, str) else data
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def part(mime: str, data: str, charset: str = "utf-8", filename: str = "") -> dict:
    return {
        "mimeType": mime,
        "filename": filename,
        "headers": [{"name": "Content-Type", "value": f'{mime}; charset="{charset}"'}],
        "body": {"data": b64(data, charset), "size": len(data)},
    }


def message(
    mid: str,
    tid: str,
    *,
    subject: str = "Lab sync notes",
    sender: str = "Ada Lovelace <ada@example.com>",
    date_ms: int = 1_764_900_000_000,
    labels: tuple[str, ...] = ("INBOX",),
    text: str | None = "Notes from today.",
    html: str | None = None,
) -> dict:
    parts = []
    if text is not None:
        parts.append(part("text/plain", text))
    if html is not None:
        parts.append(part("text/html", html))
    headers = [
        {"name": "From", "value": sender},
        {"name": "To", "value": "Me <me@example.com>, Bob <bob@example.com>"},
        {"name": "Subject", "value": subject},
        {"name": "Message-ID", "value": f"<{mid}@mail.example.com>"},
    ]
    return {
        "id": mid,
        "threadId": tid,
        "labelIds": list(labels),
        "internalDate": str(date_ms),
        "snippet": (text or "")[:40].replace("'", "&#39;"),
        "payload": {
            "mimeType": "multipart/alternative",
            "headers": headers,
            "body": {"size": 0},
            "parts": parts,
        },
    }


def thread(tid: str, *msgs: dict, history_id: str = "10") -> dict:
    return {"id": tid, "historyId": history_id, "messages": list(msgs)}


def listing(*threads: dict) -> dict:
    return {"threads": [{"id": t["id"], "historyId": t["historyId"]} for t in threads]}


def calendar_item(cid: str, summary: str, *, selected: bool = True, primary: bool = False) -> dict:
    return {
        "id": cid,
        "summary": summary,
        "backgroundColor": "#4a90d9",
        "selected": selected,
        "primary": primary,
    }


def event(eid: str, start: str, end: str, summary: str = "Lab sync", **extra) -> dict:
    key = "date" if len(start) == 10 else "dateTime"
    return {
        "id": eid,
        "status": "confirmed",
        "summary": summary,
        "start": {key: start},
        "end": {key: end},
        "htmlLink": f"https://www.google.com/calendar/event?eid={eid}",
        **extra,
    }


def offline_auth(tmp_path: Path) -> GoogleAuth:
    """Signed in, but the access token has expired and there is no network to refresh it."""
    expired = dict(TOKEN, expiry="2020-01-01T00:00:00Z")

    def refresh(creds):
        raise TransportError("HTTPSConnectionPool(host='oauth2.googleapis.com'): Max retries exceeded")

    return make_auth(tmp_path, store=MemoryStore(stored(expired)), refresh=refresh)


class FakeApi:
    """Answers GoogleApi.get from a dict of path -> body, callable(params) or exception; records calls."""

    def __init__(self, routes: dict) -> None:
        self.routes = routes
        self.calls: list[tuple[str, dict]] = []

    def get(self, path: str, params: dict | None = None) -> dict:
        self.calls.append((path, dict(params or {})))
        r = self.routes.get(path)
        if r is None:
            raise GoogleError(404, "notFound")
        if callable(r):
            r = r(params or {})
        if isinstance(r, Exception):
            raise r
        return r

    def paths(self) -> list[str]:
        return [p for p, _ in self.calls]


def gmail_routes(*threads: dict, history_id: str = "500") -> dict:
    routes = {
        "gmail/v1/users/me/profile": {"emailAddress": ACCOUNT, "historyId": history_id},
        "gmail/v1/users/me/threads": listing(*threads),
    }
    for t in threads:
        routes[f"gmail/v1/users/me/threads/{t['id']}"] = t
    return routes
