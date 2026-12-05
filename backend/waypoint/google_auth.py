"""K1: Google sign-in, read-only, for one account.

The desktop OAuth flow runs from the backend: it opens the default browser on Google's consent page and
waits on a loopback port (127.0.0.1) for the answer. The authorized-user JSON from the sign-in goes in the
macOS Keychain (service `Waypoint`, account `google`); access tokens are refreshed in memory only. The
client JSON (not a real secret for desktop apps) sits in the data dir. No token ever reaches a response,
a log or the run log. A new sign-in, and a disconnect, revoke the refresh token they replace (hardening
§0 rule 4).
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import json
import threading
from collections.abc import Callable
from pathlib import Path
from typing import Protocol

import keyring
import keyring.errors
import requests
from fastapi import APIRouter, HTTPException, Request
from google.auth.exceptions import RefreshError
from google.auth.transport.requests import AuthorizedSession
from google.auth.transport.requests import Request as AuthRequest
from google.oauth2.credentials import Credentials

from waypoint.google_api import GoogleApi

SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/calendar.readonly",
]
ACCOUNT = "timmyhsu07@gmail.com"
CLIENT_FILE = "google-client.json"
KEYCHAIN_SERVICE = "Waypoint"
KEYCHAIN_ACCOUNT = "google"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
NOT_CONNECTED = "Google not connected"
SIGN_IN_FAILED = "Google sign-in failed: {}"
MAX_REASON = 160


class NotConnected(Exception):
    pass


class ClientMissing(Exception):
    pass


class TokenStore(Protocol):
    def load(self) -> dict | None: ...
    def save(self, token: dict) -> None: ...
    def clear(self) -> None: ...


class KeychainStore:
    """The sign-in JSON as one generic password in the login Keychain."""

    def __init__(self, service: str = KEYCHAIN_SERVICE, account: str = KEYCHAIN_ACCOUNT) -> None:
        self.service, self.account = service, account

    def load(self) -> dict | None:
        raw = keyring.get_password(self.service, self.account)
        return json.loads(raw) if raw else None

    def save(self, token: dict) -> None:
        keyring.set_password(self.service, self.account, json.dumps(token))

    def clear(self) -> None:
        try:
            keyring.delete_password(self.service, self.account)
        except keyring.errors.PasswordDeleteError:
            pass  # nothing stored


def run_flow(client_config: dict, scopes: list[str]) -> dict:
    """The consent page in the default browser, answered on a loopback port; returns the authorized-user
    JSON. Prints nothing: the sign-in URL would put the account in the backend log."""
    from google_auth_oauthlib.flow import InstalledAppFlow

    flow = InstalledAppFlow.from_client_config(client_config, scopes)
    creds = flow.run_local_server(
        host="localhost",
        bind_addr="127.0.0.1",
        port=0,
        open_browser=True,
        authorization_prompt_message="",
        success_message="Waypoint is signed in to Google. You can close this tab.",
        timeout_seconds=300,
        login_hint=ACCOUNT,
        prompt="consent",
        access_type="offline",
    )
    return json.loads(creds.to_json())


def fetch_email(creds: Credentials) -> str:
    return GoogleApi(AuthorizedSession(creds)).get("gmail/v1/users/me/profile")["emailAddress"]


def refresh(creds: Credentials) -> None:
    creds.refresh(AuthRequest())


def revoke_token(token: str) -> None:
    """Best effort: the token goes in the POST body, never the URL."""
    try:
        requests.post(REVOKE_URL, data={"token": token}, timeout=10)
    except requests.RequestException:
        pass


def _reason(e: Exception) -> str:
    return (str(e) or type(e).__name__)[:MAX_REASON]


def is_invalid_grant(e: RefreshError) -> bool:
    return any("invalid_grant" in str(a) for a in e.args)


def _refresh_token(data: dict | None) -> str | None:
    return ((data or {}).get("creds") or {}).get("refresh_token")


class GoogleAuth:
    def __init__(
        self,
        client_path: Path,
        store: TokenStore,
        run_flow: Callable[[dict, list[str]], dict],
        *,
        fetch_email: Callable[[Credentials], str] = fetch_email,
        refresh: Callable[[Credentials], None] = refresh,
        revoke: Callable[[str], None] = revoke_token,
    ) -> None:
        self.client_path = client_path
        self._store = store
        self._run_flow = run_flow
        self._fetch_email = fetch_email
        self._refresh = refresh
        self._revoke = revoke
        self._lock = threading.Lock()
        self._loaded = False
        self._data: dict | None = None
        self._creds: Credentials | None = None
        self._error: str | None = None
        self._flow: threading.Thread | None = None

    def _token(self) -> dict | None:
        with self._lock:
            if not self._loaded:
                self._data, self._loaded = self._store.load(), True
            return self._data

    def _set(self, data: dict | None, creds: Credentials | None, error: str | None) -> None:
        with self._lock:
            self._data, self._loaded, self._creds, self._error = data, True, creds, error

    def status(self) -> dict:
        data = self._token()
        return {
            "client": self.client_path.is_file(),
            "connected": data is not None,
            "connecting": self._flow is not None and self._flow.is_alive(),
            "email": data.get("email") if data else None,
            "error": self._error,
        }

    def connect(self) -> bool:
        """Starts the sign-in in a thread; False if one is already running."""
        if not self.client_path.is_file():
            raise ClientMissing(str(self.client_path))
        with self._lock:
            if self._flow is not None and self._flow.is_alive():
                return False
            self._flow = threading.Thread(target=self._sign_in, name="google-sign-in", daemon=True)
            self._flow.start()
        return True

    def _sign_in(self) -> None:
        try:
            token = self._run_flow(json.loads(self.client_path.read_text()), SCOPES)
            creds = Credentials.from_authorized_user_info(token, SCOPES)
            email = self._fetch_email(creds)
        except Exception as e:
            self._error = SIGN_IN_FAILED.format(_reason(e))
            return
        if email.lower() != ACCOUNT:
            if token.get("refresh_token"):
                self._revoke(token["refresh_token"])
            self._error = SIGN_IN_FAILED.format("signed in as another account")
            return
        old = _refresh_token(self._token())
        data = {"creds": token, "email": email}
        self._store.save(data)
        self._set(data, creds, None)
        if old and old != token.get("refresh_token"):
            self._revoke(old)

    def credentials(self) -> Credentials:
        """Valid credentials, refreshed in memory if needed. Raises NotConnected; a refused grant
        (revoked, expired, password changed) signs Waypoint out so nothing retries it."""
        data = self._token()
        if data is None:
            raise NotConnected(NOT_CONNECTED)
        with self._lock:
            creds = self._creds
        if creds is None:
            creds = Credentials.from_authorized_user_info(data["creds"], SCOPES)
        if not creds.valid:
            try:
                self._refresh(creds)
            except RefreshError as e:
                if is_invalid_grant(e):
                    self.lost()
                    raise NotConnected(NOT_CONNECTED) from e
                raise
        with self._lock:
            self._creds = creds
        return creds

    def lost(self) -> None:
        """Google refused the grant: forget the token; status says Google not connected."""
        self._store.clear()
        self._set(None, None, NOT_CONNECTED)

    def disconnect(self) -> None:
        old = _refresh_token(self._token())
        self._store.clear()
        self._set(None, None, None)
        if old:
            self._revoke(old)


def default_auth(data_dir: Path) -> GoogleAuth:
    return GoogleAuth(data_dir / CLIENT_FILE, KeychainStore(), run_flow)


router = APIRouter(prefix="/api/google")


def _auth(request: Request) -> GoogleAuth:
    return request.app.state.google


@router.get("/status")
def google_status(request: Request) -> dict:
    return _auth(request).status()


@router.post("/connect", status_code=202)
def google_connect(request: Request) -> dict:
    """Opens Google's consent page in the browser; GET /status reports the outcome."""
    try:
        started = _auth(request).connect()
    except ClientMissing as e:
        raise HTTPException(409, f"Put the Google client JSON at {e}") from None
    return {"started": started}


@router.post("/disconnect")
def google_disconnect(request: Request) -> dict:
    _auth(request).disconnect()
    return {"ok": True}
