#!/usr/bin/env bash
# Run one brief through Codex. Usage: .agents/bin/codex-task.sh T-001 [write|review]
# Prints only the result JSON and the final usage line; progress goes to .agents/out/<id>.log.
# The session is saved (no --ephemeral) and opens in VS Code's Codex panel as it starts
# (vscode://openai.chatgpt/local/<thread id>); CODEX_PANEL=0 skips that.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
id="$1"; mode="${2:-write}"
sb=workspace-write; [ "$mode" = review ] && sb=read-only
brief=".agents/tasks/$id.md"
[ -f "$brief" ] || { echo "no brief: $brief" >&2; exit 1; }
: > ".agents/out/$id.jsonl"
if [ "${CODEX_PANEL:-1}" = 1 ]; then
  ( for _ in $(seq 60); do
      tid=$(grep -m1 -o '"thread_id":"[0-9a-f-]*"' ".agents/out/$id.jsonl" 2>/dev/null | cut -d'"' -f4 || true)
      [ -n "$tid" ] && { open "vscode://openai.chatgpt/local/$tid"; break; }
      sleep 1
    done ) &
fi
codex exec --sandbox "$sb" --json ${CODEX_MODEL:+-m "$CODEX_MODEL"} \
  --output-schema .agents/schema/result.json \
  -o ".agents/out/$id.json" \
  "$(cat "$brief")" \
  > ".agents/out/$id.jsonl" 2> ".agents/out/$id.log"
cat ".agents/out/$id.json"
echo
usage=$(grep '"turn.completed"' ".agents/out/$id.jsonl" | tail -1 || true)
echo "$usage"
echo "$(date '+%F %T') $id codex $mode $usage" >> .agents/out/usage.log
