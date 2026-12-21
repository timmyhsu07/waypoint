#!/usr/bin/env bash
# Run one brief through Codex. Usage: .agents/bin/codex-task.sh T-001 [write|review]
# Prints only the result JSON and the final usage line; progress goes to .agents/out/<id>.log.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
id="$1"; mode="${2:-write}"
sb=workspace-write; [ "$mode" = review ] && sb=read-only
brief=".agents/tasks/$id.md"
[ -f "$brief" ] || { echo "no brief: $brief" >&2; exit 1; }
codex exec --ephemeral --sandbox "$sb" --json ${CODEX_MODEL:+-m "$CODEX_MODEL"} \
  --output-schema .agents/schema/result.json \
  -o ".agents/out/$id.json" \
  "$(cat "$brief")" \
  > ".agents/out/$id.jsonl" 2> ".agents/out/$id.log"
cat ".agents/out/$id.json"
echo
usage=$(grep '"turn.completed"' ".agents/out/$id.jsonl" | tail -1 || true)
echo "$usage"
echo "$(date '+%F %T') $id codex $mode $usage" >> .agents/out/usage.log
