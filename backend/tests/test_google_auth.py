import threading
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from google.auth.exceptions import RefreshError
from google_fixtures import ACCOUNT, SECRETS, TOKEN, MemoryStore, make_auth, settle, stored

from waypoint.app import create_app
from waypoint.google_auth import SCOPES, SHEETS_SCOPE, NotConnected, sheets_allowed


def api(settings, auth):
    return TestClient(create_app(settings, google=auth), base_url="http://127.0.0.1:8787")


def test_scopes_are_read_only_but_the_sheet():
    assert SCOPES == [
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/calendar.readonly",
        "https://www.googleapis.com/auth/spreadsheets",  # G2: written only through sheets.py
    ]
    assert SHEETS_SCOPE == SCOPES[2]


def test_a_token_from_before_the_sheet_refreshes_with_its_own_scopes(tmp_path):
    """Refresh sends the scope list; asking for one never granted would fail, and stop the mail sync."""
    old = dict(TOKEN, scopes=SCOPES[:2])
    seen = []
    expired = dict(old, expiry=(datetime.now(UTC) - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))

    def refresh(creds):
        seen.append(list(creds.scopes))
        creds.token = "ya29.fresh"
        creds.expiry = datetime.now(UTC).replace(tzinfo=None) + timedelta(hours=1)

    auth = make_auth(tmp_path, store=MemoryStore(stored(expired)), refresh=refresh)
    creds = auth.credentials()
    assert seen == [SCOPES[:2]]
    assert sheets_allowed(creds) is False
    assert sheets_allowed(make_auth(tmp_path, store=MemoryStore(stored())).credentials()) is True


def test_status_without_client_json(settings, tmp_path):
    with api(settings, make_auth(tmp_path, client=False)) as c:
        body = c.get("/api/google/status").json()
        assert {k: body[k] for k in ("client", "connected", "connecting", "email", "error")} == {
            "client": False,
            "connected": False,
            "connecting": False,
            "email": None,
            "error": None,
        }


def test_connect_saves_the_token_and_reports_the_email(settings, tmp_path):
    store = MemoryStore()
    auth = make_auth(tmp_path, store=store)
    with api(settings, auth) as c:
        r = c.post("/api/google/connect")
        assert r.status_code == 202
        assert r.json() == {"started": True}
        settle(auth)
        body = c.get("/api/google/status").json()
    assert body["connected"] is True
    assert body["email"] == ACCOUNT
    assert body["error"] is None
    assert store.data == stored()


def test_connect_needs_the_client_json(settings, tmp_path):
    with api(settings, make_auth(tmp_path, client=False)) as c:
        r = c.post("/api/google/connect")
    assert r.status_code == 409
    assert r.json() == {"detail": f"Put the Google client JSON at {tmp_path / 'google-client.json'}"}


def test_token_never_appears_in_responses(settings, tmp_path):
    auth = make_auth(tmp_path)
    with api(settings, auth) as c:
        texts = [c.post("/api/google/connect").text]
        settle(auth)
        texts.append(c.get("/api/google/status").text)
        texts.append(c.post("/api/google/disconnect").text)
    for text in texts:
        for secret in SECRETS:
            assert secret not in text


def test_invalid_grant_disconnects(tmp_path):
    expired = dict(TOKEN, expiry=(datetime.now(UTC) - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))
    store = MemoryStore(stored(expired))
    calls = []

    def refresh(creds):
        calls.append(1)
        raise RefreshError("invalid_grant: Token has been expired or revoked.", {"error": "invalid_grant"})

    auth = make_auth(tmp_path, store=store, refresh=refresh)
    with pytest.raises(NotConnected):
        auth.credentials()
    assert store.data is None
    status = auth.status()
    assert status["connected"] is False
    assert status["error"] == "Google not connected"
    with pytest.raises(NotConnected):
        auth.credentials()
    assert len(calls) == 1  # no retry loop once the grant is gone


def test_a_transient_refresh_failure_keeps_the_token(tmp_path):
    expired = dict(TOKEN, expiry=(datetime.now(UTC) - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))
    store = MemoryStore(stored(expired))

    def refresh(creds):
        raise RefreshError("Connection reset by peer")

    auth = make_auth(tmp_path, store=store, refresh=refresh)
    with pytest.raises(RefreshError):
        auth.credentials()
    assert store.data is not None
    assert auth.status()["connected"] is True


def test_access_tokens_refresh_in_memory_only(tmp_path):
    expired = dict(TOKEN, expiry=(datetime.now(UTC) - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))
    store = MemoryStore(stored(expired))

    def refresh(creds):
        creds.token = "ya29.fresh"
        creds.expiry = datetime.now(UTC).replace(tzinfo=None) + timedelta(hours=1)

    auth = make_auth(tmp_path, store=store, refresh=refresh)
    assert auth.credentials().token == "ya29.fresh"
    assert store.saves == 0


def test_one_flow_at_a_time(tmp_path):
    release = threading.Event()
    runs = []

    def flow(cfg, scopes):
        runs.append(1)
        release.wait(3)
        return dict(TOKEN)

    auth = make_auth(tmp_path, flow=flow)
    assert auth.connect() is True
    assert auth.connect() is False
    assert auth.status()["connecting"] is True
    release.set()
    assert settle(auth)["connected"] is True
    assert len(runs) == 1


