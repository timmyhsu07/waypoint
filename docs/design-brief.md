# Waypoint design brief

A self-contained brief for any design tool or designer (Figma, v0, Stitch, Claude, a person). It covers what Waypoint is, the current design ("Terminal"), every screen element and what it does, the four themes as tokens, typography, the map and the category boards, sample content, and what has already been tried and rejected. Last updated 2026-12-05 (final four themes, one color family each: Mono default grayscale, Ice blue, Arasaka red, Orbital amber; Tokyo dropped; each box has its own color). Earlier, 2026-12-04: the top bar became Map, Workspaces, Inbox, Calendar, Prep, Notes, Models, and Tracker was folded into the Internships workspace.

---

## 1. What Waypoint is

Waypoint is a personal hub app for one person (Tim, CS and Math student at Rutgers). It runs 24/7 on his MacBook as a private app and is opened with a hotkey, like Raycast.

It does four jobs:
1. **Organize windows and tabs.** Every open Mac window and Chrome tab is filed into a box on the map (Research, Classes, Internships, Prep, Projects, plus any box you add). A category can be opened, parked (closed, asleep or kept live, with tabs and scroll positions saved) or searched. It organizes windows; it never replaces macOS Spaces.
2. **Show today.** Calendar events, free time, a to-do list, emails that need a reply, stale internship applications and LeetCode reviews, built by plain code with no AI tokens.
3. **Plan each category.** Every category has its own board: a mind map of its parts and a to-do list. For Internships the mind map is the application pipeline and the to-do list is the applications that need action.
4. **Watch resources.** Memory used by every category and window, and AI token use per day and per job.

Audience: one technical user who lives in VS Code and terminals and wants a dense, keyboard-first tool. No onboarding or marketing surfaces.

---

## 2. Current direction: Terminal

The current design is **T · Terminal** on the canvas "Waypoint Grid City drafts": the Map page (`proposed-designs/canvas/Terminal.dc.html`, theme wrappers Terminal-Ice, Terminal-Arasaka, Terminal-Orbital) and more pages in the same style: `T-Workspaces`, `T-Inbox`, `T-Calendar`, `T-Prep`, `T-Notes`, `T-Models` (all in the top bar), plus `T-Today` (opened from the Today box on the map) and `T-Switcher` (hotkey or ⌘K). Every page exists in Mono, Ice, Arasaka and Orbital.

