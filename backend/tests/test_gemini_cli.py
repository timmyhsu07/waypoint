"""K13: Gemini through the Gemini CLI on my Google login. A fake runner stands in for `gemini`: no process,
no network."""

import json
import subprocess
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from llm_fakes import FakeBackend, fake_backends
from pydantic import BaseModel

from waypoint.db import connect
from waypoint.llm.backends.base import BackendError
from waypoint.llm.backends.gemini_cli import GeminiCli
from waypoint.llm.jobs import JOBS, set_order
from waypoint.llm.limits import classify
from waypoint.llm.models import PROVIDERS, parse_spec
from waypoint.llm.router import NoModelAvailable, Router

GEM = parse_spec("gemini:default")
T0 = datetime(2026, 12, 7, 10, 0, tzinfo=ZoneInfo("America/New_York"))
SCHEMA = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}},
    "required": ["ok"],
    "additionalProperties": False,
}
STATS = {
    "models": {
        "gemini-2.5-flash": {
            "tokens": {
                "prompt": 2400,
                "candidates": 12,
                "total": 2430,
                "cached": 400,
                "thoughts": 18,
                "tool": 0,
            }
        }
    }
}


class Ok(BaseModel):
    ok: bool


def arg(cmd: list[str], flag: str) -> str:
    return cmd[cmd.index(flag) + 1]


class FakeGemini:
    """Records each call and answers with the CLI's --output-format json document."""

    def __init__(self, response='{"ok": true}', stats=STATS, error=None, returncode=0, stderr="", pre=""):
        self.response = response
        self.stats = stats
        self.error = error
        self.returncode = returncode
        self.stderr = stderr
        self.pre = pre  # a line the CLI prints before its JSON ("Loaded cached credentials.")
        self.calls = []

    def __call__(self, cmd, input_text, env, cwd):
        work = Path(cwd)
        settings = work / ".gemini" / "settings.json"
        self.calls.append(
            {
                "cmd": cmd,
                "input": input_text,
                "env": env,
                "work": work,
                "work_files": sorted(p.relative_to(work).as_posix() for p in work.rglob("*") if p.is_file()),
                "settings": json.loads(settings.read_text()) if settings.exists() else None,
                "system": Path(env["GEMINI_SYSTEM_MD"]).read_text(),
            }
        )
        doc = {"error": self.error} if self.error else {"response": self.response, "stats": self.stats}
        return subprocess.CompletedProcess(cmd, self.returncode, self.pre + json.dumps(doc), self.stderr)


def signed_in(tmp_path: Path, auth: str = "oauth-personal") -> Path:
    home = tmp_path / ".gemini"
    home.mkdir()
    (home / "oauth_creds.json").write_text("{}")
    (home / "settings.json").write_text(json.dumps({"security": {"auth": {"selectedType": auth}}}))
    return home


@pytest.fixture
def make(settings):
    def make(backends):
        return Router(
            lambda: connect(settings.db_path),
            backends,
            daily_token_cap=300_000,
            api_daily_usd_cap=0.25,
            now=lambda: T0,
        )

    return make


def test_gemini_is_an_account_and_a_model():
    assert PROVIDERS["gemini"] == "Gemini"
    assert (GEM.provider, GEM.id, GEM.price_in, GEM.price_out) == ("gemini", "default", 0.0, 0.0)
    assert "gemini:default" in JOBS["test"].order


def test_gemini_runs_headless_with_no_tools_and_only_the_google_login(monkeypatch, tmp_path):
    for key in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_USE_VERTEXAI", "GOOGLE_CLOUD_PROJECT"):
        monkeypatch.setenv(key, "should-not-pass")
    fake = FakeGemini()
    raw = GeminiCli("/opt/x/gemini", runner=fake, home=signed_in(tmp_path)).run(
        GEM, "SYSTEM TEXT", "the prompt", SCHEMA, 700
    )
    (c,) = fake.calls
    cmd = c["cmd"]
    assert cmd[0] == "/opt/x/gemini"
    assert arg(cmd, "--output-format") == "json"
    assert arg(cmd, "--extensions") == "none" and arg(cmd, "--allowed-mcp-server-names") == "none"
    assert "-m" not in cmd  # default: the CLI picks the model
    # The prompt goes on stdin, the system text (and schema) in GEMINI_SYSTEM_MD: neither is in argv.
    assert c["input"] == "the prompt"
    assert not any("the prompt" in a or "SYSTEM TEXT" in a for a in cmd)
    assert c["system"].startswith("SYSTEM TEXT")
    assert json.dumps(SCHEMA) in c["system"] and "only one JSON object" in c["system"]
    # An empty folder but for its settings, which turn every tool off.
    assert c["work_files"] == [".gemini/settings.json"]
    excluded = set(c["settings"]["tools"]["exclude"])
    assert {"run_shell_command", "google_web_search", "web_fetch", "read_file", "write_file"} <= excluded
    assert not c["work"].exists()  # gone afterwards
    for key in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_USE_VERTEXAI", "GOOGLE_CLOUD_PROJECT"):
        assert key not in c["env"], key
    assert "/opt/x" in c["env"]["PATH"].split(":")  # node for the gemini script, under launchd too
    assert raw.data == {"ok": True}
    # Input less the cached part; output with the model's thinking, which counts against the plan too.
    assert (raw.tokens_in, raw.cache_read, raw.tokens_out, raw.est_cost_usd) == (2000, 400, 30, 0.0)
    assert raw.model == "gemini-2.5-flash"


