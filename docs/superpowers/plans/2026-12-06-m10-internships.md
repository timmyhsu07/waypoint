# M10 Internships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track internship applications (G1), import my 31-program Excel tracker (G2), and show application deadlines and stale applications on Today (G3), with the pipeline inside the Internships workspace.

**Architecture:** One `applications` table and `/api/applications` routes; an importer run from the shell reads the .xlsx with openpyxl and upserts by company and role; Today's digest gains an `apps` block built by code. The pipeline (stage counters that filter, the applications table, click a stage to move it on) is a section of the Workspaces page shown for the box named Internships, so this plan runs after docs/superpowers/plans/2026-12-06-m10-workspaces.md.

**Tech Stack:** FastAPI + SQLite (migration 9), openpyxl (new backend dependency), React + TypeScript, vitest, pytest.

**Spec:** docs/features.md (G1-G3), docs/stack.md (`applications`), docs/design.md and docs/design-brief.md (Tracker page removed: "The application pipeline ... lives in the Internships workspace"; Today's Stale section).

## Global Constraints

- Plain code, zero tokens. G5 and G6 (model features) are not in this plan.
- Application rows are personal: checks and logs print counts only, never a company, role or link.
- The importer reads the Excel file and writes only to Waypoint's database; it never changes the Excel file. It refuses to run against a database that isn't the configured data dir.
- Stages, in order: `open` (Open · verified flag), `applied`, `oa`, `interview`, `offer`; closed stages `rejected`, `withdrawn`. Tracks: `quant`, `swe`, `ml`, `other`.
- No GET route changes state. Commits `G1:`, `G2:`, `G3:` with bodies; `docs:` for docs.

## Decisions this plan makes (for review)

1. **Stale means no stage change in 14 days** while Applied, OA or Interview. The spec doesn't give a number.
2. **Deadlines on Today:** Open applications due within the next 6 days, overdue ones included (the same window as to-do deadlines).
3. **The pipeline shows on the box named Internships** (any letter case). Applications don't point at a box. With no such box the Workspaces page offers to create it.
4. **Import matches columns by header name**, ignoring case and spacing, with aliases (below), and upserts by company and role. The dry run lists header names it didn't use and counts rows; it prints no row content.

## Review Focus

1. **A real spreadsheet's mess:** blank rows, a title row above the headers, dates as Excel dates or as text ("Dec 15", "12/15/2026"), a Yes/No or ✓ verified column. Expected: blank rows skipped, headers found in the first 5 rows, dates to ISO or left empty, verified read from yes/y/true/✓/x. Pinned in Task 2 (`test_import_reads_a_messy_sheet`).
2. **Importing the same file twice.** Expected: no duplicates; the second run updates. Pinned in Task 2 (`test_reimport_updates_instead_of_duplicating`).
3. **Two roles at one company.** Expected: two rows. Pinned in Task 1 (`test_two_roles_at_one_company_are_two_rows`).
4. **Moving a stage.** Expected: resets the stale clock; Offer doesn't move on; a rejected application leaves the stale list. Pinned in Task 1 (`test_stage_moves_and_the_stale_clock`) and Task 3 (`test_today_lists_stale_and_due_applications`).
5. **A deadline already past on an Open application.** Expected: shown as overdue on Today, not hidden. Pinned in Task 3 (same test).

---

### Task 1: G1 applications table and routes

**Files:** Modify `backend/waypoint/db.py` (migration 9). Create `backend/waypoint/applications.py`. Modify `backend/waypoint/app.py`. Test `backend/tests/test_applications.py`.

**Interfaces:**
- Migration 9:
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

### Task 2: G2 import the Excel tracker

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

### Task 5: Live check and docs

- [ ] **Step 1:** Back up `waypoint.db` to `waypoint.pre-m10b.db` (if Task 2's import didn't already); `make restart-agent`; migration 9 ran. Counts only: applications by stage, Today's `apps` due and stale counts.
- [ ] **Step 2: Docs:** AGENTS.md (the importer command, counts-only curl for `/api/applications`), decisions.md (decisions 1-4, import counts), friction.md, features.md (G1-G3).
- [ ] **Step 3:** `make test && make lint && make build`; commit `docs: M10 internships commands and decisions`.
