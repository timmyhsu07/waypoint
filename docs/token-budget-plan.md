# Waypoint: token budget and minimization plan

Copy of the Claude project doc `claude/token-budget-plan.md`, saved 2026-12-03.

Source of truth: ~/Programming/waypoint/docs/token-budget.md (with docs/features.md and docs/decisions.md). This is a copy for reference across Claude chats; updated 2026-12-03 (project renamed from hsu-board to Waypoint). Since 2026-12-02 the morning digest is a zero-token code template by default (feature O4).

## Backend (decided 2026-12-02; routing design in docs/model-routing.md)
- Default: `claude -p` with Tim's Claude Pro login. $0 extra. Counts against Pro limits, shared with chat and Claude Code. Personal use only: no other people signing in through it, and no pulling the login token out to call the API directly.
- Fallback: API key, only if Pro limits get in the way. The API is prepaid: credits expire one year after purchase and are non-refundable. Buy the smallest amount, auto-reload off. An empty balance stops calls, which caps the damage from a bug.
- `--bare` (lean mode) only works with an API key. On Pro, run `claude -p` from an empty folder with `--model haiku --system-prompt "..." --output-format json --json-schema '...' --permission-prompts none`. Keep ~/.claude skills and plugins small, since they load into every call.
- Never export ANTHROPIC_API_KEY in a shell profile. It overrides the Pro login for Claude Code.
- Subscription rules changed several times in 2026. Recheck https://support.claude.com/en/articles/15036540 before relying on them.

## Prices (Claude API, per million tokens, checked 2026-12-02)
- Haiku 5.5: $0.10 in / $0.50 out (prompts up to 100K tokens; above 100K the rates are 5x)
- Sonnet 5.5: $2 in / $10 out; cache read 0.05x input
- Prompt caching: min cacheable prefix 512 tokens (Haiku/Sonnet 5.5); TTL 5 min default (write 1.25x) or 1 h (write 2x); reads refresh the TTL
- Batch API: 50% off, async
- Sources: https://platform.claude.com/docs/en/about-claude/pricing , https://platform.claude.com/docs/en/build-with-claude/prompt-caching

## Estimated monthly budget
API-key prices with assumed sizes. On the Pro backend these cost $0 extra and count against Pro limits instead.

| Call | Model | In / out tokens per call | Runs/mo | $/mo |
|---|---|---|---|---|
| Email triage | Haiku 5.5 | 1,400 / 250 | 30 | 0.008 |
| Morning digest | none by default (O4: code template) | 0 / 0 | 22 | 0 |
| Evening shutdown | Haiku 5.5 | 1,000 / 200 | 22 | 0.004 |
| Reply drafts | Sonnet 5.5 | 2,000 / 250 | 40 | 0.26 |
| Chat, 5 turns, cached | Sonnet 5.5 | ~30,500 total / 1,500 | 30 | 1.08 |
| Voice add, parser fallback only | Haiku 5.5 | 300 / 80 | ~20 | 0.001 |
| Total | | | | ~1.35 |

Chat is ~80% of tokens and cost. Naive digest (raw Calendar JSON, full email bodies, all tasks, Sonnet) is ~48,500 input tokens per run vs zero with the template.

## Failure modes (why the guards exist)
| Bug | Cost/month |
|---|---|
| Full HTML email bodies, ~2M tokens/day in requests over 100K tokens | ~$30 on Haiku |
| Scheduler runs a model call every minute | $14 on Haiku, $281 on Sonnet |

Normal use is about $0.02/month on Haiku; token guesses would have to be 50x too low to reach $1.

## Rules, ranked by impact
1. Deterministic work in code: free blocks, sorting, overdue detection, spaced repetition, the digest. Model only for judgment/language.
2. Compact inputs: events as `09:40-11:00 CS 344 Lecture @ Hill 114`; email as sender + subject + snippet. Full body only when drafting that email.
3. Filter first: Gmail query `is:unread newer_than:1d -category:promotions -category:social`, skip List-Unsubscribe mail, rules before model (O2), classify each message once (store by message ID), use history ID for incremental sync.
4. Model routing: Haiku 5.5 for triage/shutdown/voice fallback; Sonnet 5.5 for drafts and chat; no Opus.
5. Cap output: JSON with short keys, output cap on every call, no extended thinking on routine calls.
6. Batch: all untriaged emails in one call (O3).
7. Bound the chat loop: tools instead of pasting data, trimmed tool results, fresh conversation per topic, summarize after N turns.
8. Cache only the chat (API backend): tools + system + profile first, breakpoint, then conversation.
9. Memoize: hash inputs; skip the call if unchanged.
Skip: Batch API (saves ~1 cent/month, makes calls async).

## Measurement and guards
- Log every model call and scheduled job to SQLite (feature K2): ts, job, feature ID, backend, model, in, out, cache_read, cache_write, estimated cost, result or error. API backend: `usage` block. Pro backend: usage and estimated cost from `claude -p --output-format json`.
- Daily token cap in code; output cap everywhere; refuse Haiku prompts near 100K.
- Weekly usage line in the Monday digest.
