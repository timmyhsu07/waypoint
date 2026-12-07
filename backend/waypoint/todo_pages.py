"""I4: each box's to dos are written into its Notes page, boxes/<Box>.md.

Waypoint owns only the lines between START and END: open to dos by due date (none last), then those done in
the last 7 days. Everything else on the page is mine and stays. A write names the page's current version, so
an edit open in the Notes page gets "changed outside" instead of being overwritten. Box names, titles and page
text are personal: a failure logs only its kind.
"""

import logging
import re
import sqlite3
import time
from datetime import date

from waypoint.notes import Exists, Notes

log = logging.getLogger(__name__)

START = "<!-- waypoint:todos -->"
END = "<!-- /waypoint:todos -->"
INTRO = "Waypoint keeps this box's to dos between the two markers below; write anywhere else."
RECENT_MS = 7 * 86_400_000
UNSORTED = "Unsorted"
# A page name is at most 60 characters (notes.NAME), so the box's part leaves room for ".md".
MAX_NAME = 57
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def page_path(name: str | None) -> str:
    """boxes/<name>.md, with anything but letters, digits, space, _ . - turned into -."""
    if name is None:
        return f"boxes/{UNSORTED}.md"
    safe = re.sub(r"[^A-Za-z0-9 _.-]", "-", name)[:MAX_NAME]
    safe = re.sub(r"^[ _.-]+|[ _.]+$", "", safe)
    return f"boxes/{safe or 'box'}.md"


def due_text(due: str) -> str:
    """Due Fri 12.11, as the UI's dueText."""
    d = date.fromisoformat(due)
    return f"Due {DAYS[d.weekday()]} {d.month:02d}.{d.day:02d}"


def _line(t: dict) -> str:
    box = "[x]" if t["status"] == "done" else "[ ]"
    due = f" -> {due_text(t['due'])}" if t.get("due") else ""
    return f"- {box} {t['title']}{due}"


def block(tasks: list[dict], now_ms: int | None = None) -> str:
    now = int(time.time() * 1000) if now_ms is None else now_ms
    opened = [t for t in tasks if t["status"] == "open"]
    opened.sort(key=lambda t: (t.get("due") is None, t.get("due") or ""))
    done = [t for t in tasks if t["status"] == "done" and (t.get("done_ms") or 0) >= now - RECENT_MS]
    done.sort(key=lambda t: -(t.get("done_ms") or 0))
    return "\n".join([START, *(_line(t) for t in opened + done), END])


def merge(text: str, title: str, new_block: str) -> str:
    """The page with its list replaced. A new page gets a title; one without markers, the list at its end."""
    start, end = text.find(START), text.find(END)
    if start != -1 and end > start:
        return text[:start] + new_block + text[end + len(END) :]
    if text.strip() == "":
        return f"# {title}\n\n{INTRO}\n\n{new_block}\n"
    return text.rstrip("\n") + f"\n\n{new_block}\n"


def _box(conn: sqlite3.Connection, node_id: int | None) -> tuple[str | None, list[dict]]:
    cols = "title, status, due, done_ms"
    if node_id is None:
        rows = conn.execute(f"SELECT {cols} FROM tasks WHERE node_id IS NULL ORDER BY id")
        return None, [dict(r) for r in rows]
    row = conn.execute("SELECT name FROM nodes WHERE id = ?", (node_id,)).fetchone()
    if row is None:
        raise KeyError(node_id)
    rows = conn.execute(f"SELECT {cols} FROM tasks WHERE node_id = ? ORDER BY id", (node_id,))
    return row[0], [dict(r) for r in rows]


def sync_box(conn: sqlite3.Connection, notes: Notes, node_id: int | None) -> bool:
    """Writes one box's list (no box: Unsorted). True when the page changed."""
    name, tasks = _box(conn, node_id)
    path = page_path(name)
    try:
        page = notes.read(path)
    except FileNotFoundError:
        if name is None and not tasks:
            return False  # no Unsorted page until something is unsorted
        page = None
    text = page["text"] if page else ""
    new = merge(text, name or UNSORTED, block(tasks))
    if new == text:
        return False
    if page is None:
        try:
            notes.create(path, new)
        except Exists:
            return sync_box(conn, notes, node_id)
    else:
        notes.write(path, new, page["version"])
    return True


def sync_all(conn: sqlite3.Connection, notes: Notes) -> int:
    """Every box's page and Unsorted's; returns how many changed."""
    ids: list[int | None] = [r[0] for r in conn.execute("SELECT id FROM nodes ORDER BY id")]
    return sum(_safely(sync_box, conn, notes, i) or 0 for i in [*ids, None])


def move(notes: Notes, old: str, new: str) -> None:
    """A renamed box's page follows it, title and all, unless a page by the new name exists."""
    src, dst = page_path(old), page_path(new)
    if src == dst:
        return
    try:
        text = notes.read(src)["text"]
    except FileNotFoundError:
        return
    if text.startswith(f"# {old}\n"):
        text = f"# {new}\n" + text[len(f"# {old}\n") :]
    try:
        notes.create(dst, text)
    except Exists:
        return
    notes.delete(src)


def _safely(fn, *args):
    try:
        return fn(*args)
    except Exception as e:  # a page that can't be written never fails the change that caused it
        log.warning("box page not written: %s", type(e).__name__)
        return None


def changed(conn: sqlite3.Connection, notes: Notes, *node_ids: int | None) -> None:
    """After a to do or box changed: rewrite the pages of the boxes it touched."""
    for node_id in dict.fromkeys(node_ids):
        _safely(sync_box, conn, notes, node_id)


def renamed(conn: sqlite3.Connection, notes: Notes, node_id: int, old: str, new: str) -> None:
    _safely(move, notes, old, new)
    changed(conn, notes, node_id)
