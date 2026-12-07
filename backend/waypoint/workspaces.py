"""L1-L4, L10: each box (a `nodes` row) is a workspace.

A workspace keeps pointers, not in-app state: the box's filed windows (each with its own pointer, N5), the
tabs saved from its Chrome window, and a one-line "where I left off" note. Plain code, zero tokens. Tab titles
and URLs stay in SQLite: never in a log or an error message.
"""

import sqlite3
import time
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, field_validator

from waypoint import windows
from waypoint.deps import Conn
from waypoint.tabs import NOT_CONNECTED, TabHub

ParkMode = Literal["close", "sleep", "live"]
State = Literal["LIVE", "MIXED", "ASLEEP", "EMPTY"]
WAYPOINT_APPS = ("Hammerspoon", "Waypoint")
WAYPOINT_BUNDLES = ("org.hammerspoon.Hammerspoon", "com.timhsu.waypoint.app")
WEB = ("http://", "https://")
NO_WINDOW = "No Chrome window"
NO_PAGES = "No web pages in that window"
OPEN_TIMEOUT_S = 10.0
MAX_NOTE = 200


def is_web(url: str) -> bool:
    """Only web pages are saved or opened: never chrome://, file://, javascript: or data:."""
    return url.lower().startswith(WEB)


def state_of(open_windows: int, closed_windows: int, tabs: int, window_open: bool) -> State:
    """EMPTY: nothing filed, no tabs. ASLEEP: nothing open. LIVE: something open and nothing closed or parked
    (saved tabs whose window isn't open count as parked). MIXED otherwise."""
    if not (open_windows or closed_windows or tabs):
        return "EMPTY"
    if not open_windows and not window_open:
        return "ASLEEP"
    if not closed_windows and (not tabs or window_open):
        return "LIVE"
    return "MIXED"


_LIST = """
SELECT n.id, n.name, n.x, n.y, n.w, n.h,
  (SELECT COUNT(*) FROM windows w WHERE w.node_id = n.id AND w.wid IS NOT NULL) AS open,
  (SELECT COUNT(*) FROM windows w WHERE w.node_id = n.id AND w.wid IS NULL) AS closed,
  (SELECT COUNT(*) FROM tasks t WHERE t.node_id = n.id AND t.status = 'open') AS todos,
  (SELECT COUNT(*) FROM workspace_items i WHERE i.node_id = n.id) AS tabs,
  s.note, s.chrome_window_id, s.chrome_session, s.last_opened_ms, s.last_closed_ms
FROM nodes n LEFT JOIN workspace_state s ON s.node_id = n.id
"""

_ITEM = "SELECT id, url, title, tab_group, pinned, park_mode, position FROM workspace_items"


def its_window(st: dict, hub: TabHub) -> int | None:
    """The box's Chrome window when it is open now: the same id, seen in this Chrome session."""
    wid, session = st.get("chrome_window_id"), st.get("chrome_session")
    if wid is None or session is None or session != hub.session or wid not in hub.window_ids():
        return None
    return wid


def _shape(row: sqlite3.Row, hub: TabHub) -> dict:
    d = dict(row)
    d["window_open"] = its_window(d, hub) is not None
    del d["chrome_window_id"], d["chrome_session"]
    d["state"] = state_of(d["open"], d["closed"], d["tabs"], d["window_open"])
    return d


