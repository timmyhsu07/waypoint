"""V7-P3a, P3b (DEC8): read the vault's problem notes; the only write is a note's `status:` line, set to done.
Logs counts only, never text, titles or paths."""

from __future__ import annotations

import hashlib
import os
import re
import sqlite3
import tempfile
from pathlib import Path

from waypoint.prep import store
from waypoint.prep.vault_settings import folder_in_vault, valid_vault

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


def _lines(text: str) -> list[str]:
    """Lines with their endings kept, split on \\n only."""
    return re.findall(r"[^\n]*\n|[^\n]+", text)


# Top-level only (as _frontmatter reads it): a nested `  status:` is some other key.
STATUS_KEY = re.compile(r"^status[ \t]*:", re.I)
# The value, then an optional trailing comment kept as it is, then the line ending.
STATUS_LINE = re.compile(r"^(status[ \t]*:[ \t]*)([^\r\n]*?)([ \t]+#[^\r\n]*)?(\r?\n)?$", re.I)


def _split_frontmatter(text: str) -> tuple[list[str], int] | None:
    """The lines, and the index of the closing --- line; None when there is no frontmatter."""
    lines = _lines(text)
    if not lines or lines[0].strip() != "---":
        return None
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            return lines, i
    return None


def _status_line(text: str) -> str | None:
    found = _split_frontmatter(text)
    if found is None:
        return None
    lines, end = found
    for line in lines[1:end]:
        if STATUS_KEY.match(line):
            return line.rstrip("\r\n")
    return None


def _parse(path: Path, rel: str) -> dict | None:
    """One note, or None when it has no LeetCode link."""
    raw = path.read_bytes()
    text = raw.decode("utf-8").replace("\r\n", "\n")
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
        "sha": hashlib.sha256(raw).hexdigest(),
        "status_line": _status_line(text),
        "has_frontmatter": _split_frontmatter(text) is not None,
    }


def read_vault(vault: Path, folder: str) -> tuple[list[dict], dict]:
    """The problem notes under <vault>/<folder>/<category>/, and counts (read, skipped, unreadable).
    A path that resolves outside the folder (a symlink) is never followed."""
    counts = {"read": 0, "skipped": 0, "unreadable": 0}
    try:
        root = (vault / folder).resolve()
    except (OSError, RuntimeError):
        return [], counts
    if not folder_in_vault(vault, folder):  # the folder must stay inside the vault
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


def plan_done(vault: Path, folder: str, notes: list[dict], done_slugs: set[str]) -> list[dict]:
    """The notes to change: done in Waypoint, own status not done. Changes nothing."""
    changes = []
    for n in notes:
        if n["slug"] in done_slugs and n["status"] != "done":
            changes.append({"path": n["path"], "before": n["status_line"], "after": "status: done"})
    return changes


def read_versions(notes: list[dict]) -> dict[str, str]:
    return {n["path"]: n["sha"] for n in notes}


def _with_status_done(raw: bytes) -> bytes | None:
    """The file's bytes with only the status value set to done; None when it has no frontmatter or more
    than one status line (which one counts is unclear, so it is left alone)."""
    found = _split_frontmatter(raw.decode("utf-8"))
    if found is None:
        return None
    lines, end = found
    at = [i for i in range(1, end) if STATUS_KEY.match(lines[i])]
    if len(at) > 1:
        return None
    if at:
        m = STATUS_LINE.match(lines[at[0]])
        if m is None:
            return None
        lines[at[0]] = f"{m.group(1)}done{m.group(3) or ''}{m.group(4) or ''}"
    else:
        prev = lines[end - 1] if end > 1 else lines[end]
        ending = prev[len(prev.rstrip("\r\n")) :] or "\n"
        lines.insert(end, f"status: done{ending}")
    return "".join(lines).encode("utf-8")


class _ChangedNow(Exception):
    pass


def write_done(
    vault: Path, folder: str, changes: list[dict], versions: dict[str, str], data_dir: Path | None = None
) -> dict:
    """Set `status: done` in each changed note. A note changed since it was read, or without frontmatter,
    is skipped. Everything else in the file keeps its bytes. Counts only."""
    out = {"written": 0, "skipped_changed": 0, "skipped_no_frontmatter": 0}
    if not valid_vault(vault, data_dir):  # nothing is written outside a real Obsidian vault
        out["skipped_changed"] = len(changes)
        return out
    try:
        top = vault.resolve()
        root = (vault / folder).resolve()
    except (OSError, RuntimeError):
        return out
    if root == top or not root.is_relative_to(top):  # the folder must be a folder inside the vault
        out["skipped_changed"] = len(changes)
        return out
    for c in changes:
        try:
            path = root / c["path"]
            real = path.resolve()
            if not real.is_relative_to(root) or not real.is_file():
                out["skipped_changed"] += 1
                continue
            raw = real.read_bytes()
            if hashlib.sha256(raw).hexdigest() != versions.get(c["path"]):
                out["skipped_changed"] += 1
                continue
            new = _with_status_done(raw)
            if new is None:
                out["skipped_no_frontmatter"] += 1
                continue
            fd, tmp = tempfile.mkstemp(dir=real.parent, prefix=".waypoint-", suffix=".tmp")
            try:
                with os.fdopen(fd, "wb") as f:
                    f.write(new)
                    f.flush()
                    os.fsync(f.fileno())  # on disk before it replaces the note
                os.chmod(tmp, real.stat().st_mode & 0o7777)
                if hashlib.sha256(real.read_bytes()).hexdigest() != versions.get(c["path"]):
                    raise _ChangedNow  # saved by Obsidian a moment ago: keep that save
                os.replace(tmp, real)
            except BaseException:
                Path(tmp).unlink(missing_ok=True)
                raise
            out["written"] += 1
        except (_ChangedNow, OSError, RuntimeError, UnicodeDecodeError):
            out["skipped_changed"] += 1
    return out
