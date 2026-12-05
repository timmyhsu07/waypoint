# Spikes (Thu Dec 3 evening)

Throwaway tests of the riskiest pieces. Run each, fill in the result, and change the plan if one fails. Do the setup in docs/setup.md first.

| ID | Question | How to run | Pass if | Result | Notes |
|---|---|---|---|---|---|
| S1 | Can Hammerspoon list windows on all Spaces and focus one on another Space? | `spikes/s1_windows.lua`, then `s1list()` and `s1focus("tide")` in the Hammerspoon Console; follow-ups `s1b_survey.lua`, `s1c_collect.lua` | Windows on other Spaces are listed (by either method) and focus moves to their Space | Partial pass (Dec 3) | Listing: the Accessibility API only sees the current Space (3 of ~30 windows); `hs.spaces` gives ids per Space but no names; an all-Spaces `hs.window.filter` does not learn other Spaces by visiting them (s1b). Visiting each Space and asking each app for its windows does (s1c: 7.9 s for 7 Spaces, ~20 ms per scan). Focus: a stored `hs.window` on another Space focuses in 11-14 ms and macOS switches to its Space (Spotify, Chrome). `hs.spaces.gotoSpace` works on macOS 26. 6 of my 7 Spaces are full-screen apps; Space 3 is the only desktop. |
| S2 | Can a hotkey show and hide a Chrome app window fast? | `spikes/s2_hotkey.lua` with `python3 -m http.server 5173` in `spikes/s2`; Space tests `s2b_spaces.lua`, `s2c_redo.lua` | Shown under ~100 ms after the first launch, input focused, on the Space I'm on | Chrome app window: fail. Hammerspoon webview: pass (Dec 3) | The Chrome `--app` window lives on the one desktop Space; opening it from a full-screen app pulls you to the desktop (also on first launch). An `hs.webview` (borderless, `canJoinAllSpaces` + `fullScreenAuxiliary`, modal-panel level, text entry on) shows over a full-screen app on the current Space in 2-4 ms, hides in 3 ms, takes focus with `bringToFront(true)`, and typed keys reach its input. |
| S3 | Can localhost tell Chrome to focus a tab? | `uv run --with websockets spikes/s3_server.py` + load `spikes/s3_extension` unpacked | Typing a match focuses the right tab and window | Pass (Dec 4, M4) | Tested with the real extension (`extension/`) instead of the spike. Typing part of a background tab's title and pressing Enter focused it in 474 ms when its window was full screen (from a full-screen VS Code) and in 460 ms on the desktop, each including the Space switch. The extension makes the tab active and its window focused; Hammerspoon then activates Chrome, which is what crosses Spaces. Close and Copy link worked too. The service worker reconnected within 5 s of an extension reload and before the first poll after a backend restart; the 30 s alarm stays. |
| S4 | Does Google sign-in work and read events and mail? | `uv run --with google-api-python-client --with google-auth-oauthlib spikes/s4_google.py` | Events and 10 subjects print; second run needs no browser | Blocked (Dec 3) | Google Cloud enforces 2-Step Verification since 2026-01-29 and asks for its Terms of Service on first use; timmyhsu07 has neither yet, so the console stops at `enable-mfa`. Cookie import into gstack browse worked. |
| S5 | Does `claude -p` on the Pro login return structured JSON from Python? | `python3 spikes/s5_claude.py`; lean comparison `python3 spikes/s5b_lean.py` | Exit 0, `structured_output` filled, usage printed | Pass (Dec 3) | Haiku 5.5, correct event JSON. As written it loads ~40K tokens of plugins, skills and tools per call (9.0 s, est. $0.0086). With `--safe-mode --tools "" --strict-mcp-config --no-session-persistence`: ~1.5K tokens, 6.3 s, est. $0.0007, same output. |

## What the results changed (Dec 3)
- K7 phase 1 shell: the UI runs in a Hammerspoon webview that joins every Space, not a Chrome app window (S2). Same React app, served by the backend.
- Window inventory (N3): a sweep through every Space when Hammerspoon starts, a rescan of the current Space on every Space change, and window events; Chrome windows and tabs also come from the extension (S1).
- K6 Pro backend uses the lean flags from S5b.
- Google (K1) waits on 2-Step Verification and the Cloud terms for timmyhsu07 (S4).

## What a failure changes
- S1 fails for other Spaces: windows only become known once their Space has been visited since Hammerspoon started. Workaround: on first run, ask me to visit each Space once (N8 import does this); keep window ids in SQLite.
- S1 focus doesn't switch Spaces: activate the app first (`app:activate()`), then the window; check System Settings > Desktop & Dock > "When switching to an application, switch to a Space with open windows".
- S2 too slow: keep the window open and move it off-screen instead of minimizing; or go straight to Tauri (K7 phase 2).
- S3 service worker sleeps too long: switch to Native Messaging, or keep the alarm at 30 s.
- S4 consent screen blocks: app in Testing mode with my account as a test user.
- S5 overhead too high or flaky: use the API-key backend for that call (K6 fallback).
