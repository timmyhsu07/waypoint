"""K6 router: every model call goes through Router.call(job, input, schema, system=...).

It tries the job's models in order. A model is skipped when its account isn't connected, when it or its
account is cooling down (K9), or, for the API, when today's spend has reached its cap. A failure is
classified, may start a cooldown, and the next model is tried; two `output` failures end the call. Each
attempt writes one run row (K2) with no prompt and no reply in it.
"""

from __future__ import annotations

import sqlite3
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path
from uuid import uuid4

from pydantic import BaseModel, ValidationError

from waypoint.llm import cooldowns
from waypoint.llm.backends.base import Backend, BackendError
from waypoint.llm.cooldowns import Cooldown
from waypoint.llm.jobs import JOBS, Job, daily_cap, order_for, saved_order
from waypoint.llm.limits import classify
from waypoint.llm.models import MODELS, PROVIDERS, Model, lean_schema, parse_spec
from waypoint.runlog import _day_bounds, api_spend_on, log_run, tokens_on

MAX_PROMPT_TOKENS = 90_000  # Haiku's rates go up 5x above 100K tokens
MAX_OUTPUT_FAILURES = 2  # Z16: no third try at a schema
KINDS = {
    "claude": "subscription",
    "anthropic": "api key",
    "ollama": "local",
    "chatgpt": "subscription",
    "gemini": "subscription",
}
NOT_CONNECTED = {
    "claude": "Claude Pro: CLI not found",
    "anthropic": "Anthropic API: no key",
    "ollama": "Ollama: not running",
    "chatgpt": "ChatGPT: not signed in",
    "gemini": "Gemini: CLI not found or not signed in to Google",
}
# What Test's sign-in check says: signed in, or not.
CHECKED = {
    "claude": ("Signed in", "Claude Pro: not signed in"),
    "anthropic": ("The key works", "Anthropic API: the key was refused"),
    "ollama": ("Running", NOT_CONNECTED["ollama"]),
    "chatgpt": ("Signed in", NOT_CONNECTED["chatgpt"]),
    "gemini": ("Signed in", NOT_CONNECTED["gemini"]),
}
PHRASES = {
    "limit": "at its limit",
    "credit": "out of credit",
    "auth": "signed out",
    "down": "not answering",
    "busy": "busy",
    "missing": "model missing",
}
TEST_SYSTEM = 'Reply with JSON only: {"ok": true}.'
TEST_INPUT = "ping"


class RouterError(Exception):
    kind = "error"

    def __init__(self, message: str, kind: str | None = None):
        super().__init__(message)
        self.message = message
        if kind:
            self.kind = kind


class PromptTooLarge(RouterError):
    kind = "too_large"


class TokenCapReached(RouterError):
    kind = "cap"


class NoModelAvailable(RouterError):
    kind = "unavailable"

    def __init__(self, message: str, until: datetime | None = None, last_kind: str | None = None):
        super().__init__(message)
        self.until = until
        self.last_kind = last_kind  # the last attempt's failure kind, when one was tried


@dataclass
class Reply:
    data: BaseModel | None
    text: str
    provider: str
    model: str
    tokens_in: int
    tokens_out: int
    est_cost_usd: float
    duration_ms: int
    attempts: int


class _Ping(BaseModel):
    ok: bool


def _label(key: str) -> str:
    provider, _, model_id = key.partition(":")
    name = PROVIDERS.get(provider, provider)
    return f"{name} {model_id}" if model_id else name


def _clock(t: datetime) -> str:
    """12-hour time, as the UI's clock (B1): 3:00 PM."""
    return f"{t.hour % 12 or 12}:{t.minute:02d} {'AM' if t.hour < 12 else 'PM'}"


def describe(c: Cooldown, now: datetime) -> str:
    """`Claude Pro at its limit until 3:00 PM`; another day reads `until Tue 10:00 AM`."""
    at = c.until.astimezone(now.tzinfo)
    when = _clock(at) if at.date() == now.date() else f"{at:%a} {_clock(at)}"
    return f"{_label(c.key)} {PHRASES.get(c.kind, c.kind)} until {when}"


