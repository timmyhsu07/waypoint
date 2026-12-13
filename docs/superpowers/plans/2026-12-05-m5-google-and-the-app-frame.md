# M5: Google and the App Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Waypoint signs in to Google, keeps my inbox and calendars in SQLite, and grows from a palette into the Terminal app frame with an Inbox page and a Calendar page. Enter on an email reads it in Waypoint, and Original lands on the same thread in Gmail.

**Architecture:**
- **Sign-in (K1).** The desktop OAuth flow runs from the backend and opens Chrome for one consent click. The refresh token goes in the macOS Keychain. The scopes are read-only.
- **Sync (O1, B1).** A backend loop syncs Gmail (history ID, incremental) and every shown calendar (a fixed window of weeks) into SQLite. The UI reads only from the backend's SQLite views. Each sync is a K2 run.
- **Frame (K7).** The Hammerspoon webview grows to the T-* page frame: ASCII logo, page nav, page, and a Time/Date footer. The M2–M4 switcher becomes a palette over the page, opened by the hotkey or ⌘K.
- **Pages.**
  - **Inbox (C5):** a list and a sanitized reader, from T-Inbox.
  - **Calendar (B1):** a week grid with free time, from T-Calendar.
  - **Original (C6) and Google Calendar (B4):** the M4 extension gets one more command, which shows a Gmail or Calendar tab, finding it or opening it.

