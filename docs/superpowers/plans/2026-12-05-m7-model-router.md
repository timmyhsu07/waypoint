# M7: Model Router Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `router.call(job, input, schema, system=...)` runs the job's model on Claude Pro. When Pro is at its limit or down, it falls back to the Anthropic API with the key from the Keychain. It keeps cooldowns across a restart and logs every attempt.

**Architecture:**
- **Package `backend/waypoint/llm/`** replaces `llm.py`, following docs/model-routing.md's layout:
  - `models.py`: models, prices and schema trimming.
  - `backends/`: `claude -p`, the Anthropic SDK and Ollama, all behind one `Backend` interface.
  - `limits.py`: error classes and reset times.
  - `cooldowns.py`: cooldowns kept in SQLite.
  - `keychain.py`: `/usr/bin/security`.
  - `jobs.py`: each job's order of models and the daily cap, with overrides saved in settings.
  - `router.py`: the router.
  - `accounts.py`: the `/api/models` routes.
- **One router per app** (`app.state.llm`). It opens its own SQLite connection for each call, so features and background jobs call it the same way.
- **A Models page (K8),** drawn from T-Models, shows:
  - the accounts, with Test and the API key field;
  - each job's order of models, which can be changed there (K10);
  - the run log;
  - the daily cap, with ± 10K buttons;
  - cooldowns.

**Tech Stack:** FastAPI + SQLite, pytest; the `anthropic` Python SDK (new dependency); React 19 + TypeScript, vitest.

**Spec:**
- docs/dev-plan.md (M7 row)
- docs/features.md (K2, K6, K8, K9)
- docs/model-routing.md (accounts, registry, jobs, fallbacks and cooldowns, usage, lean schemas, Python layout)
- docs/token-budget.md (Pro first, prices, caps)
- docs/hardening.md (section 0; Z5 Keychain; Z8 model output; Z16 cost guards)
- docs/design-brief.md (Models row) and proposed-designs/canvas/T-Models.dc.html (sections 01-05)

**Changes from the spec, for review:**
1. **Ollama is a third, optional account** (added at my request, 2026-12-05). It isn't installed on this Mac, so it shows as "not running" until it is, and the default job orders leave it out. The job picker can add one of its models as a backup.
2. **The API key goes in the Keychain through `/usr/bin/security`.** It uses Z5's names: service `waypoint`, account `anthropic-api`. model-routing.md says Python `keyring`, but the 2026-12-05 decision puts Keychain access through `security`, so Python upgrades never prompt. The Google token stays on `keyring` until MF moves it. `ant auth login` profiles aren't used, because they are files and keys live only in the Keychain.
3. **The job picker (K10) and the daily cap's ± buttons are built** (added at my request, 2026-12-05). Each job's order and the cap are saved in SQLite settings over the built-in defaults, and each job has a Reset. Left for later:
   - a single default model for every job;
   - "use sonnet" in chat, which waits for chat (J1);
   - the 14-day usage history, which is the token chart (K11);
   - the status panel (O6). Until it exists, cooldowns show on the Models page.
4. **Runs never hold the prompt or the reply.** A router row's `result` is `ok`; M1's `llm.call` stored the reply text. Error text is the provider's message, clipped, and never stdout that isn't JSON.
5. **The API spend cap from Z16 arrives now,** with the API: $0.25 a day by default (`WAYPOINT_API_DAILY_USD`), summed from runs. The 3-failures circuit breaker waits for MF.
6. **A 7th error kind, `output`:** a refusal, `max_tokens`, a reply that fails its schema, a 400, or the per-call budget. It sets no cooldown and moves to the next model. A call stops after 2 `output` failures (Z16: no third schema try).
7. **Busy (529) cools down only the model.** The spec names provider-wide kinds (limit, credit, auth, down) and model-only `missing`, but not busy.
8. **Sonnet API calls ask for server-side refusal fallbacks** (`fallbacks: "default"`), as the Claude API guide recommends by default. Haiku has none.
9. **No feature calls the router yet,** apart from the Models page's Test. Triage, drafts and chat come with their features. The fallback is shown by a scripted check with a fake `claude` that prints Claude Code's real limit message.
10. **Test runs even during a cooldown,** and a passing Test clears its account's cooldowns.

## Global Constraints

- **Only the router calls models.** Every model call goes through `Router.call(job, input, schema=None, *, system)`. Nothing outside `waypoint/llm/` imports a backend.
- **Models:**
  - `claude:haiku`, `claude:sonnet`, `anthropic:claude-haiku-5-5`, `anthropic:claude-sonnet-5-5`, and `ollama:<name>`. The name matches `^[A-Za-z0-9._:/-]{1,100}$`, its family is `local`, and its price is 0. Anything else raises `ValueError`; no Opus.
  - Display names: `claude` → `Claude Pro`, `anthropic` → `Anthropic API`, `ollama` → `Ollama`.
  - Ollama is reached only at `http://127.0.0.1:11434`.
- **Settings (the existing `settings` table):**
  - `llm.order.<job>`: a JSON list of 1-4 specs with no duplicates. It overrides that job's built-in order; Reset deletes it.
  - `llm.daily_token_cap`: an integer from 10,000 to 1,000,000 in steps of 10,000. It overrides `WAYPOINT_DAILY_TOKEN_CAP`.
  - The `test` job can't be changed.
- **Prices** (USD per million tokens, for estimates):
  - Haiku 5.5: in 0.10, out 0.50, cache read 0.01, cache write 0.125.
  - Sonnet 5.5: in 2.00, out 10.00, cache read 0.10, cache write 2.50.
  - Pro rows log `claude -p`'s `total_cost_usd`.
