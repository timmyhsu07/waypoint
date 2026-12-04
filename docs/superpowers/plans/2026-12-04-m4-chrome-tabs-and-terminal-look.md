# M4: Chrome Tabs and the Terminal Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Typing part of a Chrome tab's title in the switcher and pressing Enter shows that tab, on whatever Space its window lives. The switcher also takes on the Terminal look and says Box.

**Architecture:**
- **Extension.** A Chrome MV3 extension in `extension/` keeps one WebSocket open to the backend. It sends the full tab list whenever a tab changes, and runs focus and close commands the backend relays from the page.
- **Backend.** Tabs live in memory only: the extension resends them on every connect. The page asks the backend to focus a tab; the extension makes the tab active and its window key; then Hammerspoon activates Chrome, which takes macOS to that window's Space.
- **Look.** The palette is restyled to the T-Switcher draft: IBM Plex Mono, ASCII-ruled group headers, inverted selection, actions as a chip row, and four themes. Themes are picked with switcher commands.

**Tech Stack:** FastAPI WebSocket + pydantic v2, Chrome MV3 (plain JS ES modules, no build step), Hammerspoon Lua, React 19 + TypeScript, vitest, pytest, @fontsource/ibm-plex-mono.

**Spec:**
- docs/dev-plan.md (M4 row, as updated 2026-12-04)
- docs/features.md (L2, L3, N9, P1, P2)
- docs/plan-windows-switcher.md ("Enter on a Chrome tab: the extension activates the tab and focuses its Chrome window")
- docs/design-brief.md (sections 3, 7, 8 and the Switcher row of 9)
- proposed-designs/canvas/T-Switcher.dc.html (its `<style>` block is the source for every value in Task 4)
- docs/decisions.md (2026-12-04: milestone order, Box wording; the extension goes in Chrome's "Timothy" profile)
- docs/spikes.md (S3 folded into M4)

**Changes from the spec, for review:**
- **L2 and L3 are the basic versions.** The dev-plan scope says "Chrome tabs in search, focus a tab". Here L2 means the extension reports every tab (title, URL, window, pinned), and L3 means Enter focuses one. Saving tabs into workspaces and reopening them (full L2 and L3) wait for L1.
- **Tab actions.** T-Switcher lists Open, Store, Close, Move to box and Copy link. M4 ships Focus, Close and Copy link.
  - Filing a tab into a box needs tab rows in SQLite that survive Chrome restarts, which comes with workspaces.
  - "Store" for a tab is L10's Sleep, also later.
- **How the switch happens.** The extension makes the tab active and its window key, then Hammerspoon activates Chrome.
  - Activating the app is what moved macOS to a window on another Space in M3 (friction, 2026-12-04).
  - On macOS 14 and later, Chrome activating itself from the background can be refused.
- **Palette only.** The HUD stays a 760×560 palette.
  - The rest of the T-Switcher page (ASCII logo, page nav, Control [+], Time/Date/Timer footer) belongs to the main page (O10, O11, O12), which doesn't exist yet.
  - VT323 arrives with the first big numerals.
- **Themes are commands.** Control [+] isn't part of the palette, so typing finds `Theme: Orbital`, `Theme: Ice`, `Theme: Scarlet` and `Theme: Tokyo`.
  - Glow and scanlines are on, as the draft's defaults. Their toggles come with Control [+].
  - Arasaka is gone; a saved `arasaka` falls back to Orbital.
- **Group order with a query.** Groups are ordered by how well their first row matches; ties keep BOXES, WINDOWS, TABS, COMMANDS. A blank query keeps the fixed order, so M3's starting selection is unchanged. Without this, a weak letters-in-order match in some window title would sit above the tab the query names.
- **One Chrome profile.** A second extension connection replaces the first.

## Global Constraints

- **Words on screen:** Box, Boxes, Move to box, New box; Unsorted. Never category, node or district.
- **Kind column:** `BOX`, `UNSORTED`, `WINDOW`, `TAB`, `COMMAND`, `NEW`.
- **Groups:** `BOXES`, `WINDOWS`, `TABS`, `COMMANDS`.
- **Placeholders:** root `Search boxes, windows, tabs, commands`; inside a box `Filter this box`.
- **Tab rows:**
  - Title is the tab's title, or its URL when the title is blank.
  - Sub is the URL's host, or its scheme (`file`, `chrome`) when there is no host.
  - Tag is `PINNED` for pinned tabs; there is no hint.
  - Tabs appear only at the root with a non-blank query, at most 50 of them.
- **Tab actions:** Focus `↵`, Close `C`, Copy link `U`.
- **Status texts:**
  - Actions: `Close: <title>`, `Copied: <title>`, `Theme: <Label>`.
  - Refusals, from the backend: `Chrome extension not connected`, `Chrome did not answer`, `Tab is gone`.
  - A status message takes the footer's status slot for 4 s, as in M3.
- **Extension scope:**
  - Permissions `tabs` and `alarms` only.
  - It talks only to `ws://127.0.0.1:8787/api/tabs/ws` and never sends incognito tabs.
  - It is loaded unpacked from `extension/` in Chrome's "Timothy" profile.
- **The socket's gatekeeper.** The backend accepts the socket only from Origin `chrome-extension://<Settings.extension_id>`; the ID is pinned by the manifest's `key`.
- **Tab data stays in memory.** It is never written to SQLite, never logged, and never printed in checks; checks print counts only.
- **Look:**
  - IBM Plex Mono 400/500/700 everywhere, 12px body, tabular numbers.
  - Theme variables are copied verbatim from T-Switcher's four `.th-*` blocks; default `orbital`.
  - Glow (`fx-glow`) and scanlines are on.
  - No rounded corners, no shadows other than the glow, and the selected row is inverted (`--inv-bg` / `--inv-fg`).
- **Footer:** `↑↓ move`, `↵ <label>`, `⌘K actions` (when a row is selected) and `esc <label>`, with the status at the right.
- **No polling and no model calls.** The extension pushes on tab events. Its 20 s ping only keeps the socket and service worker alive, and its 30 s alarm only reconnects.
- **O9 budgets:**
  - Show under 100 ms.
  - Search under 20 ms with 2,000 windows and 1,000 tabs.
  - From Enter to the tab showing, under 300 ms plus the macOS Space animation.
- **Live checks:**
  - They use the test pages `m4tab.html` ("Waypoint M4 test tab") and `m4other.html` from the scratchpad only.
  - Never close, move or focus-steal my own tabs, and restore the clipboard after Copy link.
  - Hands-off window: Task 5 Step 1 only. Loading the extension (Task 1 Step 7) needs me.
- **Commits:**
  - One feature ID per commit on `prototype`; `main` fast-forwards after the final review.
  - Stage only your own hunks: AGENTS.md, README.md and docs/* carry my uncommitted edits, and they never go into a commit. Use `git hash-object -w` + `git update-index --cacheinfo` with a file built from HEAD plus your hunk.

## Review Focus

1. **A Chrome window on another Space or in full screen.** Enter lands on that Space with the tab showing, and the HUD hides. Pinned in Task 3 (`Focus asks Chrome first, then activates Chrome`) and Task 5 Step 1.
2. **The extension isn't there.** Chrome quit, the service worker asleep, or the backend just restarted:
   - Showing the HUD shows no TABS group and no error.
   - Enter on a stale row says `Chrome extension not connected` and the HUD stays up.
   - After a backend restart the tabs return within 35 s.
   - Pinned in Task 2 (`test_focus_without_the_extension_says_so`), Task 3 (`a refused focus keeps the HUD up`) and Task 5 Step 2.
3. **The tab closed between showing and Enter.** `Tab is gone`, and the HUD stays. Pinned in Task 2 (`test_a_tab_chrome_cannot_find_is_gone`) and Task 3.
4. **A query that matches a window title weakly and a tab strongly.** The TABS group comes first and Enter focuses the tab. Pinned in Task 3 (`the group whose first row matches best comes first`).
5. **A web page, or another extension, opening the tab socket.** It is refused with close code 1008 and never sees a tab or a command. Pinned in Task 1 (`test_socket_from_anything_but_the_extension_is_refused`).

---

### Task 1: Tab list from the extension (L2)

**Files:**
- Create: `backend/waypoint/tabs.py`, `backend/tests/test_tabs.py`
- Create: `extension/manifest.json`, `extension/tabs.js`, `extension/background.js`, `extension/tabs.test.js`
- Modify: `backend/waypoint/config.py` (`extension_id`), `backend/waypoint/app.py` (router, `app.state.tabs`), `frontend/vite.config.ts` (test include)

**Interfaces:**
- Produces:
  - **Socket** `WS /api/tabs/ws`:
    - Extension → backend: `{"type":"tabs","tabs":[TabIn…]}` (a full list each time), `{"type":"ping"}`, and, from Task 2, `{"type":"result","id":n,"ok":bool,"error"?:str}`.
    - Backend → extension: `{"type":"ack","tabs":<count>}` after each list, `{"type":"reload"}`, and, from Task 2, `{"type":"focus"|"close","id":n,"tab_id":int}`.
    - Anything malformed is ignored and the socket stays open.
  - **Tab fields:** `TabIn` / tab dict keys are `id, window_id, index, title, url, active, pinned, audible, last_accessed` (ms float or null). Title is clipped to 500 characters, url to 2000, and a list holds at most 5000 tabs.
  - **`GET /api/tabs`** returns `{"connected": bool, "tabs": [...]}`, ordered by last_accessed descending (nulls last), then window_id, then index.
  - **`POST /api/tabs/extension/reload`** returns 202 `{"sent": true}`, or 503 `Chrome extension not connected`.
  - **`TabHub`** at `app.state.tabs`, with a `timeout_s: float = 2.0` attribute. Task 2 adds `async request(kind: str, tab_id: int) -> None`.
  - **`Settings.extension_id: str`:** the ID computed from the manifest key.
  - **`extension/tabs.js`** exports `snapshot(tabs) -> TabIn[]` and `relevantChange(changeInfo) -> boolean`.

- [ ] **Step 1: Write the failing backend tests** in `backend/tests/test_tabs.py`, with helpers `tab(i, **kw)` (window 1, index i, title `Tab i`, url `https://example.com/i`) and `sock(client, settings)` (connects with the extension's Origin):

```python
def test_snapshot_from_the_extension_is_listed(client, settings):
    with sock(client, settings) as ws:
        ws.send_json({"type": "tabs", "tabs": [tab(1, last_accessed=10.0), tab(2, last_accessed=20.0), tab(3)]})
        assert ws.receive_json() == {"type": "ack", "tabs": 3}
        body = client.get("/api/tabs").json()
    assert body["connected"] is True
    assert [t["id"] for t in body["tabs"]] == [2, 1, 3]
    assert client.get("/api/tabs").json() == {"connected": False, "tabs": []}  # disconnect clears

@pytest.mark.parametrize("headers", [{}, {"origin": "https://example.com"},
                                     {"origin": "chrome-extension://abcdefghijklmnopabcdefghijklmnop"}])
def test_socket_from_anything_but_the_extension_is_refused(client, headers):
    with pytest.raises(WebSocketDisconnect) as e, client.websocket_connect("/api/tabs/ws", headers=headers):
        pass
    assert e.value.code == 1008

def test_a_new_connection_replaces_the_old_one(client, settings):
    # first socket's list [1], second's [5]: GET lists only 5; the first receives a close with code 4000

def test_malformed_messages_are_ignored(client, settings):
    # send_text("not json"), {"type":"tabs","tabs":"nope"}, {"type":"what"}; then a valid list still acks 1

def test_title_and_url_are_clipped():
    t = TabIn(**tab(1, title="x" * 900, url="https://a/" + "y" * 3000))
    assert (len(t.title), len(t.url)) == (500, 2000)

def test_reload_is_sent_to_the_extension(client, settings):
    assert client.post("/api/tabs/extension/reload").status_code == 503
    with sock(client, settings) as ws:
        assert client.post("/api/tabs/extension/reload").status_code == 202
        assert ws.receive_json() == {"type": "reload"}

def test_extension_id_matches_the_manifest_key(settings):
    der = base64.b64decode(json.loads((REPO_ROOT / "extension/manifest.json").read_text())["key"])
    digits = hashlib.sha256(der).hexdigest()[:32]
    assert settings.extension_id == "".join(chr(ord("a") + int(c, 16)) for c in digits)
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd backend && uv run pytest tests/test_tabs.py`
Expected: errors on `from waypoint.tabs import TabIn` and on the missing manifest.

- [ ] **Step 3: Pin the extension ID and write the backend**
  - Run `openssl genrsa 2048 2>/dev/null | openssl rsa -pubout -outform DER 2>/dev/null | base64` and put the output in `extension/manifest.json` as `key`. The private key goes nowhere; an unpacked extension never needs it.
  - Compute the ID as the last test does, and make it `Settings.extension_id`'s default.
  - Manifest:
    - `"manifest_version": 3`, `"name": "Waypoint"`, `"version": "0.1.0"`, `"minimum_chrome_version": "116"`.
    - `"permissions": ["tabs", "alarms"]`.
    - `"background": {"service_worker": "background.js", "type": "module"}`.
    - Description: "Lists your Chrome tabs for the Waypoint switcher on this Mac and focuses the one you pick."
  - `tabs.py` holds `TabIn`, `TabHub` and `router = APIRouter(prefix="/api/tabs")`.
  - The socket handler:
    - Checks Origin before `accept()`, closing with code 1008 when it doesn't match.
    - Reads text and `json.loads` it in a try block, then validates a `{"type":"tabs"}` message with pydantic. A `ValidationError` or `JSONDecodeError` skips that message.
    - Calls `hub.detach(ws)` in `finally`.
  - `hub.attach(ws)` closes an earlier socket with code 4000 and empties the list.
  - `create_app` sets `app.state.tabs = TabHub()` and includes the router before the static mount.

- [ ] **Step 4: Run the backend tests until they pass**

Run: `cd backend && uv run pytest tests/test_tabs.py && uv run pytest`
Expected: all pass (75 earlier tests plus the new ones).

- [ ] **Step 5: Write the failing extension tests** in `extension/tabs.test.js`, and add `'../extension/**/*.test.js'` next to `'src/**/*.test.{ts,tsx}'` in `vite.config.ts`'s `test.include`.

```js
test('snapshot keeps the fields Waypoint uses and leaves out incognito tabs', () => {
  const tabs = [
    { id: 7, windowId: 2, index: 0, title: 'Docs', url: 'https://a.dev/x', active: true, pinned: false,
      audible: false, lastAccessed: 1733300000000, incognito: false, favIconUrl: 'f' },
    { id: 8, windowId: 3, index: 0, title: 'Private', url: 'https://b.dev', active: true, pinned: false, incognito: true },
  ]
  expect(snapshot(tabs)).toEqual([{ id: 7, window_id: 2, index: 0, title: 'Docs', url: 'https://a.dev/x',
    active: true, pinned: false, audible: false, last_accessed: 1733300000000 }])
})
test('a loading tab reports its pending URL and an empty title', () => {
  expect(snapshot([{ id: 1, windowId: 1, index: 0, pendingUrl: 'https://c.dev', active: false, pinned: false }])[0])
    .toMatchObject({ url: 'https://c.dev', title: '', audible: false, last_accessed: null })
})
test('relevantChange: title, url, pinned and audible count; status and favicon do not', () => {
  expect([{ title: 'a' }, { url: 'b' }, { pinned: true }, { audible: true }].every(relevantChange)).toBe(true)
  expect([{ status: 'loading' }, { favIconUrl: 'x' }].some(relevantChange)).toBe(false)
})
```

- [ ] **Step 6: Watch them fail, then write `extension/tabs.js` (`// @ts-check`, JSDoc types) and `extension/background.js`**

Run: `cd frontend && npm test`
Expected: `extension/tabs.test.js` fails on the missing module, then passes once `tabs.js` exists.

`background.js` is glue with no unit tests:
- On socket open, send `snapshot(await chrome.tabs.query({}))`.
- Changes:
  - `tabs.onCreated`, `onRemoved`, `onActivated`, `onMoved`, `onAttached`, `onDetached` and `onReplaced` call `schedule()`. So does `tabs.onUpdated` when `relevantChange(changeInfo)` is true.
  - `schedule()` debounces 200 ms, then sends a fresh snapshot.
- Liveness:
  - `{"type":"ping"}` every 20 s while open.
  - On close, clear the ping and `setTimeout(connect, 2000)`.
  - `chrome.alarms.create('reconnect', { periodInMinutes: 0.5 })`, and `onAlarm`, `runtime.onStartup` and `runtime.onInstalled` all call `connect()`; so does the top level.
- On a `{"type":"reload"}` message, call `chrome.runtime.reload()`.

- [ ] **Step 7: Load the extension (needs me) and check it connects**
  - Restart the backend: stop the running `make run` task, then start `make run` again in the background.
  - Ask me with AskUserQuestion to load the extension. The steps: in Chrome's Timothy profile, open `chrome://extensions`, turn on Developer mode, click Load unpacked, and pick `~/Programming/waypoint/extension`.
  - Then run: `curl -s http://127.0.0.1:8787/api/tabs | python3 -c 'import json,sys; b=json.load(sys.stdin); print(b["connected"], len(b["tabs"]))'`
  - Expected: `True <n>`, with n > 0. Next, `curl -s -X POST http://127.0.0.1:8787/api/tabs/extension/reload`, wait 5 s, and run the same check. Expected: `True <n>` again; a reload reconnects by itself.

- [ ] **Step 8: Commit**

```bash
git add backend/waypoint/tabs.py backend/waypoint/config.py backend/waypoint/app.py backend/tests/test_tabs.py \
  extension/ frontend/vite.config.ts
git commit -m "L2: the Chrome extension reports every tab to the backend"
```

---

### Task 2: Focus and close a tab through the extension (L3)

**Files:**
- Modify: `backend/waypoint/tabs.py`, `backend/tests/test_tabs.py`, `extension/tabs.js`, `extension/background.js`, `extension/tabs.test.js`

**Interfaces:**
- Consumes: Task 1's socket, `TabHub`, `app.state.tabs.timeout_s`.
- Produces:
  - **Endpoints.** `POST /api/tabs/{tab_id}/focus` and `POST /api/tabs/{tab_id}/close` return 200 `{"ok": true}`. They fail with 503 `Chrome extension not connected`, 504 `Chrome did not answer` (after `timeout_s`), or 404 with the extension's error text (`Tab is gone`).
  - **Close drops the tab at once.** A successful close removes the tab from the hub's list immediately, so the next `GET /api/tabs` doesn't show it.
  - **`runCommand(msg, api)`** in `extension/tabs.js` returns `{type:'result', id, ok, error?}`. `api` is shaped like `chrome`: `{tabs: {get, update, remove}, windows: {update}}`.

- [ ] **Step 1: Write the failing backend tests.** The POST blocks until the socket answers, so run it in a thread:

```python
def post_in_thread(client, path):
    out = {}
    t = threading.Thread(target=lambda: out.update(r=client.post(path)))
    t.start()
    return t, out

def test_focus_is_relayed_to_the_extension(client, settings):
    with sock(client, settings) as ws:
        ws.send_json({"type": "tabs", "tabs": [tab(42)]}); ws.receive_json()
        t, out = post_in_thread(client, "/api/tabs/42/focus")
        msg = ws.receive_json()
        assert (msg["type"], msg["tab_id"]) == ("focus", 42)
        ws.send_json({"type": "result", "id": msg["id"], "ok": True})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()) == (200, {"ok": True})

def test_focus_without_the_extension_says_so(client):
    r = client.post("/api/tabs/42/focus")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")

def test_a_tab_chrome_cannot_find_is_gone(client, settings):
    # reply {"ok": False, "error": "Tab is gone"} -> (404, "Tab is gone")

def test_an_extension_that_never_answers_times_out(client, settings):
    client.app.state.tabs.timeout_s = 0.2  # no reply -> (504, "Chrome did not answer")

def test_close_drops_the_tab_from_the_list_at_once(client, settings):
    # list [41, 42]; close 42 answered ok -> GET lists [41] before any new list arrives

def test_an_answer_nobody_waits_for_is_ignored(client, settings):
    # {"type":"result","id":999,"ok":True}, then a list still acks
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd backend && uv run pytest tests/test_tabs.py`
Expected: the six new tests fail (405 or 404 from the missing routes).

- [ ] **Step 3: Implement `TabHub.request(kind, tab_id)`** with an id counter and a dict of `asyncio.Future`s. The socket loop resolves them from `result` messages, and `detach` fails them with "not connected". The endpoints map the outcomes to the codes above.

- [ ] **Step 4: Write the failing extension tests.** Use a fake `api` that records `['tabs.get', 7]`-style calls; its `tabs.get(7)` resolves `{id: 7, windowId: 2}`.

```js
test('focus makes the tab active, then focuses its window', async () => {
  expect(await runCommand({ type: 'focus', id: 1, tab_id: 7 }, api)).toEqual({ type: 'result', id: 1, ok: true })
  expect(calls).toEqual([['tabs.get', 7], ['tabs.update', 7, { active: true }], ['windows.update', 2, { focused: true }]])
})
test('a tab that no longer exists answers Tab is gone', ...)  // tabs.get rejects -> { ok: false, error: 'Tab is gone' }
test('close removes the tab', ...)                           // calls [['tabs.remove', 7]], ok true
test('an unknown command is refused', ...)                   // { ok: false, error: 'Unknown command' }
```

- [ ] **Step 5: Watch them fail, implement `runCommand`, and wire `background.js`.** On a message that isn't `reload`, `background.js` sends back `await runCommand(msg, chrome)`.

Run: `cd frontend && npm test && cd ../backend && uv run pytest`
Expected: all pass.

- [ ] **Step 6: Reload the extension and confirm it reconnects.** Restart the backend, run `curl -s -X POST http://127.0.0.1:8787/api/tabs/extension/reload`, and repeat Task 1 Step 7's check.
  - Expected: `True <n>`.
  - Focusing a real tab moves focus, so it waits for Task 5 Step 1.

- [ ] **Step 7: Commit**

```bash
git add backend/waypoint/tabs.py backend/tests/test_tabs.py extension/
git commit -m "L3: focus and close a tab through the extension"
```

---

### Task 3: Tabs in the switcher (L3, P1)

**Files:**
- Create: `frontend/src/providers/tabs.ts`, `frontend/src/providers/tabs.test.ts`
- Modify: `frontend/src/api.ts`, `frontend/src/shell.ts`, `frontend/src/actions.ts`, `frontend/src/actions.test.ts`, `frontend/src/providers/types.ts`, `frontend/src/providers/registry.ts`, `frontend/src/providers/registry.test.ts`, `frontend/src/App.tsx`, `hammerspoon/waypoint/shell.lua`

**Interfaces:**
- Consumes: Task 1's `GET /api/tabs` and Task 2's focus and close endpoints.
- Produces:
  - **api.ts:**
    - `type TabRow = { id: number; window_id: number; index: number; title: string; url: string; active: boolean; pinned: boolean; audible: boolean; last_accessed: number | null }`.
    - `getTabs(): Promise<{ connected: boolean; tabs: TabRow[] }>`.
    - `focusTab(id: number): Promise<void>` and `closeTab(id: number): Promise<void>`, both throwing `Error(detail)`.
  - **Shell messages:** `ShellMessage` adds `{ type: 'activate'; bundle_id: string }` and `{ type: 'copy'; text: string }`.
    - `activate` hides the HUD without restoring the previous app, then activates the app from a 0 s timer.
    - `copy` sets the pasteboard; the HUD stays.
  - **actions.ts:**
    - `CHROME = 'com.google.Chrome'`.
    - `type TabActionDeps = { focusTab; closeTab; post; done }`.
    - `tabActions(tab: TabRow, deps: TabActionDeps): Action[]` with ids `focus`, `close` and `copy`.
  - **`tabsProvider({ fetchTabs, act }): Provider`** in `providers/tabs.ts` has id `tabs`, label `TABS`, kind `'tab'` and code `TAB`. The same file exports `tabTitle(t: TabRow): string` and `tabHost(url: string): string`, as `windowTitle` lives in `providers/windows.ts`.
  - **`searchAll`** orders groups by `score(query, group.items[0].title)` when the query isn't blank. The sort is stable, so ties keep provider order.

- [ ] **Step 1: Write the failing tests**

```ts
// providers/tabs.test.ts
test('tabs show only at the root, and only when typing', ...)        // '' -> [], ('docs', {node: 1}) -> []
test('a tab matches by title or host, best first, then most recent', ...)
test('a row shows title, host and PINNED', ...)                       // ['TAB', 'Docs', 'a.dev', 'PINNED']
test('an untitled tab shows its URL; a file tab shows file', ...)
test('at most 50 tab rows', ...)
test('1,000 tabs search in under 20 ms', ...)                         // median of 20 runs, as registry.test.ts does

// actions.test.ts
test('tab actions are Focus, Close, Copy link', ...)                  // ['↵ Focus', 'C Close', 'U Copy link']
test('Focus asks Chrome first, then activates Chrome', async () => {
  // focusTab(7) resolves before post({ type: 'activate', bundle_id: 'com.google.Chrome' })
})
test('a refused focus keeps the HUD up', async () => {
  // focusTab rejects Error('Tab is gone') -> run() rejects with it and post is never called
})
test('Copy link posts the URL and reports', ...)                      // post({type:'copy', text: url}); done('Copied: Docs')
test('Close closes the tab and reports', ...)                         // closeTab(7); done('Close: Docs')

// registry.test.ts
test('the group whose first row matches best comes first', ...)      // windows ['Code · mapped'], tabs ['UMAP paper']: 'umap' -> tabs, windows
test('equal matches keep provider order', ...)
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd frontend && npm test`
Expected: the new tests fail (missing `tabsProvider`, `tabActions`; registry keeps provider order).

- [ ] **Step 3: Implement.**
  - The tabs provider refreshes from `getTabs()`. When `connected` is false it holds no tabs, so the group simply doesn't appear and shows no error.
  - In `App.tsx`, add the tabs provider between windows and commands, with `act = { focusTab, closeTab, post, done }`.
  - In `shell.lua`, handle `activate` with `M.hide({ restore = false })`, then `hs.timer.doAfter(0, function() local app = hs.application.get(bundle) if app then app:activate() end end)`. Handle `copy` with `hs.pasteboard.setContents(text)`. Update the header comment's message list.

- [ ] **Step 4: Run the tests until they pass, then lint and build**

Run: `cd frontend && npm test && npm run lint && npm run build`
Expected: all pass; oxlint prints nothing; build succeeds.

- [ ] **Step 5: Reload Hammerspoon and run a headless check**
  - Reload with `hs -c 'hs.timer.doAfter(0.2, hs.reload)'`.
  - With the backend serving the new build, open http://127.0.0.1:8787/ headless (the /browse skill) and type a word from any open tab's title.
  - Expected: a TABS group appears, and it comes first when it matches best. Don't print or save titles beyond what the check needs.
  - Pressing Enter moves focus, so that waits for Task 5 Step 1.

- [ ] **Step 6: Commit in two**

```bash
git add frontend/src/providers/registry.ts frontend/src/providers/registry.test.ts
git commit -m "P1: with a query, the best-matching group comes first"
git add frontend/src hammerspoon/waypoint/shell.lua
git commit -m "L3: tabs in the switcher; Enter shows the tab"
```

---

### Task 4: Box wording and the Terminal look (N1, N9)

**Files:**
- Modify (wording):
  - `backend/waypoint/nodes.py` and `backend/tests/test_nodes.py`.
  - `frontend/src/{nav,views,actions,App}.ts(x)` and `frontend/src/providers/{nodes,windows,commands,types}.ts`, with every matching `*.test.ts`.
  - `AGENTS.md`: your hunk only.
- Modify (look):
  - `frontend/src/{theme.css,themes.ts,theme.test.ts,index.css,App.css,App.tsx,Switcher.tsx,ActionPanel.tsx,main.tsx}`.
  - `frontend/index.html` and `frontend/package.json` (+ lockfile).
- Create: `frontend/src/providers/commands.test.ts`

**Interfaces:**
- Consumes: Task 3's providers and actions.
- Produces:
  - **themes.ts:**
    - `THEMES = [orbital 'Orbital', ice 'Ice', scarlet 'Scarlet', tokyo 'Tokyo']` and `DEFAULT_THEME = 'orbital'`.
    - `REQUIRED_VARS` = the 25 names in T-Switcher's `.th-orbital` block: `bg side panel line line-hi border fg bright dim accent on-accent block hot hot-bg hot-fg road route you ok alert event rule inv-bg inv-fg glow`.
  - **Theme commands.** `commandsProvider` deps gain `pickTheme: (id: ThemeId) => void`. App passes `(id) => emit({ type: 'theme', id })`, and its listener calls `pick(id)`: set, save `colorway`, flash `Theme: <Label>`.

- [ ] **Step 1: Wording.** Update the expected strings in the tests first, run them and watch them fail, then change the code. Every on-screen "category" becomes "box", matching case:
  - Provider label: `CATEGORIES` → `BOXES`.
  - Codes: `CATEGORY` → `BOX`, `WIN` → `WINDOW`, `CMD` → `COMMAND`.
  - Views: `New category: X` → `New box: X`, `Create category: X` → `Create box: X`, `Type a name for the new category` → `Type a name for the new box`.
  - View labels: `NEW CATEGORY` → `NEW BOX`, `DELETE CATEGORY` → `DELETE BOX`.
  - Labels and subs: `Move to category` → `Move to box`, `New category` → `New box`, `… not in a category yet` → `… not in a box yet`.
  - Placeholders: as in Global Constraints. `Move X to which box?` and `Name the new box` too.
  - Backend: `A box named X already exists` and `no such box`.
  - AGENTS.md's Categories line becomes `Boxes`.

Run: `cd backend && uv run pytest && cd ../frontend && npm test`, then `grep -rniE "['\`\"][^'\`\"]*categor" frontend/src backend/waypoint --include=*.ts --include=*.tsx --include=*.py | grep -v "\.test\."`
Expected: all pass; grep prints nothing.

Commit (AGENTS.md: your hunk only, via hash-object):
```bash
git add backend/waypoint/nodes.py backend/tests/test_nodes.py frontend/src
git commit -m "N1: the switcher says box"
```

- [ ] **Step 2: Write the failing theme and command tests**

```ts
// theme.test.ts (keep the two per-theme tests; replace the rest)
test('ice matches the design brief', ...)      // --bg #060608, --accent #3d82ff, --rule #3d82ff, --inv-bg #0f67f5
test('scarlet matches the design brief', ...)  // --bg #0a0c13, --accent #e34c52, --route #ffd060, --inv-bg #e34c52, --hot #ff4747
test('orbital is the default and arasaka is gone', ...) // DEFAULT_THEME 'orbital'; isThemeId('arasaka') false; isThemeId('ice') true

// providers/commands.test.ts
test('theme commands appear only when typing', ...)    // '' -> ['New box', 'Sweep all Spaces']; 'ice' -> includes 'Theme: Ice'
test('a theme command asks the page to apply it', ...) // actions(item)[0] is { id: 'theme', label: 'Apply', key: '↵' }; run() -> pickTheme('ice')
```

Run: `cd frontend && npm test`
Expected: the new tests fail.

- [ ] **Step 3: Themes, fonts and commands**
  - `theme.css` becomes the four `.th-*` blocks copied from T-Switcher's `<style>`, one variable per declaration, with a header comment naming the source.
  - In `index.html`, change `th-tokyo` to `th-orbital fx-glow`.
  - Fonts: `npm rm @fontsource/saira-condensed @fontsource/jetbrains-mono @fontsource/instrument-serif`, then `npm i @fontsource/ibm-plex-mono`. Import 400, 500 and 700 in `main.tsx`.

Run: `cd frontend && npm test`
Expected: all pass.

- [ ] **Step 4: Markup and CSS from T-Switcher.** Values are copied from its `<style>` and palette markup; `App.css` is rewritten to these rules.

  **Root and search row**
  - **`.shell`:** fills the webview; `background: var(--panel)`; `border: 1px solid var(--rule)`; IBM Plex Mono 12px/1.35; `color: var(--fg)`; flex column. Drop the old `.pn` corner brackets and the header.
  - **Search row:**
    - `>` at 700 18px in `var(--bright)`.
    - The breadcrumb as `.k` text (`RESEARCH ›`).
    - The input at 18px in `var(--bright)`, with no text-transform.
    - `⌃⌥ SPACE` as `.k` at the right.
    - Padding 14px 16px; `border-bottom: 1px solid var(--line-hi)`.

  **Results**
  - **Group header `.sh`:**
    - Text: 700 11px/12px, `letter-spacing: .08em`, uppercase, `var(--bright)`.
    - Padding 8px 16px 4px.
    - Contents: the name, then `.rl` (a run of `─`, `var(--line-hi)`, overflow hidden, `flex: 1`), then `.meta` with the row count (400 10px `var(--dim)`).
  - **Row:**
    - Grid `70px 1fr auto auto`, gap 8px, padding 6px 16px.
    - Kind in `.k` (500 9px/1.3, uppercase, `.12em`, `var(--dim)`); then the title with `.sub` in `var(--dim)`; then the tag in `.k`; then the hint in `.k`.
    - The selected row shows `↵ <label>` in its hint slot.
    - Selected: `background: var(--inv-bg); color: var(--inv-fg)`, with every child in `var(--inv-fg)`.
    - Hover: `color-mix(in srgb, var(--fg) 7%, transparent)`.
  - **Empty state:** `.note` "Nothing here." (400 10px/1.4 `var(--dim)`), padding 10px 16px.

  **Actions and footer**
  - **Action panel (`ActionPanel.tsx`): a chip row under the results.**
    - Row: `border-top: 1px solid var(--line-hi)`, padding 8px 16px, flex with gap 6px and wrap.
    - Label: a `.k` `ACTIONS · <title>` with ellipsis.
    - Chips, labelled `<label> <key>`:
      - Base: `.chip` (700 9px/1, uppercase, `.1em`, `border: 1px solid var(--line-hi)`, padding 5px 7px, `var(--dim)`).
      - Selected: `.chip.on` with `background: var(--inv-bg)`, `color: var(--inv-fg)`, `border-color: var(--inv-bg)`.
      - Disabled: `.chip.off` with opacity .45 and a line-through.
    - Keys and focus behave exactly as in M3.
  - **Footer:** `.k` text, flex with gap 16px, padding 8px 16px, `border-top: 1px solid var(--line-hi)`. The status sits at `margin-left: auto`, in `var(--hot)` when the backend is down.

  **Effects**
  - **Glow:** `.fx-glow .sh, .fx-glow .prompt { text-shadow: 0 0 8px color-mix(in srgb, var(--glow) 55%, transparent) }`.
  - **Scanlines:** an `aria-hidden` overlay `div.scan` (absolute, inset 0, `pointer-events: none`) with `repeating-linear-gradient(0deg, transparent 0, transparent 2px, rgba(0,0,0,.22) 3px, transparent 4px)`.
  - **Focus:** `outline: 1px solid var(--accent); outline-offset: 2px` on `:focus-visible`.
  - **Nowhere:** border-radius, or box-shadow other than the glow.

  **Removed:** the theme segments in the header. Themes are commands now.

- [ ] **Step 5: Test, lint, build, and check visually**

Run: `cd frontend && npm test && npm run lint && npm run build`
Expected: all pass, oxlint silent, build succeeds.
- Then, headless (the /browse skill), screenshot http://127.0.0.1:8787/ at 760×560 in each theme to the scratchpad. Switch themes by typing `theme ice` and pressing Enter.
- Compare each with the token table in design-brief §7: ground, inverted selected row and rule colors.
- Also screenshot Cmd-K's chip row once.
- End on `Theme: Orbital`.

- [ ] **Step 6: Commit**

```bash
git add frontend/src frontend/index.html frontend/package.json frontend/package-lock.json
git commit -m "N9: the switcher in the Terminal look, with four themes"
```

---

### Task 5: Live check, budgets and docs

**Files:**
- Create (scratchpad only): `m4tab.html` (`<title>Waypoint M4 test tab</title>`), `m4other.html` (`<title>Waypoint M4 other tab</title>`), `m4live.lua`, `m4live.out`
- Modify (your hunks only): `AGENTS.md`, `docs/decisions.md`, `docs/friction.md`, `docs/spikes.md` (S3 result)

- [ ] **Step 1: Live run, in one hands-off window of about 90 s (ask me first, saying what it touches).** `m4live.lua` is a Hammerspoon timer chain that writes its results to `m4live.out`, sends keys only while the HUD page reports `document.hasFocus()`, and restores my input source and start app at the end. It runs these checks:
  1. Open a new Chrome window with both test pages (`open -na "Google Chrome" --args --new-window file://…/m4tab.html file://…/m4other.html`), so the test tab sits in the background. Wait until `/api/tabs` lists both.
  2. Make that window full screen, then go back to my start app.
  3. Show the HUD, type `m4 test`, and check that the selected row's kind is `TAB`, then press Enter. Pass: the HUD is hidden, Chrome is frontmost, the focused window's AX title is `Waypoint M4 test tab`, `/api/tabs` marks that tab active, and the current Space is the full-screen one. Record the ms from Enter to that state.
  4. Leave full screen, so the window goes back to the desktop Space, and return to my start app. Repeat check 3 with `m4 other`; pass means it arrives on the desktop Space.
  5. Save the clipboard. Show the HUD, type `m4 test`, then press Cmd-K and U. Pass: the clipboard holds the test page's `file://` URL. Restore the clipboard.
  6. Cmd-K, then C, on each test tab. Pass: `/api/tabs` no longer lists them, and the test window is gone.
  7. Record the HUD's show time from `waypoint.shell.trace`.

  If check 3 or 4 fails because macOS stays on the old Space, the fallback is to rule: Hammerspoon focuses the Chrome window whose N3 title matches the tab, and you re-run the check.

- [ ] **Step 2: Reconnect after a backend restart.** No hands-off needed. Stop and restart `make run`, then poll `/api/tabs` every 5 s. Expected: `connected` turns `True` within 35 s.

- [ ] **Step 3: An idle service worker stays connected.** At least 10 min after the last tab change, `curl -s http://127.0.0.1:8787/api/tabs` shows `"connected": true`. Run this later in the session; don't wait for it.

- [ ] **Step 4: Docs, your hunks only.**
  - **AGENTS.md:** a Tabs line. It says the extension lives in `extension/` and is loaded unpacked in Chrome's Timothy profile. It gives the connected/count check from Task 1 Step 7, and `curl -s -X POST http://127.0.0.1:8787/api/tabs/extension/reload` to reload it after editing `extension/`.
  - **decisions.md (2026-12-04):**
    - Tabs stay in memory; the extension resends them on each connect.
    - The pinned extension ID and the Origin check.
    - The switch is extension then Hammerspoon `activate`, and why.
    - Themes are switcher commands until Control [+].
    - Group ranking with a query.
    - Tab actions in M4.
  - **spikes.md S3:** the result of Step 1.
  - **friction.md:** anything that annoyed.

Commit: `git commit -m "docs: M4 commands and decisions"`

- [ ] **Step 5: Verify the whole tree**

Run: `make test && make lint && make build`
Expected: backend and UI tests all pass; ruff and oxlint print nothing; the build succeeds.
