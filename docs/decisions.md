# Decisions

Newest at the bottom. Each entry: date, decision, reason.

## 2026-12-02
- Build the app myself (own code, Google Calendar and Gmail APIs, SQLite, local scheduler) instead of a Claude artifact app. Reason: learning and full control.
- Working name `hsu-board` (renamed to Waypoint on 2026-12-03).
- Instruction file is AGENTS.md, not CLAUDE.md. Reason: Codex, Cursor, Copilot and Gemini CLI read it too, and Claude Code reads it when no CLAUDE.md exists.
- Deterministic work happens in code; the model is only for judgment or writing. Reason: tokens, speed and testability.
- Models: Haiku 5.5 by default, Sonnet 5.5 for reply drafts and chat, no Opus.
- LLM backend: `claude -p` on my Pro login by default; API key only if Pro limits get in the way. Reason: the API is prepaid, credits expire after a year, and normal usage is about $0.02/month, so most of any purchase would expire unused.
- Log every model call and scheduled job (K2), with a daily token cap. Reason: replace estimates with real numbers and catch runaway bugs.
- Email access is drafts only. The app never sends.
- Notes are markdown files, not a block editor.
- Added Workspaces (section L) as a core idea: saved groups of windows and tabs, reopened instantly, closed to free memory, with a "where I left off" note. Workspaces save pointers, not in-app state.
- Design direction "Grid City" (docs/design.md): home screen is a mind map drawn as an angular cyberpunk-style city map with 90-degree roads, navigated by driving between nodes. Retrofuturist HUD style using the Orbital HUD and Scarlet Market palettes and fonts. Reason: one visual system across my projects, and a stable spatial map is easier to navigate than a list.
- Design drafts moved closer to Scarlet Market (its top bar, mission-time bar, tagged panels, red accent, teal and amber signals). Three drafts on a design canvas: A city overview, B district close-up while driving, C console layout arriving at a workspace. Canvas: https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF
- Four colorways (Orbital, Arasaka, Tokyo monotone, Scarlet) switchable in the top bar, all driven by CSS variables. Table in docs/design.md.
- Saved the design drafts and colorways to proposed-designs/ (proposed-designs.md plus canvas source files).
- Gmail and Calendar plan (docs/plan-email-calendar.md): read and reply in the HUD with a one-click Original toggle to the existing Gmail tab; drafts sync both ways. Calendar stays the real Google Calendar tab; events added by voice, with on-device speech to text, a date parser first and Haiku only as fallback.

- Browser extension: Chrome-family only (answered 2026-12-02, 8:45 PM). Safari is out.
- Stack: the quickest stack, with the ability to keep exact pages without reloading or signing in again for some pages (answered 2026-12-02, 8:47 PM). Chosen: Scarlet Market's stack (FastAPI, SQLite, Vite React TypeScript) plus a Chrome MV3 extension; details in docs/stack.md. Exact pages handled by per-tab park mode (L10: Close, Sleep, Keep live) and scroll restore (L11); logins carry over through the Chrome profile's cookies.
- v1 grows to 19 features with L10.

- Districts become user-editable nodes (N1, N2): add RealTorch, keep Research and Internships separate, nest or promote nodes.
- Windows are organized, not replaced (N3-N6): Waypoint lists every Mac window, I file each into a node, and each window is On bar (left in its macOS Space), Stored (hidden, live), or Closed (pointer saved), with an optional Lock. macOS Spaces and the window bar keep working as they do now. Reason: no public API moves windows between Spaces, and I want my existing setup intact.
- Window helper: Hammerspoon with a localhost API. v1 grows to 23 with N1, N3, N4, N5.

- Tokyo colorway now uses the Tokyo editor syntax colors (lavender blocks, lime route, teal roads, amber alerts) instead of all-teal.

- Waypoint is its own hotkey switcher (N9): search, Enter focuses the window and macOS moves to its Space. Cmd-Tab and Mission Control stay. Window tracking is event-driven through Hammerspoon (N10).
- App shell (K7): Chrome app window + launchd backend + Hammerspoon hotkey for v1; Tauri .app later. Not Electron (memory).
- Optimizations (section O): local-first SQLite reads, rules before model with learning from corrections, batched calls, a zero-token template digest by default, eval sets for accuracy, performance budgets.

- Switcher borrows Raycast's model (section P, docs/raycast-notes.md): provider interface, action panel, push/pop navigation, frecency, fallback commands, script commands, aliases, menu bar readout, auto-store. P1 and P2 join v1.

- The switcher is built in-house, working like Raycast (hotkey, type, arrows, Enter drills in, Cmd-K actions, Esc back), in the Grid City look and colorways. Not a Raycast extension. Prototype: canvas board D.
- Development plan: docs/dev-plan.md, prototype done by Sunday Dec 6 night.

- Ready to build (2026-12-03): setup checklist, five spike scripts, session prompts per block, friction log. Spike hotkey Ctrl-Option-Space to avoid Raycast's Option-Space.

- Renamed the project from hsu-board to Waypoint (2026-12-03). Folder ~/Programming/waypoint, design canvas retitled "Waypoint Grid City drafts", brand mark in the drafts now reads Waypoint, CLI quick add is `wp add`, switcher alias `wp`.

- Private Mac app plan (docs/packaging.md): stage 1 launchd agent + Hammerspoon at login + Chrome-installed app; stage 2 Tauri Waypoint.app in /Applications as a menu bar app with a Python sidecar, signed with a free Apple Development certificate so permissions persist across rebuilds. No App Store, no paid developer account.

- Signing: free Apple Development certificate only; no paid developer program or notarization (2026-12-03). Packaging stage 1 lands Sunday evening; stage 2 (Tauri Waypoint.app) is next week's first item.

## Open questions
- v1 is 30 features (added N9, N10, K7, O1, O4, P1, P2). Consider moving C1, G2 and G1-G3 or H1 to after v1, and whether C5-C8 and B4-B6 join v1.
- Space mapping (N7): worth private-API risk later, or never?
- Send email from the HUD (needs gmail.send) or keep sending in Gmail only?
- Design: default layout (map or console), fixed vs moving districts, one map vs per-district maps, default colorway.
