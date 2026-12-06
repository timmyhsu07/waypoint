"""K12: ChatGPT through the Codex CLI. A fake runner stands in for `codex`: no process, no network."""

import json
import subprocess
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from llm_fakes import FakeBackend, fake_backends
from pydantic import BaseModel

from waypoint.db import connect
from waypoint.llm.backends.anthropic_api import AnthropicApi
from waypoint.llm.backends.base import BackendError
from waypoint.llm.backends.claude_cli import ClaudeCli
from waypoint.llm.backends.codex_cli import CodexCli
from waypoint.llm.backends.ollama import Ollama
from waypoint.llm.jobs import set_order
from waypoint.llm.models import parse_spec
from waypoint.llm.router import NoModelAvailable, Router

GPT = parse_spec("chatgpt:default")
T0 = datetime(2026, 12, 5, 10, 0, tzinfo=ZoneInfo("America/New_York"))
SCHEMA = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}},
    "required": ["ok"],
    "additionalProperties": False,
}
REPLY = {"type": "item.completed", "item": {"id": "item_1", "type": "agent_message", "text": "SECRET-REPLY"}}
DONE = {
    "type": "turn.completed",
    "usage": {
        "input_tokens": 5797,
        "cached_input_tokens": 1000,
        "output_tokens": 15,
        "reasoning_output_tokens": 0,
    },
}
LIMIT = "You've hit your usage limit. Try again in 2 hours."


class Ok(BaseModel):
    ok: bool


def arg(cmd: list[str], flag: str) -> str:
    return cmd[cmd.index(flag) + 1]


class FakeCodex:
    """Records each call, and writes the answer to the -o file the way `codex exec` does."""

    def __init__(
        self,
        answer='{"ok":true}',
        events=(REPLY, DONE),
        returncode=0,
        stderr="",
        status="Logged in using ChatGPT\n",
    ):
        self.answer = answer
        self.events = events
        self.returncode = returncode
        self.stderr = stderr
        self.status = status
        self.calls = []
        self.status_calls = 0

    def __call__(self, cmd, input_text, env, cwd):
        if cmd[1:3] == ["login", "status"]:
            self.status_calls += 1
            if self.status == "missing":
                raise FileNotFoundError(cmd[0])
            return subprocess.CompletedProcess(cmd, 0, "", self.status)
        work = Path(arg(cmd, "-C"))
        instructions = next(c for c in cmd if c.startswith("model_instructions_file="))
        self.calls.append(
            {
                "cmd": cmd,
                "input": input_text,
                "env": env,
                "work": work,
                "work_files": list(work.iterdir()),
                "system": Path(json.loads(instructions.partition("=")[2])).read_text(),
                "schema": json.loads(Path(arg(cmd, "--output-schema")).read_text())
                if "--output-schema" in cmd
                else None,
            }
        )
        if self.answer is not None:
            Path(arg(cmd, "-o")).write_text(self.answer)
        stdout = "\n".join(json.dumps(e) for e in self.events)
        return subprocess.CompletedProcess(cmd, self.returncode, stdout, self.stderr)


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


