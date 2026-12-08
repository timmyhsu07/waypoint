@AGENTS.md

## Orchestration (Claude Code)
The main session is the orchestrator: it plans, writes briefs, verifies and commits. Workers read and write code.

- Implementer: Codex via `.agents/bin/codex-task.sh T-###` when `codex` works on this Mac; otherwise the `implementer` subagent with the brief path. Reviewer: the `reviewer` subagent (fresh context, cross-model when Codex wrote the code). Finder: the `scout` subagent (haiku).
- Brief (`.agents/tasks/T-###.md`, under 40 lines): goal, files in scope, out of scope, context as path:line (never pasted code), acceptance commands, constraints, "return result JSON only".
- Loop: scout if location is unknown; plan tasks of 1 to 3 files with one acceptance check; test first when no test covers it; delegate; verify yourself (result JSON, acceptance command, `git diff --stat`, revert out-of-scope files); review; at most 2 fix rounds, then stop and report.
- Acceptance commands: `make test`, `make lint`, `make build` (or the narrower pytest -q / vitest target).
- Commits: one per item, AGENTS.md format, ID prefix from the batch prompt. The hook rejects AI attribution lines.
- Token rules: do edits under ~20 lines in one file yourself; never read a file over ~200 lines whole (Grep with ranges or scout); read logs with `tail -n 30` only on failure; fresh worker per task; parallel only for disjoint files (max 3; Codex in separate git worktrees).
- State: `.agents/PROGRESS.md` is the resume point. Read it first in every session.
- Never: send email, write to Gmail, change Google scopes, put secrets in briefs, use Codex `danger-full-access`.
