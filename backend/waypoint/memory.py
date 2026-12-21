"""G1 memory per window: RSS of an app's process tree, from one `ps` call cached for 30 s."""

import logging
import subprocess
import time
from collections import Counter

log = logging.getLogger("waypoint.memory")

CACHE_S = 30.0
WARN_EVERY_S = 300.0
_cache: tuple[float, dict[int, tuple[int, int]]] | None = None
_last_warn: float | None = None


def _run_ps() -> str:
    out = subprocess.run(
        ["ps", "-axo", "pid=,ppid=,rss="], capture_output=True, text=True, timeout=2, check=True
    )
    return out.stdout


def parse_ps(text: str) -> dict[int, tuple[int, int]]:
    """pid -> (ppid, rss in KB)."""
    table: dict[int, tuple[int, int]] = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) != 3:
            continue
        try:
            pid, ppid, rss = (int(p) for p in parts)
        except ValueError:
            continue
        table[pid] = (ppid, rss)
    return table


def _warn() -> None:
    global _last_warn
    now = time.monotonic()
    if _last_warn is None or now - _last_warn >= WARN_EVERY_S:
        _last_warn = now
        log.warning("ps failed; window memory unavailable")


def rss_by_pid() -> dict[int, tuple[int, int]] | None:
    """The process table (pid -> (ppid, rss KB)), cached 30 s; None when ps fails."""
    global _cache
    now = time.monotonic()
    if _cache is not None and now - _cache[0] < CACHE_S:
        return _cache[1]
    try:
        table = parse_ps(_run_ps())
    except (OSError, subprocess.SubprocessError):
        _warn()
        return None
    _cache = (now, table)
    return table


def tree_mb(table: dict[int, tuple[int, int]], pid: int) -> int:
    """MB of RSS held by pid and all its descendants."""
    children: dict[int, list[int]] = {}
    for p, (ppid, _) in table.items():
        children.setdefault(ppid, []).append(p)
    seen: set[int] = set()
    stack = [pid]
    total = 0
    while stack:
        p = stack.pop()
        if p in seen:
            continue
        seen.add(p)
        if p in table:
            total += table[p][1]
        stack.extend(children.get(p, []))
    return round(total / 1024)


def add_mem_mb(rows: list[dict], pids: dict[int, int | None]) -> None:
    """Set mem_mb on each row (pids: row id -> pid): the tree's MB split among open windows of one pid."""
    open_pids = [pids.get(r["id"]) for r in rows if r["mode"] != "closed"]
    shared = Counter(p for p in open_pids if p)
    table = rss_by_pid() if shared else None
    for r in rows:
        pid = pids.get(r["id"])
        if table is None or r["mode"] == "closed" or not pid:
            r["mem_mb"] = None
        else:
            r["mem_mb"] = round(tree_mb(table, pid) / shared[pid])
