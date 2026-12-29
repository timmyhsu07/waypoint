"""K13: the Gemini backend, `gemini` (Google's Gemini CLI) in headless mode on my Google login.

Lean and read-only, like the ChatGPT backend: an empty temporary folder as the workspace, whose settings turn
every tool off; no extensions and no MCP servers; our system text (and the schema) replaces the CLI's own
through GEMINI_SYSTEM_MD. The prompt goes on stdin, never in argv; `--output-format json` gives the answer and
token counts. Google API keys and Vertex settings are stripped and only a personal Google sign-in counts as
connected, so it never bills a key. The CLI has no output token cap or schema flag: the system text asks for
one JSON object and the router checks it. It neither logs nor checks caps: the router does both.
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

TIMEOUT_S = 180
STATUS_EVERY_S = 60
MAX_ERROR = 300
# Where npm and Homebrew put gemini, and node for its script: the LaunchAgent's PATH has neither.
EXTRA_PATH = (str(Path.home() / ".npm-global" / "bin"), "/usr/local/bin", "/opt/homebrew/bin")
STRIPPED_ENV = {
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "GOOGLE_GENAI_USE_VERTEXAI",
    "GOOGLE_GENAI_USE_GCA",
    "GOOGLE_CLOUD_PROJECT",
    "GOOGLE_CLOUD_LOCATION",
    "GOOGLE_APPLICATION_CREDENTIALS",
    "ANTHROPIC_API_KEY",
    "OPENAI_API_KEY",
}
SIGN_IN = "oauth-personal"
# Every built-in tool, off: the call is one question and one answer.
TOOLS = (
    "run_shell_command",
    "write_file",
    "replace",
    "read_file",
    "read_many_files",
    "list_directory",
    "glob",
    "search_file_content",
    "google_web_search",
    "web_fetch",
    "save_memory",
    "write_todos",
)
FLAGS = [
    "--output-format", "json",
    "--extensions", "none",
    "--allowed-mcp-server-names", "none",
    "--approval-mode", "default",
]  # fmt: skip
JSON_ONLY = (
    "\n\nAnswer with only one JSON object that matches this JSON schema,"
    " with no other text and no code fence:\n"
)
FENCE = re.compile(r"^```(?:json)?\s*(.*?)\s*```$", re.S)

Runner = Callable[[list[str], str, dict[str, str], str], subprocess.CompletedProcess]


def run_subprocess(
    cmd: list[str], input_text: str, env: dict[str, str], cwd: str
) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd, input=input_text, env=env, cwd=cwd, capture_output=True, text=True, timeout=TIMEOUT_S
    )


class GeminiCli:
    provider = "gemini"
    reads_images = False

    def __init__(
        self,
        gemini_bin: str = "gemini",
        runner: Runner | None = None,
        home: Path | None = None,
        clock: Callable[[], float] = monotonic,
    ):
        self.gemini_bin = gemini_bin
        self.runner = runner
        self.home = home if home is not None else Path.home() / ".gemini"
        self.clock = clock
        self._status: tuple[float, bool] | None = None

    def resolve(self) -> str | None:
        """The CLI's path: a path as given, else PATH, else where npm and Homebrew put it."""
        if self.runner is not None:
            return self.gemini_bin
        if os.sep in self.gemini_bin:
            return self.gemini_bin if os.access(self.gemini_bin, os.X_OK) else None
        found = shutil.which(self.gemini_bin)
        if found:
            return found
        for folder in EXTRA_PATH:
            p = Path(folder) / self.gemini_bin
            if os.access(p, os.X_OK):
                return str(p)
        return None

    def _env(self, gemini: str, system_file: Path) -> dict[str, str]:
        env = {k: v for k, v in os.environ.items() if k not in STRIPPED_ENV}
        folders = [str(Path(gemini).parent), *EXTRA_PATH, *env.get("PATH", "").split(os.pathsep)]
        env["PATH"] = os.pathsep.join(dict.fromkeys(f for f in folders if f))
        env["GEMINI_SYSTEM_MD"] = str(system_file)
        return env

    def _signed_in(self) -> bool:
        """A Google sign-in is saved (the file is only checked for, never read) and is the chosen one."""
        if not (self.home / "oauth_creds.json").is_file():
            return False
        try:
            settings = json.loads((self.home / "settings.json").read_text())
        except (OSError, ValueError):
            return False
        security = settings.get("security") if isinstance(settings, dict) else None
        auth = security.get("auth") if isinstance(security, dict) else None
        chosen = auth.get("selectedType") if isinstance(auth, dict) else settings.get("selectedAuthType")
        return chosen == SIGN_IN

    def connected(self) -> bool:
        """The CLI is installed and signed in to a Google account, checked at most once a minute."""
        now = self.clock()
        if self._status is not None and now - self._status[0] < STATUS_EVERY_S:
            return self._status[1]
        ok = self.resolve() is not None and self._signed_in()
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
        no_images(images)
        gemini = self.resolve()
        if gemini is None:
            raise BackendError(f"gemini CLI not found: {self.gemini_bin}")
        started = monotonic()

        def elapsed_ms() -> int:
            return int((monotonic() - started) * 1000)

        with tempfile.TemporaryDirectory(prefix="waypoint-gemini-") as tmp:
            work = Path(tmp) / "work"
            (work / ".gemini").mkdir(parents=True)
            (work / ".gemini" / "settings.json").write_text(json.dumps({"tools": {"exclude": list(TOOLS)}}))
            system_file = Path(tmp) / "system.md"
            system_file.write_text(system + (JSON_ONLY + json.dumps(schema) if schema is not None else ""))
            cmd = [gemini, *FLAGS]
            if model.id != "default":
                cmd += ["-m", model.id]
            try:
                proc = (self.runner or run_subprocess)(cmd, prompt, self._env(gemini, system_file), str(work))
            except FileNotFoundError:
                raise BackendError(f"gemini CLI not found: {self.gemini_bin}") from None
            except subprocess.TimeoutExpired:
                raise BackendError(
                    f"gemini timed out after {TIMEOUT_S} s", duration_ms=elapsed_ms()
                ) from None
        duration_ms = elapsed_ms()

        doc = _document(proc.stdout)
        error = doc.get("error") if doc else None
        if isinstance(error, dict) or proc.returncode != 0 or doc is None:
            raise _failure(error, proc, duration_ms)
        text = doc.get("response")
        if not isinstance(text, str) or not text.strip():
            raise BackendError("gemini returned no answer", output=True, duration_ms=duration_ms)
        data = None
        if schema is not None:
            data = _json_answer(text)
            if data is None:
                raise BackendError("gemini returned non-JSON output", output=True, duration_ms=duration_ms)
        used, tokens = _usage(doc.get("stats"))
        return Raw(
            text=text,
            data=data,
            model=used or model.id,
            tokens_in=max(tokens["prompt"] - tokens["cached"], 0),
            tokens_out=tokens["candidates"] + tokens["thoughts"],
            cache_read=tokens["cached"],
            cache_write=0,
            est_cost_usd=0.0,  # the Google sign-in: nothing billed per call
            duration_ms=duration_ms,
        )


