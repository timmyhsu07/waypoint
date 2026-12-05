"""Synthetic Google stand-ins for the tests: no network, no Keychain, no real mail."""

from __future__ import annotations

import json
import time
from pathlib import Path

from waypoint.google_auth import ACCOUNT, SCOPES, GoogleAuth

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
) -> GoogleAuth:
    path = tmp_path / "google-client.json"
    if client:
        path.write_text(json.dumps(CLIENT))
    return GoogleAuth(
        path,
        store if store is not None else MemoryStore(),
        flow or (lambda cfg, scopes: dict(TOKEN)),
        fetch_email=lambda creds: email,
        refresh=refresh or (lambda creds: None),
        revoke=revoked.append if revoked is not None else (lambda token: None),
    )


def settle(auth: GoogleAuth, timeout: float = 3.0) -> dict:
    """Waits for a sign-in started by connect() to finish; returns the status."""
    deadline = time.monotonic() + timeout
    while auth.status()["connecting"]:
        if time.monotonic() > deadline:
            raise AssertionError("sign-in never finished")
        time.sleep(0.01)
    return auth.status()