**Tech Stack:** FastAPI + SQLite, google-auth, google-auth-oauthlib, keyring, requests (via google-auth's AuthorizedSession). Hammerspoon Lua, Chrome MV3 (plain JS), React 19 + TypeScript, DOMPurify, @fontsource/vt323, vitest (jsdom for the sanitizer test), pytest.

**Spec:**
- docs/dev-plan.md (M5 row)
- docs/features.md (K1, O1, B1, B4, C5, C6, K7)
- docs/plan-email-calendar.md (C5, C6, B4)
- docs/design-brief.md (sections 3, 4, 5 Header and Footer, 7, 8, 9: Inbox, Calendar, Switcher)
- proposed-designs/canvas/T-Inbox.dc.html, T-Calendar.dc.html, T-Switcher.dc.html (their `<style>` blocks and markup are the source for Tasks 3, 4 and 6)
- docs/setup.md (Google Cloud steps)
- docs/spikes.md (S4: blocked on 2-Step Verification)
- AGENTS.md (read-only scopes; never send; secrets never in files or env)

**Changes from the spec, for review:**
- **The full frame comes now (chosen 2026-12-05).** M5 adds K7's page frame, with the Inbox and Calendar pages. The done-when "Today shows real events" becomes "the Calendar page shows this week's real events with free time, today marked". The Today page itself is M6.
- **Nav shows built pages only.** Hard rule 2 says every drawn control works, so the nav holds INBOX and CALENDAR. Map, Workspaces, Prep, Notes and Models appear as they are built.
  - Control [+] (O12) and the footer Timer (O10) aren't in any milestone yet, so they're left out.
  - Themes stay switcher commands.
- **Inbox filters are ALL and UNREAD.** NEEDS REPLY and FYI come from triage (C1), which needs the model router (M7).
- **The Reply column waits.** Drafts (C7) are out of scope, so the reader takes the full width.
- **Calendar sync uses a window, not a sync token.** Each sync refetches every shown calendar from Monday of last week to 5 weeks ahead.
  - Google refuses a sync token together with a time range. Without a range, recurring events expand without bound.
  - The window costs one small request per calendar per sync.
- **Where the token lives.** Keychain via `keyring`, as stack.md says for keys. The Google client JSON (not a real secret for desktop apps) goes in the data dir. The dev plan's "token in the data dir" is replaced.
- **The Calendar page has no Voice add or typed add** (B5, B6 come later). Its right column shows Free time and Next event from the same data.
- **Plain text first.** The reader shows a message's text/plain part when there is one, as plan-email-calendar.md says. Otherwise it shows the sanitized HTML.

## Global Constraints

- **Account and scopes.** My Gmail account only. Scopes exactly `https://www.googleapis.com/auth/gmail.readonly` and `https://www.googleapis.com/auth/calendar.readonly`. Nothing sends, modifies, labels or deletes mail or events.
- **Secrets.**
  - Client JSON: `<data_dir>/google-client.json`, mode 0600.
  - Token JSON: Keychain, service `Waypoint`, account `google`.
  - Neither ever reaches the repo, env, logs, the run log or an API response.
- **Private data.** Mail and events live only in `<data_dir>/waypoint.db`. Checks print counts, never subjects, senders or event titles. Visual checks use the synthetic demo data (`waypoint.demo`) on port 8797, never my real mail.
- **Sync (O1):**
  - Every 180 s while the backend runs; on demand (`POST /api/google/sync`); and when Waypoint is shown, if the last sync is over 60 s old.
  - Gmail: the 100 newest INBOX threads, then `history.list` from the saved history ID. A 404 means a full resync.
  - Calendar: every calendar with `selected: true`, from Monday of last week to 5 weeks after this Monday, `singleEvents=true`.
  - A failed sync changes nothing, including the history ID. `invalid_grant` disconnects and stops the loop until I connect again.
- **K2:** one run per sync and service:
  - jobs `sync_gmail` and `sync_calendar`, feature `O1`
  - result like `3 threads changed` or `5 calendars, 41 events`
  - error text on failure (never message content)
- **Time:** the Mac's local time zone. `HH:MM`, 24-hour. Footer date `2026.12.05 SAT`. The week starts Monday. The schedule runs 08:00–22:00. A free block is at least 30 min.
- **Busy:** an event counts against free time unless it is all-day, `transparency: transparent`, cancelled, or one I declined.
- **Frame:**
  - Size: the screen's usable frame inset 16 px on each side, at most 1440×980, centered. On this Mac that's 1438×827.
  - Header 66 px, footer 48 px (`.hdr`, `.foot2` in T-Inbox).
  - Nav order: INBOX, CALENDAR; the current page is inverted.
- **Palette:**
  - The hotkey shows Waypoint with the palette at its root over the last page.
  - Esc at the palette's root, with an empty query, closes the palette. Esc on a page hides Waypoint. ⌘K on a page opens the palette.
  - After a hand-off from a page (Original, Google Calendar), the next show returns to that page without the palette.
  - The last page is kept in settings (`page`); the first run shows Inbox.
- **Groups:** `BOXES`, `WINDOWS`, `TABS`, `MAIL`, `COMMANDS`, ties in that order.
  - MAIL rows appear at the root with a query, at most 20. Kind `MAIL`, title = subject, sub = sender name.
  - Mail actions: Read `↵`, Original `O`.
- **Commands:**
  - `Inbox` and `Calendar` go to the page.
  - `Google Calendar` shows the Calendar tab.
  - `Sync mail and calendar` syncs.
  - `Connect Google` appears only when not connected.
- **Words on screen:** Inbox, Calendar, Read, HUD, Original, Load images, Sync, Connect Google, Google Calendar, Free time, Next event, Prev, This week, Next.
- **Status texts:**
  - `Google not connected`; `Google sign-in failed: <reason>`
  - `Synced`; `Sync failed: <reason>`
  - `Gmail is open on this thread`; `Google Calendar is open`
  - Relay errors from M4: `Chrome extension not connected`, `Chrome did not answer`.
- **Links in mail** open in the default browser, never inside the webview. Only `http`, `https` and `mailto` are opened. The shell refuses every other navigation off the app's origin.
- **Zero model calls.**
- **O9 budgets:** show < 100 ms; page switch < 100 ms; `GET /api/mail` < 50 ms for 100 threads; opening a cached thread < 300 ms.

## Review Focus

1. **Hostile mail HTML:** `<script>`, `onerror=`, `style`, `<form>`, remote images, `javascript:` links. The reader runs nothing, shows no remote image until Load images, and opens links only in the browser. Pinned in Task 4 (`sanitize strips scripts, handlers, styles and forms`, `remote images wait for Load images`) and Task 3 (`navigation off the app origin is refused`).
2. **The token stops working** (revoked, expired Testing token, password change): status says `Google not connected`, the loop stops, Connect Google works again, nothing is half-written. Pinned in Task 1 (`invalid_grant disconnects`) and Task 2 (`a failed sync leaves the history id`).
3. **Two Gmail accounts open in Chrome** (the Rutgers one and timmyhsu07): Original uses only the timmyhsu07 tab; with none, it opens a new tab for that account. Pinned in Task 5 (`show picks the tab whose title names the account`, `show opens a tab when none matches`).
4. **Events that break free-time math:** all-day, past midnight, declined, transparent, overlapping, starting before 08:00. Pinned in Task 2 (`free_blocks` cases).
5. **An old history ID** (Gmail keeps about a week): a 404 triggers one full resync, not an error loop. Pinned in Task 2 (`expired history id resyncs`).

---

### Task 1: K1 Google sign-in, and the Cloud setup

**Files:**
- Create: `backend/waypoint/google_auth.py`, `backend/tests/test_google_auth.py`
- Modify: `backend/pyproject.toml` (google-auth, google-auth-oauthlib, keyring, requests), `backend/waypoint/app.py` (router, `app.state.google`)

**Interfaces:**
- Produces:
  - `SCOPES: list[str]` and `GoogleAuth.account()` (the address in `google-account.txt`, else the stored sign-in).
  - `class TokenStore(Protocol)`: `load() -> dict | None`, `save(token: dict) -> None`, `clear() -> None`. Also `KeychainStore(TokenStore)`, service `Waypoint`, account `google`.
  - `class NotConnected(Exception)`.
  - `class GoogleAuth`, built as `GoogleAuth(client_path: Path, store: TokenStore, run_flow: Callable[[dict, list[str]], dict])`, with:
    - `.status() -> {"client": bool, "connected": bool, "email": str | None, "error": str | None}`
    - `.connect() -> None`: runs the flow in a thread; at most one at a time.
    - `.credentials() -> google.oauth2.credentials.Credentials`: refreshes if needed; raises NotConnected.
    - `.disconnect() -> None`
  - Routes:
    - `GET /api/google/status`
    - `POST /api/google/connect`: 202; 409 `Put the Google client JSON at <path>` when the client JSON is missing.
    - `POST /api/google/disconnect`

- [ ] **Step 1: Failing tests** (fake store, fake flow, a client JSON in tmp):
  - `test_status_without_client_json`
  - `test_connect_saves_the_token_and_reports_the_email`
  - `test_connect_needs_the_client_json` (409 and its message)
  - `test_token_never_appears_in_responses`
  - `test_invalid_grant_disconnects` (a fake refresh raising `RefreshError('invalid_grant')` clears the store; status `connected: false`, error `Google not connected`)
  - `test_one_flow_at_a_time`

  Run: `cd backend && uv run pytest -q tests/test_google_auth.py`. Expected: fail (no module).
- [ ] **Step 2: Implement.**
  - `run_flow` is `InstalledAppFlow.from_client_config(cfg, SCOPES).run_local_server(port=0, open_browser=True, login_hint=ACCOUNT, prompt="consent", access_type="offline", timeout_seconds=300)` turned into `creds.to_json()`.
  - The email comes from Gmail `users/me/profile`.
  - Run the tests. Expected: pass; ruff clean.
- [ ] **Step 3: Commit** `K1: Google sign-in with the token in the Keychain`.
- [ ] **Step 4: Cloud setup (needs me).**
  1. Ask me (AskUserQuestion) to turn on 2-Step Verification for timmyhsu07 and accept the Google Cloud terms.
  2. Import Chrome's google.com cookies into the headless browser.
  3. In console.cloud.google.com:
     - Create project "Waypoint".
     - Enable the Gmail API and the Google Calendar API.
     - Consent screen: External, app name Waypoint, support and developer email timmyhsu07, publishing In production (unverified).
     - OAuth client: Desktop app "Waypoint desktop".
  4. Save the client JSON to `<data_dir>/google-client.json` (0600).
  5. Clear the imported cookies when done.

  Stop and ask if Google asks for a phone confirmation.
- [ ] **Step 5: Sign in (needs me, one consent click).** `curl -X POST /api/google/connect` opens Chrome; I approve. Expected: `GET /api/google/status` → `connected: true`, email timmyhsu07. If I'm away, this moves to Task 7.

### Task 2: O1 sync and B1 calendar read, into SQLite

**Files:**
- Create:
  - `backend/waypoint/google_api.py`: `GoogleApi`, a thin GET client over AuthorizedSession.
  - `backend/waypoint/mail.py`: Gmail sync, thread fetch, MIME parsing, routes.
  - `backend/waypoint/calendar.py`: calendar sync, `free_blocks`, week view, routes.
  - `backend/waypoint/sync.py`: the loop and the on-demand trigger.
  - `backend/waypoint/demo.py`: synthetic data for visual checks.
  - Tests: `backend/tests/test_mail.py`, `test_calendar.py`, `test_sync.py`, fixtures in `backend/tests/google_fixtures.py`, all synthetic.
- Modify: `backend/waypoint/db.py` (migration 4), `backend/waypoint/app.py` (routers; loop in lifespan unless `WAYPOINT_SYNC=0`, which tests set).

**Interfaces:**
- **Consumes:** `GoogleAuth.credentials()` from Task 1.
- **Produces, migration 4:**
  - `mail_threads(thread_id PK, subject, from_name, from_addr, date_ms, snippet, unread, count, in_inbox, message_id)`
  - `mail_messages(id PK, thread_id, from_name, from_addr, to_addrs, date_ms, labels, message_id, text, html, attachments, fetched)`
  - `calendars(id PK, summary, color, is_primary, selected)`
  - `events(calendar_id, id, summary, location, start, end, all_day, status, transparent, declined, html_link, PRIMARY KEY(calendar_id, id))`
  - `google_state(key PK, value)`, holding `history_id`, `last_sync`, `last_error`.
- **Produces, functions:**
  - `GoogleApi(session).get(path: str, params: dict | None = None) -> dict`: raises `GoogleError(status, reason)`.
  - `sync_gmail(conn, api) -> int` (threads changed)
  - `fetch_thread(conn, api, thread_id) -> dict`
  - `parse_message(payload: dict) -> {text, html, attachments}`
  - `sync_calendar(conn, api, today: date) -> tuple[int, int]` (calendars, events)
  - `free_blocks(events: list[dict], day: date, tz) -> list[tuple[datetime, datetime]]`
  - `week(conn, start: date) -> dict`
- **Produces, routes:**
  - `GET /api/mail?filter=all|unread&limit=100` → `{threads: [...]}`, newest first.
  - `GET /api/mail/threads/{id}` → `{thread_id, subject, messages: [...]}`; fetches bodies once, then serves SQLite.
  - `GET /api/calendar/week?start=YYYY-MM-DD` → `{days: [{date, events, free}], next_event}`.
  - `POST /api/google/sync[?if_older_than=60]` → 202 `{started: bool}`.
  - `GET /api/google/status` adds `last_sync` and `last_error`.

- [ ] **Step 1: Failing tests.** Each test builds a `FakeApi` from fixtures:
  - `test_first_sync_stores_inbox_threads`
  - `test_history_adds_removes_and_relabels`
  - `test_expired_history_id_resyncs` (404 → full)
  - `test_a_failed_sync_leaves_the_history_id`
  - `test_parse_plain_html_nested_and_charset`
  - `test_thread_bodies_are_fetched_once`
  - `test_mail_list_filters_unread`
  - `test_calendar_window_replaces_events`
  - `test_unselected_calendars_are_skipped`
  - `free_blocks` cases, one test each: an empty day gives 08:00–22:00; all-day ignored; transparent ignored; declined ignored; overlap merged; before 08:00 clipped; past midnight clipped; blocks under 30 min dropped
  - `test_week_endpoint_shape`
  - `test_each_sync_is_a_run` (K2 rows, no content)
  - `test_sync_when_not_connected_says_so`
  - `test_if_older_than_skips_a_fresh_sync`

  Run: `uv run pytest -q tests/test_mail.py tests/test_calendar.py tests/test_sync.py`. Expected: fail.
- [ ] **Step 2: Implement mail and the loop.**
  - The sync runs in a thread with its own SQLite connection; one sync at a time.
  - Each sync applies its changes and the new history ID in one transaction.
  - Run the mail and sync tests. Expected: pass.
  - Commit `O1: Gmail syncs into SQLite every 3 minutes and on demand`.
- [ ] **Step 3: Implement calendar and free time.**
  - Run the calendar tests. Expected: pass.
  - Commit `B1: calendars sync into SQLite; free time from code`.
- [ ] **Step 4: Demo data.**
  - `uv run python -m waypoint.demo <data_dir>` seeds synthetic threads and events (from design-brief §10) for the visual checks on port 8797.
  - It refuses to run on the real data dir.
  - It ships in the O1 commit, or as `O1: demo data for visual checks`.

### Task 3: K7 the app frame, with the switcher as a palette

**Files:**
- Modify:
  - `hammerspoon/waypoint/shell.lua`: frame size; `policyCallback`; `open_url` message.
  - `frontend/src/App.tsx`: becomes the frame's state.
  - `frontend/src/shell.ts`: `open_url`.
  - `frontend/src/nav.ts`: a new `close-palette` step.
  - `frontend/src/main.tsx`: VT323.
- Create:
  - `frontend/src/Palette.tsx`: today's switcher, moved out of App; its key listener runs only while open.
  - `frontend/src/Frame.tsx` and `frontend/src/frame.css`: header, nav, page slot, footer.
  - `frontend/src/pages.ts` and `frontend/src/pages.test.ts`: the page list and the show and Esc rules.

**Interfaces:**
- **Produces:**
  - `type PageId = 'inbox' | 'calendar'` and `PAGES: {id: PageId, label: string}[]`.
  - `onShow(state: {page: PageId, handoff: boolean}) -> {page, palette: boolean}`.
  - `pageEsc(paletteOpen: boolean, atRoot: boolean, queryEmpty: boolean) -> 'palette' | 'close-palette' | 'hide'`.
  - `ShellMessage` gains `{type: 'open_url'; url: string}`.
  - The App emits `{type: 'page'; page: PageId; thread?: string}` on the `waypoint:ui` event.

- [ ] **Step 1: Failing tests:**
  - `pages.test.ts`:
    - the hotkey opens the palette over the last page
    - after a hand-off the page comes back without the palette
    - Esc at the empty root closes the palette
    - Esc on a page hides
    - ⌘K on a page opens the palette
  - `nav.test.ts`: the root's Esc label is `Close`.
- [ ] **Step 2: Implement.**
  - **Markup and CSS:** copied from T-Inbox's header and footer (`.hdr`, the ASCII logo `<pre>`, nav cells, `.foot2` with the TIME cell inverted in VT323 and DATE).
  - **Palette:** centered at 760 px wide, over a hatched backdrop, as in the T-Switcher markup.
  - **shell.lua:**
    - `frameOn` insets 16 px, capped at 1440×980.
    - `policyCallback` allows only navigation to the app's own origin.
    - `open_url` opens `http`, `https` or `mailto` with `hs.urlevent.openURL`.
- [ ] **Step 3: Verify.**
  - `cd frontend && npm test && npm run lint && npm run build`
  - Reload Hammerspoon.
  - Headless screenshots of the demo server at 1438×827, palette open and closed, in Orbital and Ice.
  - Expected: all pass; the screenshots match the drafts' header, footer and palette.
- [ ] **Step 4: Commit** `K7: the app frame, with the switcher as a palette`.

### Task 4: C5 the Inbox page and reader, and MAIL in the palette

**Files:**
- Create:
  - `frontend/src/pages/Inbox.tsx`
  - `frontend/src/mail/render.ts`: `sanitize(html, {images}) -> string` and `plainToHtml(text) -> string` (links, collapsed quotes).
  - `frontend/src/mail/render.test.ts` (`// @vitest-environment jsdom`)
  - `frontend/src/providers/mail.ts` and `.test.ts`
- Modify: `frontend/src/api.ts` (mail calls), `frontend/package.json` (dompurify, jsdom dev), `backend/waypoint/app.py` (CSP header on the UI) with a test in `test_app.py`.

**Interfaces:**
- **Consumes:** `/api/mail`, `/api/mail/threads/{id}` (Task 2); `PAGES`, `open_url` and the `page` event (Task 3).
- **Produces:** `mailProvider({fetchMail, act})`, with group `MAIL`, kind `mail`, code `MAIL`.

- [ ] **Step 1: Failing tests:**
  - `sanitize strips scripts, handlers, styles and forms`
  - `remote images wait for Load images`
  - `javascript: links are removed`
  - `quoted text is collapsed`
  - `plain text keeps links and line breaks`
  - `mail rows show only at the root with a query`
  - `Read opens the Inbox on that thread`
  - `the UI is served with a CSP`. Backend CSP: `default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'`.
- [ ] **Step 2: Implement** from T-Inbox:
  - **List pane:** 360 px; `── 01 INBOX ── N unread`; ALL and UNREAD filters; rows with an unread dot, subject, sender and time; ↑↓ moves.
  - **Reader:** `── 02 READ ── [HUD] ORIGINAL`, thread oldest to newest, `Images off · sanitized`, a Load images button; clicks on links post `open_url`.
- [ ] **Step 3: Verify:** tests, lint, build; screenshots on the demo server. Expected: pass; matches T-Inbox minus the Reply column.
- [ ] **Step 4: Commit** `C5: the Inbox page and the HUD reader`.

### Task 5: C6 Original and B4 Google Calendar, through the extension

**Files:**
- Modify:
  - `extension/tabs.js`: `runShow`; `runCommand` routes `show`.
  - `extension/tabs.test.js`
  - `backend/waypoint/tabs.py`: `request` takes a payload.
  - `backend/waypoint/mail.py` and `backend/waypoint/calendar.py`: the routes below.
  - `backend/tests/test_tabs.py`, `test_mail.py`
  - `frontend/src/pages/Inbox.tsx` and `frontend/src/providers/commands.ts`
- Create: `backend/waypoint/gmail_links.py`: `thread_url(email, thread_id, message_id) -> (match, title_hint, hash, url)`.

**Interfaces:**
- **Extension command:** `{type: 'show', id, match: 'https://mail.google.com/*' | 'https://calendar.google.com/*', title_hint: str | None, hash: str | None, url: str}` → `{type:'result', id, ok, created: bool}`.
  - It refuses any other host.
  - Finding a tab: among tabs matching `match`, the one whose title contains `title_hint`, most recently used first. Without a hint, the most recently used match.
  - Found: the extension sets the URL to its base plus `hash`, makes it active, and focuses its window.
  - Not found: it creates `url` in the last focused window.
- **Routes:**
  - `POST /api/mail/threads/{id}/original`: Gmail at `#all/<thread_id>`, falling back to `#search/rfc822msgid:<Message-ID>` if the live check shows the thread link doesn't land. New tab: `https://mail.google.com/mail/u/<my address>/<hash>`.
  - `POST /api/calendar/open`: focuses the Calendar tab, or opens `https://calendar.google.com/calendar/r?authuser=<my address>`.
- **Page:** after either, posts `activate` for Chrome and records the hand-off (Task 3).

- [ ] **Step 1: Failing tests:**
  - `show picks the tab whose title names the account`
  - `show opens a tab when none matches`
  - `show refuses other hosts`
  - `show keeps the tab's path and changes only the hash`
  - `test_original_relays_a_show_command`
  - `test_calendar_open_relays_a_show_command`
  - `test_original_without_the_extension_says_so`
- [ ] **Step 2: Implement.**
  - The Inbox reader's ORIGINAL cell and the `O` key run Original.
  - The commands `Google Calendar` and `Calendar` exist.
  - Reload the extension (`POST /api/tabs/extension/reload`).
- [ ] **Step 3: Verify:** `make test && make lint`. Expected: pass.
- [ ] **Step 4: Commits:** `C6: Original shows the thread in the Gmail tab`, then `B4: Google Calendar shows the Calendar tab`.

### Task 6: B1 the Calendar page

**Files:**
- Create: `frontend/src/pages/Calendar.tsx`, `frontend/src/calendar/layout.ts` and `.test.ts`
- Modify: `frontend/src/api.ts`

**Interfaces:**
- **Consumes:** `GET /api/calendar/week` (Task 2), `POST /api/calendar/open` (Task 5).
- **Produces:** `layout(day: {events, free}, from = 8, to = 22) -> {top%, height%, lane, lanes}[]`. Overlapping events share the width in lanes.

- [ ] **Step 1: Failing tests:**
  - `events are placed by start and length`
  - `overlaps split into lanes`
  - `events before 08:00 or after 22:00 are clipped`
  - `all-day events go to the top row`
  - `free blocks are placed like events`
- [ ] **Step 2: Implement** from T-Calendar:
  - **Grid:** `50px repeat(7, minmax(0, 1fr))`, Mon–Sun, 08–22, today's column marked; all-day row; events solid; free blocks hatched.
  - **Header:** `── 01 WEEK ── <range> ── PREV  THIS WEEK  NEXT  GOOGLE CALENDAR`.
  - **Right column:** Free time today (sum and blocks) and Next event.
  - Clicking an event shows its time, place and calendar in the right column.
- [ ] **Step 3: Verify:** tests, lint, build; screenshots on the demo server. Expected: pass; matches T-Calendar minus Voice add and typed add.
- [ ] **Step 4: Commit** `B1: the Calendar page, a week with free time`.

### Task 7: Live check, budgets and docs

**Files:**
- Create (scratchpad only): `m5live.lua`, `m5live.out`
- Modify (my hunks only): `AGENTS.md`, `docs/decisions.md`, `docs/dev-plan.md` (the M5 row), `docs/spikes.md` (S4), `docs/setup.md` (the client JSON path, Keychain), `docs/friction.md`

- [ ] **Step 1: Sign in** if Task 1 Step 5 didn't happen; first sync. Expected: counts of threads, calendars and events this week, all > 0.
- [ ] **Step 2: Live run.**
  - Before it, ask me for a hands-off window of about 90 s, saying what it touches. It is a Hammerspoon timer chain writing `m5live.out` with counts and booleans only.
  1. Show the frame. Expected: the palette is open over the last page, show < 100 ms.
  2. Type part of a known inbox subject. Expected: the selected row is `MAIL`. Press Enter. Expected: the palette closes, the Inbox reader shows that thread, and the subject matches.
  3. Press `O`. Expected:
     - Waypoint hides and Chrome is frontmost.
     - The focused window's AX title contains the thread's subject and my address.
     - Record the time.
     - If the thread link doesn't land, switch to the rfc822msgid hash, ledger the ruling, and re-run.
  4. Press the hotkey. Expected: the Inbox reader is back on the same thread, without the palette.
  5. Go to the Calendar page. Expected: this week's grid has today's column marked and events count > 0. Press Google Calendar. Expected: Chrome is frontmost on a calendar.google.com tab.
  6. Go back to my start app.
- [ ] **Step 3: Docs.**
  - AGENTS.md: a Google line (status, connect, sync curl commands; where the client JSON and token live).
  - decisions.md: each "Change from the spec" above, and the Original link that worked.
  - dev-plan.md M5 row: feature IDs plus K7, the new done-when.
  - spikes.md S4: result.
  - setup.md: client JSON path, Keychain.
  - friction.md: anything that annoyed.
  - Commit `docs: M5 commands and decisions`.
- [ ] **Step 4: Verify the whole tree.** Run `make test && make lint && make build`. Expected: all pass, linters silent, build succeeds.
