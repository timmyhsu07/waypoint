"""The Claude Pro backend: `claude -p` on the Pro login, with the lean flags measured in spike S5b.

About 1.5K input tokens a call instead of about 40K: no tools, no MCP, no session, no project context
(an empty temporary folder), and low effort. ANTHROPIC_API_KEY is stripped so the CLI never bills the API.
It neither logs nor checks caps: the router does both.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from collections.abc import Callable
from pathlib import Path
from time import monotonic

from waypoint.llm.backends.base import BackendError, Raw, no_images
from waypoint.llm.models import Model

TIMEOUT_S = 120
STATUS_TIMEOUT_S = 15
MAX_ERROR = 300
# claude -p wraps a structured answer in a tool call, which costs output tokens of its own (52 to 131 for
# {"ok": true}, Dec 5). The job's cap is for the answer, so a schema call gets this much more room.
SCHEMA_HEADROOM = 256
# Claude Code's message when a reply hits CLAUDE_CODE_MAX_OUTPUT_TOKENS: a cut-off answer, not an outage.
CUT_OFF = re.compile(r"exceeded the \d+ output token maximum", re.I)

PRO_FLAGS = [
    "--output-format", "json",
    "--permission-prompts", "none",
    "--safe-mode",
    "--tools", "",
    "--strict-mcp-config",
    "--no-session-persistence",
    "--effort", "low",
]  # fmt: skip

Runner = Callable[[list[str], str, dict[str, str], str], subprocess.CompletedProcess]


def run_subprocess(
    cmd: list[str], input_text: str, env: dict[str, str], cwd: str
) -> subprocess.CompletedProcess:
    timeout = STATUS_TIMEOUT_S if cmd[1:2] == ["auth"] else TIMEOUT_S
    return subprocess.run(
        cmd, input=input_text, env=env, cwd=cwd, capture_output=True, text=True, timeout=timeout
    )


class ClaudeCli:
    provider = "claude"

    def __init__(
        self, claude_bin: str = "claude", runner: Runner | None = None, max_budget_usd: float = 0.05
    ):
        self.claude_bin = claude_bin
        self.runner = runner
        self.max_budget_usd = max_budget_usd

    def resolve(self) -> str | None:
        """The CLI's path: a path as given, else PATH, else ~/.local/bin (where the installer puts it)."""
        if os.sep in self.claude_bin:
            return self.claude_bin if os.access(self.claude_bin, os.X_OK) else None
        found = shutil.which(self.claude_bin)
        if found:
            return found
        local = Path.home() / ".local" / "bin" / self.claude_bin
        return str(local) if os.access(local, os.X_OK) else None

    def connected(self) -> bool:
        return self.resolve() is not None

    def signed_in(self) -> bool:
        """`claude auth status`, no model call. It names the account: only the yes or no leaves here."""
        claude = self.resolve() if self.runner is None else self.claude_bin
        if claude is None:
            return False
        env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
        try:
            with tempfile.TemporaryDirectory(prefix="waypoint-llm-") as cwd:
                proc = (self.runner or run_subprocess)([claude, "auth", "status"], "", env, cwd)
        except (OSError, subprocess.SubprocessError):
            return False
        return (_parse(proc.stdout) or {}).get("loggedIn") is True

    def run(
        self,
        model: Model,
        system: str,
        prompt: str,
        schema: dict | None,
        max_output_tokens: int,
        images: tuple[Path, ...] = (),
    ) -> Raw:
        no_images(images)
        claude = self.resolve() if self.runner is None else self.claude_bin
        if claude is None:
            raise BackendError(f"claude CLI not found: {self.claude_bin}")
        cmd = [claude, "-p", "--model", model.id, "--system-prompt", system, *PRO_FLAGS]
        cmd += ["--max-budget-usd", str(self.max_budget_usd)]
        if schema is not None:
            cmd += ["--json-schema", json.dumps(schema)]
        env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
        headroom = SCHEMA_HEADROOM if schema is not None else 0
        env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] = str(max_output_tokens + headroom)

        started = monotonic()

        def elapsed_ms() -> int:
            return int((monotonic() - started) * 1000)

        with tempfile.TemporaryDirectory(prefix="waypoint-llm-") as cwd:
            try:
                proc = (self.runner or run_subprocess)(cmd, prompt, env, cwd)
            except FileNotFoundError:
                raise BackendError(f"claude CLI not found: {self.claude_bin}") from None
            except subprocess.TimeoutExpired:
                raise BackendError(
                    f"claude -p timed out after {TIMEOUT_S} s", duration_ms=elapsed_ms()
                ) from None
        duration_ms = elapsed_ms()

        out = _parse(proc.stdout)
        if out is None:
            # Never stdout: it may hold the reply. stderr is the CLI's own error line.
            if proc.returncode != 0:
                detail = (proc.stderr or "").strip()[:MAX_ERROR]
                msg = f"claude -p exited {proc.returncode}" + (f": {detail}" if detail else "")
                raise BackendError(msg, duration_ms=duration_ms)
            raise BackendError("claude -p returned non-JSON output", duration_ms=duration_ms)

        if out.get("is_error") or proc.returncode != 0:
            if not out.get("is_error"):
                # Not marked as an error: `result` may be the reply, which never goes in an error.
                raise BackendError(f"claude -p exited {proc.returncode}", duration_ms=duration_ms)
            subtype = str(out.get("subtype") or "error")
            text = str(out.get("result") or "").strip()[:MAX_ERROR]
            # error_max_budget_usd, error_max_turns, a cut-off reply: the call ran out, the provider is fine.
            output = subtype.startswith("error_max") or bool(CUT_OFF.search(text))
            raise BackendError(text or f"claude -p {subtype}", output=output, duration_ms=duration_ms)

        data = out.get("structured_output")
        data = data if isinstance(data, dict) else None
        if schema is not None and data is None:
            raise BackendError(
                "claude -p returned no structured output", output=True, duration_ms=duration_ms
            )
        usage = out.get("usage") or {}
        return Raw(
            text=str(out.get("result") or ""),
            data=data,
            model=next(iter(out.get("modelUsage") or {}), model.id),
            tokens_in=int(usage.get("input_tokens") or 0),
            tokens_out=int(usage.get("output_tokens") or 0),
            cache_read=int(usage.get("cache_read_input_tokens") or 0),
            cache_write=int(usage.get("cache_creation_input_tokens") or 0),
            est_cost_usd=float(out.get("total_cost_usd") or 0.0),
            duration_ms=duration_ms,
        )


def _parse(stdout: str) -> dict | None:
    try:
        out = json.loads(stdout)
    except (json.JSONDecodeError, TypeError):
        return None
    return out if isinstance(out, dict) else None
