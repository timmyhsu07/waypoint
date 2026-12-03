"""S5b: compare the S5 call with a lean one that skips plugins, skills, hooks, tools and MCP servers.
Run: python3 spikes/s5b_lean.py   Prints wall time, input/cache tokens and the parsed output for each."""
import json
import os
import subprocess
import tempfile
import time

SCHEMA = {"type": "object", "properties": {"title": {"type": "string"}, "start": {"type": "string"},
          "end": {"type": "string"}, "location": {"type": "string"}}, "required": ["title", "start", "end"]}
PROMPT = "Today is Thursday 2026-12-03, America/New_York. Parse this event: lab sync next Tuesday 3 to 4 in Hill 114"
BASE = ["claude", "-p", PROMPT, "--model", "haiku",
        "--system-prompt", "You convert event descriptions to JSON. Return only the JSON.",
        "--output-format", "json", "--json-schema", json.dumps(SCHEMA), "--permission-prompts", "none"]
LEAN = ["--safe-mode", "--tools", "", "--strict-mcp-config", "--no-session-persistence"]

assert not os.environ.get("ANTHROPIC_API_KEY"), "unset ANTHROPIC_API_KEY: it would bill the API instead of Pro"
for name, extra in (("S5 as written", []), ("lean", LEAN)):
    with tempfile.TemporaryDirectory() as empty:
        t0 = time.perf_counter()
        p = subprocess.run(BASE + extra, cwd=empty, capture_output=True, text=True, timeout=180)
        wall = time.perf_counter() - t0
    try:
        out = json.loads(p.stdout)
    except json.JSONDecodeError:
        print(f"{name}: exit {p.returncode}, not JSON: {p.stdout[:200]} {p.stderr[:300]}")
        continue
    u = out.get("usage", {})
    models = ",".join((out.get("modelUsage") or {}).keys())
    print(f"{name}: exit {p.returncode}, {wall:.1f} s, model {models}, in {u.get('input_tokens')}, "
          f"cache write {u.get('cache_creation_input_tokens')}, cache read {u.get('cache_read_input_tokens')}, "
          f"out {u.get('output_tokens')}, est ${out.get('total_cost_usd')}, is_error {out.get('is_error')}")
    print(f"   structured_output: {json.dumps(out.get('structured_output'))}")
