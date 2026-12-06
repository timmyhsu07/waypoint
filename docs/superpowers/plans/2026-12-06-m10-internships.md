# M10 Internships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track internship applications (G1), show application deadlines and stale applications on Today (G3), and pick up new internships from zero2sudo's Instagram story with one click, read by ChatGPT on my ChatGPT login (G7, K11), with the pipeline inside the Internships workspace. Importing my tracker (G2) waits: it is a Google Sheet, and how to read it is decided later.

**Architecture:** One `applications` table and `/api/applications` routes; Today's digest gains an `apps` block built by code. The story check is plain code around one model call: the extension opens the story in my Chrome (where I'm signed in), collects each frame's image, and closes the tab; the backend downloads the images and sends them through the router to a new `chatgpt` backend that runs `codex exec` on my ChatGPT login; what it finds waits as suggestions until I click Add. The pipeline (stage counters that filter, the applications table, click a stage to move it on) is a section of the Workspaces page shown for the box named Internships, so this plan runs after docs/superpowers/plans/2026-12-06-m10-workspaces.md.

**Tech Stack:** FastAPI + SQLite (migration 10), Codex CLI (`codex exec`, signed in with ChatGPT), Chrome MV3 extension (`scripting`, host `https://www.instagram.com/*`), React + TypeScript, vitest, pytest.

**Spec:** docs/features.md (G1-G3), my request of 2026-12-06 (check zero2sudo's Instagram story through my ChatGPT account, "essentially just asking chat to do it"), docs/model-routing.md (ChatGPT sign-in as a connected account), docs/token-budget.md, docs/stack.md (`applications`), docs/design.md and docs/design-brief.md (Tracker page removed: "The application pipeline ... lives in the Internships workspace"; Today's Stale section).

## Global Constraints

- Plain code and zero tokens everywhere except the story check, which makes one model call per click through the router (`router.call("story_internships", ...)`), logged in the run log (K2) and counted in the daily token cap. G5 and G6 are not in this plan.
- Model output is text: a story suggestion becomes an application only when I click Add. The model gets no tools: `codex exec` runs with a read-only sandbox, no user config, no rules, in an empty folder.
- The story check runs only when I click it, never on a timer. Story images and their URLs are never logged and are deleted after the call.
- Application rows are personal: checks and logs print counts only, never a company, role or link.
- When G2 is built: the importer reads the tracker and writes only to Waypoint's database; it never changes the tracker. It refuses to run against a database that isn't the configured data dir.
- Stages, in order: `open` (Open · verified flag), `applied`, `oa`, `interview`, `offer`; closed stages `rejected`, `withdrawn`. Tracks: `quant`, `swe`, `ml`, `other`.
- No GET route changes state. Commits `G1:`, `G3:`, `K11:`, `G7:` with bodies; `docs:` for docs.

## Decisions this plan makes (for review)

1. **Stale means no stage change in 14 days** while Applied, OA or Interview. The spec doesn't give a number.
2. **Deadlines on Today:** Open applications due within the next 6 days, overdue ones included (the same window as to-do deadlines).
3. **The pipeline shows on the box named Internships** (any letter case). Applications don't point at a box. With no such box the Workspaces page offers to create it.
4. **G2 waits.** My tracker is a Google Sheet; how to read it (a CSV export, or the Sheets API with a read-only scope) is decided later. Task 2 below stays in the plan, unbuilt.
5. **The story is read in my own Chrome, not by ChatGPT's agent.** ChatGPT's own agent browses Instagram in OpenAI's cloud browser, and no program can start that through my account. The nearest one-click version: Waypoint's extension opens `instagram.com/stories/zero2sudo/` in a background tab, steps through it and collects the frames; ChatGPT (Codex CLI on my ChatGPT login) reads the images. Instagram may change its page or notice the stepping; the check then says so and nothing else happens.

## Review Focus

1. **The same internship in tomorrow's story, or written differently** ("Jane Street" and "jane street", role left blank one day). Expected: no second suggestion and no suggestion for something already tracked; matching ignores case and spacing. Pinned in Task 6 (`test_story_check_suggests_only_new_internships`).
2. **A story with no internships in it, or signed out of Instagram.** Expected: "0 new from N frames", or "Not signed in to Instagram in Chrome" when the page shows a login form; nothing is added either way. Pinned in Task 6 (`test_story_check_with_nothing_found_adds_nothing`, `test_story_check_signed_out_says_so`).
3. **Two roles at one company.** Expected: two rows. Pinned in Task 1 (`test_two_roles_at_one_company_are_two_rows`).
4. **Moving a stage.** Expected: resets the stale clock; Offer doesn't move on; a rejected application leaves the stale list. Pinned in Task 1 (`test_stage_moves_and_the_stale_clock`) and Task 3 (`test_today_lists_stale_and_due_applications`).
5. **A deadline already past on an Open application.** Expected: shown as overdue on Today, not hidden. Pinned in Task 3 (same test).

