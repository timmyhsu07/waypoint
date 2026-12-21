#!/bin/bash
# Shows Codex at work, readable: follows the newest .agents/out/T-*.jsonl that codex-task.sh writes
# (commands it runs, files it edits, its messages, errors, tokens) and switches when a new run starts.
# In VS Code: .agents/bin/codex-view.sh --vscode writes plain lines to .agents/out/codex-live.log and opens
# that file in VS Code, which reloads it as Codex works. --window opens a Terminal window instead.
cd "$(dirname "$0")/../.." || exit 1
if [ "$1" = "--vscode" ]; then
  pkill -f "codex-view.sh --file" 2>/dev/null
  : > .agents/out/codex-live.log
  nohup "$0" --file >/dev/null 2>&1 &
  "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" -r .agents/out/codex-live.log
  exit 0
fi
if [ "$1" = "--file" ]; then
  export CODEX_VIEW_PLAIN=1
  exec > .agents/out/codex-live.log
fi
if [ "$1" = "--window" ]; then
  osascript -e "tell application \"Terminal\" to do script \"cd '$PWD' && .agents/bin/codex-view.sh\"" \
    -e 'tell application "Terminal" to activate' >/dev/null
  exit 0
fi
exec python3 -u - <<'PY'
import glob, json, os, sys, time
B, D, R, G, Y, C, X = "\033[1m", "\033[2m", "\033[31m", "\033[32m", "\033[33m", "\033[36m", "\033[0m"
if os.environ.get("CODEX_VIEW_PLAIN"):
    B = D = R = G = Y = C = X = ""
def newest():
    fs = glob.glob(".agents/out/T-*.jsonl")
    return max(fs, key=os.path.getmtime) if fs else None
def show(d):
    t, it = d.get("type"), d.get("item") or {}
    k = it.get("type")
    if t == "thread.started": print(f"{B}-- Codex started{X}")
    elif t == "item.started" and k == "command_execution":
        cmd = it.get("command", "")
        for p in ('/bin/bash -lc "', "/bin/bash -lc '"):
            if cmd.startswith(p): cmd = cmd[len(p):-1]
        print(f"{C}$ {cmd[:160]}{X}")
    elif t == "item.completed" and k == "command_execution":
        code = it.get("exit_code")
        if code not in (0, None): print(f"{R}  exit {code}{X}")
    elif t == "item.completed" and k == "file_change":
        for ch in it.get("changes", []): print(f"{G}  {ch.get('kind', 'edit')}: {ch.get('path', '')}{X}")
    elif t == "item.completed" and k == "agent_message": print(f"{Y}Codex: {it.get('text', '')[:400]}{X}")
    elif t == "item.completed" and k == "error": print(f"{D}note: {it.get('message', '')[:200]}{X}")
    elif t in ("error", "turn.failed"):
        msg = d.get("message") or (d.get("error") or {}).get("message", "")
        print(f"{R}{B}error: {msg[:300]}{X}")
    elif t == "turn.completed":
        u = d.get("usage") or {}
        print(f"{B}-- done: {u.get('input_tokens', 0):,} in, {u.get('output_tokens', 0):,} out{X}")
cur, pos = None, 0
print(f"{D}Waiting for Codex (runs only after Tim's OK). Ctrl-C closes this.{X}")
start = time.time()
while True:
    f = newest()
    if f and f != cur and os.path.getmtime(f) >= start - 5:
        cur, pos = f, 0
        print(f"\n{B}== {os.path.basename(f)[:-6]}  {time.strftime('%H:%M:%S')}{X}")
    if cur:
        with open(cur) as fh:
            fh.seek(pos)
            for line in fh:
                if not line.endswith("\n"): break
                pos += len(line.encode())
                try: show(json.loads(line))
                except ValueError: pass
    time.sleep(0.5)
PY
