import json
import subprocess
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from google_fixtures import make_auth
from llm_fakes import FakeBackend, fake_backends
from pydantic import BaseModel

from waypoint.app import create_app
from waypoint.db import connect
from waypoint.llm import cooldowns
from waypoint.llm.backends.anthropic_api import AnthropicApi
from waypoint.llm.backends.base import BackendError
from waypoint.llm.backends.claude_cli import ClaudeCli
from waypoint.llm.jobs import set_order
from waypoint.llm.keychain import MemoryKeychain
from waypoint.llm.router import (
    NoModelAvailable,
    PromptTooLarge,
    Router,
    RouterError,
    TokenCapReached,
    describe,
)
from waypoint.runlog import log_run

NY = ZoneInfo("America/New_York")
T0 = datetime(2026, 12, 5, 10, 0, tzinfo=NY)
AT_3PM = datetime(2026, 12, 5, 15, 0, tzinfo=NY)
LIMIT = "You've hit your session limit · resets 3pm"


class Ok(BaseModel):
    ok: bool


class Clock:
    def __init__(self):
        self.t = T0

    def __call__(self):
        return self.t


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def make(conn, settings, clock):
    def make(backends, cap=300_000, usd=0.25):
        return Router(
            lambda: connect(settings.db_path), backends, daily_token_cap=cap, api_daily_usd_cap=usd, now=clock
        )

    return make


def runs(conn):
    return [dict(r) for r in conn.execute("SELECT * FROM runs ORDER BY id")]


def ms(t):
    return int(t.timestamp() * 1000)


def test_pro_answers_first(conn, make):
    b = fake_backends(pro=[{"ok": True}])
    r = make(b).call("test", "ping", Ok, system="s")
    assert (r.provider, r.data, r.attempts) == ("claude", Ok(ok=True), 1)
    (row,) = runs(conn)
    assert (row["result"], row["job"], row["feature_id"], row["backend"]) == ("ok", "test", "K8", "claude")
    assert row["model"] == "claude:haiku" and row["call_id"] and row["error_kind"] is None
    assert b["claude"].calls[0]["max_output_tokens"] == 50
    assert b["claude"].calls[0]["schema"]["additionalProperties"] is False


def test_pro_limit_falls_back_to_the_api(conn, make):
    b = fake_backends(pro=[BackendError(LIMIT)], api=[{"ok": True}, {"ok": True}, {"ok": True}])
    router = make(b)
    r = router.call("test", "ping", Ok, system="s")
    assert (r.provider, r.attempts) == ("anthropic", 2)
    first, second = runs(conn)
    assert first["call_id"] == second["call_id"]
    assert (first["error_kind"], first["cooldown_until_ms"]) == ("limit", ms(AT_3PM))
    assert second["result"] == "ok" and second["backend"] == "anthropic"
    router.call("test", "ping", Ok, system="s")
    assert len(b["claude"].calls) == 1  # skipped while it cools down
    # A restart (a new router on the same database) still skips Pro.
    make(b).call("test", "ping", Ok, system="s")
    assert len(b["claude"].calls) == 1


def test_pro_comes_back_when_its_cooldown_ends(conn, make, clock):
    b = fake_backends(pro=[BackendError(LIMIT), {"ok": True}], api=[{"ok": True}])
    router = make(b)
    router.call("test", "ping", Ok, system="s")
    clock.t = AT_3PM + timedelta(minutes=1)
    assert router.call("test", "ping", Ok, system="s").provider == "claude"


def test_no_key_and_pro_limited_says_both(conn, make):
    b = fake_backends(pro=[BackendError(LIMIT)], api_connected=False)
    router = make(b)
    with pytest.raises(NoModelAvailable) as e:
        router.call("test", "ping", Ok, system="s")
    assert e.value.until == AT_3PM
    assert "Anthropic API: no key" in e.value.message
    with pytest.raises(NoModelAvailable) as e:
        router.call("test", "ping", Ok, system="s")
    assert "Claude Pro at its limit until 3:00 PM" in e.value.message
    assert "Anthropic API: no key" in e.value.message
    assert e.value.until == AT_3PM and e.value.kind == "unavailable"
    last = runs(conn)[-1]
    assert last["error_kind"] == "unavailable" and "Anthropic API: no key" in last["error"]
    assert len(runs(conn)) == 2  # the limited attempt, then one row for the call that tried nothing


