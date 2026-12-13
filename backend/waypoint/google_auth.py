"""K1: Google sign-in for one account: Gmail and Calendar read-only, and the internship Sheet (G2).

The desktop OAuth flow runs from the backend: it opens the default browser on Google's consent page and
waits on a loopback port (127.0.0.1) for the answer. The authorized-user JSON from the sign-in goes in the
macOS Keychain (service `Waypoint`, account `google`); access tokens are refreshed in memory only. The
client JSON (not a real secret for desktop apps) sits in the data dir. No token ever reaches a response,
a log or the run log. A disconnect revokes the stored refresh token, which ends Waypoint's access; a new
sign-in replaces it without a revoke, since Google ends the whole grant on one (hardening §0 rule 4).
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import json
import re
import socketserver
import threading
import webbrowser
import wsgiref.simple_server
import wsgiref.util
from collections.abc import Callable
from pathlib import Path
from time import monotonic
from typing import Protocol
from urllib.parse import parse_qs

import keyring
import keyring.errors
import requests
from fastapi import APIRouter, HTTPException, Request
from google.auth.exceptions import RefreshError, TransportError
from google.auth.transport.requests import AuthorizedSession
from google.auth.transport.requests import Request as AuthRequest
from google.oauth2.credentials import Credentials

from waypoint.google_api import GoogleApi

SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets"
SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/calendar.readonly",
    SHEETS_SCOPE,  # G2: Google has no narrower scope for one Sheet; only sheets.py uses it, on one tab
]
CLIENT_FILE = "google-client.json"
ACCOUNT_FILE = "google-account.txt"
ADDRESS = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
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


SIGN_IN_TIMEOUT_S = 600
SIGNED_IN_PAGE = (
    b"<!doctype html><meta charset=utf-8><title>Waypoint</title>"
    b"<p>Waypoint is signed in to Google. You can close this tab.</p>"
)


class _QuietHandler(wsgiref.simple_server.WSGIRequestHandler):
    timeout = 10  # an idle spare connection gives up instead of holding a thread

    def log_message(self, *args) -> None:
        pass  # the redirect URL carries the one-time code


class _LoopbackServer(socketserver.ThreadingMixIn, wsgiref.simple_server.WSGIServer):
    daemon_threads = True

    def handle_error(self, request, client_address) -> None:
        pass  # a spare connection that closes or idles out is not an error


class LoopbackReceiver:
    """Waits on 127.0.0.1 for Google's redirect after the consent page.

    google-auth-oauthlib's run_local_server serves exactly one connection, so a spare connection opened
    by the browser can end the sign-in before the real redirect arrives ("localhost refused to connect").
    This one serves every connection, each on its own thread, until a request to / carries `code` or
    `error`.
    """

    def __init__(self) -> None:
        self.uri: str | None = None
        self._server = wsgiref.simple_server.make_server(
            "127.0.0.1", 0, self._app, server_class=_LoopbackServer, handler_class=_QuietHandler
        )
        self.port: int = self._server.server_port

    def _app(self, environ, start_response):
        query = parse_qs(environ.get("QUERY_STRING", ""))
        if environ.get("PATH_INFO") == "/" and ("code" in query or "error" in query):
            self.uri = wsgiref.util.request_uri(environ)
            start_response("200 OK", [("Content-Type", "text/html; charset=utf-8")])
            return [SIGNED_IN_PAGE]
        start_response("404 Not Found", [("Content-Type", "text/plain")])
        return [b"Not found"]

    def wait(self, timeout_s: float) -> str:
        """The redirect URI with Google's answer; TimeoutError if none comes in time."""
        deadline = monotonic() + timeout_s
        while self.uri is None:
            left = deadline - monotonic()
            if left <= 0:
                raise TimeoutError("no answer from Google in time")
            self._server.timeout = min(left, 0.5)
            self._server.handle_request()
        return self.uri

    def close(self) -> None:
        self._server.server_close()


def run_flow(client_config: dict, scopes: list[str], login_hint: str | None = None) -> dict:
    """The consent page in the default browser, answered on a loopback port; returns the authorized-user
    JSON. Prints nothing: the sign-in URL would put the account in the backend log."""
    from google_auth_oauthlib.flow import InstalledAppFlow

    flow = InstalledAppFlow.from_client_config(client_config, scopes)
    rx = LoopbackReceiver()
    try:
        flow.redirect_uri = f"http://127.0.0.1:{rx.port}/"
        url, _state = flow.authorization_url(login_hint=login_hint, prompt="consent", access_type="offline")
        webbrowser.open(url, new=1, autoraise=True)
        answer = rx.wait(SIGN_IN_TIMEOUT_S)
        # oauthlib insists on https even for the loopback redirect.
        flow.fetch_token(authorization_response=answer.replace("http://", "https://", 1))
    finally:
        rx.close()
    creds = flow.credentials
    require_scopes(creds, scopes)
    return json.loads(creds.to_json())


