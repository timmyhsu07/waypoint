"""S5 spike: call `claude -p` on the Pro login from Python and get structured JSON plus usage.
Run: python3 spikes/s5_claude.py
Checks: exit code, structured_output present, usage and estimated cost reported, wall time."""
import json
import os
import subprocess
import tempfile
import time

SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "start": {"type": "string", "description": "ISO 8601 local datetime"},
        "end": {"type": "string", "description": "ISO 8601 local datetime"},
        "location": {"type": "string"},
    },
    "required": ["title", "start", "end"],
}
PROMPT = "Today is Thursday 2026-12-03, America/New_York. Parse this event: lab sync next Tuesday 3 to 4 in Hill 114"

if os.environ.get("ANTHROPIC_API_KEY"):
    print("WARNING: ANTHROPIC_API_KEY is set, so this bills the API instead of the Pro login. Unset it for this test.")

with tempfile.TemporaryDirectory() as empty:  # empty folder: no CLAUDE.md, AGENTS.md or .mcp.json picked up
    t0 = time.perf_counter()
    p = subprocess.run(
        ["claude", "-p", PROMPT,
         "--model", "haiku",
         "--system-prompt", "You convert event descriptions to JSON. Return only the JSON.",
         "--output-format", "json",
         "--json-schema", json.dumps(SCHEMA),
         "--permission-prompts", "none"],
        cwd=empty, capture_output=True, text=True, timeout=120,
    )
    wall = time.perf_counter() - t0

print("exit code:", p.returncode, f"| wall time {wall:.1f} s")
if p.stderr.strip():
    print("stderr:", p.stderr.strip()[:500])
try:
    out = json.loads(p.stdout)
except json.JSONDecodeError:
    print("stdout was not JSON:", p.stdout[:500])
    raise SystemExit(1)
print("structured_output:", json.dumps(out.get("structured_output"), indent=2))
print("is_error:", out.get("is_error"), "| est. cost USD:", out.get("total_cost_usd"))
print("usage:", json.dumps(out.get("usage"), indent=2)[:800])