def _ms(t: datetime | None) -> int | None:
    return None if t is None else int(t.timestamp() * 1000)


class Router:
    def __init__(
        self,
        connect: Callable[[], sqlite3.Connection],
        backends: Mapping[str, Backend],
        *,
        daily_token_cap: int,
        api_daily_usd_cap: float,
        now: Callable[[], datetime] = lambda: datetime.now().astimezone(),
    ):
        self.connect = connect
        self.backends = backends
        self.daily_token_cap = daily_token_cap
        self.api_daily_usd_cap = api_daily_usd_cap
        self.now = now

    # -- calls -------------------------------------------------------------------------------------------

    def call(
        self,
        job: str,
        input: str,
        schema: type[BaseModel] | None = None,
        *,
        system: str,
        images: tuple[Path, ...] = (),
    ) -> Reply:
        """One call. `images` (K12) go only to a model that reads them; the others are skipped, not tried."""
        if job not in JOBS:
            raise ValueError(f"No such job: {job}")
        conn = self.connect()
        try:
            order = [parse_spec(s) for s in order_for(conn, job)]
            return self._run(
                conn, JOBS[job], order, input, schema, system, ignore_cooldowns=False, images=images
            )
        finally:
            conn.close()

    def check(self, provider: str) -> tuple[bool, str]:
        """Test's first step (T3): whether the account can be used now, and in words. Calls no model."""
        if provider not in PROVIDERS:
            raise ValueError("No such account")
        b = self.backends.get(provider)
        if b is None or not b.connected():
            return False, NOT_CONNECTED[provider]
        try:
            ok = b.signed_in()
        except BackendError as e:
            return False, e.message
        if ok and provider == "ollama" and not b.models():
            return False, "Ollama: no models pulled"
        return ok, CHECKED[provider][0 if ok else 1]

    def test(self, provider: str) -> Reply:
        """One tiny call on the account's first test model, even during a cooldown; a pass clears them."""
        if provider not in PROVIDERS:
            raise ValueError("No such account")
        job = JOBS["test"]
        conn = self.connect()
        try:
            if provider == "ollama":
                b = self.backends.get("ollama")
                names = b.models() if b is not None and hasattr(b, "models") else []
                order = [parse_spec(f"ollama:{names[0]}")] if names else []
                if not names and b is not None and b.connected():
                    reason = "Ollama: no models pulled"
                else:
                    reason = NOT_CONNECTED["ollama"]
            else:
                order = [parse_spec(s) for s in job.order if s.startswith(provider + ":")]
                reason = NOT_CONNECTED[provider]
            reply = self._run(
                conn, job, order, TEST_INPUT, _Ping, TEST_SYSTEM, ignore_cooldowns=True, none_reason=reason
            )
            cooldowns.clear(conn, provider)
            return reply
        finally:
            conn.close()

    def _run(
        self,
        conn: sqlite3.Connection,
        job: Job,
        order: list[Model],
        input: str,
        schema: type[BaseModel] | None,
        system: str,
        *,
        ignore_cooldowns: bool,
        none_reason: str = "No model to try",
        images: tuple[Path, ...] = (),
    ) -> Reply:
        call_id = uuid4().hex[:16]
        now = self.now()

        def log(**kw) -> None:
            log_run(conn, job=job.name, feature_id=job.feature_id, call_id=call_id, now=self.now(), **kw)

        approx = (len(system) + len(input)) // 3
        if approx > MAX_PROMPT_TOKENS:
            err = PromptTooLarge(f"Prompt too large: about {approx:,} tokens (limit {MAX_PROMPT_TOKENS:,})")
            log(error=err.message, error_kind=err.kind)
            raise err
        cap = daily_cap(conn, self.daily_token_cap)
        used = tokens_on(conn, now.date())
        if used >= cap:
            err = TokenCapReached(f"Daily token cap reached: {used:,} of {cap:,} tokens today")
            log(error=err.message, error_kind=err.kind)
            raise err

        wire_schema = lean_schema(schema) if schema is not None else None
        reasons: list[str] = []
        untils: list[datetime] = []
        attempts = outputs = 0
        last_kind = None
        for m in order:
            b = self.backends.get(m.provider)
            if images and not getattr(b, "reads_images", False):
                reasons.append(f"{PROVIDERS[m.provider]}: can't read images")
                continue
            if b is None or not b.connected():
                reasons.append(NOT_CONNECTED[m.provider])
                continue
            if not ignore_cooldowns and (c := cooldowns.blocking(conn, m, now)):
                reasons.append(describe(c, now))
                untils.append(c.until)
                continue
            if m.provider == "anthropic" and api_spend_on(conn, now.date()) >= self.api_daily_usd_cap:
                reasons.append("Anthropic API: daily spend cap reached")
                continue
            attempts += 1
            raw = None
            try:
                if images:
                    raw = b.run(m, system, input, wire_schema, job.max_output_tokens, images=images)
                else:
                    raw = b.run(m, system, input, wire_schema, job.max_output_tokens)
                data = schema.model_validate(raw.data) if schema is not None else None
            except BackendError as e:
                err = e
            except ValidationError:
                err = BackendError(
                    "The reply didn't match the schema", output=True, duration_ms=raw.duration_ms
                )
            except Exception as e:  # a backend bug: never str(e), which may hold text
                err = BackendError(f"{type(e).__name__} in the {m.provider} backend")
            else:
                log(
                    backend=m.provider,
                    model=m.spec,
                    tokens_in=raw.tokens_in,
                    tokens_out=raw.tokens_out,
                    cache_read=raw.cache_read,
                    cache_write=raw.cache_write,
                    est_cost_usd=raw.est_cost_usd,
                    duration_ms=raw.duration_ms,
                    result="ok",
                )
                return Reply(
                    data=data,
                    text=raw.text,
                    provider=m.provider,
                    model=m.spec,
                    tokens_in=raw.tokens_in,
                    tokens_out=raw.tokens_out,
                    est_cost_usd=raw.est_cost_usd,
                    duration_ms=raw.duration_ms,
                    attempts=attempts,
                )

            f = classify(m, err, self.now())
            last_kind = f.kind
            if f.until is not None and f.key is not None:
                cooldowns.put(conn, f.key, f.kind, f.until, f.message)
            spent = {}
            if raw is not None:  # the reply came back but failed its schema: its tokens were spent
                spent = {
                    "tokens_in": raw.tokens_in,
                    "tokens_out": raw.tokens_out,
                    "cache_read": raw.cache_read,
                    "cache_write": raw.cache_write,
                    "est_cost_usd": raw.est_cost_usd,
                }
            log(
                backend=m.provider,
                model=m.spec,
                duration_ms=err.duration_ms,
                error=f.message,
                error_kind=f.kind,
                cooldown_until_ms=_ms(f.until),
                **spent,
            )
            if f.until is not None and f.key is not None:
                reasons.append(describe(Cooldown(f.key, f.kind, f.until, f.message), now))
                untils.append(f.until)
            else:
                reasons.append(f"{_label(m.spec)}: {f.message}")
            if f.kind == "output":
                outputs += 1
                if outputs >= MAX_OUTPUT_FAILURES:
                    raise RouterError("; ".join(reasons), kind="output")

        message = "; ".join(reasons) or none_reason
        if attempts == 0:
            log(error=message, error_kind="unavailable")
        raise NoModelAvailable(message, until=min(untils) if untils else None, last_kind=last_kind)

    # -- status ------------------------------------------------------------------------------------------

    def status(self) -> dict:
        conn = self.connect()
        try:
            return self._status(conn, self.now())
        finally:
            conn.close()

    def job_status(self, name: str) -> dict:
        """One job's row of the status: its order, each model's cooldown, whether it is the built-in one."""
        conn = self.connect()
        try:
            return self._job_row(conn, name, self.now())
        finally:
            conn.close()

    def _job_row(self, conn: sqlite3.Connection, name: str, now: datetime) -> dict:
        start, end = _day_bounds(now.date())
        order = []
        for spec in order_for(conn, name):
            m = parse_spec(spec)
            c = cooldowns.blocking(conn, m, now)
            order.append(
                {"spec": spec, "provider": m.provider, "model": m.id, "blocked": c.kind if c else None}
            )
        tokens = conn.execute(
            """SELECT COALESCE(SUM(tokens_in + tokens_out + cache_read + cache_write), 0)
               FROM runs WHERE call_id IS NOT NULL AND job = ? AND ts >= ? AND ts < ?""",
            (name, start, end),
        ).fetchone()[0]
        return {
            "job": name,
            "feature_id": JOBS[name].feature_id,
            "order": order,
            "default": saved_order(conn, name) is None,
            "editable": name != "test",
            "tokens_today": tokens,
        }

    def cap_status(self) -> dict:
        """Tokens today against the daily cap, and API dollars today against theirs."""
        conn = self.connect()
        try:
            return self._cap(conn, self.now().date())
        finally:
            conn.close()

    def _cap(self, conn: sqlite3.Connection, today: date) -> dict:
        return {
            "tokens_today": tokens_on(conn, today),
            "daily_token_cap": daily_cap(conn, self.daily_token_cap),
            "api_usd_today": api_spend_on(conn, today),
            "api_daily_usd_cap": self.api_daily_usd_cap,
        }

    def _status(self, conn: sqlite3.Connection, now: datetime) -> dict:
        today = now.date()
        start, end = _day_bounds(today)
        active = cooldowns.active(conn, now)
        by_key = {c.key: c for c in active}

        def cooldown_json(c: Cooldown) -> dict:
            return {
                "key": c.key,
                "kind": c.kind,
                "until": c.until.isoformat(),
                "reason": c.reason,
                "text": describe(c, now),
            }

        providers = []
        for pid, name in PROVIDERS.items():
            b = self.backends.get(pid)
            usage = conn.execute(
                """SELECT COUNT(*), COALESCE(SUM(tokens_in + tokens_out + cache_read + cache_write), 0),
                          COALESCE(SUM(est_cost_usd), 0)
                   FROM runs WHERE call_id IS NOT NULL AND backend = ? AND ts >= ? AND ts < ?""",
                (pid, start, end),
            ).fetchone()
            providers.append(
                {
                    "id": pid,
                    "name": name,
                    "kind": KINDS[pid],
                    "connected": bool(b is not None and b.connected()),
                    "cooldown": cooldown_json(by_key[pid]) if pid in by_key else None,
                    "today": {"calls": usage[0], "tokens": usage[1], "est_cost_usd": usage[2]},
                }
            )

        jobs = [self._job_row(conn, name, now) for name, job in JOBS.items() if not job.off]

        local = self.backends.get("ollama")
        local_names = local.models() if local is not None and hasattr(local, "models") else []
        choices = [*MODELS, *(f"ollama:{n}" for n in local_names)]

        rows = conn.execute(
            """SELECT r.*,
                      EXISTS (SELECT 1 FROM runs r2 WHERE r2.call_id = r.call_id AND r2.id > r.id) AS fell
               FROM runs r WHERE r.call_id IS NOT NULL ORDER BY r.id DESC LIMIT 8"""
        ).fetchall()
        runs = [
            {
                "ts": datetime.strptime(r["ts"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC).isoformat(),
                "job": r["job"],
                "provider": r["backend"],
                "model": r["model"],
                "tokens": r["tokens_in"] + r["tokens_out"] + r["cache_read"] + r["cache_write"],
                "error_kind": r["error_kind"],
                "fell_back": bool(r["fell"]),
            }
            for r in rows
        ]

        return {
            "providers": providers,
            "jobs": jobs,
            "choices": choices,
            "runs": runs,
            "cap": self._cap(conn, today),
            "cooldowns": [cooldown_json(c) for c in active],
        }