def test_codex_runs_read_only_with_no_user_config(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-should-not-pass")
    monkeypatch.setenv("CODEX_API_KEY", "sk-should-not-pass")
    fake = FakeCodex()
    raw = CodexCli("/opt/x/codex", runner=fake).run(GPT, "SYSTEM TEXT", "the prompt", SCHEMA, 1500)
    (c,) = fake.calls
    cmd = c["cmd"]
    assert cmd[:2] == ["/opt/x/codex", "exec"]
    for flag in ("--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules", "--json"):
        assert flag in cmd, flag
    assert arg(cmd, "--sandbox") == "read-only"
    disabled = {cmd[i + 1] for i, c in enumerate(cmd) if c == "--disable"}
    assert {"shell_tool", "browser_use", "computer_use", "plugins", "apps", "memories"} <= disabled
    assert 'web_search="disabled"' in cmd and 'model_reasoning_effort="low"' in cmd
    assert cmd[-2:] == ["--", "-"]
    # The prompt goes on stdin and the system text in a file: neither is in argv.
    assert c["input"] == "the prompt" and c["system"] == "SYSTEM TEXT"
    assert not any("the prompt" in a or "SYSTEM TEXT" in a for a in cmd)
    assert c["schema"] == SCHEMA
    assert c["work_files"] == []  # it starts in an empty folder
    assert not c["work"].exists()  # which is gone afterwards
    assert "OPENAI_API_KEY" not in c["env"] and "CODEX_API_KEY" not in c["env"]
    path = c["env"]["PATH"].split(":")
    assert "/opt/x" in path and "/usr/local/bin" in path  # node, for the codex script, under launchd too
    assert raw.data == {"ok": True}
    assert (raw.tokens_in, raw.cache_read, raw.tokens_out, raw.est_cost_usd) == (4797, 1000, 15, 0.0)


def test_codex_passes_images_and_reads_the_answer_file(tmp_path):
    a, b = tmp_path / "a.png", tmp_path / "b.png"
    a.write_bytes(b"png")
    b.write_bytes(b"png")
    fake = FakeCodex(answer="plain words")
    raw = CodexCli("/opt/x/codex", runner=fake).run(GPT, "s", "p", None, 1500, images=(a, b))
    cmd = fake.calls[0]["cmd"]
    pairs = [cmd[i + 1] for i, c in enumerate(cmd) if c == "-i"]
    assert pairs == [str(a), str(b)]
    assert max(i for i, c in enumerate(cmd) if c == "-i") < cmd.index("--")  # "-" is never read as an image
    assert "--output-schema" not in cmd
    assert (raw.text, raw.data) == ("plain words", None)

    with pytest.raises(BackendError) as e:
        CodexCli("/opt/x/codex", runner=FakeCodex(answer="not json")).run(GPT, "s", "p", SCHEMA, 1500)
    assert e.value.output and "SECRET" not in e.value.message
    with pytest.raises(BackendError) as e:
        CodexCli("/opt/x/codex", runner=FakeCodex(answer=None)).run(GPT, "s", "p", SCHEMA, 1500)
    assert e.value.output and e.value.message == "codex exec returned no answer"


def test_codex_usage_limit_is_a_cooldown(conn, make):
    failed = [
        REPLY,
        {"type": "error", "message": LIMIT},
        {"type": "turn.failed", "error": {"message": LIMIT}},
    ]
    fake = FakeCodex(answer=None, events=failed, returncode=1)
    router = make({"chatgpt": CodexCli("/opt/x/codex", runner=fake)})
    with pytest.raises(NoModelAvailable):
        router.call("story_internships", "frames", Ok, system="s")
    (cool,) = router.status()["cooldowns"]
    assert (cool["key"], cool["kind"]) == ("chatgpt", "limit")
    assert cool["until"] == (T0 + timedelta(hours=2)).isoformat()
    (row,) = conn.execute("SELECT * FROM runs").fetchall()
    assert (row["backend"], row["model"], row["error_kind"]) == ("chatgpt", "chatgpt:default", "limit")
    assert "SECRET" not in row["error"]  # the reply never goes in an error

    with pytest.raises(BackendError) as e:
        CodexCli("/opt/x/codex", runner=FakeCodex(answer=None, events=(REPLY,), returncode=2)).run(
            GPT, "s", "p", None, 1500
        )
    assert e.value.message == "codex exec exited 2" and not e.value.output


def test_codex_connected_reads_login_status():
    t = [0.0]
    fake = FakeCodex(status="Logged in using ChatGPT\n")
    b = CodexCli("/opt/x/codex", runner=fake, clock=lambda: t[0])
    assert b.connected() is True
    t[0] = 59
    assert b.connected() is True and fake.status_calls == 1  # checked at most once a minute
    fake.status = "Not logged in\n"
    t[0] = 61
    assert b.connected() is False and fake.status_calls == 2
    # An API key login would bill the API: only the ChatGPT account counts.
    assert (
        CodexCli("/opt/x/codex", runner=FakeCodex(status="Logged in using an API key")).connected() is False
    )
    assert CodexCli("/opt/x/codex", runner=FakeCodex(status="missing")).connected() is False
    assert CodexCli("/no/such/codex").connected() is False


def test_other_backends_refuse_images(conn, make, tmp_path):
    img = tmp_path / "frame.png"
    img.write_bytes(b"png")
    for backend in (ClaudeCli("claude", runner=FakeCodex()), AnthropicApi(lambda: "sk-x"), Ollama()):
        with pytest.raises(BackendError, match="This model can't read images"):
            backend.run(parse_spec("claude:haiku"), "s", "p", None, 50, images=(img,))

    # The router doesn't try a model that can't read images (and doesn't cool its account down).
    b = fake_backends(pro=[{"ok": True}])
    b["chatgpt"] = FakeBackend("chatgpt", [{"ok": True}])
    set_order(conn, "story_internships", ["claude:haiku", "chatgpt:default"])
    r = make(b).call("story_internships", "frames", Ok, system="s", images=(img,))
    assert (r.provider, r.attempts) == ("chatgpt", 1)
    assert b["claude"].calls == [] and b["chatgpt"].calls[0]["images"] == (img,)
    assert [row["backend"] for row in conn.execute("SELECT backend FROM runs")] == ["chatgpt"]
    assert make(b).status()["cooldowns"] == []

    set_order(conn, "story_internships", ["claude:haiku"])
    with pytest.raises(NoModelAvailable, match="Claude Pro: can't read images"):
        make(b).call("story_internships", "frames", Ok, system="s", images=(img,))


def test_the_test_button_reaches_chatgpt(conn, make):
    b = fake_backends()
    b["chatgpt"] = FakeBackend("chatgpt", [{"ok": True}])
    r = make(b).test("chatgpt")
    assert (r.provider, r.model) == ("chatgpt", "chatgpt:default")
    assert b["chatgpt"].calls[0]["images"] == ()
    chatgpt = next(p for p in make(b).status()["providers"] if p["id"] == "chatgpt")
    assert (chatgpt["name"], chatgpt["kind"], chatgpt["connected"]) == ("ChatGPT", "subscription", True)


def test_codex_retry_notice_is_not_a_failure():
    # Codex reports a dropped stream it retried as an error event, then finishes the turn.
    events = ({"type": "error", "message": "Reconnecting... 1/5"}, REPLY, DONE)
    raw = CodexCli("/opt/x/codex", runner=FakeCodex(events=events)).run(GPT, "s", "p", SCHEMA, 1500)
    assert raw.data == {"ok": True} and raw.tokens_out == 15
