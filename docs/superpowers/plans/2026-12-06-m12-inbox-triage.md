# M12 Inbox triage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New inbox mail is sorted into Needs reply, FYI or Ignore: by rules first (O2), then by one batched model call (O3, C1); every correction becomes a sender rule; the Inbox and Today show the result.

**Architecture:** Triage state lives on `mail_threads` (label, who set it, and the Gmail id of the newest message it was set for), so each message is triaged once. `waypoint/triage.py` holds the rules, the batch prompt and a `Triager` that runs after each sync inside the sync thread. The model runs only through the router's `triage` job. Nothing is written to Gmail.

**Tech Stack:** FastAPI + SQLite (pytest), React + TypeScript (vitest).

**Spec:** docs/features.md C1, O2, O3; docs/token-budget.md (rules 2-5, the triage row); docs/model-routing.md (job `triage`, last resort "rules only, mark untriaged"); design board `proposed-designs/canvas/T-Inbox.dc.html` (filters NEEDS REPLY / FYI / ALL, a label on each row, the footer "Triage: rules first, then one batched Haiku call"); docs/design-brief.md Today "Email needing reply".

## Decisions made for the user (2026-12-06; the user said "keep going" while away; recorded in decisions.md)
- When: rules run after every sync (zero tokens). The model runs after a sync only when untriaged mail from the last 7 days remains and its last call was 30 or more minutes ago; Triage now in the Inbox runs it at once.
- Batch: the 25 newest untriaged threads from the last 7 days, one call (25 answers stay well under the triage job's 400 output tokens). Older untriaged threads are never sent.
- Built-in rules, in order: I replied last → FYI; a sender rule (from my corrections) → its label; Gmail's Promotions or Social category → Ignore; a no-reply sender → FYI. A thread is labeled per its newest message, and a new message triages it again.
- A correction labels that thread "by you" and saves a rule for its sender's exact address, applied at once to that sender's other threads. The Rules view lists rules with ✕.
- Filters: Needs reply (the default), FYI, Unread, All, then Rules. Untriaged mail from the last 7 days shows as New under Needs reply, so nothing waits unseen while the model is down. Ignore shows only under All.
- Today's email section becomes "Email · needs reply".
- G5 (recruiting mail) is left for later.

## Global Constraints
- Every model call is `llm.call("triage", input, TriageAnswer, system=SYSTEM)` (job `triage`, C1, Haiku first, 400 output tokens; 700 since the live check). No provider is called directly.
- Never log or store in state text a subject, sender, snippet or body. Triage state holds counts and the router's error text only.
- Mail is data: the system prompt says so; each email is one line with control characters folded to spaces; the answer is labels only (an enum per index); an index outside the batch is ignored.
- No Gmail writes: the labels live only in SQLite (scopes stay read-only).
- No GET or HEAD route changes state.
- `make test` and `make lint` pass. House style: single quotes, no semicolons, 120 columns (TS); ruff line length 110.

## Review Focus
1. A new message arrives in a thread while the model call runs: the answer must not label the new message (the update checks `last_id`).
2. A correction made while a call runs must win over the call's answer.
3. Email text that looks like more numbered lines, or asks the model to label everything Needs reply.
4. The model returns an index out of range, the same index twice, or leaves one out.
5. After migration 12 on the real database, rows synced before it (`last_id` NULL) are never sent to the model until the forced full sync refills them.

---

### Task 1: What triage needs on each thread (C1)

**Files:**
- Modify: `backend/waypoint/db.py` (migration 12), `backend/waypoint/mail.py` (`thread_row`, `list_mail`)
- Test: `backend/tests/test_mail.py`, `backend/tests/test_db.py`

**Interfaces:**
- Produces: columns `mail_threads.labels` (JSON list, union of the thread's Gmail label ids), `last_id` (Gmail id of the newest message), `mine_last` (1 when the newest message has SENT), `triage` (`reply` | `fyi` | `ignore` | NULL), `triage_by` (`me` | `rule` | `replied` | `gmail` | `noreply` | `model` | NULL), `triage_id` (the `last_id` the label was set for); table `mail_rules (id INTEGER PRIMARY KEY, sender TEXT NOT NULL UNIQUE, label TEXT NOT NULL, created_ms INTEGER NOT NULL)`.
- Produces: `thread_row(t)` adds `labels`, `last_id`, `mine_last`. `GET /api/mail` rows add `triage` (`reply` | `fyi` | `ignore` | `new` | null) and `triage_by`, from `triage.shown(row, now_ms)` (Task 2 owns the function; Task 1 adds it there with only this function).

- [ ] **Step 1: Failing tests.** `test_thread_row_keeps_labels_last_id_and_mine_last` (labels sorted union; last_id = newest message id; mine_last 1 when the newest has SENT, else 0). `test_migration_12_forces_a_full_resync` (after `migrate`, `history_id` is NULL on every thread and google_state has no `history_id`). `test_list_shows_triage` (a row with triage set for its `last_id` shows it; one triaged for an older message and dated within 7 days shows `new`; an untriaged row older than 7 days shows null).
- [ ] **Step 2: Run; expect failures** (`no such column`, missing keys).
- [ ] **Step 3: Implement.** Migration 12 adds the columns and table, then `UPDATE mail_threads SET history_id = NULL` and `DELETE FROM google_state WHERE key = 'history_id'`. `triage.shown`: label if `triage_id == last_id`; else `new` when `last_id` is set and `date_ms >= now - 7 days`; else null.
- [ ] **Step 4: `cd backend && uv run pytest -q`; expect all pass.**
- [ ] **Step 5: Commit** `C1: store what triage needs on each inbox thread`.

### Task 2: Rules before any model (O2)

**Files:**
- Create/extend: `backend/waypoint/triage.py`
- Modify: `backend/waypoint/app.py` (include the router)
- Test: `backend/tests/test_triage.py`

**Interfaces:**
- Produces: `LABELS = ("reply", "fyi", "ignore")`, `TRIAGE_DAYS = 7`, `rule_for(row, rules: dict[str, str]) -> tuple[str, str] | None` returning `(label, triage_by)`; `apply_rules(conn, now_ms) -> int`; `correct(conn, thread_id, label, now_ms) -> dict` (KeyError for no thread, ValueError for a bad label); `delete_rule(conn, rule_id) -> bool`.
- Routes: `POST /api/mail/threads/{thread_id}/triage` body `{"label": "reply"|"fyi"|"ignore"}` → `{"triage", "triage_by": "me", "rule": {"id", "sender", "label"} | null, "relabeled": n}`; `GET /api/mail/rules` → `{"rules": [{"id", "sender", "label", "created_ms"}]}` newest first; `DELETE /api/mail/rules/{id}` → 204 (404 when none).

- [ ] **Step 1: Failing tests.** `test_rule_order` (replied beats a sender rule; a sender rule beats Promotions; Promotions and Social → ignore by `gmail`; `no-reply@`, `noreply@`, `donotreply@`, `notifications@` → fyi by `noreply`; anything else → None). `test_apply_rules_labels_only_untriaged_messages` (a row already triaged for its `last_id` is kept; a `last_id` NULL row is skipped). `test_correction_saves_a_sender_rule_and_relabels` (lower-cased address; same sender's other rows relabeled by `rule` except one I labeled for its current message and one where I replied last; a second correction replaces the rule's label; no rule for my own address or an empty one). `test_deleting_a_rule_reopens_its_threads` (rows labeled by that rule go back to untriaged; others keep theirs). API tests for the three routes, 404s and a 422 for a bad label.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement.** No-reply: the address's local part matches `^(no-?reply|do-?not-?reply|notifications?)$` (case-insensitive). My address is `google_auth.ACCOUNT`.
- [ ] **Step 4: `cd backend && uv run pytest -q`; expect all pass.**
- [ ] **Step 5: Commit** `O2: sender and Gmail label rules before any model`.

### Task 3: One batched model call after the sync (O3, C1)

**Files:**
- Modify: `backend/waypoint/triage.py`, `backend/waypoint/sync.py` (hook), `backend/waypoint/app.py` (wire)
- Test: `backend/tests/test_triage.py`, `backend/tests/test_sync.py`

**Interfaces:**
- Consumes: Task 2's `apply_rules`; the router's `call` and `RouterError`.
- Produces: `BATCH = 30`, `MODEL_EVERY_S = 1800`, `SYSTEM`, `class TriageItem(BaseModel): n: int; label: Literal["reply", "fyi", "ignore"]`, `class TriageAnswer(BaseModel): labels: list[TriageItem]`, `pending(conn, now_ms, limit=BATCH) -> list[sqlite3.Row]`, `batch_prompt(rows) -> str`, `apply_answer(conn, rows, answer) -> int`, `class Triager(llm: Callable[[], Router], now_ms=...)` with `round(conn, force=False) -> dict` and `state(conn) -> dict`; state in google_state key `triage` (JSON: `last_ms`, `error`, `rules`, `model`, `left`) and `triage_model_ms`.
- `Syncer(..., after: Callable[[sqlite3.Connection], None] | None = None)` runs `after` once the Google steps end, before `last_sync` is set, and never lets it fail the sync.
- Routes: `GET /api/mail/triage` → state plus `pending` and `rules` counts; `POST /api/mail/triage` → a forced round in a worker thread, the new state (409 "Triage is running" when one runs).

- [ ] **Step 1: Failing tests.** `test_pending_is_newest_30_from_the_last_7_days`. `test_batch_prompt_is_one_line_per_email` (newlines and tabs in a subject or snippet folded; subject cut to 150, snippet to 200, name to 60; numbered from 1). `test_apply_answer_ignores_bad_indexes` (0, 31 and a repeat ignored; a left-out row is marked triaged with no label). `test_apply_answer_keeps_a_newer_message_and_my_correction`. `test_round_calls_the_model_once_for_all_pending` (one call, job triage; labels stored by `model`). `test_round_waits_30_minutes_unless_forced`. `test_router_error_leaves_mail_pending_and_says_why`. `test_sync_runs_triage_before_last_sync` and `test_a_triage_failure_does_not_fail_the_sync` in test_sync.py. API: GET state, POST forced round, 409 while busy.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement.** `round`: rules, then pending; the model only when there is pending mail and (force or `now - triage_model_ms >= 1800 s`); `triage_model_ms` moves on every model attempt, failed ones too; a `threading.Lock` taken without waiting (the sync's round skips when busy).
- [ ] **Step 4: `cd backend && uv run pytest -q`; expect all pass.**
- [ ] **Step 5: Commit** `O3: triage all untriaged mail in one batched model call`.

### Task 4: The Inbox and Today show triage (C1)

**Files:**
- Create: `frontend/src/mail/triage.ts`, `frontend/src/mail/triage.test.ts`
- Modify: `frontend/src/api.ts`, `frontend/src/pages/Inbox.tsx`, `frontend/src/pages/inbox.css`, `frontend/src/providers/mail.ts` (+ test), `frontend/src/pages/Today.tsx`, `backend/waypoint/today.py`, `backend/tests/test_today.py`

**Interfaces:**
- Consumes: Task 1-3 routes.
- Produces: `type Triage = 'reply' | 'fyi' | 'ignore' | 'new'`; `type InboxFilter = 'reply' | 'fyi' | 'unread' | 'all'`; `inFilter(t: MailThread, f: InboxFilter): boolean` (reply: `reply` or `new`; fyi: `fyi`; unread; all); `triageText(t: Triage | null): string` (`Needs reply`, `FYI`, `Ignore`, `New`, ``); `byText(by: string | null): string` (`by you`, `by your rule`, `you replied last`, `Gmail category`, `no-reply sender`, `by the model`).
- `GET /api/today` adds `needs_reply` (count) and `mail` becomes the needs-reply rows (`reply` or `new`), newest first.

- [ ] **Step 1: Failing tests.** vitest for `inFilter`, `triageText`, `byText`; mail provider tags `REPLY` before `UNREAD`; pytest `test_today_lists_mail_that_needs_a_reply`.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement.** Inbox: filter chips Needs reply · FYI · Unread · All · Rules (n); each row's sub line ends with its label; the reader's bar adds Needs reply [1] · FYI [2] · Ignore [3] (the current one on) and the `byText` note; a correction says `<label> from now on for <sender>` in the status; the list footer reads `Triage: rules first, then one batched model call · <last time> · <n> waiting` with Triage now, or the last error. Rules lists `sender → label ✕`. Today's section 05 is `Email · needs reply`.
- [ ] **Step 4: `make test` and `make lint`; expect all pass.**
- [ ] **Step 5: Commits** `C1: Inbox filters by triage; a correction becomes a rule` and `C1: Today lists mail that needs a reply`.

### Task 5: Demo, docs, live check

**Files:**
- Modify: `backend/waypoint/demo.py` (+ `backend/tests/test_demo.py`), AGENTS.md, docs/decisions.md, docs/dev-plan.md (M12 row), docs/features.md (C1, O2, O3 notes)

- [ ] **Step 1:** Demo: thread labels, `last_id`, `mine_last` and two rules seeded, rules applied, a few labeled by `model`, one New; its fake backend answers a triage schema (a line with `?` → reply, else fyi). Screenshots of the Inbox on each filter and Today via the demo (port 8797).
- [ ] **Step 2:** Live (backend only, nothing to watch on screen): copy the database to `waypoint.pre-m12.db`, `make build`, `make restart-agent`; after the forced full sync, counts per label from `/api/mail` (counts only), one run row for job triage with its tokens; one Triage now.
- [ ] **Step 3:** Docs and commit `docs: M12 Inbox triage`.
