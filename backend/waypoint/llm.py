"""K6 LLM module: every model call goes through call(), which guards it and logs one K2 row.

Default backend "pro" runs `claude -p` on the Pro login with the lean flags measured in spike S5b
(about 1.5K input tokens instead of about 40K). The "api" backend is a stub until Pro limits
get in the way (docs/token-budget.md).
"""

from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from functools import partial
from time import monotonic
from typing import Any

from waypoint.runlog import log_run, tokens_on

MODELS = {"haiku", "sonnet"}
MAX_PROMPT_TOKENS = 90_000  # Haiku rates go up 5x above 100K tokens
TIMEOUT_S = 120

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


class LLMError(Exception):
    pass


class TokenCapReached(LLMError):
    pass


@dataclass
class LLMResult:
    text: str
    data: dict | None
    model: str
    tokens_in: int
    tokens_out: int
    cache_read: int
    cache_write: int
    est_cost_usd: float
    duration_ms: int


def run_subprocess(
    cmd: list[str], input_text: str, env: dict[str, str], cwd: str
) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd, input=input_text, env=env, cwd=cwd, capture_output=True, text=True, timeout=TIMEOUT_S
    )


def call(
    conn: sqlite3.Connection,
    prompt: str,
    *,
    feature_id: str,
    job: str,
    system: str,
    schema: dict | None = None,
    model: str = "haiku",
    backend: str = "pro",
    daily_cap: int = 300_000,
    max_output_tokens: int = 1000,
    max_budget_usd: float = 0.05,
    claude_bin: str = "claude",
    runner: Runner | None = None,
    today: date | None = None,
) -> LLMResult:
    if model not in MODELS:
        raise ValueError(f"model must be one of {sorted(MODELS)}, got {model!r}")
    log = partial(log_run, conn, job=job, feature_id=feature_id, backend=backend, model=model)

    def refuse(err: LLMError) -> LLMError:
        log(error=str(err))
        return err

    approx_tokens = (len(system) + len(prompt)) // 3
    if approx_tokens > MAX_PROMPT_TOKENS:
        raise refuse(LLMError(f"prompt too large: ~{approx_tokens} tokens (limit {MAX_PROMPT_TOKENS})"))
    used = tokens_on(conn, today or date.today())
    if used >= daily_cap:
        raise refuse(TokenCapReached(f"daily token cap reached: {used} of {daily_cap} tokens used today"))
    if backend == "api":
        raise refuse(LLMError("API backend not configured"))

    cmd = [claude_bin, "-p", "--model", model, "--system-prompt", system, *PRO_FLAGS]
    cmd += ["--max-budget-usd", str(max_budget_usd)]
    if schema is not None:
        cmd += ["--json-schema", json.dumps(schema)]
    env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
    env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] = str(max_output_tokens)

    started = monotonic()

    def elapsed_ms() -> int:
        return int((monotonic() - started) * 1000)

    with tempfile.TemporaryDirectory(prefix="waypoint-llm-") as cwd:
        try:
            proc = (runner or run_subprocess)(cmd, prompt, env, cwd)
        except FileNotFoundError:
            raise refuse(LLMError(f"claude CLI not found: {claude_bin}")) from None
        except subprocess.TimeoutExpired:
            log(error=f"claude -p timed out after {TIMEOUT_S} s", duration_ms=elapsed_ms())
            raise LLMError(f"claude -p timed out after {TIMEOUT_S} s") from None
    duration_ms = elapsed_ms()

    out = _parse(proc.stdout)
    usage = (out or {}).get("usage") or {}
    numbers: dict[str, Any] = {
        "tokens_in": int(usage.get("input_tokens") or 0),
        "tokens_out": int(usage.get("output_tokens") or 0),
        "cache_read": int(usage.get("cache_read_input_tokens") or 0),
        "cache_write": int(usage.get("cache_creation_input_tokens") or 0),
        "est_cost_usd": float((out or {}).get("total_cost_usd") or 0.0),
    }
    model_used = next(iter((out or {}).get("modelUsage") or {}), model)

    error = _error_of(proc, out)
    if error:
        log(error=error, model=model_used, duration_ms=duration_ms, **numbers)
        raise LLMError(error)

    text = out.get("result") or ""
    data = out.get("structured_output")
    data = data if isinstance(data, dict) else None
    log(
        model=model_used,
        duration_ms=duration_ms,
        result=json.dumps(data) if data is not None else text,
        **numbers,
    )
    return LLMResult(text=text, data=data, model=model_used, duration_ms=duration_ms, **numbers)


def _parse(stdout: str) -> dict | None:
    try:
        out = json.loads(stdout)
    except (json.JSONDecodeError, TypeError):
        return None
    return out if isinstance(out, dict) else None


def _error_of(proc: subprocess.CompletedProcess, out: dict | None) -> str | None:
    """The error text for a failed run, or None when the run succeeded."""
    if out is not None and (out.get("is_error") or proc.returncode != 0):
        kind = out.get("subtype") or "error"
        return f"claude -p {kind} (exit {proc.returncode}): {str(out.get('result') or '')[:300]}"
    if out is None and proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()[:300]
        return f"claude -p exited {proc.returncode}: {detail}"
    if out is None:
        return f"claude -p returned non-JSON output: {(proc.stdout or '')[:200]!r}"
    return None