def _item(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["pinned"] = bool(d["pinned"])
    return d


def list_workspaces(conn: sqlite3.Connection, hub: TabHub) -> list[dict]:
    rows = conn.execute(_LIST + " ORDER BY n.name COLLATE NOCASE, n.id")
    return [_shape(r, hub) for r in rows]


def check_box(conn: sqlite3.Connection, node_id: int) -> None:
    if conn.execute("SELECT 1 FROM nodes WHERE id = ?", (node_id,)).fetchone() is None:
        raise HTTPException(404, "no such box")


def items(conn: sqlite3.Connection, node_id: int) -> list[dict]:
    return [_item(r) for r in conn.execute(_ITEM + " WHERE node_id = ? ORDER BY position, id", (node_id,))]


def _get_item(conn: sqlite3.Connection, node_id: int, item_id: int) -> dict:
    row = conn.execute(_ITEM + " WHERE id = ? AND node_id = ?", (item_id, node_id)).fetchone()
    if row is None:
        raise HTTPException(404, "no such tab")
    return _item(row)


def file_front(conn: sqlite3.Connection, node_id: int) -> dict:
    """Files the most recently focused open window that isn't Waypoint's own into the box."""
    check_box(conn, node_id)
    marks = ",".join("?" * len(WAYPOINT_APPS))
    bundles = ",".join("?" * len(WAYPOINT_BUNDLES))
    row = conn.execute(
        f"SELECT id FROM windows WHERE wid IS NOT NULL AND focused_ms IS NOT NULL AND app NOT IN ({marks})"
        f" AND COALESCE(bundle_id, '') NOT IN ({bundles}) ORDER BY focused_ms DESC, id LIMIT 1",
        (*WAYPOINT_APPS, *WAYPOINT_BUNDLES),
    ).fetchone()
    if row is None:
        raise HTTPException(409, "No window to file")
    with conn:
        conn.execute("UPDATE windows SET node_id = ? WHERE id = ?", (node_id, row["id"]))
    return windows._get(conn, row["id"])


def _set_window(conn: sqlite3.Connection, node_id: int, window_id: int, session: str | None) -> None:
    """The box's Chrome window from now on; Chrome's copy of an older one no longer stands for the box."""
    conn.execute(
        "INSERT INTO workspace_state (node_id, chrome_window_id, chrome_session) VALUES (?, ?, ?)"
        " ON CONFLICT(node_id) DO UPDATE SET chrome_window_id = excluded.chrome_window_id,"
        " chrome_session = excluded.chrome_session, chrome_restore = NULL",
        (node_id, window_id, session),
    )


def snapshot(conn: sqlite3.Connection, hub: TabHub, node_id: int, window_id: int | None = None) -> dict:
    """L2: replaces the box's saved tabs with a Chrome window's web pages, in strip order. With no window_id,
    the window of the most recently used tab. A page saved before keeps its park mode."""
    check_box(conn, node_id)
    if not hub.connected:
        raise HTTPException(503, NOT_CONNECTED)
    tabs = hub.tabs()  # most recently used first
    if window_id is None and tabs:
        window_id = tabs[0]["window_id"]
    strip = sorted((t for t in tabs if t["window_id"] == window_id), key=lambda t: t["index"])
    if window_id is None or not strip:
        raise HTTPException(409, NO_WINDOW)
    groups = {g["id"]: g["title"] or None for g in hub.groups()}
    rows = conn.execute("SELECT url, park_mode FROM workspace_items WHERE node_id = ?", (node_id,))
    modes = {r["url"]: r["park_mode"] for r in rows}
    keep: list[tuple] = []
    seen: set[str] = set()
    for t in strip:
        url = t["url"]
        if not is_web(url) or url in seen:
            continue
        seen.add(url)
        group = groups.get(t["group_id"]) if t["group_id"] != -1 else None
        keep.append((node_id, url, t["title"], group, int(t["pinned"]), modes.get(url, "sleep"), len(keep)))
    if not keep:
        raise HTTPException(409, NO_PAGES)  # a window of new-tab pages never wipes the saved tabs
    with conn:
        conn.execute("DELETE FROM workspace_items WHERE node_id = ?", (node_id,))
        conn.executemany(
            "INSERT INTO workspace_items (node_id, url, title, tab_group, pinned, park_mode, position)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            keep,
        )
        _set_window(conn, node_id, window_id, hub.session)
    return {"saved": len(keep), "skipped": len(strip) - len(keep)}


def _now_ms() -> int:
    return int(time.time() * 1000)


def _state(conn: sqlite3.Connection, node_id: int) -> dict:
    row = conn.execute("SELECT * FROM workspace_state WHERE node_id = ?", (node_id,)).fetchone()
    return dict(row) if row else {}


def to_reopen(conn: sqlite3.Connection, node_id: int) -> list[dict]:
    """The box's Closed windows, for the page to send to the shell's reopen: each (app, pointer) once, newest
    first; then each app with no pointer (Claude, Spotify) once, launched, unless a pointer already opens it
    or it has a window open now."""
    rows = conn.execute(
        "SELECT bundle_id, pointer FROM windows WHERE node_id = ? AND wid IS NULL AND bundle_id IS NOT NULL"
        " ORDER BY closed_ms DESC, id",
        (node_id,),
    ).fetchall()
    running = {r[0] for r in conn.execute("SELECT DISTINCT bundle_id FROM windows WHERE wid IS NOT NULL")}
    out: list[dict] = []
    seen: set[tuple[str, str | None]] = set()
    for r in rows:
        if r["pointer"] is not None and (r["bundle_id"], r["pointer"]) not in seen:
            seen.add((r["bundle_id"], r["pointer"]))
            out.append({"bundle_id": r["bundle_id"], "pointer": r["pointer"]})
    opened = {b for b, _ in seen}
    for r in rows:
        app = r["bundle_id"]
        if r["pointer"] is None and app not in opened and app not in running:
            opened.add(app)
            out.append({"bundle_id": app, "pointer": None})
    return out


async def _restore(conn: sqlite3.Connection, hub: TabHub, node_id: int, st: dict) -> int | None:
    """Asks Chrome to bring back its own copy of the box's closed window; the id is tried once, then cleared.
    None when Chrome no longer has it (more closes since, or history cleared), and without asking when Chrome
    has restarted since the Close (its ids then name other windows)."""
    with conn:
        conn.execute("UPDATE workspace_state SET chrome_restore = NULL WHERE node_id = ?", (node_id,))
    if st.get("chrome_session") is None or st.get("chrome_session") != hub.session:
        return None
    try:
        answer = await hub.request("restore", timeout_s=OPEN_TIMEOUT_S, session_id=st["chrome_restore"])
    except HTTPException as e:
        if e.status_code != 404:
            raise
        return None
    wid = answer.get("window_id")
    return wid if isinstance(wid, int) and not isinstance(wid, bool) else None


async def open_workspace(conn: sqlite3.Connection, hub: TabHub, node_id: int) -> dict:
    """L3: brings back the box's Chrome window as it was: shown again when it is still there (asleep and
    minimized), else restored from Chrome's own copy, else its saved tabs open in one new window, moving in
    the ones already open (but not out of another box's open window). Lists the Closed windows to reopen.
    With saved tabs and no extension, nothing changes."""
    check_box(conn, node_id)
    saved = [i for i in items(conn, node_id) if is_web(i["url"])]
    st = _state(conn, node_id)
    opened = reused = 0
    window_id = None
    restored = False
    if saved:
        if not hub.connected:
            raise HTTPException(503, NOT_CONNECTED)
        tabs = hub.tabs()  # most recently used first
        mine = its_window(st, hub)
        if mine is not None:
            await hub.request("show_window", window_id=mine)
            window_id = mine
        elif st.get("chrome_restore") and (wid := await _restore(conn, hub, node_id, st)):
            window_id, restored, opened = wid, True, len(saved)
        else:
            others = {
                r[0]
                for r in conn.execute(
                    "SELECT chrome_window_id FROM workspace_state WHERE node_id != ?"
                    " AND chrome_window_id IS NOT NULL AND chrome_session = ?",
                    (node_id, hub.session),
                )
            }
            open_by_url: dict[str, int] = {}
            for t in tabs:
                if t["window_id"] not in others:
                    open_by_url.setdefault(t["url"], t["id"])
            out = []
            for i in saved:
                t = {"url": i["url"], "pinned": i["pinned"], "group": i["tab_group"]}
                if i["url"] in open_by_url:
                    t["tab_id"] = open_by_url[i["url"]]
                    reused += 1
                out.append(t)
            answer = await hub.request("open_tabs", timeout_s=OPEN_TIMEOUT_S, tabs=out)
            window_id = answer.get("window_id")
            opened = len(out) - reused
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, last_opened_ms) VALUES (?, ?)"
            " ON CONFLICT(node_id) DO UPDATE SET last_opened_ms = excluded.last_opened_ms",
            (node_id, _now_ms()),
        )
        if window_id is not None:
            _set_window(conn, node_id, window_id, hub.session)
    return {
        "opened": opened,
        "reused": reused,
        "window_id": window_id,
        "restored": restored,
        "note": st.get("note"),
        "reopen": to_reopen(conn, node_id),
    }