def test_a_text_answer_needs_no_json(tmp_path):
    fake = FakeGemini(response="pong")
    raw = GeminiCli("/opt/x/gemini", runner=fake, home=signed_in(tmp_path)).run(GEM, "s", "p", None, 50)
    assert raw.text == "pong" and raw.data is None
    assert "only one JSON object" not in fake.calls[0]["system"]


def test_a_fenced_or_prefixed_json_answer_still_parses(tmp_path):
    home = signed_in(tmp_path)
    fenced = FakeGemini(response='```json\n{"ok": false}\n```')
    assert GeminiCli("g", runner=fenced, home=home).run(GEM, "s", "p", SCHEMA, 50).data == {"ok": False}
    noisy = FakeGemini(pre="Loaded cached credentials.\n")
    assert GeminiCli("g", runner=noisy, home=home).run(GEM, "s", "p", SCHEMA, 50).data == {"ok": True}


def test_an_answer_that_is_not_json_is_an_output_failure(tmp_path):
    fake = FakeGemini(response="Sure! Here is the label you asked for.")
    with pytest.raises(BackendError) as e:
        GeminiCli("g", runner=fake, home=signed_in(tmp_path)).run(GEM, "s", "p", SCHEMA, 50)
    assert e.value.output and "Sure" not in e.value.message  # the reply never goes in an error


def test_a_quota_error_is_a_limit_cooldown(conn, make, tmp_path):
    error = {"type": "Error", "message": "Quota exceeded for quota metric. RESOURCE_EXHAUSTED", "code": 429}
    fake = FakeGemini(error=error, returncode=1)
    router = make({"gemini": GeminiCli("g", runner=fake, home=signed_in(tmp_path))})
    set_order(conn, "triage", ["gemini:default"])
    with pytest.raises(NoModelAvailable):
        router.call("triage", "mail", Ok, system="s")
    (cool,) = router.status()["cooldowns"]
    assert (cool["key"], cool["kind"]) == ("gemini", "limit")
    (row,) = conn.execute("SELECT * FROM runs").fetchall()
    assert (row["backend"], row["model"], row["error_kind"]) == ("gemini", "gemini:default", "limit")
    # Without a status code the words still say limit.
    err = BackendError("RESOURCE_EXHAUSTED: Quota exceeded")
    assert classify(GEM, err, T0).kind == "limit"


def test_a_crash_reports_stderr_never_stdout(tmp_path):
    fake = FakeGemini(response="SECRET-REPLY", returncode=1, stderr="boom\nFatal: something broke\n")
    with pytest.raises(BackendError) as e:
        GeminiCli("g", runner=fake, home=signed_in(tmp_path)).run(GEM, "s", "p", None, 50)
    assert e.value.message == "Fatal: something broke" and "SECRET" not in e.value.message
    assert not e.value.output


def test_a_timeout_and_a_missing_cli_are_failures(tmp_path):
    def slow(cmd, input_text, env, cwd):
        raise subprocess.TimeoutExpired(cmd, 180)

    home = signed_in(tmp_path)
    with pytest.raises(BackendError, match="timed out"):
        GeminiCli("g", runner=slow, home=home).run(GEM, "s", "p", None, 50)
    with pytest.raises(BackendError, match="gemini CLI not found"):
        GeminiCli("/no/such/gemini", home=home).run(GEM, "s", "p", None, 50)


def test_gemini_refuses_images(tmp_path):
    img = tmp_path / "frame.png"
    img.write_bytes(b"png")
    b = GeminiCli("g", runner=FakeGemini(), home=signed_in(tmp_path))
    assert b.reads_images is False
    with pytest.raises(BackendError, match="can't read images"):
        b.run(GEM, "s", "p", None, 50, images=(img,))


def test_connected_needs_the_cli_and_a_google_sign_in(tmp_path):
    t = [0.0]
    home = signed_in(tmp_path)
    b = GeminiCli("g", runner=FakeGemini(), home=home, clock=lambda: t[0])
    assert b.connected() is True
    (home / "oauth_creds.json").unlink()
    t[0] = 59
    assert b.connected() is True  # checked at most once a minute
    t[0] = 61
    assert b.connected() is False
    # An API key or Vertex sign-in would bill a key: only the Google account counts.
    other = tmp_path / "other"
    other.mkdir()
    assert GeminiCli("g", runner=FakeGemini(), home=signed_in(other, "gemini-api-key")).connected() is False
    third = tmp_path / "third"
    third.mkdir()
    assert GeminiCli("/no/such/gemini", home=signed_in(third)).connected() is False


def test_the_test_button_reaches_gemini(conn, make):
    b = fake_backends()
    b["gemini"] = FakeBackend("gemini", [{"ok": True}])
    r = make(b).test("gemini")
    assert (r.provider, r.model) == ("gemini", "gemini:default")
    gemini = next(p for p in make(b).status()["providers"] if p["id"] == "gemini")
    assert (gemini["name"], gemini["kind"], gemini["connected"]) == ("Gemini", "subscription", True)
    assert "gemini:default" in make(b).status()["choices"]
