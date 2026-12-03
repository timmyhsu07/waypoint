import json
import subprocess
from pathlib import Path

import pytest

from waypoint.llm import LLMError, TokenCapReached, call
from waypoint.runlog import log_run

OK = {
    "type": "result",
    "is_error": False,
    "result": "",
    "structured_output": {"title": "Lab sync"},
    "total_cost_usd": 0.0007,
    "modelUsage": {"claude-haiku-5-5": {}},
    "usage": {
        "input_tokens": 2,
        "output_tokens": 300,
        "cache_creation_input_tokens": 1500,
        "cache_read_input_tokens": 0,
    },
}


class FakeRunner:
    """Stands in for `claude -p`: records what it was given and returns the OK payload."""

    def __init__(self):
        self.cmd = self.input = self.env = self.cwd = None

    def __call__(self, cmd, input_text, env, cwd):
        self.cmd, self.input, self.env, self.cwd = cmd, input_text, env, cwd
        return subprocess.CompletedProcess(cmd, 0, json.dumps(OK), "")


class FailingRunner:
    def __init__(self, kind):
        self.kind = kind

    def __call__(self, cmd, input_text, env, cwd):
        if self.kind == "missing":
            raise FileNotFoundError(cmd[0])
        if self.kind == "timeout":
            raise subprocess.TimeoutExpired(cmd, 120)
        if self.kind == "exit1":
            return subprocess.CompletedProcess(cmd, 1, "", "Error: something broke")
        if self.kind == "garbage":
            return subprocess.CompletedProcess(cmd, 0, "not json", "")
        if self.kind == "is_error":
            return subprocess.CompletedProcess(
                cmd, 0, json.dumps({**OK, "is_error": True, "result": "boom"}), ""
            )
        raise AssertionError(self.kind)


def rows(conn):
    return conn.execute("SELECT COUNT(*) FROM runs").fetchone()[0]


def test_pro_call_uses_lean_flags_and_stdin(conn):
    r = FakeRunner()
    res = call(
        conn,
        "parse this",
        feature_id="B5",
        job="voice-parse",
        system="Return JSON.",
        schema={"type": "object"},
        runner=r,
    )
    for flag in ["--safe-mode", "--strict-mcp-config", "--no-session-persistence", "--json-schema"]:
        assert flag in r.cmd
    assert r.cmd[r.cmd.index("--tools") + 1] == ""
    assert r.cmd[r.cmd.index("--effort") + 1] == "low"
    assert r.cmd[r.cmd.index("--model") + 1] == "haiku"
    assert "parse this" not in r.cmd and r.input == "parse this"
    assert res.data == {"title": "Lab sync"} and res.model == "claude-haiku-5-5"
    # runs from an empty temporary folder (no project context), removed afterwards
    assert r.cwd and not Path(r.cwd).exists()


def test_pro_call_never_passes_api_key(conn, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    r = FakeRunner()
    call(conn, "hi", feature_id="K6", job="t", system="s", runner=r)
    assert "ANTHROPIC_API_KEY" not in r.env
    assert r.env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] == "1000"


def test_call_is_logged_with_usage(conn):
    call(conn, "hi", feature_id="B5", job="voice-parse", system="s", runner=FakeRunner())
    row = conn.execute("SELECT * FROM runs ORDER BY id DESC LIMIT 1").fetchone()
    assert (row["feature_id"], row["job"], row["backend"], row["model"]) == (
        "B5",
        "voice-parse",
        "pro",
        "claude-haiku-5-5",
    )
    assert (row["tokens_out"], row["cache_write"], row["error"]) == (300, 1500, None)
    assert row["est_cost_usd"] == pytest.approx(0.0007)
    assert rows(conn) == 1


def test_daily_cap_refuses_and_logs(conn):
    log_run(conn, job="x", feature_id="K6", tokens_in=10_000)
    r = FakeRunner()
    with pytest.raises(TokenCapReached):
        call(conn, "hi", feature_id="K6", job="t", system="s", runner=r, daily_cap=10_000)
    assert r.cmd is None
    assert "daily token cap" in conn.execute("SELECT error FROM runs ORDER BY id DESC LIMIT 1").fetchone()[0]


@pytest.mark.parametrize("failure", ["missing", "timeout", "exit1", "garbage", "is_error"])
def test_cli_failures_raise_llm_error_and_log(conn, failure):
    with pytest.raises(LLMError):
        call(conn, "hi", feature_id="K6", job="t", system="s", runner=FailingRunner(failure))
    assert conn.execute("SELECT error FROM runs ORDER BY id DESC LIMIT 1").fetchone()[0]
    assert rows(conn) == 1


def test_opus_is_refused(conn):
    with pytest.raises(ValueError):
        call(conn, "hi", feature_id="K6", job="t", system="s", model="opus", runner=FakeRunner())


def test_oversized_prompt_is_refused(conn):
    r = FakeRunner()
    with pytest.raises(LLMError):
        call(conn, "x" * 300_001, feature_id="K6", job="t", system="s", runner=r)
    assert r.cmd is None


def test_api_backend_is_a_logged_stub(conn):
    with pytest.raises(LLMError, match="API backend not configured"):
        call(conn, "hi", feature_id="K6", job="t", system="s", backend="api", runner=FakeRunner())
    row = conn.execute("SELECT backend, error FROM runs ORDER BY id DESC LIMIT 1").fetchone()
    assert (row["backend"], row["error"]) == ("api", "API backend not configured")