# N6: apps a box's Close quits rather than closing a window (this Mac's ChatGPT.app is com.openai.codex).
QUIT_APPS = frozenset({"com.anthropic.claudefordesktop", "com.openai.chat", "com.openai.codex"})


def to_close(conn: sqlite3.Connection, node_id: int) -> dict[str, list[int]]:
    """L4, N6: what a close shuts among the box's open windows (Chrome's go through the extension). ChatGPT
    and Claude quit, one window of each in quit_wids, when every open window of that app is this box's and
    none is locked; otherwise this box's unlocked windows of it only close. Locked windows stay."""
    rows = conn.execute(
        "SELECT wid, bundle_id, locked FROM windows WHERE node_id = ? AND wid IS NOT NULL"
        " AND COALESCE(bundle_id, '') NOT LIKE 'com.google.Chrome%' AND app NOT LIKE 'Google Chrome%'"
        " ORDER BY focused_ms IS NULL, focused_ms DESC, id",
        (node_id,),
    ).fetchall()
    kept_open = {
        r[0]
        for r in conn.execute(
            "SELECT DISTINCT bundle_id FROM windows WHERE wid IS NOT NULL AND bundle_id IS NOT NULL"
            " AND (node_id IS NOT ? OR locked = 1)",
            (node_id,),
        )
    }
    close: list[int] = []
    quit_: list[int] = []
    quitting: set[str] = set()
    for r in rows:
        app = r["bundle_id"]
        if app in QUIT_APPS and app not in kept_open:
            if app not in quitting:
                quitting.add(app)
                quit_.append(r["wid"])
        elif not r["locked"]:
            close.append(r["wid"])
    return {"close_wids": close, "quit_wids": quit_}