---

### Task 1: G1 applications table and routes

**Files:** Modify `backend/waypoint/db.py` (migration 10). Create `backend/waypoint/applications.py`. Modify `backend/waypoint/app.py`. Test `backend/tests/test_applications.py`.

**Interfaces:**
- Migration 10:
  ```sql
  CREATE TABLE applications (id INTEGER PRIMARY KEY, company TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
    track TEXT CHECK(track IN ('quant','swe','ml','other')),
    stage TEXT NOT NULL DEFAULT 'open'
      CHECK(stage IN ('open','applied','oa','interview','offer','rejected','withdrawn')),
    open_date TEXT, verified INTEGER NOT NULL DEFAULT 0, source_url TEXT, deadline TEXT, referral TEXT,
    note TEXT, created_ms INTEGER NOT NULL, stage_ms INTEGER NOT NULL);
  CREATE UNIQUE INDEX applications_company_role ON applications(company COLLATE NOCASE, role COLLATE NOCASE);
  ```
- `STAGES = ['open','applied','oa','interview','offer']`, `next_stage(stage) -> stage` (offer, rejected and withdrawn stay).
- `GET /api/applications` → `{applications: [...], counts: {stage: n}}`, by stage order then deadline then company. `POST` → 201 (409 "Already tracked" for the same company and role); `PATCH /{id}` (any field; a stage change sets `stage_ms`); `POST /{id}/advance` → the next stage; `DELETE /{id}` → 204. Dates are `YYYY-MM-DD`; `source_url` must be http or https.

- [ ] **Step 1: Failing tests:** `test_add_and_list_in_stage_order`, `test_two_roles_at_one_company_are_two_rows` (and the same pair in another case is 409), `test_stage_moves_and_the_stale_clock` (advance open → applied sets `stage_ms`; offer stays offer; PATCH stage rejected), `test_bad_fields_are_422` (track "hft", date "12/15", url "javascript:x"), `test_get_applications_changes_nothing`. Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `G1: applications table and routes`.

### Task 2: G2 import the tracker (left for later: it is a Google Sheet)

Not built in M10. Kept as the starting point once the Google Sheet question is decided.

**Files:** `cd backend && uv add openpyxl`. Create `backend/waypoint/import_xlsx.py`. Test `backend/tests/test_import_xlsx.py` (workbooks built in the test with openpyxl; no binary fixture).

**Interfaces:**
- `read_sheet(path) -> {"rows": [dict], "unused": [header], "skipped": n}`: the first sheet (or `--sheet NAME`); the header row is the first of rows 1-5 that has a Company column. Aliases (lowercased, spaces and punctuation dropped): company `company, firm, employer, name`; role `role, position, title, program`; track `track, type, category`; stage `status, stage`; open_date `opendate, opens, opened, open`; verified `verified, confirmed`; source_url `link, url, source, posting`; deadline `deadline, due, closes, closedate, applyby`; referral `referral, referredby, referrer`; note `notes, note, comments`.
- Stage words: `not applied, open, todo, to apply` → open; `applied, submitted` → applied; `oa, online assessment, hackerrank, codesignal` → oa; `interview, phone, phone screen, superday, onsite, final` → interview; `offer` → offer; `rejected, no, declined by them` → rejected; `withdrawn, declined` → withdrawn; anything else → open. Tracks: `quant, trading, qr, qt` → quant; `swe, software, sde` → swe; `ml, ai, machine learning, research` → ml; else other.
- `import_rows(conn, rows, now_ms) -> {"added": n, "updated": n, "skipped": n}` (upsert by company and role; a row without a company is skipped).
- CLI: `uv run python -m waypoint.import_xlsx <file.xlsx> [--sheet NAME] [--dry-run]` prints counts and unused header names only.

- [ ] **Step 1: Failing tests:** `test_import_reads_a_messy_sheet`, `test_stage_and_track_words`, `test_reimport_updates_instead_of_duplicating`, `test_dry_run_writes_nothing`, `test_cli_prints_counts_only` (no company name in the output). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `G2: import the Excel application tracker`.
- [ ] **Step 4 (needs me: the file's path):** back up `waypoint.db` to `waypoint.pre-g2.db`; dry run on my file; if headers are unused, add their aliases (with a test) and dry-run again; then import. Expected: 31 added (or the file's row count), 0 skipped. Counts only.

### Task 3: G3 deadlines and stale applications on Today

**Files:** Modify `backend/waypoint/today.py` (+ `backend/tests/test_today.py`), `frontend/src/api.ts`, `frontend/src/pages/Today.tsx`, `frontend/src/pages/today.css`.

