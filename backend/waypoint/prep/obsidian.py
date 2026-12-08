"""V7-P3a (DEC8): read the vault's problem notes, read only. Logs counts only, never text, titles or paths."""

from __future__ import annotations

import re
import sqlite3
from pathlib import Path

from waypoint.prep import store

LEETCODE = re.compile(r"\]\(https?://(?:www\.)?leetcode\.com/problems/([a-z0-9][a-z0-9-]*)", re.I)
NEETCODE = re.compile(r"\]\(https?://(?:www\.)?neetcode\.io/problems/([a-z0-9][a-z0-9-]*)", re.I)
CHECKBOX = re.compile(r"^\s*- \[([ xX])\]", re.M)
TITLE = re.compile(r"^# +(.+?)\s*$", re.M)
MAX_BYTES = 1_000_000
SKIP_FILES = {"00 start here.md", "welcome.md"}


def _frontmatter(text: str) -> tuple[dict[str, str], str]:
    """The simple `key: value` lines of a leading --- block, and the text after it."""
    lines = text.split("\n")
    if not lines or lines[0].strip() != "---":
        return {}, text
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            meta = {}
            for line in lines[1:i]:
                key, sep, value = line.partition(":")
                if sep and not line.startswith((" ", "\t", "-")):
                    meta[key.strip().lower()] = value.strip().strip("\"'")
            return meta, "\n".join(lines[i + 1 :]).lstrip("\n")
    return {}, text


def _parse(path: Path, rel: str) -> dict | None:
    """One note, or None when it has no LeetCode link."""
    text = path.read_text(encoding="utf-8")
    meta, body = _frontmatter(text)
    m = LEETCODE.search(body)
    if m is None:
        return None
    n = NEETCODE.search(body)
    t = TITLE.search(body)
    stem = path.stem
    title = t.group(1) if t else re.sub(r"^\d+\s+", "", stem)
    checks = (
        CHECKBOX.findall(body.rsplit("## Practice checklist", 1)[1])
        if "## Practice checklist" in body
        else []
    )
    number = meta.get("number", "")
    status = meta.get("status", "").lower()
    done = (
        status == "done"
        or stem.lower().endswith(" - done")
        or (len(checks) >= 4 and all(c.lower() == "x" for c in checks))
    )
    return {
        "slug": m.group(1).lower(),
        "neet_slug": n.group(1).lower() if n else None,
        "path": rel,
        "number": int(number) if number.isdigit() else None,
        "category": meta.get("category") or None,
        "title": title,
        "status": status,
        "body": body,
        "checklist": [c.lower() == "x" for c in checks],
        "done": done,
        "mtime_ms": int(path.stat().st_mtime * 1000),
    }


def read_vault(vault: Path, folder: str) -> tuple[list[dict], dict]:
    """The problem notes under <vault>/<folder>/<category>/, and counts (read, skipped, unreadable).
    A path that resolves outside the folder (a symlink) is never followed."""
    counts = {"read": 0, "skipped": 0, "unreadable": 0}
    try:
        root = (vault / folder).resolve()
    except (OSError, RuntimeError):
        return [], counts
    notes: dict[str, dict] = {}
    if not root.is_dir():
        return [], counts
    for path in sorted(root.rglob("*.md")):
        rel_parts = path.relative_to(root).parts
        if any(p.startswith(".") for p in rel_parts) or path.name.lower() in SKIP_FILES:
            continue
        try:
            real = path.resolve()
            if not real.is_relative_to(root) or not real.is_file() or real.stat().st_size > MAX_BYTES:
                counts["unreadable"] += 1
                continue
            note = _parse(path, path.relative_to(root).as_posix())
        except (OSError, RuntimeError, UnicodeDecodeError):
            counts["unreadable"] += 1
            continue
        counts["read"] += 1
        if note is None:
            counts["skipped"] += 1
            continue
        old = notes.get(note["slug"])
        if old is None or (note["done"] and not old["done"]):
            notes[note["slug"]] = note
    return list(notes.values()), counts


def import_notes(conn: sqlite3.Connection, notes: list[dict], now_ms: int) -> dict:
    """Keep each note for reading; a done note makes its problem done. Nothing is ever un-marked."""
    imported = done_from_vault = 0
    keep = [n["slug"] for n in notes]
    if keep:  # a read that found nothing (a folder emptied or not yet synced down) keeps what was there
        marks = ",".join("?" * len(keep))
        conn.execute(f"DELETE FROM prep_notes WHERE slug NOT IN ({marks})", keep)
    for n in notes:
        conn.execute(
            "INSERT INTO prep_notes (slug, path, number, category, title, done, body, neet_slug, mtime_ms)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET path = excluded.path,"
            " number = excluded.number, category = excluded.category, title = excluded.title,"
            " done = excluded.done, body = excluded.body, neet_slug = excluded.neet_slug,"
            " mtime_ms = excluded.mtime_ms",
            (
                n["slug"],
                n["path"],
                n["number"],
                n["category"],
                n["title"],
                int(n["done"]),
                n["body"],
                n["neet_slug"],
                n["mtime_ms"],
            ),
        )
        imported += 1
        if n["done"]:
            had = store.problem(conn, n["slug"])
            if had is None or not had["done"]:
                done_from_vault += 1
            store.ensure_problem(conn, n["slug"], title=None if had else n["title"])
            store.mark_done(conn, n["slug"], now_ms)
    conn.commit()
    return {"imported": imported, "done_from_vault": done_from_vault}