async def close_workspace(conn: sqlite3.Connection, hub: TabHub, node_id: int, note: str) -> dict:
    """L4, L10, L11: saves the box's Chrome window (when it is open), stores the note, then parks that
    window's tabs by their saved park modes (a tab with none sleeps). A window with a tab left is kept,
    minimized; one whose tabs all closed is gone, and Chrome's copy of it is noted for Open all. Returns the
    windows for the page to close and the apps to quit."""
    check_box(conn, node_id)
    mine = its_window(_state(conn, node_id), hub)
    strip = []
    if mine is not None:
        strip = sorted((t for t in hub.tabs() if t["window_id"] == mine), key=lambda t: t["index"])
    saved = snapshot(conn, hub, node_id, mine)["saved"] if any(is_web(t["url"]) for t in strip) else 0
    with conn:
        conn.execute(
            "INSERT INTO workspace_state (node_id, note, last_closed_ms) VALUES (?, ?, ?)"
            " ON CONFLICT(node_id) DO UPDATE SET note = excluded.note,"
            " last_closed_ms = excluded.last_closed_ms",
            (node_id, note or None, _now_ms()),
        )
    counts = {"closed": 0, "slept": 0, "live": 0}
    kept = False
    if strip:
        modes = {i["url"]: i["park_mode"] for i in items(conn, node_id)}
        park = [{"tab_id": t["id"], "mode": modes.get(t["url"], "sleep")} for t in strip]
        label = conn.execute("SELECT name FROM nodes WHERE id = ?", (node_id,)).fetchone()["name"]
        answer = await hub.request("park", timeout_s=OPEN_TIMEOUT_S, label=label, window_id=mine, tabs=park)
        counts = {k: int(answer.get(k) or 0) for k in counts}
        kept = answer.get("kept") is True
        if not kept:
            restore_id = answer.get("restore_id")
            with conn:
                conn.execute(
                    "UPDATE workspace_state SET chrome_window_id = NULL, chrome_restore = ?"
                    " WHERE node_id = ?",
                    (restore_id if isinstance(restore_id, str) and restore_id else None, node_id),
                )
    return {"saved": saved, **counts, "kept": kept, **to_close(conn, node_id)}


class CloseIn(BaseModel):
    note: str = ""

    @field_validator("note")
    @classmethod
    def _one_line(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) > MAX_NOTE:
            raise ValueError(f"Keep the note under {MAX_NOTE + 1} characters")
        return v


class SnapshotIn(BaseModel):
    window_id: int | None = None


class ItemPatch(BaseModel):
    park_mode: ParkMode


router = APIRouter(prefix="/api/workspaces")


def _hub(request: Request) -> TabHub:
    return request.app.state.tabs


@router.get("")
def get_workspaces(conn: Conn, request: Request) -> list[dict]:
    return list_workspaces(conn, _hub(request))


@router.get("/{node_id}/items")
def get_items(node_id: int, conn: Conn) -> list[dict]:
    check_box(conn, node_id)
    return items(conn, node_id)


@router.patch("/{node_id}/items/{item_id}")
def patch_item(node_id: int, item_id: int, body: ItemPatch, conn: Conn) -> dict:
    _get_item(conn, node_id, item_id)
    with conn:
        conn.execute("UPDATE workspace_items SET park_mode = ? WHERE id = ?", (body.park_mode, item_id))
    return _get_item(conn, node_id, item_id)


@router.delete("/{node_id}/items/{item_id}", status_code=204)
def delete_item(node_id: int, item_id: int, conn: Conn) -> Response:
    _get_item(conn, node_id, item_id)
    with conn:
        conn.execute("DELETE FROM workspace_items WHERE id = ?", (item_id,))
    return Response(status_code=204)


@router.post("/{node_id}/file-front")
def post_file_front(node_id: int, conn: Conn) -> dict:
    return file_front(conn, node_id)


@router.post("/{node_id}/snapshot")
def post_snapshot(node_id: int, body: SnapshotIn, conn: Conn, request: Request) -> dict:
    return snapshot(conn, _hub(request), node_id, body.window_id)


@router.post("/{node_id}/open")
async def post_open(node_id: int, conn: Conn, request: Request) -> dict:
    return await open_workspace(conn, _hub(request), node_id)


@router.post("/{node_id}/close")
async def post_close(node_id: int, body: CloseIn, conn: Conn, request: Request) -> dict:
    return await close_workspace(conn, _hub(request), node_id, body.note)