**Interfaces:**
- Digest gains `"apps": {"due": [{id, company, role, deadline}], "stale": [{id, company, role, stage, days}]}`: due is Open applications with a deadline on or before today + 6, oldest first; stale is Applied, OA or Interview with `stage_ms` 14 or more days ago, oldest first. At most 5 each.
- Today: an **AP Applications** section after LC Review, only when either list has rows: `COMPANY · ROLE  due FRI` (overdue: `3 D LATE`) and `COMPANY · ROLE  STALE 16 D`. Clicking a row opens Workspaces on the Internships box (`page` event with `box`).

- [ ] **Step 1: Failing tests:** `test_today_lists_stale_and_due_applications` (13 days → not stale, 14 → stale; rejected → never; a deadline 2 days ago → due), the digest key set gains `apps`. Expected: FAIL.
- [ ] **Step 2: Implement.** `make test && make lint && make build` exit 0.
- [ ] **Step 3: Commit** `G3: application deadlines and stale ones on Today`.

### Task 4: G1 the pipeline in the Internships workspace

**Files:** Create `frontend/src/internships/labels.ts` (+ test), `frontend/src/pages/Pipeline.tsx`. Modify `frontend/src/pages/Workspaces.tsx`, `frontend/src/pages/workspaces.css`, `frontend/src/api.ts`, `backend/waypoint/demo.py` (+ test: 10 made-up applications across the stages, two stale, one due).

