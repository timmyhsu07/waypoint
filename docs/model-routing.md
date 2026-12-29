# Model routing: connected accounts, model picker, fallbacks

Written 2026-12-03. Modeled on how Roamies (github.com/KenKaiii/Roamies, `showcase/tauri/sidecar/`: providers.mjs, route.mjs, limits.mjs, usage.mjs, local.mjs, claudecode.mjs) handles models. We copy the design, not the code: Roamies is AGPL-3.0 and written in Node; Waypoint's backend is Python, so this is our own implementation.

## How Roamies does it
1. Connected accounts. Sign in with a subscription (Claude runs through Claude Code and the Agent SDK; ChatGPT), or paste an API key for any of a dozen providers, or connect a local server (Ollama, LM Studio, any OpenAI-compatible URL). Each provider gets a card with "connected" state and a link to where its keys are made. Sign-ins live in one auth file; voice keys in the macOS Keychain.
2. A model catalog per provider, filtered by what the app needs (tool calling, images, at least 32k context). Live lists for aggregators are cached for 6 hours so the menu works offline.
3. Picking. One default model, plus an optional model per kind of job ("hybrid models"). A model is named as one string, `provider:model`. The kind of job is guessed from words with regexes (no model call, no delay). The user can also name a model in a request ("use Opus for this"); only models that can actually run are matched.
4. Fallbacks. Errors are classified (limit, out of credit, busy, sign-in broken, model missing, unreachable), each with a cooldown, and the reset time is read from retry-after headers or text like "resets 3pm". The request moves down an order (job model, default, up to two backups), skipping platforms on cooldown, and comes back when the cooldown ends. The next model gets a short handoff note.
5. Usage. One line per request with token counts only (never content), shown as today's totals and a 14-day history.
6. Lite mode for small or local models: fewer tools, a 12k-token history budget instead of 120k, 6 model calls per request instead of 24. Tool schemas are trimmed of length limits so every request is shorter.

## Waypoint's version (K6 grows into this)

### Accounts (K8)
| Provider id | How it connects | Secret stored | Notes |
|---|---|---|---|
| `claude` | Claude Pro login inside Claude Code; Waypoint runs `claude -p` | none (Claude Code keeps its own login) | Default. $0 extra, counts against Pro limits. Personal use only. |
| `anthropic` | API key | macOS Keychain (Python `keyring`) | Fallback; prepaid credits, auto-reload off |
| `ollama` | local server, `http://127.0.0.1:11434` | none | Optional, free and offline; good enough for triage labels and date parsing with a small model |
| `chatgpt` | ChatGPT login inside the Codex CLI; Waypoint runs `codex exec` (K12) | none (Codex keeps its own login) | $0 extra; the one model that reads images (G7) |
| `gemini` | Google sign-in inside the Gemini CLI; Waypoint runs `gemini` headless (K13) | none (the CLI keeps its own login in `~/.gemini`) | $0 extra; Google API keys are stripped, so it never bills one |
| `openai-compatible` | any URL + optional key | Keychain | Later, if needed (LM Studio, llama.cpp) |
- A Models page (and switcher command "Models") lists each provider as a card: connected or not, test button (a tiny call), usage today, link to its key page.
- Secrets never go in SQLite, `.env` or git. `ANTHROPIC_API_KEY` is never exported globally; the `anthropic` backend reads the key from the Keychain at call time.

### Registry
- A small table of models per provider: id, display name, context window, structured output support, rough cost tier. Refreshed for `ollama` by asking the server what it has; static for the others.
- A model is always written as `provider:model`, e.g. `claude:haiku`, `anthropic:claude-haiku-5-5`, `ollama:qwen3:8b`.

### Picking by job (K10)
Waypoint knows the job from the feature that calls it, so no guessing from words. Settings hold one spec per job plus a default:

Only `story_internships` (G7) and `test` (K8) are in the code since 0.19 (T4), with `triage` kept but off. The others are plans: each comes back with the feature that calls it.

| Job | Feature | Default | Backups, in order | Last resort |
|---|---|---|---|---|
| `triage` | C1 | `claude:haiku` | `anthropic:haiku`, `ollama:<small>` | rules only (O2), mark "untriaged" |
| `parse_event` | B5 | code parser first, then `claude:haiku` | `anthropic:haiku`, `ollama:<small>` | show the raw text in the confirm card |
| `shutdown` | A2 | `claude:haiku` | `anthropic:haiku` | save the free text as a note |
| `draft_reply` | C2 | `claude:sonnet` | `anthropic:sonnet`, `claude:haiku` | open an empty composer |
| `chat` | J1 | `claude:sonnet` | `anthropic:sonnet` | say which model is down and when it's back |
| `digest_summary` | O4 (optional, off) | off | | template only |
- In chat, "use haiku" or "use sonnet" picks a model for that request, matched only against models that can run now.
- No job ever blocks the UI: the last resort is always a code path.

### Fallbacks and cooldowns (K9)
- Every model error is classified: `limit`, `credit`, `busy`, `auth`, `missing`, `down`. Each has a default cooldown (limit 5 min, credit 60 min, busy 2 min, auth 10 min, missing 30 min, down 2 min), replaced by the reset time when the error states one (retry-after, "try again in 20 minutes", Claude Code's "resets 3pm").
- A cooldown applies to the whole provider (limit, credit, auth, down) or just the model (missing).
- The call moves to the next spec in the job's order, skipping providers on cooldown, and the status panel (O6) shows "Claude Pro at its limit until 3:00 pm, using API Haiku".
- Every attempt, including failed ones, is a row in the K2 runs table with the provider, model, error kind and cooldown end.

### Usage (K2, unchanged but shown like Roamies)
- Per call: time, job, feature ID, provider, model, tokens in/out, cache read/write, estimated cost, result or error kind. Never the prompt or the answer.
- Models page shows today's totals per provider and a 14-day history.

### Keeping each call small (from Roamies' lean schemas and lite mode)
- JSON schemas sent to the model carry field names, types and enums only; length limits are enforced in code after the reply.
- Each job has a fixed history and output budget; local models get the smallest one.

## Python layout (for the Friday scaffold)
```
backend/llm/
  accounts.py   connect, disconnect, test; Keychain via keyring
  registry.py   models per provider, capabilities, ollama discovery
  backends/     claude_cli.py (claude -p), anthropic_api.py, ollama.py
  limits.py     classify errors, cooldowns, reset-time parsing
  router.py     call(job, input, schema) -> picks spec, falls back, logs to runs (K2)
```
Tests: error classification and reset-time parsing on real error strings, fallback order with cooldowns, a fake backend for the router.
