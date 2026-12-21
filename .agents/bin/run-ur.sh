#!/usr/bin/env bash
# Runs T-045..T-048 (map docs/ui-requirements.md in each gallery design) through Codex, one at a time.
# 2026-12-20: block-grid and abstract-light were retired (T-049 cancelled; T-046 now maps contour).
# Each passing task is committed; a failing one is stashed and logged. Then the coverage test is turned on.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
export PATH="$HOME/.local/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
export CODEX_MODEL="${CODEX_MODEL:-gpt-5.6-sol}"
log=.agents/out/ur-run.log
check() { (cd frontend && npx tsc -b && npx vitest run src/gallery && npx oxlint) >/dev/null 2>&1; }
i=45
for v in topographic contour abstract-dark code-editor; do
  id="T-0$i"; i=$((i + 1))
  echo "$(date '+%F %T') $id $v start" >> "$log"
  .agents/bin/codex-task.sh "$id" > ".agents/out/$id.result" 2>&1
  if [ -f "frontend/src/gallery/variants/$v/coverage.ts" ] && check; then
    n=$(grep -c "'UR-" "frontend/src/gallery/variants/$v/coverage.ts")
    git add "frontend/src/gallery/variants/$v" ".agents/tasks/$id.md"
    printf '%s\n' "UR-$v: the $v design maps every UI requirement" "" \
      "Codex ($CODEX_MODEL, brief $id) added the requirements the $v" \
      "gallery design lacked, on the shared sample state, and wrote its" \
      "coverage.ts ($n ids mapped, docs/ui-requirements.md)." \
      "Tested: tsc -b, vitest run src/gallery and oxlint passed." | git commit -q -F - \
      && echo "$(date '+%F %T') $id $v committed $(git rev-parse --short HEAD)" >> "$log"
  else
    git stash push -q -u -m "$id $v failed" -- "frontend/src/gallery/variants/$v" 2>/dev/null
    echo "$(date '+%F %T') $id $v FAILED: stashed ($id.result has Codex's JSON)" >> "$log"
  fi
done
if [ "$(ls frontend/src/gallery/variants/*/coverage.ts 2>/dev/null | wc -l)" -eq 4 ]; then
  sed -i '' "/^\/\/ Skipped until T-045/d; s/^test.skip('every gallery variant has a coverage map'/test('every gallery variant has a coverage map'/" frontend/src/gallery/requirements.test.ts
  if make test >/dev/null 2>&1; then
    git add frontend/src/gallery/requirements.test.ts
    printf '%s\n' "UR-2: every gallery design must map the UI requirements" "" \
      "All four variants have a coverage.ts, so the test that each one maps" \
      "every id in docs/ui-requirements.md is on again (was skipped)." \
      "Tested: make test passed." | git commit -q -F - && echo "$(date '+%F %T') coverage test on" >> "$log"
  else
    git checkout -- frontend/src/gallery/requirements.test.ts; echo "$(date '+%F %T') make test failed with the test on; left skipped" >> "$log"
  fi
fi
echo "$(date '+%F %T') done" >> "$log"