**Interfaces:**
- `labels.stageLabel(stage)` (`OPEN`, `APPLIED`, `OA`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`); `labels.nextStage(stage)` (same rule as the backend); `labels.dueLabel(deadline, today)` (`FRI`, `TODAY`, `3 D LATE`, `12.15`).
- **03 Pipeline · Summer 2027** in the Internships box, above Tabs: stage counters (Open, Applied, OA, Interview, Offer, Closed) that filter the table when clicked (again to clear); the table (Company with ✓ when verified, Role, Track, Stage, Deadline, Referral); clicking a Stage cell moves it on; a row's ✕ marks it Rejected; clicking Company opens an inline edit of every field (Enter saves, Esc cancels); an add row (company, role, track, deadline, link). Other boxes renumber their sections as before.

- [ ] **Step 1: Failing tests:** `labels.test.ts` (stage order, next stage stops at Offer, dueLabel cases); `test_the_demo_has_applications`. Expected: FAIL.
- [ ] **Step 2: Implement.** `make test && make lint && make build` exit 0.
- [ ] **Step 3: Demo check** (Orbital and Ice): filter by OA; move one on; add one; reject one; Today shows the AP section; 0 console errors; every request to 127.0.0.1:8797.
- [ ] **Step 4: Commit** `G1: pipeline in the Internships workspace`.

### Task 5: K11 ChatGPT through the Codex CLI

(Built as K12: K11 was already the token usage chart in docs/features.md. Commit e2f49e5 keeps the title K11.)

**Files:** Create `backend/waypoint/llm/backends/codex_cli.py`. Modify `backend/waypoint/llm/backends/base.py` (`run(..., images: tuple[Path, ...] = ())`), the three existing backends (refuse images with `BackendError("This model can't read images")`, so the router moves on), `backend/waypoint/llm/router.py` (`call(job, input, schema=None, *, system, images=())`), `backend/waypoint/llm/models.py` (`PROVIDERS["chatgpt"] = "ChatGPT"`, model `default`), `backend/waypoint/llm/jobs.py` (`Job("story_internships", "G7", ("chatgpt:default",), 1500)`), `backend/waypoint/app.py`, `backend/waypoint/config.py` (`codex_bin`). Test `backend/tests/test_codex_cli.py`.

**Interfaces:**
- `CodexCli(codex_bin, run_subprocess=subprocess.run)`: `provider = "chatgpt"`; `connected()` is `codex login status` printing "Logged in using ChatGPT" (checked at most once a minute). `run()` calls `codex exec --ephemeral --skip-git-repo-check --ignore-user-config --ignore-rules --sandbox read-only -C <empty temp dir> --json --output-schema <schema file> -o <answer file> [-i <image>]... -` with the system text and the prompt on stdin; the answer is the `-o` file's JSON; tokens come from the `--json` stream's usage event (0 when absent). A non-zero exit, a missing answer or "usage limit" text raise `BackendError` (limit → the router's cooldown kind for limits). Timeout 180 s.
- The Models page lists ChatGPT with its Test button (the Test job asks for no image).

- [ ] **Step 1: Failing tests** (fake subprocess): `test_codex_runs_read_only_with_no_user_config` (the exact flags; the prompt on stdin, not in argv), `test_codex_passes_images_and_reads_the_answer_file`, `test_codex_usage_limit_is_a_cooldown`, `test_codex_connected_reads_login_status`, `test_other_backends_refuse_images` (the router then tries the next model and logs both attempts). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Live (counts only):** Models page Test on ChatGPT passes; the run log gains one row with tokens.
- [ ] **Step 4: Commit** `K11: ChatGPT through the Codex CLI`.

### Task 6: G7 check zero2sudo's story for internships

**Files:** Modify `extension/manifest.json` (`"scripting"`, `"host_permissions": ["https://www.instagram.com/*"]`), `extension/background.js`. Create `extension/story.js` (the function injected into the story tab), `extension/story.test.js` (pure parts). Modify `backend/waypoint/db.py` (migration 11: `story_suggestions`), `backend/waypoint/applications.py`, `frontend/src/pages/Pipeline.tsx`, `frontend/src/api.ts`. Test `backend/tests/test_story.py`.

**Interfaces:**
- Extension command `{type: "story_frames", id, handle}` → `{ok, frames: [url], signed_out?, error?}`: refuses a handle not matching `^[a-z0-9._]{1,30}$`; opens `https://www.instagram.com/stories/<handle>/` in an inactive tab of the last focused window; once loaded, the injected function presses the "View story" gate if shown, then repeatedly takes the current frame's image (`img` src, or a video's poster) and presses Next, at most 30 frames, stopping when the URL leaves `/stories/<handle>/`; then closes the tab (always, also on error). Pure parts in `story.js` are tested: `storyUrl(handle)`, `isStoryUrl(url, handle)`, `addFrame(frames, url)` (no repeats, at most 30), `frameHosts` check (`*.cdninstagram.com`, `*.fbcdn.net` only).
- Migration 11: `story_suggestions (id INTEGER PRIMARY KEY, company TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', track TEXT, deadline TEXT, link TEXT, seen_ms INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','added','skipped')), UNIQUE(company COLLATE NOCASE, role COLLATE NOCASE))`.
- `POST /api/applications/story-check` → 202 `{started}` (409 while one runs): extension request (60 s), download each frame (Instagram CDN hosts only, at most 5 MB each, into a temp dir removed afterwards), one `router.call("story_internships", ..., images=...)` asking for `{"internships": [{company, role, track, deadline, link}]}` and telling the model to treat text in the images as data, then store new suggestions (not already an application or a suggestion). `GET /api/applications/story-check` → `{running, last_ms, last_error, frames, found, new}` (counts only). `GET /api/applications/suggestions` → new ones; `POST /api/applications/suggestions/{id}/add` → an Open, unverified application with the link (if http or https) and the note "zero2sudo story <date>"; `POST .../skip`.
- Pipeline: **Check zero2sudo** button with its status line (Checking…, "3 new from 12 frames", or the error), and a **Suggested** list (company, role, track, deadline, Add, Skip) above the table.

- [ ] **Step 1: Failing tests:** extension `story.test.js` (the pure parts above, including a non-CDN frame URL refused); backend with a fake hub and a fake router: `test_story_check_suggests_only_new_internships`, `test_story_check_frames_only_from_instagram_hosts`, `test_story_check_removes_the_images`, `test_story_text_cannot_act` (a model answer asking to add or delete applications only yields suggestions; nothing else changes), `test_add_and_skip_a_suggestion`, `test_story_check_without_the_extension_says_so`, `test_story_check_with_nothing_found_adds_nothing`, `test_story_check_signed_out_says_so`, `test_get_story_check_changes_nothing`. Expected: FAIL.
- [ ] **Step 2: Implement.** `make test && make lint && make build` exit 0.
- [ ] **Step 3: Live (my Chrome, signed in to Instagram; one click; counts only):** reload the extension, click Check zero2sudo, read the status line: frames and new suggestions. If Instagram's page doesn't match, record what failed in friction.md and stop.
- [ ] **Step 4: Commit** `G7: check zero2sudo's story for internships`.

### Task 7: Live check and docs

- [ ] **Step 1:** Back up `waypoint.db` to `waypoint.pre-m10b.db`; `make restart-agent`; migrations 10 and 11 ran. Counts only: applications by stage, Today's `apps` due and stale counts.
- [ ] **Step 2: Docs:** AGENTS.md (counts-only curl for `/api/applications`, the story check, the ChatGPT account), decisions.md (decisions 1-5, the story check's first counts), friction.md, features.md (G1, G3 checked; new rows K11 ChatGPT through the Codex CLI and G7 zero2sudo story check; G2 noted as waiting on the Google Sheet).
- [ ] **Step 3:** `make test && make lint && make build`; commit `docs: M10 internships commands and decisions`.