def require_scopes(creds: Credentials, scopes: list[str]) -> None:
    """Refuses a sign-in that left a scope unticked. Its token is not revoked: it shares one grant with the
    token in use, and Google ends the whole grant on a revoke."""
    if not set(scopes) <= set(creds.granted_scopes or scopes):
        raise RuntimeError("allow Gmail, Calendar and Sheets")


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
        account_path: Path | None = None,
    ) -> None:
        self.client_path = client_path
        self._account_path = account_path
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

    def account(self) -> str | None:
        """The one Gmail address that may sign in: the first line of google-account.txt in the data dir,
        else the stored sign-in's address, else None. Never logged."""
        if self._account_path is not None:
            try:
                lines = self._account_path.read_text().strip().splitlines()
            except (OSError, UnicodeDecodeError):
                lines = []
            line = lines[0].strip().lower() if lines else ""
            if ADDRESS.fullmatch(line):
                return line
        email = (self._token() or {}).get("email")
        return email.lower() if isinstance(email, str) and email else None

    def status(self) -> dict:
        data = self._token()
        return {
            "client": self.client_path.is_file(),
            "connected": data is not None,
            "connecting": self._flow is not None and self._flow.is_alive(),
            "email": data.get("email") if data else None,
            "error": self._error,
        }

    def granted_scopes(self) -> list[str]:
        """The stored sign-in's scopes, read without a call to Google."""
        scopes = ((self._token() or {}).get("creds") or {}).get("scopes") or []
        return scopes.split(" ") if isinstance(scopes, str) else list(scopes)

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
        account = self.account()
        if account is None:
            self._error = SIGN_IN_FAILED.format(
                f"put your Gmail address in {ACCOUNT_FILE} in the data folder"
            )
            return
        try:
            token = self._run_flow(json.loads(self.client_path.read_text()), SCOPES)
            creds = Credentials.from_authorized_user_info(token, SCOPES)
            email = self._fetch_email(creds)
        except Exception as e:
            self._error = SIGN_IN_FAILED.format(_reason(e))
            return
        if email.lower() != account:
            if token.get("refresh_token"):
                self._revoke(token["refresh_token"])
            self._error = SIGN_IN_FAILED.format("signed in as another account")
            return
        # The replaced token is not revoked: Google would end the app's whole grant, the new token's too.
        data = {"creds": token, "email": email}
        self._store.save(data)
        self._set(data, creds, None)

    def credentials(self) -> Credentials:
        """Valid credentials, refreshed in memory if needed. Raises NotConnected; a refused grant
        (revoked, expired, password changed) signs Waypoint out so nothing retries it."""
        data = self._token()
        if data is None:
            raise NotConnected(NOT_CONNECTED)
        with self._lock:
            creds = self._creds
        if creds is None:
            # The scopes this token was granted: a refresh sends them, and asking for one never granted
            # (Sheets, for a sign-in from before G2) would fail and stop the mail sync too.
            creds = Credentials.from_authorized_user_info(data["creds"])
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


def sheets_allowed(creds: Credentials) -> bool:
    """G2: whether this sign-in allowed the Sheet; one from before G2 needs Connect Google again."""
    return SHEETS_SCOPE in (creds.scopes or ())


def default_auth(data_dir: Path) -> GoogleAuth:
    auth = GoogleAuth(
        data_dir / CLIENT_FILE,
        KeychainStore(),
        lambda cfg, scopes: run_flow(cfg, scopes, auth.account()),
        account_path=data_dir / ACCOUNT_FILE,
    )
    return auth


def session_api(creds: Credentials) -> GoogleApi:
    return GoogleApi(AuthorizedSession(creds))


def api_for(app) -> GoogleApi:
    """The Google client for a request; 503 when signed out or Google can't refresh the token."""
    try:
        creds = app.state.google.credentials()
    except NotConnected:
        raise HTTPException(503, NOT_CONNECTED) from None
    except (RefreshError, TransportError):  # TransportError: offline while the token needs a refresh
        raise HTTPException(503, "Google did not answer") from None
    return app.state.api_factory(creds)


router = APIRouter(prefix="/api/google")


def _auth(request: Request) -> GoogleAuth:
    return request.app.state.google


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
