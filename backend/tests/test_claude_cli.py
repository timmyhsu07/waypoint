import json
import subprocess
from pathlib import Path

import pytest

from waypoint.llm.backends.base import BackendError
from waypoint.llm.backends.claude_cli import ClaudeCli
from waypoint.llm.models import parse_spec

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
HAIKU = parse_spec("claude:haiku")


class FakeRunner:
    """Stands in for `claude -p`: records what it was given and returns a canned payload."""

    def __init__(self, payload=None, returncode=0):
        self.payload = OK if payload is None else payload
        self.returncode = returncode
        self.cmd = self.input = self.env = self.cwd = None

    def __call__(self, cmd, input_text, env, cwd):
        self.cmd, self.input, self.env, self.cwd = cmd, input_text, env, cwd
        out = self.payload if isinstance(self.payload, str) else json.dumps(self.payload)
        return subprocess.CompletedProcess(cmd, self.returncode, out, "")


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
            return subprocess.CompletedProcess(cmd, 0, "not json SECRET-STDOUT", "")
        if self.kind == "is_error":
            limit = {
                **OK,
                "is_error": True,
                "subtype": "success",
                "result": "You've hit your session limit · resets 3pm",
            }
            return subprocess.CompletedProcess(cmd, 1, json.dumps(limit), "")
        raise AssertionError(self.kind)


def run(runner, schema=None, max_output_tokens=1000):
    return ClaudeCli(runner=runner).run(
        HAIKU,
        "Return JSON.",
        "parse this",
        {"type": "object"} if schema is None else schema,
        max_output_tokens,
    )


def test_pro_call_uses_lean_flags_and_stdin():
    r = FakeRunner()
    raw = run(r)
    for flag in ["--safe-mode", "--strict-mcp-config", "--no-session-persistence", "--json-schema"]:
        assert flag in r.cmd
    assert r.cmd[r.cmd.index("--tools") + 1] == ""
    assert r.cmd[r.cmd.index("--effort") + 1] == "low"
    assert r.cmd[r.cmd.index("--model") + 1] == "haiku"
    assert r.cmd[r.cmd.index("--max-budget-usd") + 1] == "0.05"
    assert "parse this" not in r.cmd and r.input == "parse this"
    assert raw.data == {"title": "Lab sync"} and raw.model == "claude-haiku-5-5"
    assert (raw.tokens_in, raw.tokens_out, raw.cache_read, raw.cache_write) == (2, 300, 0, 1500)
    assert raw.est_cost_usd == pytest.approx(0.0007)
    # runs from an empty temporary folder (no project context), removed afterwards
    assert r.cwd and not Path(r.cwd).exists()


def test_pro_call_never_passes_api_key(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    r = FakeRunner()
    run(r)
    assert "ANTHROPIC_API_KEY" not in r.env


def test_schema_call_gets_room_for_the_tool_call():
    # claude -p wraps a structured answer in a tool call: 52 to 131 output tokens for {"ok": true} (Dec 5).
    r = FakeRunner()
    run(r, max_output_tokens=50)
    assert r.env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] == "306"
    plain = FakeRunner({**OK, "result": "pong", "structured_output": None})
    ClaudeCli(runner=plain).run(HAIKU, "s", "ping", None, 50)
    assert plain.env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] == "50"


@pytest.mark.parametrize("failure", ["missing", "timeout", "exit1", "garbage", "is_error"])
def test_cli_failures_raise_backend_error(failure):
    with pytest.raises(BackendError) as e:
        run(FailingRunner(failure))
    assert e.value.message
    assert e.value.output is False
    if failure == "garbage":
        assert e.value.message == "claude -p returned non-JSON output"
        assert "SECRET-STDOUT" not in str(e.value)
    if failure == "is_error":
        assert e.value.message == "You've hit your session limit · resets 3pm"


def test_cli_budget_and_missing_schema_are_output_failures():
    budget = {**OK, "is_error": True, "subtype": "error_max_budget_usd", "result": ""}
    with pytest.raises(BackendError) as e:
        run(FakeRunner(budget, returncode=1))
    assert e.value.output is True
    no_data = {**OK, "structured_output": None}
    with pytest.raises(BackendError) as e:
        run(FakeRunner(no_data))
    assert e.value.output is True


def test_cli_output_token_maximum_is_an_output_failure():
    cut = {
        **OK,
        "is_error": True,
        "subtype": "success",
        "result": "API Error: Claude's response exceeded the 50 output token maximum. To configure this "
        "behavior, set the CLAUDE_CODE_MAX_OUTPUT_TOKENS environment variable.",
    }
    with pytest.raises(BackendError) as e:
        run(FakeRunner(cut, returncode=1))
    assert e.value.output is True


def test_a_failed_exit_without_is_error_keeps_the_reply_out():
    # A non-zero exit whose JSON isn't marked is_error: its `result` may be the reply, so it never becomes the
    # error text (which goes to the run log and the cooldown reason).
    with pytest.raises(BackendError) as e:
        run(FakeRunner({**OK, "result": "SECRET-REPLY"}, returncode=1))
    assert e.value.message == "claude -p exited 1"
    assert "SECRET-REPLY" not in str(e.value)


def test_no_schema_returns_text():
    r = FakeRunner({**OK, "result": "pong", "structured_output": None})
    raw = ClaudeCli(runner=r).run(HAIKU, "s", "ping", None, 50)
    assert "--json-schema" not in r.cmd
    assert (raw.text, raw.data) == ("pong", None)


def test_connected_follows_the_binary(tmp_path):
    assert ClaudeCli(str(tmp_path / "no-such-claude")).connected() is False
    fake = tmp_path / "claude"
    fake.write_text("#!/bin/sh\n")
    fake.chmod(0o755)
    assert ClaudeCli(str(fake)).connected() is True


def test_signed_in_reads_only_the_yes_or_no(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "x")
    r = FakeRunner({"loggedIn": True, "email": "a@example.com"})
    assert ClaudeCli(runner=r).signed_in() is True
    assert r.cmd[1:] == ["auth", "status"] and "ANTHROPIC_API_KEY" not in r.env
    assert ClaudeCli(runner=FakeRunner({"loggedIn": False}, 1)).signed_in() is False
    assert ClaudeCli(runner=FakeRunner("nothing to read")).signed_in() is False
    for kind in ("missing", "timeout"):
        assert ClaudeCli(runner=FailingRunner(kind)).signed_in() is False
