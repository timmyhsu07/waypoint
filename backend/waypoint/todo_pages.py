"""I4, V7-N2: each workspace's to dos are written into its Notes page, workspaces/<slug>.md.

Waypoint owns only the lines between START and END: open to dos by due date (none last), then those done in
the last 7 days. Everything else on the page is mine and stays. A write names the page's current version, so
an edit open in the Notes page gets "changed outside" instead of being overwritten.
Workspace names, titles and page text are personal: a failure logs only its kind.
"""

import logging
import re
import sqlite3
import time
from datetime import date

from waypoint.notes import BadPath, Exists, Notes, NotesGit, Stale

log = logging.getLogger(__name__)

START = "<!-- waypoint:todos -->"
END = "<!-- /waypoint:todos -->"
INTRO = "Waypoint keeps this workspace's to dos between the two markers below; write anywhere else."
RECENT_MS = 7 * 86_400_000
UNSORTED = "Unsorted"
# A page name is at most 60 characters (notes.NAME), so the slug leaves room for ".md".
MAX_NAME = 57
OLD_DIR = "boxes"
OLD_NAMES = {"Classes": "Academic"}  # migration 17 renamed the Classes box
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def slug(name: str) -> str:
    """As frontend/src/notes/workspace.ts: lowercase, runs of anything but a-z and 0-9 become -."""
    out = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return out[:MAX_NAME].strip("-") or "workspace"


def page_path(name: str | None) -> str:
    """workspaces/<slug>.md (no workspace: workspaces/unsorted.md)."""
    return f"workspaces/{slug(UNSORTED if name is None else name)}.md"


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
    """Writes one workspace's list (none: Unsorted). True when the page changed."""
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
    """Every workspace's page and Unsorted's; returns how many changed."""
    ids: list[int | None] = [r[0] for r in conn.execute("SELECT id FROM nodes ORDER BY id")]
    return sum(_safely(sync_box, conn, notes, i) or 0 for i in [*ids, None])


def move(notes: Notes, old: str, new: str) -> None:
    """A renamed workspace's page follows it, title and all, unless a page by the new name exists."""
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


_WIKI_OLD = re.compile(r"\[\[boxes/([^\]\n/]{1,120}?)(\.md)?\]\]")
_NOTE_OLD = re.compile(r"note:boxes/([^/\]\n]{1,120}?)\.md")


def _new_page(old_stem: str) -> str:
    return page_path(OLD_NAMES.get(old_stem, old_stem))


def migrate_boxes(notes: Notes, git: NotesGit | None = None) -> int:
    """Once: boxes/<X>.md moves to its workspace page, links follow; a taken target is left alone.

    Returns how many pages moved. Logs counts only.
    """
    old = [
        p["path"] for p in notes.list() if p["path"].startswith(f"{OLD_DIR}/") and p["path"].count("/") == 1
    ]
    moved = kept = 0
    gone: set[str] = set()  # stems of the pages that moved: only links to these change
    for path in old:
        stem = path[len(OLD_DIR) + 1 : -3]
        dst = _new_page(stem)
        if (notes.root / dst).exists():
            kept += 1
            continue
        try:
            notes._file(dst)
            (notes.root / dst).parent.mkdir(parents=True, exist_ok=True)
            if not (git and git.mv(path, dst)):
                (notes.root / path).replace(notes.root / dst)
            moved += 1
            gone.add(stem)
        except (OSError, BadPath):
            kept += 1

    def wiki(m: re.Match) -> str:
        return f"[[{_new_page(m[1])[:-3]}{m[2] or ''}]]" if m[1] in gone else m[0]

    def note(m: re.Match) -> str:
        return f"note:{_new_page(m[1])}" if m[1] in gone else m[0]

    relinked = 0
    for page in notes.list() if gone else []:
        try:
            # A page that isn't clean UTF-8 is left as it is.
            (notes.root / page["path"]).read_bytes().decode("utf-8")
            cur = notes.read(page["path"])
            text = _NOTE_OLD.sub(note, _WIKI_OLD.sub(wiki, cur["text"]))
            if text != cur["text"]:
                notes.write(page["path"], text, cur["version"])
                relinked += 1
        except (OSError, BadPath, Stale, ValueError):  # UnicodeDecodeError is a ValueError
            continue
    try:
        (notes.root / OLD_DIR).rmdir()  # only when empty
    except OSError:
        pass
    if moved or relinked:
        log.info("box pages to workspaces: %d moved, %d left, %d pages relinked", moved, kept, relinked)
    return moved


def _safely(fn, *args):
    try:
        return fn(*args)
    except Exception as e:  # a page that can't be written never fails the change that caused it
        log.warning("workspace page not written: %s", type(e).__name__)
        return None


def changed(conn: sqlite3.Connection, notes: Notes, *node_ids: int | None) -> None:
    """After a to do or workspace changed: rewrite the pages of the workspaces it touched."""
    for node_id in dict.fromkeys(node_ids):
        _safely(sync_box, conn, notes, node_id)


def renamed(conn: sqlite3.Connection, notes: Notes, node_id: int, old: str, new: str) -> None:
    _safely(move, notes, old, new)
    changed(conn, notes, node_id)