- **Job orders and output caps (tokens):**

  | Job | Feature | Order | Output cap |
  |---|---|---|---|
  | `triage` | C1 | `claude:haiku`, `anthropic:claude-haiku-5-5` | 400 |
  | `parse_event` | B5 | `claude:haiku`, `anthropic:claude-haiku-5-5` | 200 |
  | `shutdown` | A2 | `claude:haiku`, `anthropic:claude-haiku-5-5` | 400 |
  | `draft_reply` | C2 | `claude:sonnet`, `anthropic:claude-sonnet-5-5`, `claude:haiku` | 600 |
  | `chat` | J1 | `claude:sonnet`, `anthropic:claude-sonnet-5-5` | 1500 |
  | `test` | K8 | `claude:haiku`, `anthropic:claude-haiku-5-5` | 50 |
- **No extended thinking:**
  - `claude -p` keeps M1's lean flags, `--effort low` and `--max-budget-usd 0.05`, and strips `ANTHROPIC_API_KEY` from the child's environment.
  - The API runs at `output_config.effort: "low"`. Haiku sends `thinking: {"type": "disabled"}`; Sonnet sends `thinking: {"type": "between_tools"}`, its only off switch.
  - The SDK client is built per call with `api_key=` from the Keychain, `max_retries=1` and `timeout=60`. It never reads the environment.
- **Error kinds and default cooldowns:**

  | Kind | Cooldown | Scope |
  |---|---|---|
  | `limit` | 5 min | whole provider |
  | `credit` | 60 min | whole provider |
  | `auth` | 10 min | whole provider |
  | `down` | 2 min | whole provider |
  | `busy` | 2 min | that model (`provider:model`) |
  | `missing` | 30 min | that model (`provider:model`) |
  | `output` | none | none |

  A stated reset time replaces the default, capped at 8 days.