def test_connect_refuses_another_account(tmp_path):
    revoked = []
    store = MemoryStore()
    auth = make_auth(tmp_path, store=store, email="someone@example.edu", revoked=revoked)
    auth.connect()
    status = settle(auth)
    assert status["connected"] is False
    assert status["error"] == "Google sign-in failed: signed in as another account"
    assert store.data is None
    assert revoked == [TOKEN["refresh_token"]]


def test_reconnect_leaves_the_replaced_token_alone(tmp_path):
    """Google ends the app's whole grant on a revoke, the new token's included (live, 2026-12-07)."""
    revoked = []
    store = MemoryStore(stored(dict(TOKEN, refresh_token="1//old-refresh-token")))
    auth = make_auth(tmp_path, store=store, revoked=revoked)
    auth.connect()
    settle(auth)
    assert store.data == stored()
    assert revoked == []


def test_disconnect_clears_and_revokes(settings, tmp_path):
    revoked = []
    store = MemoryStore(stored())
    auth = make_auth(tmp_path, store=store, revoked=revoked)
    with api(settings, auth) as c:
        assert c.post("/api/google/disconnect").json() == {"ok": True}
        assert c.get("/api/google/status").json()["connected"] is False
    assert store.data is None
    assert revoked == [TOKEN["refresh_token"]]
    with pytest.raises(NotConnected):
        auth.credentials()


def test_the_account_comes_from_the_file(tmp_path):
    auth = make_auth(
        tmp_path, store=MemoryStore(stored(email="other@example.com")), account="  Me@Example.com \n"
    )
    assert auth.account() == ACCOUNT


def test_the_account_comes_from_the_stored_sign_in(tmp_path):
    auth = make_auth(tmp_path, store=MemoryStore(stored(email="Me@Example.com")), account=None)
    assert auth.account() == ACCOUNT


def test_no_account_without_a_file_or_a_sign_in(tmp_path):
    assert make_auth(tmp_path, account=None).account() is None


def test_a_bad_line_in_the_file_is_ignored(tmp_path):
    auth = make_auth(tmp_path, account="not an address")
    assert auth.account() is None
    auth = make_auth(tmp_path / "b", store=MemoryStore(stored()), account="nope")
    assert auth.account() == ACCOUNT


def test_sign_in_with_no_account_is_refused_before_any_flow(tmp_path):
    runs = []
    auth = make_auth(tmp_path, account=None, flow=lambda cfg, scopes: runs.append(1))
    auth.connect()
    status = settle(auth)
    assert runs == []
    assert "google-account.txt" in status["error"]
    assert status["connected"] is False


def test_a_failed_sign_in_says_why(tmp_path):
    store = MemoryStore(stored())

    def flow(cfg, scopes):
        raise RuntimeError("access_denied")

    auth = make_auth(tmp_path, store=store, flow=flow)
    auth.connect()
    status = settle(auth)
    assert status["error"] == "Google sign-in failed: access_denied"
    assert status["connected"] is True  # the old token still works
    assert store.data == stored()


def test_the_loopback_waits_past_stray_connections():
    import socket
    import urllib.error
    import urllib.request

    from waypoint.google_auth import LoopbackReceiver

    rx = LoopbackReceiver()
    got = []
    t = threading.Thread(target=lambda: got.append(rx.wait(3)))
    t.start()
    try:
        socket.create_connection(("127.0.0.1", rx.port)).close()  # Chrome's speculative connection
        with pytest.raises(urllib.error.HTTPError):
            urllib.request.urlopen(f"http://127.0.0.1:{rx.port}/favicon.ico", timeout=2)
        page = urllib.request.urlopen(f"http://127.0.0.1:{rx.port}/?state=s&code=abc", timeout=2).read()
        t.join(3)
    finally:
        rx.close()
    assert b"signed in" in page
    assert got == [f"http://127.0.0.1:{rx.port}/?state=s&code=abc"]


def test_the_loopback_gives_up_after_its_timeout():
    from waypoint.google_auth import LoopbackReceiver

    rx = LoopbackReceiver()
    try:
        with pytest.raises(TimeoutError):
            rx.wait(0.3)
    finally:
        rx.close()


def test_a_sign_in_missing_a_scope_is_refused_without_a_revoke(monkeypatch):
    """Google's consent page lets me untick Sheets. Its new token shares one grant with the token in use, and
    Google ends the whole grant on a revoke, so the sign-in is refused and nothing is revoked."""
    from types import SimpleNamespace

    from waypoint import google_auth

    revoked = []
    monkeypatch.setattr(google_auth, "revoke_token", revoked.append)
    partial = SimpleNamespace(granted_scopes=SCOPES[:2], refresh_token="1//new")
    with pytest.raises(RuntimeError, match="allow Gmail, Calendar and Sheets"):
        google_auth.require_scopes(partial, SCOPES)
    google_auth.require_scopes(SimpleNamespace(granted_scopes=SCOPES, refresh_token="1//ok"), SCOPES)
    assert revoked == []