def _document(stdout: str | None) -> dict | None:
    """The JSON document the CLI prints, skipping any line before it ("Loaded cached credentials.")."""
    out = (stdout or "").strip()
    starts = [0] + [m.end() for m in re.finditer(r"\n(?=\{)", out)]
    for i in starts:
        try:
            doc = json.loads(out[i:])
        except ValueError:
            continue
        if isinstance(doc, dict):
            return doc
    return None


def _failure(error: dict | None, proc: subprocess.CompletedProcess, duration_ms: int) -> BackendError:
    """The CLI's own error (its code as the status), else stderr's last line; never stdout (the reply)."""
    if isinstance(error, dict):
        code = error.get("code")
        status = code if isinstance(code, int) and 100 <= code <= 599 else None
        message = str(error.get("message") or error.get("type") or "gemini error")
        return BackendError(message[:MAX_ERROR], status=status, duration_ms=duration_ms)
    lines = [ln.strip() for ln in (proc.stderr or "").splitlines() if ln.strip()]
    message = lines[-1] if lines else f"gemini exited {proc.returncode}"
    return BackendError(message[:MAX_ERROR], duration_ms=duration_ms)


def _json_answer(text: str) -> dict | None:
    t = text.strip()
    if m := FENCE.match(t):
        t = m.group(1)
    try:
        data = json.loads(t)
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def _usage(stats) -> tuple[str | None, dict[str, int]]:
    """Token counts summed over every model the call used, and the one that wrote most of the answer."""
    total = {"prompt": 0, "candidates": 0, "cached": 0, "thoughts": 0}
    models = stats.get("models") if isinstance(stats, dict) else None
    if not isinstance(models, dict):
        return None, total
    best, most = None, -1
    for name, m in models.items():
        tokens = m.get("tokens") if isinstance(m, dict) else None
        if not isinstance(tokens, dict):
            continue
        for k in total:
            v = tokens.get(k)
            total[k] += v if isinstance(v, int) and v > 0 else 0
        out = tokens.get("candidates") if isinstance(tokens.get("candidates"), int) else 0
        if out > most:
            best, most = str(name)[:100], out
    return best, total