def test_output_failures_move_on_and_stop_after_two(conn, make):
    b = fake_backends(pro=[{"wrong": 1}], api=[{"ok": True}])
    r = make(b).call("test", "ping", Ok, system="s")
    assert r.provider == "anthropic"
    assert runs(conn)[0]["error_kind"] == "output" and runs(conn)[0]["cooldown_until_ms"] is None
    assert cooldowns.active(conn, T0) == []
    b = fake_backends(pro=[BackendError("cut off", output=True)], api=[{"bad": 1}])
    set_order(conn, "triage", ["claude:sonnet", "anthropic:claude-sonnet-5-5", "claude:haiku"])
    with pytest.raises(RouterError) as e:
        make(b).call("triage", "mail", Ok, system="s")
    assert e.value.kind == "output"
    assert [c["model"] for c in b["claude"].calls] == ["claude:sonnet"]  # claude:haiku, third, never tried


def test_caps(conn, make):
    b = fake_backends(pro=[], api=[])
    with pytest.raises(PromptTooLarge):
        make(b).call("test", "x" * 300_001, Ok, system="s")
    assert b["claude"].calls == [] and runs(conn)[-1]["error_kind"] == "too_large"
    log_run(conn, job="seed", feature_id="K2", tokens_in=300_000, now=T0)
    with pytest.raises(TokenCapReached):
        make(b).call("test", "ping", Ok, system="s")
    assert runs(conn)[-1]["error_kind"] == "cap"
    n = len(runs(conn))
    b = fake_backends(pro=[BackendError(LIMIT)], api=[{"ok": True}])
    log_run(conn, job="seed", feature_id="K2", backend="anthropic", est_cost_usd=0.25, now=T0)
    with pytest.raises(NoModelAvailable) as e:
        make(b, cap=10**9).call("test", "ping", Ok, system="s")
    assert "Anthropic API: daily spend cap reached" in e.value.message
    assert b["anthropic"].calls == []
    assert len(runs(conn)) == n + 2  # the seed and Pro's limited attempt


def test_nothing_private_reaches_the_log(conn, make):
    def garbage(cmd, input_text, env, cwd):
        return subprocess.CompletedProcess(cmd, 0, "SECRET-STDOUT not json", "")

    b = fake_backends(api=["unused"])
    b["claude"] = ClaudeCli(runner=garbage)
    b["anthropic"] = FakeBackend("anthropic", [{"ok": True, "note": "SECRET-OUT"}])

    class Noted(BaseModel):
        ok: bool
        note: str

    r = make(b).call("test", "SECRET-IN please", Noted, system="SECRET-IN system")
    assert r.data.note == "SECRET-OUT"
    blob = json.dumps(runs(conn))
    for marker in ["SECRET-IN", "SECRET-OUT", "SECRET-STDOUT"]:
        assert marker not in blob


def test_test_ignores_and_clears_cooldowns(conn, make):
    cooldowns.put(conn, "claude", "limit", AT_3PM, "limit")
    cooldowns.put(conn, "claude:sonnet", "missing", AT_3PM, "missing")
    b = fake_backends(pro=[{"ok": True}])
    r = make(b).test("claude")
    assert r.provider == "claude" and b["claude"].calls[0]["model"] == "claude:haiku"
    assert cooldowns.active(conn, T0) == []


def test_test_on_ollama_uses_its_first_model(conn, make):
    b = fake_backends(local=[{"ok": True}], local_models=["qwen3:8b", "llama3.2:3b"])
    assert make(b).test("ollama").model == "ollama:qwen3:8b"
    with pytest.raises(NoModelAvailable) as e:
        make(fake_backends()).test("ollama")
    assert "Ollama: not running" in e.value.message
    with pytest.raises(ValueError):
        make(b).test("openai")


def put_setting(conn, key, value):
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, json.dumps(value)))
    conn.commit()


def test_saved_order_and_cap_are_used(conn, make):
    put_setting(conn, "llm.order.triage", ["ollama:qwen3:8b"])
    b = fake_backends(local=[{"ok": True}], local_models=["qwen3:8b"])
    r = make(b).call("triage", "mail", Ok, system="s")
    assert (r.provider, r.model) == ("ollama", "ollama:qwen3:8b")
    put_setting(conn, "llm.order.triage", ["claude:opus"])
    b = fake_backends(pro=[{"ok": True}])
    assert make(b).call("triage", "mail", Ok, system="s").model == "claude:haiku"
    put_setting(conn, "llm.daily_token_cap", 10_000)
    log_run(conn, job="seed", feature_id="K2", tokens_in=10_000, now=T0)
    with pytest.raises(TokenCapReached):
        make(fake_backends()).call("triage", "mail", Ok, system="s")


