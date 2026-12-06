# Token budget and minimization plan

## Backend (decided 2026-12-02; routing design in docs/model-routing.md)
- Default: `claude -p` with my Claude Pro login. $0 extra. Counts against my Pro limits, which are shared with chat and Claude Code. Personal use only: never let other people sign in through it, and never pull the login token out to call the API directly.
- Fallback: API key, only if Pro limits get in the way. The API is prepaid: credits expire one year after purchase and are non-refundable. Buy the smallest amount and leave auto-reload off. An empty balance stops calls, which caps the damage from a bug.
- `--bare` (lean mode) only works with an API key. On Pro, run `claude -p` from an empty folder with `--model haiku --system-prompt "..." --output-format json --json-schema '...' --permission-prompts none`. Keep ~/.claude skills and plugins small, since they load into every call.
- Never export ANTHROPIC_API_KEY in a shell profile. It overrides the Pro login for Claude Code.
- The subscription rules changed several times in 2026. Recheck https://support.claude.com/en/articles/15036540 before relying on them.
- Sources: https://code.claude.com/docs/en/headless , https://code.claude.com/docs/en/legal-and-compliance , https://support.claude.com/en/articles/8977456

## Prices (Claude API, per million tokens, checked 2026-12-02)
- Haiku 5.5: $0.10 in / $0.50 out for prompts up to 100K tokens. Above 100K the rates are 5x.
- Sonnet 5.5: $2 in / $10 out. Cache reads cost 0.05x input.
- Prompt caching: minimum cacheable prefix is 512 tokens on Haiku and Sonnet 5.5. TTL is 5 minutes by default (write 1.25x) or 1 hour (write 2x). Reads refresh the TTL.
- Batch API: 50% off, async.
- Sources: https://platform.claude.com/docs/en/about-claude/pricing and https://platform.claude.com/docs/en/build-with-claude/prompt-caching

## Estimated monthly budget
API-key prices with assumed sizes. On the Pro backend these calls cost $0 extra and count against Pro limits instead. Replace with logged numbers after a week.

| Call | Model | In / out tokens per call | Runs/mo | $/mo |
|---|---|---|---|---|
| Email triage | Haiku 5.5 | 1,400 / 250 | 30 | 0.008 |
| Morning digest | none by default (O4: code template) | 0 / 0 | 22 | 0 |
| Evening shutdown | Haiku 5.5 | 1,000 / 200 | 22 | 0.004 |
| Reply drafts | Sonnet 5.5 | 2,000 / 250 | 40 | 0.26 |
| Chat, 5 turns, cached | Sonnet 5.5 | ~30,500 total / 1,500 | 30 | 1.08 |
| Voice add, parser fallback only | Haiku 5.5 | 300 / 80 | ~20 | 0.001 |
| Total | | | | ~1.36 |

Chat is about 80% of tokens and cost. A naive digest (raw Calendar JSON, full email bodies, all tasks, Sonnet) uses about 48,500 input tokens per run. The optimized version uses about 2,900.

## Failure modes (why the guards exist)
| Bug | Cost/month |
|---|---|
| Full HTML email bodies, ~2M tokens/day in requests over 100K tokens | ~$30 on Haiku |
| Scheduler runs the digest every minute instead of once a day | $14 on Haiku, $281 on Sonnet |

Normal use is about $0.02/month on Haiku. My token guesses would have to be 50x too low to reach $1.

## Rules, ranked by impact
1. Do deterministic work in code: free blocks, sorting, overdue detection, spaced repetition. Use the model only for judgment or writing.
2. Compact inputs. Events go in as `09:40-11:00 CS 344 Lecture @ Hill 114`. Email goes in as sender, subject and snippet. Fetch the full body only when drafting a reply to that email.
3. Filter first. Query Gmail with `is:unread newer_than:1d -category:promotions -category:social`, skip mailing-list mail, classify each message once and store the result by message ID, and use the history ID for incremental sync.
4. Route models. Haiku 5.5 for triage, digest and shutdown. Sonnet 5.5 for drafts and chat. No Opus.
5. Cap output. JSON with short keys, max_tokens on every call, no extended thinking on routine calls.
6. Bound the chat loop. Use tools instead of pasting data, trim tool results, start a fresh conversation per topic, summarize after N turns.
7. Cache only the chat. Put tools, system prompt and profile first, then a breakpoint, then the conversation. Daily calls can't reuse a cache.
8. Memoize. Hash the digest inputs and skip the call if nothing changed.

Skip the Batch API. It saves about a cent a month and makes the digest async.

## Measurement and guards
- Log every call to SQLite (K2): ts, job, feature ID, backend, model, in, out, cache_read, cache_write, estimated cost, result or error. API backend: read the `usage` block. Pro backend: read usage and the estimated cost from `claude -p --output-format json`.
- Daily token cap in code, max_tokens everywhere, refuse Haiku prompts near 100K tokens, low monthly spend limit on the API account.
- One-line weekly usage summary in the Monday digest.

## Build order
Usage logger and compaction functions first, then triage, digest, drafts, chat last.