- **Caps** (checked in this order before any attempt): prompt about 90K tokens at most (`(len(system) + len(input)) // 3`); the daily token cap (300K, the existing setting); the API spend cap (skips the `anthropic` provider only).
- **Runs:**
  - Every attempt writes one row: `job`, `feature_id`, `backend` = provider, `model`, tokens, `est_cost_usd`, `duration_ms`, `result` `ok` or null, `error` (≤ 300 chars), `error_kind`, `cooldown_until_ms`, `call_id` (shared by a call's attempts).
  - A call that tried nothing writes one row with `error_kind` `unavailable`.
- **Secrets:** the key exists only in the Keychain. It is never in SQLite, files, env, logs, URLs, HTTP responses or error text. A key is valid when it matches `^sk-ant-[A-Za-z0-9_-]{20,200}$`.
- **Times:** local time zone; clock text 24-hour `HH:MM`, as in M5 and M6. Cooldown ends are stored as epoch ms.

## Review Focus

1. **A reset time already past, or in another zone.** "resets 9am (America/New_York)", read at 16:00 New York time, means 09:00 tomorrow in New York, never a past time. Pinned in Task 2 (`a past reset time means tomorrow, in its zone`).
2. **A reset the parser can't read.** It gets its kind's default cooldown, never none and never forever, and anything past 8 days is capped. Pinned in Task 2 (`an unreadable reset gets the default`, `a far reset is capped`).
3. **A restart mid-cooldown, and a cooldown that has ended.** A cooldown survives a new connection; an ended one no longer blocks, and Pro is tried again. Pinned in Task 3 (`cooldowns survive a new connection`) and Task 6 (`pro comes back when its cooldown ends`).
4. **Pro at its limit with no API key, or the Keychain locked.** The call raises `NoModelAvailable`, naming both reasons and the reset time. Nothing from `security` escapes, and a row says what happened. Pinned in Task 6 (`no key and pro limited says both`) and Task 4 (`a failing security read is no key`).
5. **Private text in logs.** No prompt, reply or API key appears in runs, error text or an HTTP response, including when `claude -p` prints non-JSON. Pinned in Task 6 (`nothing private reaches the log`) and Task 7 (`a bad key is never echoed`).

---

### Task 1: K6 the llm package, the model registry and the claude -p backend

**Files:**
- Delete: `backend/waypoint/llm.py` (its code moves to `llm/backends/claude_cli.py`)
- Create: `backend/waypoint/llm/__init__.py` (empty), `llm/models.py`, `llm/backends/__init__.py` (empty), `llm/backends/base.py`, `llm/backends/claude_cli.py`
- Test: `backend/tests/test_llm.py` becomes `backend/tests/test_llm_models.py` and `backend/tests/test_claude_cli.py`

**Interfaces:**
- Produces:
  - `models.py`:
    - `PROVIDERS = {"claude": "Claude Pro", "anthropic": "Anthropic API"}`.
    - `@dataclass(frozen=True) class Model: spec: str; provider: str; id: str; family: Literal["haiku", "sonnet", "local"]; price_in, price_out, price_cache_read, price_cache_write: float`.
    - `MODELS: dict[str, Model]`, keyed by spec, for Claude and Anthropic; `parse_spec` builds `ollama:` models. `id` is what the backend is given: `haiku` for `claude:haiku`, `claude-haiku-5-5` for `anthropic:claude-haiku-5-5`.
    - `parse_spec(spec: str) -> Model` raises `ValueError` for anything not in `MODELS`.
    - `estimate_cost(m: Model, tokens_in, tokens_out, cache_read, cache_write) -> float`.
    - `lean_schema(schema: type[BaseModel]) -> dict`.
  - `backends/base.py`:
    - `@dataclass class Raw: text: str; data: dict | None; model: str; tokens_in: int; tokens_out: int; cache_read: int; cache_write: int; est_cost_usd: float; duration_ms: int`.
    - `class BackendError(Exception)` with fields `message: str`, `status: int | None`, `error_type: str | None`, `error_code: str | None`, `retry_after_s: float | None`, `output: bool` (the reply failed, not the provider).
    - `class Backend(Protocol): provider: str; def connected(self) -> bool; def run(self, model: Model, system: str, prompt: str, schema: dict | None, max_output_tokens: int) -> Raw`.
  - `backends/claude_cli.py`: `class ClaudeCli` with `provider = "claude"` and `__init__(self, claude_bin: str = "claude", runner: Runner | None = None, max_budget_usd: float = 0.05)`.
    - `connected()` is `shutil.which(bin)` or an existing `~/.local/bin/claude`.
    - `run` keeps M1's command, environment, temporary cwd and 120 s timeout, but neither logs nor checks caps (the router does).

- [ ] **Step 1: Write the failing tests.**
  - Move M1's lean-flags, `ANTHROPIC_API_KEY` and failure tests to `test_claude_cli.py`, calling `ClaudeCli(runner=...).run(parse_spec("claude:haiku"), "Return JSON.", "parse this", {"type": "object"}, 1000)`.
    - Same assertions: flags, stdin, temporary cwd, `CLAUDE_CODE_MAX_OUTPUT_TOKENS == "1000"`, `Raw.data == {"title": "Lab sync"}`, `Raw.model == "claude-haiku-5-5"`, `est_cost_usd ≈ 0.0007`.
  - `test_cli_failures_raise_backend_error`, over `missing`, `timeout`, `exit1`, `garbage` and `is_error`: each raises `BackendError`.
    - `garbage` gives the message `claude -p returned non-JSON output`, with none of stdout in it.
    - `is_error` with `{"is_error": true, "subtype": "success", "result": "You've hit your session limit · resets 3pm"}` keeps that result text as the message, with `output` False.
  - `test_cli_budget_and_missing_schema_are_output_failures`:
    - `{"is_error": true, "subtype": "error_max_budget_usd"}` → `output` True.
    - A success with a schema but no `structured_output` → `output` True.
  - In `test_llm_models.py`:
    - `test_specs`:
      - `parse_spec("claude:haiku").family == "haiku"`.
      - `parse_spec("ollama:qwen3:8b")` is `Model(spec="ollama:qwen3:8b", provider="ollama", id="qwen3:8b", family="local")` with prices 0.
      - `claude:opus`, `openai:gpt`, `ollama:` and `ollama:a b` raise `ValueError`.
    - `test_estimate_cost`: Haiku with in 1,000,000 and out 1,000,000 → `0.60`; Sonnet with cache read 1,000,000 → `0.10`.
    - `test_lean_schema`: a model with `label: Literal["reply", "fyi"]`, `note: str = Field(max_length=80)` and a nested model gives:
      - `type`, `properties`, `enum` and `$defs` kept;
      - `title`, `description`, `default`, `maxLength`, `minLength`, `maxItems`, `minItems` and `pattern` removed at every depth;
      - every object with `additionalProperties: false` and `required` listing all of its properties.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_claude_cli.py tests/test_llm_models.py`. Expected: FAIL (`ModuleNotFoundError: waypoint.llm.models`).
- [ ] **Step 3: Implement.** `git rm backend/waypoint/llm.py tests/test_llm.py`, then create the package. Error text is the CLI's `result`, clipped to 300 chars, or a fixed sentence: never stdout.
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check . && uv run ruff format --check waypoint/llm tests/test_claude_cli.py tests/test_llm_models.py`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K6: llm package with the model registry and the claude -p backend`

### Task 2: K9 classify errors and read reset times

**Files:**
- Create: `backend/waypoint/llm/limits.py`
- Test: `backend/tests/test_limits.py`

**Interfaces:**
- Consumes: `BackendError`, `Model`.
- Produces:
  - `COOLDOWN_S = {"limit": 300, "credit": 3600, "auth": 600, "down": 120, "busy": 120, "missing": 1800}` and `MAX_COOLDOWN = timedelta(days=8)`.
  - `@dataclass class Failure: kind: str; key: str | None; until: datetime | None; message: str`. `key` is the provider, or the model's spec (`claude:haiku`) for `busy` and `missing`, or None for `output`.
  - `classify(model: Model, err: BackendError, now: datetime) -> Failure`.
  - `parse_reset(text: str, now: datetime) -> datetime | None`. `now` is aware; a time without a zone is in `now`'s zone. A result not after `now` is None.

- [ ] **Step 1: Write the failing tests.** The CLI strings are Claude Code 2.1.332's own wording. `NOW` is `2026-12-05 16:00` in America/New_York.
  - `test_pro_messages`: `classify(claude:haiku, BackendError(message=m), NOW)` gives:
    - `"You've hit your session limit · resets 3pm (America/Los_Angeles)"` → `limit`, key `claude`, until 15:00 Los Angeles today.
    - `"Usage limit reached · limit resets 5:30pm"` → `limit` at 17:30 local today.
    - `"You've hit your weekly limit · resets Dec 9, 10am"` → `limit` at 2026-12-09 10:00 local.
    - `"Claude AI usage limit reached|<NOW + 2 h, as epoch seconds>"` → `limit` at NOW + 2 h. A past epoch gets the default.
    - `"You've hit your monthly spend limit · /usage-credits to raise it"` and `"Credit balance is too low"` → `credit`, 60 min.
    - `"API Error: 401 Invalid API key · Please run /login"`, `"Not logged in · Please run /login"` and `"OAuth token has expired"` → `auth`.
    - `"Repeated 529 Overloaded errors"` → `busy`, key `claude:haiku`.
    - `"There's an issue with the selected model (haiku). It may not exist or you may not have access to it."` → `missing`, key `claude:haiku`.
    - `"API Error: 500 {\"type\":\"error\",\"error\":{\"type\":\"api_error\"}}"`, `"Connection error."` and `"claude CLI not found: claude"` → `down`, 2 min.
    - `BackendError(message="x", output=True)` → `output`, key None, until None.
  - `test_api_errors`, on `anthropic:claude-haiku-5-5`:
    - 429 `rate_limit_error` with `retry_after_s=30` → `limit`, until NOW + 30 s.
    - 429 with `error_code="enforced_spend_limit_reached"` → `credit`.
    - 402 `billing_error`, and a 400 "Your credit balance is too low to access the Anthropic API…" → `credit`.
    - 401 and 403 → `auth`.
    - 404 → `missing`.
    - 529 → `busy`.
    - 500 and `status=None` (connection) → `down`.
    - Any other 400 → `output`.
  - `test_ollama_errors`, on `ollama:qwen3:8b`: a refused connection (`status=None`) → `down`; 404 `model "qwen3:8b" not found, try pulling it first` → `missing`, key `ollama:qwen3:8b`.
  - `test_a_past_reset_time_means_tomorrow_in_its_zone`: `parse_reset("resets 9am (America/New_York)", NOW)` → 2026-12-06 09:00 New York.
  - `test_an_unreadable_reset_gets_the_default`: `"You've hit your session limit · resets sometime soon"` → `limit`, until NOW + 5 min.
  - `test_a_far_reset_is_capped`: `"Claude AI usage limit reached|<NOW + 30 days>"` → until NOW + 8 days.
  - `test_try_again_in`: `"Rate limited. Try again in 20 minutes."` → NOW + 20 min.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_limits.py`. Expected: FAIL (`ModuleNotFoundError`).
- [ ] **Step 3: Implement.**
  - Match case-insensitively, in this order: `output`; credit (`credit balance`, `spend limit`, `out of usage credits`, `billing`); auth (`401`, `403`, `/login`, `not logged in`, `invalid api key`, `oauth token`); limit (`limit`, `429`, `rate limit`); missing (`404`, `not_found`, `issue with the selected model`); busy (`529`, `overloaded`); everything else `down`. Status, error_type and error_code decide first when present.
  - `parse_reset` accepts `|<epoch>`; `resets [at] H[:MM]am|pm [(Zone)]`; `resets Mon D[,| at] H[:MM]am|pm`; `resets Mon D` (that day 00:00); `try again in N minutes|hours|seconds`. An unknown zone name means local time.
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K9: classify model errors and read reset times`

### Task 3: K9 cooldowns that survive a restart, and the attempt columns

**Files:**
- Modify: `backend/waypoint/db.py` (migration 6), `backend/waypoint/runlog.py`
- Create: `backend/waypoint/llm/cooldowns.py`
- Test: `backend/tests/test_cooldowns.py`, `backend/tests/test_runlog.py`

**Interfaces:**
- Produces:
  - Migration 6: `ALTER TABLE runs ADD COLUMN error_kind TEXT; ALTER TABLE runs ADD COLUMN cooldown_until_ms INTEGER; ALTER TABLE runs ADD COLUMN call_id TEXT; CREATE TABLE cooldowns (key TEXT PRIMARY KEY, kind TEXT NOT NULL, until_ms INTEGER NOT NULL, reason TEXT NOT NULL);`.
  - `log_run(..., error_kind: str | None = None, cooldown_until_ms: int | None = None, call_id: str | None = None)`.
  - `api_spend_on(conn, day: date) -> float`: the sum of `est_cost_usd` for `backend = 'anthropic'` that local day.
  - `cooldowns.py`:
    - `@dataclass class Cooldown: key: str; kind: str; until: datetime; reason: str`.
    - `put(conn, key, kind, until: datetime, reason: str) -> None`: an upsert that keeps the later end.
    - `active(conn, now) -> list[Cooldown]`, ordered by end.
    - `blocking(conn, model: Model, now) -> Cooldown | None`: the provider key, then the model's spec.
    - `clear(conn, provider: str) -> None`: the provider key and its `provider:*` spec keys.

- [ ] **Step 1: Write the failing tests.**
  - `test_cooldowns_survive_a_new_connection`: put `claude` limit until NOW + 1 h, close, reconnect to the same file; `blocking(claude:haiku)` is that cooldown.
  - `test_model_scope_and_expiry`:
    - `claude:sonnet` missing blocks `claude:sonnet` but not `claude:haiku`.
    - A cooldown whose end has passed doesn't block, and `active` leaves it out.
  - `test_put_keeps_the_later_end`, and `test_clear_removes_a_provider_and_its_models`.
  - In `test_runlog.py`, `test_attempt_columns_and_api_spend`: the new columns round-trip, and `api_spend_on` sums only `anthropic` rows of that day.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_cooldowns.py tests/test_runlog.py`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K9: cooldowns kept in SQLite, and attempt columns in the run log`

### Task 4: K8 the Keychain and the Anthropic API backend

**Files:**
- Modify: `backend/pyproject.toml`, `backend/uv.lock` (`uv add anthropic`)
- Create: `backend/waypoint/llm/keychain.py`, `backend/waypoint/llm/backends/anthropic_api.py`
- Test: `backend/tests/test_keychain.py`, `backend/tests/test_anthropic_api.py`

**Interfaces:**
- Consumes: `Model`, `Raw`, `BackendError`, `estimate_cost`.
- Produces:
  - `keychain.py`:
    - `SERVICE = "waypoint"`, `ANTHROPIC_ACCOUNT = "anthropic-api"`, `valid_api_key(s: str) -> bool`.
    - `class Keychain` with `__init__(self, runner=run_security)`.
    - `read(account) -> str | None`: any failure is None.
    - `write(account, secret) -> None`: raises `KeychainError` on failure; refuses a secret that isn't a valid key.
    - `delete(account) -> None`: a missing item is fine.
    - `class MemoryKeychain` with the same three methods, for tests and the demo.
  - `backends/anthropic_api.py`: `class AnthropicApi` with `provider = "anthropic"` and `__init__(self, key: Callable[[], str | None], client_factory=anthropic.Anthropic)`. `connected()` is `key() is not None`.

- [ ] **Step 1: Write the failing tests.**
  - `test_write_passes_the_secret_on_stdin`: a fake runner records argv and stdin.
    - argv is `["/usr/bin/security", "-i"]`.
    - stdin is `add-generic-password -U -s waypoint -a anthropic-api -w "sk-ant-…"\n`.
    - The secret is in no argv.
  - `test_read_and_delete`:
    - read runs `find-generic-password -s waypoint -a anthropic-api -w` and strips the newline.
    - Exit 44 → None. Delete with exit 44 doesn't raise.
  - `test_a_failing_security_read_is_no_key`: a runner that raises `OSError`, or exits 51 → `read` returns None.
  - `test_bad_keys_are_refused`: `write` of `sk-ant-short` or `sk-ant-x"; rm -rf ~` raises `KeychainError`, and the runner is never called.
  - In `test_anthropic_api.py`, with a fake `client_factory` that records kwargs and returns a canned `Message`:
    - `test_haiku_request`: `api_key` is the key; `max_retries == 1`; `model == "claude-haiku-5-5"`; `max_tokens == 50`; `thinking == {"type": "disabled"}`; `output_config == {"effort": "low", "format": {"type": "json_schema", "schema": S}}`. The response JSON gives `Raw.data`, and usage gives tokens and `est_cost_usd`.
    - `test_sonnet_request`: `thinking == {"type": "between_tools"}`, `betas == ["server-side-fallback-2026-07-01"]`, `fallbacks == "default"` (via `client.beta.messages.create`).
    - `test_stop_reasons_are_output_failures`: `refusal` and `max_tokens` → `BackendError(output=True)`.
    - `test_sdk_errors_become_backend_errors`: SDK exceptions built on `httpx2.Response` keep status, `error.type` and the `retry-after` header:
      - `RateLimitError` 429 with `retry-after: 30` → `retry_after_s == 30`;
      - `AuthenticationError` 401;
      - `NotFoundError` 404;
      - a 529 → `status == 529`;
      - `APIConnectionError` → `status is None`.
    - `test_no_key_is_not_connected`.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_keychain.py tests/test_anthropic_api.py`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Catch SDK errors most-specific first: `AuthenticationError`, `PermissionDeniedError`, `NotFoundError`, `RateLimitError`, `APIStatusError`, `APIConnectionError`.
  - Read the code as `getattr(e, "error_code", None)`.
  - Use the SDK's own names: write the code, then fix what the import errors report.
- [ ] **Step 4: Check the real Keychain once.** Write, read and delete the item `waypoint-test`/`probe` with a fake `sk-ant-` value, through `Keychain` with service overridden.
  - Expected: read returns the value, and after the delete it returns None.
  - If the sandbox blocks the Keychain, ledger it and check it in Task 11.
- [ ] **Step 5: Run the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 6: Commit** — `K8: Anthropic API backend with the key from the Keychain`

### Task 5: K8 the Ollama backend

**Files:**
- Create: `backend/waypoint/llm/backends/ollama.py`
- Test: `backend/tests/test_ollama.py`

**Interfaces:**
- Consumes: `Model`, `Raw`, `BackendError`.
- Produces: `class Ollama` with `provider = "ollama"` and `__init__(self, base_url: str = "http://127.0.0.1:11434", http: requests.Session | None = None)`.
  - `connected()`: `GET /api/tags` answers within 1 s.
  - `models() -> list[str]`: the names `/api/tags` lists, or `[]` when it isn't running.
  - `run(...)`: `POST /api/chat` with `{"model": id, "messages": [{"role": "system", ...}, {"role": "user", ...}], "stream": false, "format": schema or omitted, "options": {"num_predict": max_output_tokens}}`. The timeout is 120 s.
  - From the response: `message.content` becomes text (and JSON data when a schema was sent); `prompt_eval_count` becomes `tokens_in`; `eval_count` becomes `tokens_out`; cost is 0.

- [ ] **Step 1: Write the failing tests**, with a fake `http` that records requests and returns canned responses:
  - `test_chat_request_and_reply`: the URL is `http://127.0.0.1:11434/api/chat` and the body is as above. The reply `{"message": {"content": "{\"ok\": true}"}, "prompt_eval_count": 40, "eval_count": 5}` gives `data == {"ok": true}`, tokens 40 and 5, and cost 0.
  - `test_models_and_connected`: `/api/tags` with two models → both names; a connection error → `connected()` False and `models() == []`.
  - `test_errors`:
    - A connection error → `BackendError(status=None)`.
    - 404 `{"error": "model \"qwen3:8b\" not found, try pulling it first"}` → `status == 404`, with that message.
    - Content that isn't JSON when a schema was sent → `output` True.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_ollama.py`. Expected: FAIL.
- [ ] **Step 3: Implement** with `requests` (already a dependency). No `think` flag: models without thinking refuse it in some Ollama versions, and local calls cost nothing.
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K8: Ollama backend for local models`

### Task 6: K6 the router

**Files:**
- Create: `backend/waypoint/llm/jobs.py`, `backend/waypoint/llm/router.py`
- Modify: `backend/waypoint/config.py` (`WAYPOINT_CLAUDE_BIN`, `api_daily_usd_cap` from `WAYPOINT_API_DAILY_USD`, default 0.25), `backend/waypoint/app.py`, `backend/waypoint/deps.py`
- Test: `backend/tests/test_router.py`

**Interfaces:**
- Consumes: everything from Tasks 1-5.
- Produces:
  - `jobs.py`:
    - `@dataclass(frozen=True) class Job: name: str; feature_id: str; order: tuple[str, ...]; max_output_tokens: int`, and `JOBS` as in the Global Constraints.
    - `order_for(conn, name) -> tuple[str, ...]`: the saved `llm.order.<name>` when present and valid, else the built-in order.
    - `daily_cap(conn, default: int) -> int`: `llm.daily_token_cap`, else the default.
  - `router.py`:
    - `class RouterError(Exception)` with `message: str` and `kind: str`. Its subclasses:
      - `PromptTooLarge` (kind `too_large`);
      - `TokenCapReached` (kind `cap`);
      - `NoModelAvailable` (kind `unavailable`, plus `until: datetime | None`, the earliest cooldown end).
    - `@dataclass class Reply: data: BaseModel | None; text: str; provider: str; model: str; tokens_in: int; tokens_out: int; est_cost_usd: float; duration_ms: int; attempts: int`.
    - `class Router` with `__init__(self, connect: Callable[[], sqlite3.Connection], backends: Mapping[str, Backend], *, daily_token_cap: int, api_daily_usd_cap: float, now: Callable[[], datetime] = lambda: datetime.now().astimezone())`. Its methods:
      - `call(self, job, input, schema=None, *, system) -> Reply`;
      - `test(self, provider) -> Reply`: job `test`, that provider's first model in the test order, cooldowns ignored, a pass clears them;
      - `status(self) -> dict`.
    - `describe(c: Cooldown, now) -> str`, e.g. `Claude Pro at its limit until 15:00`; another day reads `until Tue 10:00`.
    - Phrases by kind: limit "at its limit", credit "out of credit", auth "signed out", down "not answering", busy "busy", missing "model missing".
  - `app.state.llm` (a `Router`) and `app.state.keychain`.
  - `create_app(..., llm_backends=None, keychain=None)`: the defaults are `ClaudeCli(s.claude_bin)`, `AnthropicApi(lambda: keychain.read(ANTHROPIC_ACCOUNT))` with `Keychain()`, and `Ollama()`.
  - `deps.Llm = Annotated[Router, Depends(get_llm)]`.
  - `status()` returns:
    - `providers: [{id, name, kind, connected, cooldown}]`. `kind` is `subscription`, `api key` or `local`; `cooldown` is null or `{kind, until (ISO), reason, text}`. Each also has `today: {calls, tokens, est_cost_usd}`.
    - `jobs: [{job, feature_id, order: [{spec, provider, model, blocked}], default: bool, editable: bool, tokens_today}]`. `blocked` is a kind or null; `default` means no saved override; `test` isn't editable.
    - `choices`: the specs the picker offers. These are the four Claude and Anthropic specs, then `ollama:<name>` for each model Ollama lists.
    - `runs`: the last 8 router rows, each `{ts, job, provider, model, tokens, error_kind, fell_back}`.
    - `cap: {tokens_today, daily_token_cap, api_usd_today, api_daily_usd_cap}`.
    - `cooldowns`.

- [ ] **Step 1: Write the failing tests.** Use fake backends with scripted answers or `BackendError`s, a fixed `now` of 2026-12-05 10:00 America/New_York, and an `Ok(BaseModel): ok: bool` schema.
  - `test_pro_answers_first`: Pro returns `{"ok": true}`. The Reply has `provider == "claude"`, `data == Ok(ok=True)` and `attempts == 1`. There is one run with `result == "ok"`, `job == "test"`, `feature_id == "K8"` and `backend == "claude"`.
  - `test_pro_limit_falls_back_to_the_api`:
    - Pro raises "You've hit your session limit · resets 3pm"; the API answers.
    - Reply provider `anthropic`, `attempts == 2`.
    - Two rows share one `call_id`; the first has `error_kind == "limit"` and `cooldown_until_ms` at 15:00.
    - A second call skips Pro without calling it.
  - `test_pro_comes_back_when_its_cooldown_ends`: advance `now` past the end; the next call goes to Pro.
  - `test_no_key_and_pro_limited_says_both`: the API isn't connected. `NoModelAvailable` has `until` 15:00, and its message contains `Claude Pro at its limit until 15:00` and `Anthropic API: no key`.
  - `test_output_failures_move_on_and_stop_after_two`:
    - A reply failing the schema → next model, with no cooldown written.
    - In `draft_reply`, two `output` failures stop the call: the third model isn't tried, and `RouterError` has kind `output`.
  - `test_caps`:
    - A prompt over the size limit raises `PromptTooLarge` and calls no backend.
    - Runs at the daily cap raise `TokenCapReached`.
    - API spend at the cap skips `anthropic`, with the reason `Anthropic API: daily spend cap reached`.
    - Each writes one row.
  - `test_nothing_private_reaches_the_log`:
    - The input contains `SECRET-IN`, the reply `SECRET-OUT`, and a failing backend's stdout `SECRET-STDOUT`.
    - No column of any `runs` row contains either marker string.
  - `test_test_ignores_and_clears_cooldowns`.
  - `test_saved_order_and_cap_are_used`:
    - `llm.order.triage = ["ollama:qwen3:8b"]` sends triage to the fake Ollama.
    - `llm.daily_token_cap = 10000` with 10,000 tokens logged raises `TokenCapReached`.
    - An invalid saved order (`["claude:opus"]`) falls back to the built-in order.
  - `test_unknown_job_is_a_value_error`.
  - `test_status_shape`: one cooldown, three runs, and the keys and kinds as specified.
  - `test_app_has_a_router`: `create_app` with fake backends exposes `app.state.llm`.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_router.py`. Expected: FAIL.
- [ ] **Step 3: Implement** `call` in this order:
  1. Find the job (`ValueError` if unknown) and the caps (`daily_cap(conn, self.daily_token_cap)`).
  2. Get the order with `order_for` and validate it with `parse_spec`.
  3. For each model: skip it when it isn't connected (reason `<Name>: no key`, `CLI not found` or `Ollama: not running`), when it is blocked (`describe`), or when it is over the spend cap.
  4. Run with `lean_schema(schema)`, then validate with `schema.model_validate`.
  5. A `BackendError` becomes `classify` → `cooldowns.put` → one row.

  The connection is opened per call and closed in `finally`.
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K6: router.call runs the job's model, falls back and logs every attempt`

### Task 7: K8 the accounts API

**Files:**
- Create: `backend/waypoint/llm/accounts.py`
- Modify: `backend/waypoint/app.py` (include the router)
- Test: `backend/tests/test_accounts.py`

**Interfaces:**
- Consumes: `Router.status`, `Router.test`, `Keychain`, `valid_api_key`, `cooldowns.clear`.
- Produces routes:
  - `GET /api/models` → `Router.status()`.
  - `PUT /api/models/anthropic/key` (body `{key: str}`) → `{"connected": true}`. It clears the `anthropic` cooldowns.
    - An invalid key → 422 `That isn't an Anthropic API key (it starts with sk-ant-)`.
    - A Keychain failure → 503 `Couldn't save the key in the Keychain`.
  - `DELETE /api/models/anthropic/key` → `{"connected": false}`.
  - `POST /api/models/{provider}/test` → `{"ok": true, "model", "ms", "tokens"}` or `{"ok": false, "kind", "message"}`. An unknown provider → 404 `No such account`.

- [ ] **Step 1: Write the failing tests** (TestClient, fake backends, `MemoryKeychain`):
  - `test_status_lists_the_accounts`: Claude Pro, Anthropic API and Ollama (not running, no models), and `choices` holds the four Claude and Anthropic specs.
  - `test_save_and_remove_a_key`: the Anthropic API card turns connected, then not.
  - `test_a_bad_key_is_never_echoed`: PUT `{"key": "sk-bad-SECRET123"}` → 422, and the response body doesn't contain `SECRET123`.
  - `test_test_reports_ok_and_failure`: ok with model and tokens; a failing backend → `ok: false`, `kind: "limit"`.
  - `test_get_changes_nothing`: GET twice leaves `runs` and `cooldowns` unchanged.
  - `test_writes_need_the_page_origin`: PUT from Origin `https://evil.example` → 403.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_accounts.py`. Expected: FAIL (404).
- [ ] **Step 3: Implement.** `test` is a plain `def` route, so FastAPI runs it in its thread pool (`claude -p` takes seconds). The key is read from the body and nowhere else, and never put in an error message.
- [ ] **Step 4: Run them and see them pass, with the suite.** Run: `cd backend && uv run pytest -q && uv run ruff check .`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K8: accounts API: status, API key and test`

### Task 8: K8 the Models page

**Files:**
- Modify: `frontend/src/api.ts`, `frontend/src/pages.ts`, `frontend/src/App.tsx`, `frontend/src/providers/commands.ts`, `backend/waypoint/demo.py`
- Create: `frontend/src/models/labels.ts`, `frontend/src/pages/Models.tsx`, `frontend/src/pages/models.css`
- Test: `frontend/src/models/labels.test.ts`, `frontend/src/pages.test.ts`, `frontend/src/providers/commands.test.ts`, `backend/tests/test_demo.py`

**Interfaces:**
- Consumes: the Task 7 routes.
- Produces:
  - `api.ts`: `ModelsStatus` (the `status()` shape), `getModels()`, `testModel(provider)`, `saveApiKey(key)`, `removeApiKey()`.
  - `labels.ts`:
    - `specLabel(spec)`: `claude:haiku` → `PRO · HAIKU`; `anthropic:claude-sonnet-5-5` → `API · SONNET 5.5`.
    - `stateLabel(p, now)`: `READY`, `NO KEY`, `CLI NOT FOUND`, `NOT RUNNING` (Ollama), or `LIMIT · UNTIL 15:00` (`… UNTIL TUE 10:00` on another day).
    - `specLabel('ollama:qwen3:8b')` → `LOCAL · QWEN3:8B`.
    - `runLabel(r)`: `OK`, or the error kind in capitals, plus ` → FALLBACK` when `fell_back`.
  - `PageId` adds `'models'`. PAGES is Today, Inbox, Calendar, Models. The palette gains a `Models` command.

- [ ] **Step 1: Write the failing tests:**
  - the label cases above;
  - `the nav lists the built pages, Today first` (updated to four pages);
  - `Models goes to its page`;
  - `test_the_demo_has_runs_and_a_cooldown`: the demo seeds 6 synthetic runs and a Claude Pro limit cooldown, with fake backends and a `MemoryKeychain`, so the page makes no model call and touches no Keychain.
- [ ] **Step 2: Run them and see them fail.** Run: `cd frontend && npx vitest run src/models src/pages.test.ts src/providers/commands.test.ts` and `cd backend && uv run pytest -q tests/test_demo.py`. Expected: FAIL.
- [ ] **Step 3: Implement** the page with T-Models's sections and only controls that work:
  1. **01 Connected accounts:** Account, Kind, State, Today (calls · tokens · $) and `[TEST]`, with the result inline. Anthropic API has a password field with Save, plus Remove when connected. The field is cleared after Save, and the key is never kept in state after. Ollama shows `NOT RUNNING` and a one-line hint (`ollama serve`) until it answers.
  2. **02 Model per job:** each job's order as labels; a blocked model is dimmed with its kind. Tokens today.
  3. **03 Run log:** the last 8: time, job, model and tokens, then `runLabel`.
  4. **04 Daily cap:** tokens today against the cap as a block bar; API dollars today against its cap.
  5. **05 Cooldowns:** `describe` text, or `None`.

  It refetches on show, when it becomes active, and after each action. Styles reuse the M6 section classes; new rules go in `models.css`.
- [ ] **Step 4: Run them and see them pass, then the visual check on the demo** (port 8797) in Orbital and Ice:
  - the screenshots;
  - Test on Claude Pro (fake) shows OK;
  - Save and Remove a fake key work;
  - Esc in the key field leaves the field;
  - 0 console errors, and no request leaves 127.0.0.1.

  Run: `make test && make lint && make build`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K8: Models page with accounts, jobs, run log, cap and cooldowns`

### Task 9: K10 the job picker

**Files:**
- Modify: `backend/waypoint/llm/jobs.py`, `backend/waypoint/llm/accounts.py`, `frontend/src/api.ts`, `frontend/src/pages/Models.tsx`, `frontend/src/pages/models.css`
- Test: `backend/tests/test_jobs.py`, `backend/tests/test_accounts.py`, `frontend/src/models/labels.test.ts`

**Interfaces:**
- Consumes: `order_for`, `JOBS`, `parse_spec`, `Router.status()["choices"]`.
- Produces:
  - `jobs.py`: `set_order(conn, name, specs: list[str]) -> tuple[str, ...]` and `reset_order(conn, name)`. `set_order` raises `ValueError` with the message the API returns.
  - `PUT /api/models/jobs/{job}` (body `{order: [spec, ...]}`) → that job's status row. `DELETE /api/models/jobs/{job}` → the row with the built-in order.
  - `api.ts`: `setJobOrder(job, order)`, `resetJobOrder(job)`.
  - `labels.ts`: `orderAfter(order, i, action, spec?)`: what the picker sends for change, remove, up and + backup.

- [ ] **Step 1: Write the failing tests:**
  - `test_set_and_reset_order`: save `["anthropic:claude-haiku-5-5", "claude:haiku"]` for triage; `order_for` returns it; reset gives the built-in order back, and the settings row is gone.
  - `test_order_is_checked`, each a `ValueError` with this message:
    - `[]` → `Pick at least one model`.
    - Five specs → `At most 4 models`.
    - A duplicate → `claude:haiku is in the list twice`.
    - `claude:opus` → `Unknown model claude:opus`.
    - The `test` job → `The Test job's models can't be changed`.
    - An unknown job → `No such job`.
  - API: `test_picker_routes`: PUT returns the row with `default: false`; a bad order → 422 with the message; an unknown job → 404; DELETE → `default: true`; PUT from another Origin → 403.
  - `orderAfter`: change the first, remove the second, move the second up, add a backup at the end; remove is refused for the last one left.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_jobs.py tests/test_accounts.py` and `cd frontend && npx vitest run src/models`. Expected: FAIL.
- [ ] **Step 3: Implement.** In section 02, each model in an editable job is a chip. Clicking it opens a menu with the other `choices` that aren't in the order, plus Up, Remove and Cancel. `+ BACKUP` appears while there are fewer than 4. `RESET` appears when `default` is false. The Test row shows its order with no controls. A failed save shows the API's message under the row. Esc closes the menu first, then the page goes on as before.
- [ ] **Step 4: Run them and see them pass, then a visual check on the demo:** change triage's first model, add a backup, reset, and see the order come back. Run: `make test && make lint && make build`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K10: pick the models for each job`

### Task 10: K2 the daily cap buttons

**Files:**
- Modify: `backend/waypoint/llm/jobs.py`, `backend/waypoint/llm/accounts.py`, `frontend/src/api.ts`, `frontend/src/pages/Models.tsx`
- Test: `backend/tests/test_jobs.py`, `backend/tests/test_accounts.py`

**Interfaces:**
- Consumes: `daily_cap`.
- Produces:
  - `jobs.py`: `set_daily_cap(conn, tokens: int) -> int`. It refuses anything outside 10,000 to 1,000,000 or off a 10,000 step, with `Pick 10,000 to 1,000,000 tokens, in steps of 10,000`.
  - `PUT /api/models/cap` (body `{daily_token_cap: int}`) → the `cap` part of the status.
  - `api.ts`: `setDailyCap(tokens)`.

- [ ] **Step 1: Write the failing tests:**
  - `test_set_daily_cap`: 60,000 is saved, and `daily_cap` reads it back; 5,000, 1,010,000 and 55,000 are refused.
  - `test_cap_route`: PUT 60,000 → `{"daily_token_cap": 60000, ...}`; PUT 5,000 → 422; another Origin → 403.
- [ ] **Step 2: Run them and see them fail.** Run: `cd backend && uv run pytest -q tests/test_jobs.py tests/test_accounts.py`. Expected: FAIL.
- [ ] **Step 3: Implement.** Section 04 gets `[−]` and `[+]` beside the cap, each moving it 10,000. They are disabled at the ends. The new cap counts from the next call; a cap below today's tokens blocks the next call, which the section says (`OVER CAP · NEXT CALL WAITS FOR TOMORROW`).
- [ ] **Step 4: Run them and see them pass, then a visual check on the demo.** Run: `make test && make lint && make build`. Expected: exit 0.
- [ ] **Step 5: Commit** — `K2: daily cap buttons on the Models page`

### Task 11: Live check and docs

**Files:**
- Modify: `AGENTS.md` (the Models line), `docs/decisions.md` (M7 entries), `docs/friction.md`. Stage only my hunks.

- [ ] **Step 1: Run one scripted check on the real backend.** It touches no HUD, keys or Spaces, writes results to a file and prints counts only.
  1. Restart the backend on the new build. `GET /api/models`: Claude Pro connected; whether Anthropic API is connected.
  2. `POST /api/models/claude/test` → ok. Record ms and tokens: one real `claude -p` call of about 1.5K tokens on Pro, $0 extra. One row, `backend` `claude`, `result` `ok`.
  3. If a key is saved, `POST /api/models/anthropic/test` → ok (about $0.0002); otherwise record "no key".
  4. Fallback and restart, on a scratch backend: data dir in the scratchpad, port 8796, `WAYPOINT_SYNC=0`, and `WAYPOINT_CLAUDE_BIN` set to a scratch script that prints Claude Code's limit JSON (`is_error`, "You've hit your session limit · resets <in 2 h>").
     - `uv run python` builds the app's Router and calls `router.call("test", "ping", Ok, system=...)`. Expected: the API answers when a key is saved; otherwise `NoModelAvailable` naming both reasons.
     - A new process reads `status()`: the Claude Pro cooldown is still there.
  5. Ollama: `GET /api/models` shows it not running (it isn't installed), and the router skips it.
  6. Picker and cap on the real backend: save triage's order as the two Haiku models swapped, read it back, reset, and check the built-in order is back. Move the cap +10,000, read it, then put it back. No setting is left changed.
  7. No run on the real data dir other than the Test rows and syncs.
- [ ] **Step 2: Docs:**
  - **AGENTS.md:** the Models page (Test, the key field, the job picker, the cap buttons, Ollama on 127.0.0.1:11434), `curl -s http://127.0.0.1:8787/api/models | python3 -c '…'` (counts only), and the Keychain item (`security find-generic-password -s waypoint -a anthropic-api` without `-w`).
  - **decisions.md:** a 2026-12-05 M7 entry for each change from the spec, plus the live numbers.
  - **friction.md:** what was annoying.
- [ ] **Step 3: Run everything once more.** Run: `make test && make lint && make build`. Expected: exit 0.
- [ ] **Step 4: Commit** — `docs: M7 commands and decisions`