It is draft E rebuilt:
- E's fonts and structure: IBM Plex Mono, VT323 big numerals, a ruled grid, numbered section headers, inverted cells.
- **ASCII lines** instead of CSS borders: `═` rules, `║` column dividers with `╦`/`╩` ends, `│` header dividers, `── 01 TO DO ──── ─` section headers.
- An **ASCII art "WAYPOINT" logo** (`█` with a `░` shadow).
- A **modular map**: boxes you drag, resize, add, rename and delete; connecting lines redraw as you move them. Research always exists. Boxes are solid, so no lines show through them.
- **To do on the left**, bigger, with an add field.
- **Control [+]** at the top right (like the portfolio's Control Panel): icon toggles for the right-hand panels (Stats, Tokens, Search, Status, Log) plus Settings (theme, wordmark, timer, scanlines, glow).
- A footer with only **Time, Date and Timer**.
- Four themes, one color family each: **Mono** (default: white, gray, black), **Ice** (blue and navy), **Arasaka** (shades of red), **Orbital** (amber).
- No barcodes, no Chinese microtext, no hint text. Every control works and writes to the Log.

Older drafts (A to F, and G, the code-editor alternate) are archived; see section 13.

## 3. Hard rules

1. **Plain words on screen.** Category, To do, Stats, Free time, Done, Next event, Search, Board, Open, Today. No street names. No feature IDs in the UI.
2. **Every control works.** If a button, toggle or row is drawn, it has an action (section 9).
3. **No barcodes**, fake serials, hazard tape, starbursts or ornament that carries no information.
4. **Lines are ASCII characters** (`═ ║ ╦ ╩ │ ─`) drawn in the theme's `--rule` or `--line-hi` color. Map boxes and buttons are real boxes.
5. **Square geometry.** 90-degree lines only, no rounded corners, no soft shadows, no gradient fills (glow is optional).
6. **Settings and panel toggles live in Control [+]** at the top right. The header has no date, time or next event; the footer has time, date and timer.
7. **Themes are CSS variables** on the root (`th-mono`, `th-ice`, `th-arasaka`, `th-orbital`). A theme changes colors only.
8. **Density like E, but readable**: 12 px body, 18 to 20 px rows, uppercase labels with letter-spacing, no element smaller than 8 px (ruler labels only).
9. **Desktop first.** Design at 1440 × 980. No mobile layout.
10. **Accessible.** Body text 4.5:1 contrast, visible focus (1 px accent outline), reduced motion respected, state shown by fill and text, not color alone.

---

## 4. Layout (1440 × 980)

```
┌ WAYPOINT │ BUILD 0.1 │ MAP WORKSPACES INBOX CALENDAR PREP NOTES MODELS               │ CONTROL [+] ┐
╞═══════════════════╦══════════════════════════════════════════════════╦═════════════════════════╡
│ ── 01 TO DO ───── ║ ── 05 MAP ─────────────── drag · resize · + ADD BOX ║ (panels chosen in [+])  │
│ + add a to do [RES›]║  rulers                                          ║ ── 06 STATS ──────── ✕ │
│ [ ] UMAP ablation ║  ┌RESEARCH ✉1 08 ✎┐            ┌CLASSES ✉1 06 ✎✕┐ ║ FREE TIME ······ 4.5 H │
│ [ ] Jane Street OA║  │ ▪ items        │──┐   ┌─────┤                │ ║ ── 07 TOKENS ─────── ✕ │
│ ...               ║  └───────────────◢┘  └ TODAY ┘ └───────────────◢┘ ║ [7D][14D][30D] ▃▅█▂    │
│ [START → ...]     ║        ┌PROJECTS┐     (hub)     ┌INTERNSHIPS┐      ║ ── 08 SEARCH ─────── ✕ │
│ ── 02 BOXES ──    ║                                                    ║ > _                    │
│ ── 03 LAYERS ──   ║ ───────────────────────────────────────────────── ║                        │
│ ── 04 MEMORY ──   ║  legend                                            ║                        │
╞═══════════════════╩══════════════════════════════════════════════════╩═════════════════════════╡
│ TIME 20:17 │ DATE 2026.12.02 WED                                │ TIMER 25:00 FOCUS START RESET │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Region | Size |
|---|---|
| Header | 66 px: logo 250 px, Build/User, page nav, Control [+] at the far right |
| Left column | 300 px: 01 To do, 02 Boxes, 03 Layers, 04 Memory |
| Center | flexible; map canvas fills it, 712 px tall |
| Right column | 310 px, only when at least one panel is on; hidden otherwise so the map gets wider |
| Footer | 48 px: Time, Date, Timer |

Opening a box (click its header without dragging) shows its **board** in the center: a mind map of its groups with 90-degree connectors. The left To do and Memory then show only that box.

## 5. Components

### Header
- **ASCII logo**; click to switch to an LED wordmark.
- `BUILD 0.1` and `USER T. HSU`.
- **Page nav**: MAP · WORKSPACES · INBOX · CALENDAR · PREP · NOTES · MODELS. The current page is an inverted cell.
- **Control [+]**: opens a dropdown (bordered in `--rule`) with:
  - `// panels on the right`: Stats (bar-chart icon), Tokens (coin icon), Search (magnifier icon), Now playing (note icon), Status (pulse icon), Log (list icon), each `[X]`/`[ ]`, plus "show all / hide all".
  - `// settings` (gear icon): Theme `[MONO] [ICE] [ARASAKA] [ORBITAL]`, Wordmark `[ASCII] [LED]`, Timer `[SHOWN]`, Scanlines `[ON]`, Glow `[ON]`, "saved on this Mac · reset".

### Left column
- **01 To do**: add field (`+ Add a to do`) with a target button `[RESEARCH ›]` that cycles through boxes; Enter adds the item to that box (on a board, to that board). Up to 9 rows `[ ] label  BOX · meta`, then "+N more"; progress bar; **Start → <next>** starts a 25-minute focus timer.
- **02 Boxes**: one row per box with item count and a load bar; click opens its board. **+ Add box** in the header. **+ New project → VS Code** creates a box for a new project folder.
- **03 Layers**: Tasks, Calendar, Email, Applications, Route, in two columns. Off layers fade to 8%.
- **04 Memory**: on the map, memory per box (`█` live, `▒` asleep) with a RAM bar and **Sleep idle → free 2.2G**; on a board, that box's windows with LIVE / SLEEP / CLOSED buttons and **Park all**.

### Center: map
- Rulers and crosshair markers.
- **Today hub** (accent border): drag by its header, resize by `◢`. Shows to-dos left and events; **Open today ›** goes to the Today page.
- **Boxes**: header strip in the box's own color (`--c1`…`--c6`) with name, mail count `✉ 2`, item count, `◐` change color, `✎` rename, `✕` delete (not on Research). Drag the header to move (snaps to 25 px); drag `◢` to resize (min 150 × 75). Click the header without dragging to open the board. Items inside are rows `▪ label  meta`; urgent rows get `!`, a left bar and bold text in the theme's `--hot` color; events `◇` in `--event`; applications `▸`; done rows are struck through. Click a row to mark it done. If the box is too small, the last row says "+N more · open board".
- **Lines**: one orthogonal connector from the hub to every box in that box's color, recalculated on every move. Boxes with open to-dos get a solid glowing line; others a thin line at 45%. Lines run under boxes. A legend under the map lists the box colors.
- **+ Add box** creates "New box" with its name field open.

### Center: board
- `05 BOARD · INTERNSHIPS ← MAP`. Groups on both sides of the box name, items as `[ ] label meta` rows; group header strips and the connectors for groups with open to-dos use the box's color. Internships uses the pipeline (Open · verified, Applied, OA, Interview, Offer). Items added from the To do field land in an "Added" group.

### Right panels (each has `✕` to hide)
- **06 Stats**: Free time, Done, Inbox, Tokens with dotted leaders and VT323 values.
- **07 Tokens**: tokens per day as a block-character bar chart (7, 14 or 30 days), click a day for its split by job and Pro or API cost, per-job bars, cap and API spend.
- **08 Search**: boxes, items and windows; Enter opens the first match or adds a to-do.
- **09 Now playing** (Spotify, O14): track title, artist · album, an ASCII progress line `01:45 [████████░░░░░░░░░░░░░░] 03:58` that ticks every second, |◀ ❚❚ ▶| and **Open Spotify ›**. Header meta: playing, paused or closed. When Spotify is closed: "Spotify is closed" and Open Spotify only.
- **10 Status**: Gmail, Calendar, Windows, Model.
- **11 Log**: last 6 actions.

### Footer
- Inverted **TIME** cell (VT323), **DATE**, and the inverted **TIMER** cell with the current task, Start/Pause and Reset.

## 6. Box boards (content)

| Category | Center | Groups (items) |
|---|---|---|
| Research | GLIMPSE + imaging lab | GLIMPSE (UMAP ablation ✓to-do, Fig drafts, Log run) · Imaging lab (Seg QC batch 3 ✓, Microscopy export) · Meetings (◇ Lab sync 13:43) · Reading (UMAP paper, Imaging review) |
| Classes | Fall 2026 · 4 courses | Linear algebra (Pset 9 ✓) · Algorithms (Final exam 12/15 ✓ urgent, Notes DP) · CS 344 (◇ Lecture 15:20) · Office hours (◇ Moved to Thursday) |
| Internships | Pipeline · Summer 2027 | Open · verified (DE Shaw ✓, IMC, Optiver) · Applied (Two Sigma ✓ urgent stale, Citadel, Pharma IT program) · OA (Jane Street ✓ urgent, HRT sent) · Interview (Startup winter role ✓) · Offer (none yet) |
| Prep | LeetCode · quant · design | LeetCode (Review intervals ✓, Graphs ✓, DP) · Quant (Brainteasers, Mental math ✓) · System design (Ch. 4) · Mock interviews (◇ Sat 11:00) |
| Projects | Side projects · 4 active | Waypoint (Scaffold v1 ✓, Chrome extension ✓, Hammerspoon helper) · Portfolio · Scarlet Market · Courtsense |

✓ = on the board's to-do list. Boxes you add start with an empty board; items added from the To do field go into an "Added" group. Map box titles and the Today hub use IBM Plex Mono bold, not VT323. Windows per category (for the memory panel) are in `Terminal.dc.html` (`WIN`).

---

## 7. Themes (tokens)

Four themes, final as of 2026-12-05, each built around one color family so they look clearly different. **Mono** is the default; Ice, Arasaka and Orbital are options in Control [+] > Settings. Tokyo was dropped.

| Token | Role | Mono (default) | Ice | Arasaka | Orbital |
|---|---|---|---|---|---|
| `--bg` | background | `#0a0a0a` | `#0a0a0a` | `#0a0a0b` | `#05040a` |
| `--side` | sides | `#050505` | `#050505` | `#060607` | `#0a0713` |
| `--panel` | box fill | `#121212` | `#0a1226` | `#130f10` | `#0b0814` |
| `--line` | faint lines | `#1e1e1e` | `#132042` | `#24161a` | `#3a3020` |
| `--line-hi` | box borders, thin rules | `#3d3d3d` | `#22397a` | `#4d1f26` | `#7a5a14` |
| `--fg` | text | `#c8c8c8` | `#c9d6f2` | `#c8c8cc` | `#f0b32a` |
| `--bright` | titles, values, logo | `#ffffff` | `#ffffff` | `#ffffff` | `#ffd060` |
| `--dim` | labels | `#7c7c7c` | `#6f84b5` | `#7c7c82` | `#a07e28` |
| `--head` | section header text (falls back to --bright) | — | `#a8c4ff` | `#e34c52` | — |
| `--rule` | ASCII rules `═ ║` | `#5a5a5a` | `#2c4fa3` | `#e34c52` | `#c08a1e` |
| `--accent` | selection, focus, Today hub | `#ffffff` | `#3d82ff` | `#e34c52` | `#47ffa9` |
| `--inv-bg` | selected page, Time and Timer cells, New project (fill) | `#ffffff` | `#0f67f5` | `#e34c52` | `#f0b32a` |
| `--inv-fg` | text on those fills | `#0a0a0a` | `#ffffff` | `#0a0a0b` | `#05040a` |
| `--hot` | urgent marks (`!`, left bar, text) | `#ffffff` | `#ffffff` | `#ffffff` | `#ff4747` |
| `--event` | events, email tags | `#a3a3a3` | `#a8c4ff` | `#ff8a8f` | `#5f7bff` |
| `--ok` | workspaces, LIVE | `#d0d0d0` | `#7aa7ff` | `#ff8a8f` | `#47ffa9` |
| `--glow` | glow | `#ffffff` | `#3d82ff` | `#e34c52` | `#f0b32a` |
| `--kick` | section numbers | `#7c7c7c` | `#3d82ff` | `#ff8a8f` | `#ff4747` |
| `--chart` | token chart bars (falls back to --dim) | — | `#2c4fa3` | `#9e2a33` | — |
| `--today` | today's token column | `#ffffff` | `#ffffff` | `#ffffff` | `#ff6a1f` |
| `--barc` | done, job and RAM bars (falls back to --fg) | `#a3a3a3` | `#3d82ff` | `#b3313b` | — |
| `--loadc` | Boxes load bars and Memory bars (falls back to the box color) | — | — | `#b3313b` | — |
| `--go-bg` | Start, Mark reviewed, Add to calendar | `#ffffff` / `#0a0a0a` | `#3d82ff` / `#ffffff` | `#e34c52` / `#0a0a0b` | `#47ffa9` |
| `--stop-bg` | Sleep idle, Park, Listening | `#3d3d3d` / `#ffffff` | `#1d3b8f` / `#ffffff` | `#7a1f27` / `#ffffff` | `#ff4747` |
| `--bright` | every stat number (Free time, Done, Inbox, Tokens, prep hours), one color per theme | `#ffffff` | `#ffffff` | `#ffffff` | `#ffd060` |
| `--c1` | box 1 · Research | `#ffffff` | `#ffffff` | `#e34c52` | `#ff3b2f` |
| `--c2` | box 2 · Internships | `#bdbdbd` | `#3d82ff` | `#ff8a8f` | `#54ff8a` |
| `--c3` | box 3 · Prep | `#8c8c8c` | `#a8c4ff` | `#9e2a33` | `#ff6a1f` |
| `--c4` | box 4 · Classes | `#e0e0e0` | `#5b95ff` | `#ffb8bb` | `#39d6c8` |
| `--c5` | box 5 · Projects | `#a3a3a3` | `#7aa7ff` | `#c43a44` | `#5f7bff` |
| `--c6` | box 6 · next new box | `#707070` | `#c9d6f2` | `#6e1d24` | `#ff5fd2` |
| `--c3-fg`, `--c5-fg`, `--c6-fg` | text on a dark box strip (falls back to --tag-fg, then --bg) | — | — | `#ffffff` | — |
| `--listc` | box color outside the map: To do tags and target, Boxes squares and bars, Memory bars, Workspaces list (falls back to the box color) | — | — | — | `#f0b32a` |

- **Mono** (default): white, gray and black only, with no other color anywhere.
  - White marks what matters: the selected page, the Time and Timer cells, the Start button, the Today box, urgent marks and the stat numbers.
  - Sleep and Park are dark gray, and boxes are six steps of gray.
- **Ice** (blue): the same black background as Mono (`#0a0a0a`) with navy panels, navy lines `#22397a` and rules `#2c4fa3`.
  - Pale blue-white text `#c9d6f2` and light-blue section headers `#a8c4ff`.
  - Klein blue `#0f67f5` fills the selected page and the Time and Timer cells. Start is bright blue `#3d82ff` and Sleep is navy `#1d3b8f`.
  - Boxes are white and five blues.
- **Arasaka** (red): shades of red only, on the same black as Mono. Text stays neutral (`#c8c8cc`, labels `#7c7c82`) and stat numbers and urgent marks are white.
  - **Main red** `#e34c52`: ASCII rules, section headers, selection, the Today box, the selected page, the Time and Timer cells, Start and New project, the route, and the Research box.
  - **Light red** `#ff8a8f`: section numbers, events and LIVE.
  - **Mid and deep reds**: capacity and load bars `#b3313b`, token chart `#9e2a33`, Sleep and Park `#7a1f27` with white text, dark red lines `#4d1f26`.
  - **Boxes** are five reds from pale to deep: Research `#e34c52`, Internships `#ff8a8f`, Classes `#ffb8bb`, Projects `#c43a44`, Prep `#9e2a33` (white text on the darker strips).
  - No navy, teal or other hue.
- **Orbital** (amber): amber frame (text, rules, nav, Time and Timer, flat logo) on the portfolio's violet-black.
  - Green, red and orange accents mark Start and Sleep, section numbers and urgent marks. Stat numbers stay bright amber.
  - Each box has its own color, like the project belts on timmyhsu07.github.io, but only on the map and boards (box strips, borders, hub lines, legend). Everywhere else (To do tags, Boxes, Memory, Workspaces) box marks are amber.
- **Box colors** (all themes): each box has a slot `--c1`…`--c6`. It colors the box's header strip, border, hub line and board group headers, and its squares and bars in the left column and on the Workspaces page.
  - `◐` in a box header cycles the slot, and a new box takes the first free one.
  - Urgent rows are marked with `!`, a left bar and bold text in `--hot`, never a filled row.
- **Stat numbers** (all themes): every value in Stats and the Prep hours uses one color, `--bright`, with no per-stat color. Meaning comes from the label, not the number's color.

Effects (Settings): **glow** (text-shadow 8 px of `--glow` at 55% on headers, numerals, logo and rules) and **scanlines** (dark line every 3 px at 22%), plus a faint dot grain.

---

## 8. Typography

| Face | Use | Sizes |
|---|---|---|
| IBM Plex Mono 400/500/700 | everything by default; ASCII rules and logo | 12 px body, 11 px section headers (700, uppercase, 0.08em), 9 px labels (uppercase, 0.12em), 8 px logo and ruler labels |
| VT323 | big numerals only: stats values, memory total, time and timer digits, LED wordmark | 26 to 50 px |

Tabular numbers everywhere.

---

## 9. Pages

| Page | Left | Center | Right |
|---|---|---|---|
| **Map** (`Terminal`) | To do, Boxes, Layers, Memory | Modular map or a box's board | Panels from Control [+] |
| **Workspaces** | Every workspace: windows, open to-dos, memory, state (LIVE, MIXED, ASLEEP, EMPTY); filter; New workspace | Selected workspace: Open all, Park (sleep, close, keep live), File front window here, To do with add, Windows with LIVE / SLEEP / CLOSED. Internships also shows the pipeline (stage counters that filter, applications table, click a stage to move it on) | Memory, groups, recent actions |
| **Today** (from the map's Today box) | Top 3, Deadlines this week, Review problem (Mark reviewed), Stale | Schedule 08:00–22:00 with events (dashed) and free blocks (hatched); click a free block to plan a top task into it | Email needing reply (links to Inbox), Free time with Plan buttons, Next event |
| **Inbox** | Filters NEEDS REPLY / FYI / ALL, mail list with unread dots | Reader with **HUD / Original** toggle (Original = focus the Gmail tab) | Reply box; Save draft to Gmail, Open draft in Gmail, Suggest a reply (Sonnet). Never sends |
| **Calendar** | Week grid Mon–Sun, 08–22, events, free blocks, deadlines filled; Prev / This week / Next | | Voice add (hold to speak, on-device), typed add, parsed preview (title, when, length) with Add to calendar |
| **Prep** | Review queue (Review buttons), Add a problem with pattern picker, hours this week vs target, quant track | LeetCode log, pattern coverage weakest first | |
| **Notes** | This week: to-do list with add and progress, then the page tree; opens on this week's page | Editor with Edit / Preview | Backlinks, linked to-dos |
| **Models** | Connected accounts (Test, On/Off), model per job (click to change), run log | | Daily cap (± 10K), cooldowns, fallback order |
| **Switcher** (hotkey or ⌘K) | Centered palette over a hatched background: search, grouped results (Boxes, Windows, Tabs, To do, Mail, Commands), ↑↓ ↵, ⌘K actions (Open, Store, Close, Move to box, Copy link), fallback "Add to do" | | |

## 9b. Controls and what they do

| Control | Action | Feature |
|---|---|---|
| Logo / Wordmark | ASCII ↔ LED | O11 |
| Page nav | Go to that page | |
| Control [+] | Open the control dropdown; toggle right panels; settings | O12 |
| To do add / target / checkbox / Start | Add to a box / pick the box / done / focus timer | D1, D2, O10 |
| Box header drag / ◢ / click / ◐ / ✎ / ✕ | Move / resize / open board / change color / rename / delete | N1, N12 |
| + Add box, + New project | New box / new project folder in VS Code plus a box | N1, N11 |
| Map or board row | Toggle done, or open the event | D1 |
| Layer row | Show or fade that layer | |
| Memory: Sleep idle, mode buttons, Park all | Sleep idle tabs; LIVE / SLEEP / CLOSED per window | L8, L10, N5 |
| Token range / day | Change range / show that day | K11 |
| Search | Open a match or add a to-do | N9, P1 |
| Timer | Start, pause, reset | O10 |

## 10. Sample content

- Date Wednesday 2026.12.02, next event Lab sync 13:43.
- To do: GLIMPSE · UMAP ablation (RES, 90M, FRI); OA due in 3 days (INT, 60M, SUN); LeetCode review · intervals (PREP, 30M, TODAY).
- Stats: free time 4.5 H, done 0/3, inbox 04, tokens 3.1K of 50K.
- Tokens: 30 days of daily totals between 0.3K and 6.9K, about 3.4K per day; one day used the API ($0.012), the rest ran on Pro ($0).
- Memory: about 6.3G in categories, 3.2G system, 16G RAM; idle tabs can free about 2.3G.
- Log: `20:14 SYNC GMAIL · 3 NEW`, `20:02 TRIAGE HAIKU · 1.2K TOK`, `19:47 FILE CHROME → RESEARCH`, `19:30 MODEL PRO LIMIT · NONE`.

---

## 11. Features behind the design (summary)

Full list with IDs in `docs/features.md`. **v1** = first build.

- Today digest from code, no tokens (A1, O4 v1). Calendar read and free blocks (B1 v1). Email triage, batched and rules first (C1 v1); HUD reader and Original toggle (C5, C6).
- Tasks with categories and priority (D1, D4 v1). Internship tracker and stale reminders (G1 to G3 v1). LeetCode log (H1 v1).
- Windows: inventory, modes, event tracking (N1, N3 to N5, N10 v1); workspaces save, open, park (L1 to L4, L10 v1); new project in VS Code (N11 v1); category boards (N12).
- Switcher and search (N9, P1, P2 v1). Model router on Claude Pro with API fallback, run log, daily cap (K2, K6, K8, K9 v1); token usage chart (K11). Memory view (L8).
- Control [+] with panel toggles and settings (O12 v1), timer (O10), wordmark (O11), box editing on the map (N1).

---

## 12. Do and don't

Do:
- Draw rules with ASCII characters; keep boxes as solid boxes so lines never show through.
- Put settings and panel toggles in Control [+]; keep the footer to time, date and timer.
- Number sections (01 to 11) as E does; uppercase labels with letter-spacing.
- Use inverted cells (`--inv-bg`) for primary buttons, the selected row and the footer's Time and Timer cells.
- Put live numbers in VT323.
- Make every row that looks clickable do something, and log it.

Don't:
- Barcodes, fake serials, starbursts, stickers, pixel tags, emoji.
- Rounded corners, drop shadows, gradient fills.
- A theme picker outside Control [+]; a Next event or date cell in the header.
- Chinese microtext or hint text like "click a category to open its board".
- 2 × 2 stat tiles (Stats is a list).
- Decorative charts: every chart shows real data (tokens from the run log, memory from the window tracker).

---

## 13. Design history

| Board | Idea | Outcome |
|---|---|---|
| A · Overview, B, C, D | "Grid City": the mind map as a 90-degree cyberpunk city map; Orbital HUD and Scarlet Market style; category close-up, console layout, Raycast-style switcher | Base layout and map kept |
| A · Orbital / Arasaka / Tokyo | Colorways | Themes kept (Arasaka folded into Scarlet, then restored as Arasaka on 2026-12-05 as a grayscale theme with navy accents) |
| E, F first pass | Ice Terminal and Ice Poster from three reference images (ice-blue cyber panel, SUBJECT A-34 data sheet, Klein-blue NOSTALGIA poster) | Rejected: too playful |
| E, F brutalist rebuild | Hard ruled grid, numbered sections, tables, rulers, log, barcodes | E's look liked; barcodes and some density rejected |
| G · Code hub | Code-editor hub like timothyhsu.dev with an ASCII map, terminal and Gasoek One | Removed ("unnecessary"); archived in `proposed-designs/canvas/archive/` |
| Tracker page | Separate internship tracker page | Removed: the Internships workspace holds the pipeline |
| T · Terminal, first pass | E rebuilt: ASCII rules and logo, boxes on the map, Stats list, token chart, memory chart, category boards, four themes | Liked; asked for a modular map and a control menu |
| Colorway passes (2026-12-05) | Orbital with orange/red/green, then amber frame with accents; box colors from the portfolio belts; Arasaka multicolor, then grayscale with navy; Mono with neon red | Settled on four distinct themes: Mono grayscale (default), Ice blue, Arasaka red, Orbital amber |
| **T · Terminal** | Draggable and resizable boxes with live connectors, to-do on the left, Control [+] with icon panel toggles and settings, footer with time, date and timer, plus 8 pages | **Current** |

Lessons: serious and technical, not playful; E's left bar and ruled look are the base; every chart and control must earn its place with real data or a real action.

---

## 14. Build context

- Frontend: Vite + React + TypeScript, plain CSS with variables. Backend: FastAPI + SQLite on localhost. Window helper: Hammerspoon (also gives per-window memory). Browser: a Chrome MV3 extension (tab discard = "sleep"). Token data from the K2 run log.
- Packaged first as a Hammerspoon webview plus login agents, then as Waypoint.app, a Swift window (M11); a menu bar app later.
- Canvas source: `proposed-designs/canvas/Terminal.dc.html` (theme wrappers `Terminal-Ice`, `Terminal-Arasaka`, `Terminal-Orbital`) and `T-*.dc.html` for the other pages. Box positions and sizes are saved per user (SQLite `nodes` table: x, y, w, h).

---

## 15. Prompt to paste into a design tool

> Design a desktop app screen (1440 × 980) called Waypoint: a personal hub that files Mac windows and Chrome tabs into boxes and shows to-dos, memory use and AI token use. Retro-futurist terminal style, serious, like a data sheet. A ruled grid whose lines are ASCII box characters (═ rules, ║ column dividers, section headers like "── 01 TO DO ───── ─"). Header: an ASCII block-letter "WAYPOINT" logo (█ with a ░ shadow), BUILD 0.1 / USER T. HSU, a page nav (MAP WORKSPACES INBOX CALENDAR PREP NOTES MODELS) with the current page inverted, and "CONTROL [+]" at the far right that opens a dropdown of icon toggles (bar chart = stats, coin = tokens, magnifier = search, pulse = status, list = log) and settings (theme, wordmark, timer, scanlines, glow). Left column (300 px): a big to-do list with an add field, a list of boxes, layer toggles and a memory chart. Center: a map canvas with rulers where solid boxes (Research, Classes, Internships, Prep, Projects) have a filled header strip with name, item count, rename and delete, each box in its own color (in Mono, steps of gray; in Orbital, Research red #ff3b2f, Internships green #54ff8a, Prep orange #ff6a1f, Classes cyan #39d6c8, Projects blue #5f7bff) on its header strip, border and connector line, item rows inside (urgent rows marked with ! and a red left bar), a resize handle ◢, and orthogonal lines from a central "TODAY" hub to each box (solid and glowing for boxes with open to-dos). Right column: Stats as a list with dotted leaders and big VT323 numbers, a tokens-per-day bar chart from block characters, and search. Footer: inverted TIME cell, DATE, and an inverted TIMER 25:00 cell. Fonts: IBM Plex Mono and VT323. Default theme Mono: background #0a0a0a, panels #121212, text #c8c8c8, titles and values #ffffff, labels #7c7c7c, rules #5a5a5a, white filled cells with black text, boxes in six grays, and no other color: white marks the Start button, urgent marks and the stat numbers. Alternative Orbital theme: background #05040a (violet-black), panels #0b0814, amber frame: text #f0b32a, titles and values #ffd060, dim #a07e28, rules #c08a1e, filled cells #f0b32a with dark text, lines #7a5a14. Every stat number uses one color: white in Mono, bright amber #ffd060 in Orbital. Accents only: green #47ffa9 for selection, the Today hub and the Start button; red #ff4747 for urgent rows, section numbers and the Sleep button; orange #ff6a1f for today's token column; cyan #39d6c8 roads; blue #5f7bff events. No gradients, no barcodes, no rounded corners.

---

## 16. Open questions

- Should groups on a board be draggable like boxes on the map?
- Should box positions sync across devices, or stay local to the Mac?
- Should the overview map also switch to the board when a category is selected with the keyboard (arrow keys + Enter)?
- Should the Switcher also open as an overlay on top of any page (it is drafted as its own page)?
