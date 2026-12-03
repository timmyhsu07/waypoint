# Spikes (Thu Dec 3 evening)

Throwaway tests of the riskiest pieces. Run each, fill in the result, and change the plan if one fails. Do the setup in docs/setup.md first.

| ID | Question | How to run | Pass if | Result | Notes |
|---|---|---|---|---|---|
| S1 | Can Hammerspoon list windows on all Spaces and focus one on another Space? | `spikes/s1_windows.lua`, then `s1list()` and `s1focus("tide")` in the Hammerspoon Console | Windows on other Spaces are listed (by either method) and focus moves to their Space | | |
| S2 | Can a hotkey show and hide a Chrome app window fast? | `spikes/s2_hotkey.lua` with `python3 -m http.server 5173` in `spikes/s2` | Shown under ~100 ms after the first launch, input focused | | |
| S3 | Can localhost tell Chrome to focus a tab? | `uv run --with websockets spikes/s3_server.py` + load `spikes/s3_extension` unpacked | Typing a match focuses the right tab and window | | |
| S4 | Does Google sign-in work and read events and mail? | `uv run --with google-api-python-client --with google-auth-oauthlib spikes/s4_google.py` | Events and 10 subjects print; second run needs no browser | | |
| S5 | Does `claude -p` on the Pro login return structured JSON from Python? | `python3 spikes/s5_claude.py` | Exit 0, `structured_output` filled, usage printed | | |

## What a failure changes
- S1 fails for other Spaces: windows only become known once their Space has been visited since Hammerspoon started. Workaround: on first run, ask me to visit each Space once (N8 import does this); keep window ids in SQLite.
- S1 focus doesn't switch Spaces: activate the app first (`app:activate()`), then the window; check System Settings > Desktop & Dock > "When switching to an application, switch to a Space with open windows".
- S2 too slow: keep the window open and move it off-screen instead of minimizing; or go straight to Tauri (K7 phase 2).
- S3 service worker sleeps too long: switch to Native Messaging, or keep the alarm at 30 s.
- S4 consent screen blocks: app in Testing mode with my account as a test user.
- S5 overhead too high or flaky: use the API-key backend for that call (K6 fallback).
