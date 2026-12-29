from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from google_fixtures import make_auth
from llm_fakes import FakeBackend

from waypoint.app import create_app
from waypoint.db import connect
from waypoint.llm import cooldowns
from waypoint.llm.backends.anthropic_api import AnthropicApi
from waypoint.llm.backends.base import BackendError
from waypoint.llm.keychain import ANTHROPIC_ACCOUNT, KeychainError, MemoryKeychain

KEY = "sk-ant-api03-" + "A1b2_C3d4-" * 4
LIMIT = "You've hit your session limit · resets 3pm"
ORIGIN = {"Origin": "http://127.0.0.1:8787"}


class BrokenKeychain(MemoryKeychain):
    def write(self, account, secret):
        raise KeychainError("Couldn't save the key in the Keychain")


@pytest.fixture
def kc():
    return MemoryKeychain()


@pytest.fixture
def pro():
    return FakeBackend("claude")


@pytest.fixture
def app_client(settings, tmp_path, kc, pro):
    backends = {
        "claude": pro,
        "anthropic": AnthropicApi(lambda: kc.read(ANTHROPIC_ACCOUNT)),
        "ollama": FakeBackend("ollama", connected=False),
    }
    app = create_app(
        settings, google=make_auth(tmp_path / "g", client=False), llm_backends=backends, keychain=kc
    )
    with TestClient(app, base_url="http://127.0.0.1:8787") as c:
        yield c


def test_status_lists_the_accounts(app_client):
    s = app_client.get("/api/models").json()
    p = {x["id"]: x for x in s["providers"]}
    assert [p[k]["name"] for k in p] == ["Claude Pro", "Anthropic API", "Ollama", "ChatGPT", "Gemini"]
    assert (p["claude"]["connected"], p["anthropic"]["connected"], p["ollama"]["connected"]) == (
        True,
        False,
        False,
    )
    assert s["choices"] == [
        "claude:haiku",
        "claude:sonnet",
        "anthropic:claude-haiku-5-5",
        "anthropic:claude-sonnet-5-5",
        "chatgpt:default",
        "gemini:default",
    ]


def test_save_and_remove_a_key(app_client, kc, settings):
    c = connect(settings.db_path)
    now = datetime.now().astimezone()
    cooldowns.put(c, "anthropic", "auth", now + timedelta(minutes=10), "x")
    r = app_client.put("/api/models/anthropic/key", json={"key": f"  {KEY}\n"}, headers=ORIGIN)
    assert r.status_code == 200 and r.json() == {"connected": True}
    assert kc.read(ANTHROPIC_ACCOUNT) == KEY
    assert KEY not in r.text
    assert cooldowns.active(c, now) == []
    p = {x["id"]: x for x in app_client.get("/api/models").json()["providers"]}
    assert p["anthropic"]["connected"] is True
    r = app_client.delete("/api/models/anthropic/key", headers=ORIGIN)
    assert r.json() == {"connected": False} and kc.read(ANTHROPIC_ACCOUNT) is None
    c.close()


@pytest.mark.parametrize(
    "body",
    [
        {"key": "sk-bad-SECRET123"},
        {"key": ["sk-ant-SECRET123" + "x" * 30]},
        {"nope": "SECRET123"},
        "SECRET123",
    ],
)
def test_a_bad_key_is_never_echoed(app_client, kc, body):
    r = app_client.put("/api/models/anthropic/key", json=body, headers=ORIGIN)
    assert r.status_code == 422
    assert r.json() == {"detail": "That isn't an Anthropic API key (it starts with sk-ant-)"}
    assert "SECRET123" not in r.text and kc.items == {}


def test_a_keychain_failure_is_503(settings, tmp_path):
    app = create_app(
        settings,
        google=make_auth(tmp_path / "g", client=False),
        keychain=BrokenKeychain(),
        llm_backends={"claude": FakeBackend("claude")},
    )
    with TestClient(app, base_url="http://127.0.0.1:8787") as c:
        r = c.put("/api/models/anthropic/key", json={"key": KEY}, headers=ORIGIN)
    assert r.status_code == 503 and r.json() == {"detail": "Couldn't save the key in the Keychain"}
    assert KEY not in r.text


def test_test_reports_ok_and_failure(app_client, pro):
    pro.answers = [{"ok": True}, BackendError(LIMIT)]
    r = app_client.post("/api/models/claude/test", headers=ORIGIN).json()
    assert r == {"ok": True, "model": "claude:haiku", "ms": 12, "tokens": 110}
    r = app_client.post("/api/models/claude/test", headers=ORIGIN).json()
    assert (r["ok"], r["kind"]) == (False, "limit")
    assert r["message"].startswith("Claude Pro at its limit until ")
    r = app_client.post("/api/models/anthropic/test", headers=ORIGIN).json()
    assert r == {"ok": False, "kind": "unavailable", "message": "Anthropic API: no key"}
    assert app_client.post("/api/models/openai/test", headers=ORIGIN).status_code == 404