def test_unknown_job_is_a_value_error(make):
    with pytest.raises(ValueError):
        make(fake_backends()).call("nope", "x", Ok, system="s")


def test_describe():
    c = cooldowns.Cooldown("claude", "limit", AT_3PM, "x")
    assert describe(c, T0) == "Claude Pro at its limit until 3:00 PM"
    c = cooldowns.Cooldown("anthropic:claude-sonnet-5-5", "busy", T0 + timedelta(days=3), "x")
    assert describe(c, T0) == "Anthropic API claude-sonnet-5-5 busy until Tue 10:00 AM"


def test_status_shape(conn, make):
    b = fake_backends(pro=[BackendError(LIMIT)], api=[{"ok": True}, {"ok": True}], local_models=["qwen3:8b"])
    router = make(b)
    router.call("test", "ping", Ok, system="s")  # two rows: limit, then the API
    router.call("triage", "mail", Ok, system="s")  # one row: the API (Pro cools down)
    s = router.status()
    assert set(s) == {"providers", "jobs", "choices", "runs", "cap", "cooldowns"}
    p = {x["id"]: x for x in s["providers"]}
    assert list(p) == ["claude", "anthropic", "ollama", "chatgpt", "gemini"]
    assert [p[k]["kind"] for k in p] == ["subscription", "api key", "local", "subscription", "subscription"]
    assert p["claude"]["cooldown"]["kind"] == "limit"
    assert p["claude"]["cooldown"]["text"] == "Claude Pro at its limit until 3:00 PM"
    assert p["anthropic"]["cooldown"] is None and p["anthropic"]["connected"] is True
    assert p["anthropic"]["today"]["calls"] == 2 and p["anthropic"]["today"]["tokens"] == 220
    assert p["anthropic"]["today"]["est_cost_usd"] == pytest.approx(0.0004)
    jobs = {j["job"]: j for j in s["jobs"]}
    assert list(jobs) == ["story_internships", "test"]  # only what something calls (0.19 T4)
    assert (jobs["story_internships"]["default"], jobs["story_internships"]["editable"]) == (True, True)
    t = jobs["test"]
    assert (t["feature_id"], t["default"], t["editable"], t["tokens_today"]) == ("K8", True, False, 110)
    assert t["order"][0] == {
        "spec": "claude:haiku",
        "provider": "claude",
        "model": "haiku",
        "blocked": "limit",
    }
    assert t["order"][1]["blocked"] is None
    assert jobs["test"]["editable"] is False
    assert s["choices"] == [
        "claude:haiku",
        "claude:sonnet",
        "anthropic:claude-haiku-5-5",
        "anthropic:claude-sonnet-5-5",
        "chatgpt:default",
        "gemini:default",
        "ollama:qwen3:8b",
    ]
    assert [r["error_kind"] for r in s["runs"]] == [None, None, "limit"]  # newest first
    assert [r["fell_back"] for r in s["runs"]] == [False, False, True]
    assert set(s["runs"][0]) == {"ts", "job", "provider", "model", "tokens", "error_kind", "fell_back"}
    assert s["cap"] == {
        "tokens_today": 220,
        "daily_token_cap": 300_000,
        "api_usd_today": pytest.approx(0.0004),
        "api_daily_usd_cap": 0.25,
    }
    (c,) = s["cooldowns"]
    assert (c["key"], c["kind"], c["text"]) == ("claude", "limit", "Claude Pro at its limit until 3:00 PM")
    assert c["until"] == AT_3PM.isoformat()


def test_app_has_a_router(settings, tmp_path):
    kc = MemoryKeychain()
    app = create_app(settings, google=make_auth(tmp_path / "g", client=False), keychain=kc)
    with TestClient(app, base_url="http://127.0.0.1:8787"):
        assert isinstance(app.state.llm, Router)
        assert app.state.keychain is kc
        api = app.state.llm.backends["anthropic"]
        assert isinstance(api, AnthropicApi) and api.connected() is False
        kc.write("anthropic-api", "sk-ant-api03-" + "x" * 30)
        assert api.connected() is True
