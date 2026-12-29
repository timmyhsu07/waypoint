"""K12: the ChatGPT backend, `codex exec` on my ChatGPT login (the Codex CLI).

Lean and read-only, measured Dec 6: no user config, no rules, no session file, an empty temporary folder,
a read-only sandbox, every agent tool off (shell, browser, computer use, plugins, apps, memories, web
search) and low reasoning. Our system text replaces Codex's own instructions, which cuts a ping from about
17K to about 6K input tokens. The prompt goes on stdin; the answer is the -o file. API keys are stripped so
it never bills the API, and only a ChatGPT login counts as connected. It neither logs nor checks caps: the
router does both. Codex has no output token cap; the schema and low reasoning keep answers short.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from collections.abc import Callable
from pathlib import Path
from time import monotonic

from waypoint.llm.backends.base import BackendError, Raw
from waypoint.llm.models import Model

TIMEOUT_S = 180
STATUS_TIMEOUT_S = 10
STATUS_EVERY_S = 60
MAX_ERROR = 300
SIGNED_IN = "Logged in using ChatGPT"
# Where npm and Homebrew put codex, and node for its script: the LaunchAgent's PATH has neither.
EXTRA_PATH = (str(Path.home() / ".npm-global" / "bin"), "/usr/local/bin", "/opt/homebrew/bin")
STRIPPED_ENV = {"OPENAI_API_KEY", "CODEX_API_KEY", "ANTHROPIC_API_KEY"}
DISABLED = (
    "shell_tool",
    "unified_exec",
    "browser_use",
    "browser_use_external",
    "in_app_browser",
    "computer_use",
    "plugins",
    "apps",
    "memories",
    "multi_agent",
    "goals",
    "hooks",
    "image_generation",
    "tool_suggest",
    "personality",
    "skill_mcp_dependency_install",
    "code_mode_host",
    "workspace_dependencies",
)
FLAGS = [
    "--ephemeral",
    "--skip-git-repo-check",
    "--ignore-user-config",
    "--ignore-rules",
    "--sandbox", "read-only",
    *(a for f in DISABLED for a in ("--disable", f)),
    "-c", 'model_reasoning_effort="low"',
    "-c", 'web_search="disabled"',
    "--json",
]  # fmt: skip

Runner = Callable[[list[str], str, dict[str, str], str], subprocess.CompletedProcess]


def run_subprocess(
    cmd: list[str], input_text: str, env: dict[str, str], cwd: str
) -> subprocess.CompletedProcess:
    timeout = STATUS_TIMEOUT_S if cmd[1:2] == ["login"] else TIMEOUT_S
    return subprocess.run(
        cmd, input=input_text, env=env, cwd=cwd, capture_output=True, text=True, timeout=timeout
    )


class CodexCli:
    provider = "chatgpt"
    reads_images = True

    def __init__(
        self,
        codex_bin: str = "codex",
        runner: Runner | None = None,
        clock: Callable[[], float] = monotonic,
    ):
        self.codex_bin = codex_bin
        self.runner = runner
        self.clock = clock
        self._status: tuple[float, bool] | None = None

    def resolve(self) -> str | None:
        """The CLI's path: a path as given, else PATH, else where npm and Homebrew put it."""
        if self.runner is not None:
            return self.codex_bin
        if os.sep in self.codex_bin:
            return self.codex_bin if os.access(self.codex_bin, os.X_OK) else None
        found = shutil.which(self.codex_bin)
        if found:
            return found
        for folder in EXTRA_PATH:
            p = Path(folder) / self.codex_bin
            if os.access(p, os.X_OK):
                return str(p)
        return None

    def _env(self, codex: str) -> dict[str, str]:
        env = {k: v for k, v in os.environ.items() if k not in STRIPPED_ENV}
        folders = [str(Path(codex).parent), *EXTRA_PATH, *env.get("PATH", "").split(os.pathsep)]
        env["PATH"] = os.pathsep.join(dict.fromkeys(f for f in folders if f))
        return env

    def connected(self) -> bool:
        """Signed in to ChatGPT (`codex login status`), checked at most once a minute."""
        now = self.clock()
        if self._status is not None and now - self._status[0] < STATUS_EVERY_S:
            return self._status[1]
        ok = False
        codex = self.resolve()
        if codex is not None:
            try:
                with tempfile.TemporaryDirectory(prefix="waypoint-codex-") as cwd:
                    proc = (self.runner or run_subprocess)(
                        [codex, "login", "status"], "", self._env(codex), cwd
                    )
                # It prints the status on stderr; stdout too, to be safe.
                ok = SIGNED_IN in f"{proc.stdout or ''}\n{proc.stderr or ''}"
            except (OSError, subprocess.SubprocessError):
                ok = False
        self._status = (now, ok)
        return ok

    def signed_in(self) -> bool:
        self._status = None  # asked for now, not up to a minute ago
        return self.connected()

    def run(
        self,
        model: Model,
        system: str,
        prompt: str,
        schema: dict | None,
        max_output_tokens: int,
        images: tuple[Path, ...] = (),
    ) -> Raw:
        codex = self.resolve()
        if codex is None:
            raise BackendError(f"codex CLI not found: {self.codex_bin}")
        started = monotonic()

        def elapsed_ms() -> int:
            return int((monotonic() - started) * 1000)

        with tempfile.TemporaryDirectory(prefix="waypoint-codex-") as tmp:
            work = Path(tmp) / "work"
            work.mkdir()
            instructions = Path(tmp) / "instructions.md"
            instructions.write_text(system)
            answer = Path(tmp) / "answer.txt"
            cmd = [codex, "exec", *FLAGS, "-C", str(work)]
            cmd += ["-c", f"model_instructions_file={json.dumps(str(instructions))}"]
            if model.id != "default":
                cmd += ["-m", model.id]
            if schema is not None:
                schema_file = Path(tmp) / "schema.json"
                schema_file.write_text(json.dumps(schema))
                cmd += ["--output-schema", str(schema_file)]
            cmd += ["-o", str(answer)]
            for image in images:
                cmd += ["-i", str(image)]
            cmd += ["--", "-"]  # after --, "-" (read the prompt from stdin) is never taken as an image
            try:
                proc = (self.runner or run_subprocess)(cmd, prompt, self._env(codex), str(work))
            except FileNotFoundError:
                raise BackendError(f"codex CLI not found: {self.codex_bin}") from None
            except subprocess.TimeoutExpired:
                raise BackendError(
                    f"codex exec timed out after {TIMEOUT_S} s", duration_ms=elapsed_ms()
                ) from None
            text = answer.read_text() if answer.exists() else None
        duration_ms = elapsed_ms()

        usage, error = _events(proc.stdout)
        answered = text is not None and bool(text.strip())
        # An error event before a finished answer is a retry notice ("Reconnecting... 1/5"): the call worked.
        if proc.returncode != 0 or (error is not None and not answered):
            # Only error events: never stdout's messages, which may hold the reply.
            msg = error or f"codex exec exited {proc.returncode}"
            raise BackendError(msg[:MAX_ERROR], duration_ms=duration_ms)
        if not answered:
            raise BackendError("codex exec returned no answer", output=True, duration_ms=duration_ms)
        data = None
        if schema is not None:
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                data = None
            if not isinstance(data, dict):
                raise BackendError(
                    "codex exec returned non-JSON output", output=True, duration_ms=duration_ms
                )
        cached = int(usage.get("cached_input_tokens") or 0)
        return Raw(
            text=text,
            data=data,
            model=model.id,
            tokens_in=max(int(usage.get("input_tokens") or 0) - cached, 0),
            tokens_out=int(usage.get("output_tokens") or 0),
            cache_read=cached,
            cache_write=0,
            est_cost_usd=0.0,  # the ChatGPT plan: nothing billed per call
            duration_ms=duration_ms,
        )


def _events(stdout: str) -> tuple[dict, str | None]:
    """The turn's token usage and the last error message from the --json event stream."""
    usage: dict = {}
    error = None
    for line in (stdout or "").splitlines():
        try:
            e = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(e, dict):
            continue
        kind = e.get("type")
        if kind == "turn.completed" and isinstance(e.get("usage"), dict):
            usage = e["usage"]
        elif kind == "error":
            error = str(e.get("message") or "codex exec error")
        elif kind == "turn.failed":
            err = e.get("error")
            error = str((err.get("message") if isinstance(err, dict) else None) or "codex exec failed")
    return usage, error