def test_check_asks_the_sign_in_and_calls_no_model(app_client, pro, settings):
    def check(p):
        return app_client.post(f"/api/models/{p}/check", headers=ORIGIN).json()

    assert check("claude") == {"ok": True, "message": "Signed in"}
    pro.sign_in = False
    assert check("claude") == {"ok": False, "message": "Claude Pro: not signed in"}
    pro.sign_in = BackendError("Couldn't reach it")
    assert check("claude") == {"ok": False, "message": "Couldn't reach it"}
    assert check("anthropic") == {"ok": False, "message": "Anthropic API: no key"}
    assert check("ollama") == {"ok": False, "message": "Ollama: not running"}
    assert app_client.post("/api/models/openai/check", headers=ORIGIN).status_code == 404
    assert pro.calls == []
    conn = connect(settings.db_path)
    assert conn.execute("SELECT COUNT(*) FROM runs").fetchone()[0] == 0
    conn.close()


def test_get_changes_nothing(app_client, settings):
    def counts():
        c = connect(settings.db_path)
        try:
            return [
                c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                for t in ("runs", "cooldowns", "settings")
            ]
        finally:
            c.close()

    before = counts()
    app_client.get("/api/models")
    app_client.get("/api/models")
    assert counts() == before


def test_writes_need_the_page_origin(app_client, kc):
    evil = {"Origin": "https://evil.example"}
    assert app_client.put("/api/models/anthropic/key", json={"key": KEY}, headers=evil).status_code == 403
    assert app_client.delete("/api/models/anthropic/key", headers=evil).status_code == 403
    assert app_client.post("/api/models/claude/test", headers=evil).status_code == 403
    assert kc.items == {}


def test_picker_routes(app_client):
    r = app_client.put(
        "/api/models/jobs/triage", json={"order": ["claude:sonnet", "claude:haiku"]}, headers=ORIGIN
    )
    assert r.status_code == 200
    row = r.json()
    assert (row["job"], row["default"]) == ("triage", False)
    assert [m["spec"] for m in row["order"]] == ["claude:sonnet", "claude:haiku"]
    r = app_client.put("/api/models/jobs/triage", json={"order": ["claude:opus"]}, headers=ORIGIN)
    assert (r.status_code, r.json()) == (422, {"detail": "Unknown model claude:opus"})
    r = app_client.put("/api/models/jobs/triage", json={"nope": 1}, headers=ORIGIN)
    assert (r.status_code, r.json()) == (422, {"detail": "Pick at least one model"})
    r = app_client.put("/api/models/jobs/test", json={"order": ["claude:haiku"]}, headers=ORIGIN)
    assert r.status_code == 422
    assert (
        app_client.put("/api/models/jobs/nope", json={"order": ["claude:haiku"]}, headers=ORIGIN).status_code
        == 404
    )
    r = app_client.delete("/api/models/jobs/triage", headers=ORIGIN)
    assert r.json()["default"] is True
    assert [m["spec"] for m in r.json()["order"]] == ["claude:haiku", "anthropic:claude-haiku-5-5"]
    assert app_client.delete("/api/models/jobs/nope", headers=ORIGIN).status_code == 404
    evil = {"Origin": "https://evil.example"}
    assert (
        app_client.put("/api/models/jobs/triage", json={"order": ["claude:sonnet"]}, headers=evil).status_code
        == 403
    )


def test_cap_route(app_client):
    r = app_client.put("/api/models/cap", json={"daily_token_cap": 60_000}, headers=ORIGIN)
    assert r.status_code == 200
    assert r.json() == {
        "tokens_today": 0,
        "daily_token_cap": 60_000,
        "api_usd_today": 0.0,
        "api_daily_usd_cap": 0.25,
    }
    assert app_client.get("/api/models").json()["cap"]["daily_token_cap"] == 60_000
    r = app_client.put("/api/models/cap", json={"daily_token_cap": 5_000}, headers=ORIGIN)
    assert (r.status_code, r.json()) == (
        422,
        {"detail": "Pick 10,000 to 1,000,000 tokens, in steps of 10,000"},
    )
    assert app_client.put("/api/models/cap", json=[1], headers=ORIGIN).status_code == 422
    evil = {"Origin": "https://evil.example"}
    assert (
        app_client.put("/api/models/cap", json={"daily_token_cap": 70_000}, headers=evil).status_code == 403
    )


def test_usage_days_must_be_7_14_or_30(app_client):
    for bad in (0, 8, 31):
        assert app_client.get(f"/api/models/usage?days={bad}").status_code == 422
    body = app_client.get("/api/models/usage?days=7").json()
    assert len(body["days"]) == 7
    assert body["days"][-1]["date"] == date.today().isoformat()
    assert set(body["cap"]) == {"tokens_today", "daily_token_cap", "api_usd_today", "api_daily_usd_cap"}
    assert len(app_client.get("/api/models/usage").json()["days"]) == 14
