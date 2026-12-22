"""N3 window inventory, N5 window modes, N4 filing.

Hammerspoon pushes what it sees on each Space; the switcher reads it. A window filed into a category
or locked outlives its macOS window as a Closed row (wid NULL) with a pointer to reopen it, and a
newly seen window that matches a Closed row takes it over, so filing survives app and Mac restarts.
Mode is derived: no wid is Closed; minimized or app hidden is Stored; anything else is On bar.
"""

import json
import sqlite3
import time
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from waypoint.deps import Conn
from waypoint.memory import add_mem_mb
from waypoint.pointers import pointer_for, vscode_folders

MAX_APP = 200
MAX_TITLE = 500
MAX_DOCUMENT = 2000


class WindowIn(BaseModel):
    wid: int = Field(gt=0)
    app: str
    bundle_id: str | None = None
    pid: int | None = None
    title: str = ""
    space: int
    space_index: int | None = None
    fullscreen: bool = False
    minimized: bool = False
    hidden: bool = False
    document: str | None = None  # AXDocument, read by Hammerspoon
    focused_ms: int | None = None

    @field_validator("app", mode="before")
    @classmethod
    def _clip_app(cls, v: Any) -> Any:
        return v[:MAX_APP] if isinstance(v, str) else v

    @field_validator("title", mode="before")
    @classmethod
    def _clip_title(cls, v: Any) -> Any:
        return v[:MAX_TITLE] if isinstance(v, str) else v

    @field_validator("document", mode="before")
    @classmethod
    def _clip_document(cls, v: Any) -> Any:
        return v[:MAX_DOCUMENT] if isinstance(v, str) else v


class WindowsIn(BaseModel):
    windows: list[WindowIn]
    # None: a full sweep of every Space. A list: only these Spaces were scanned.
    spaces: list[int] | None = None
    # Every Space that exists now; rows on any other Space left (a closed full-screen app's Space).
    # Empty means unknown: there is always at least one Space, and hs.spaces can briefly report none.
    live_spaces: list[int] | None = None

    @field_validator("windows", "spaces", "live_spaces", mode="before")
    @classmethod
    def _lua_empty_table(cls, v: Any) -> Any:
        # Lua encodes an empty table as {}.
        return [] if v == {} else v


class QuitIn(BaseModel):
    pid: int


class WindowPatch(BaseModel):
    """Only the fields sent change: {"node_id": null} files the window into Unsorted."""

    node_id: int | None = None
    locked: bool = False


# Rows whose window is gone: filed or locked ones become Closed, the rest are forgotten.
_CLOSE = (
    "UPDATE windows SET wid = NULL, closed_ms = ?, space = NULL, space_index = NULL, fullscreen = 0,"
    " minimized = 0, hidden = 0 WHERE wid IS NOT NULL AND ({}) AND (node_id IS NOT NULL OR locked = 1)"
)
_FORGET = "DELETE FROM windows WHERE wid IS NOT NULL AND ({}) AND node_id IS NULL AND locked = 0"

_LIVE = (
    "app = ?, bundle_id = ?, pid = ?, title = ?, space = ?, space_index = ?, fullscreen = ?,"
    " minimized = ?, hidden = ?, seen_ms = ?"
)
_KEEP = "pointer = COALESCE(?, pointer), focused_ms = COALESCE(?, focused_ms)"
_UPDATE = f"UPDATE windows SET {_LIVE}, {_KEEP} WHERE wid = ?"
_REVIVE = f"UPDATE windows SET wid = ?, {_LIVE}, {_KEEP}, closed_ms = NULL WHERE id = ?"
_INSERT = (
    "INSERT INTO windows (wid, app, bundle_id, pid, title, space, space_index, fullscreen, minimized, hidden,"
    " seen_ms, pointer, focused_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
)
_COLUMNS = (
    "id, wid, app, bundle_id, title, space, space_index, fullscreen, minimized, hidden, locked, node_id,"
    " pointer, focused_ms, closed_ms"
)


def _now_ms() -> int:
    return int(time.time() * 1000)


def _leave(conn: sqlite3.Connection, where: str, params: tuple, now_ms: int) -> int:
    closed = conn.execute(_CLOSE.format(where), (now_ms, *params)).rowcount
    return closed + conn.execute(_FORGET.format(where), params).rowcount


def _closed_match(conn: sqlite3.Connection, w: WindowIn, pointer: str | None) -> int | None:
    """The Closed row a newly seen window continues: same app and pointer, else same real title. Else, for the
    only open window of an app with no pointer (Claude, Spotify), the app's newest Closed row with none."""
    if w.bundle_id is None:
        return None
    closed = "SELECT id FROM windows WHERE wid IS NULL AND bundle_id = ?"
    pick = " ORDER BY closed_ms DESC, id DESC LIMIT 1"
    if pointer is not None:
        row = conn.execute(closed + " AND pointer = ?" + pick, (w.bundle_id, pointer)).fetchone()
        if row:
            return row[0]
    if w.title.strip() and w.title != w.app:
        row = conn.execute(closed + " AND title = ?" + pick, (w.bundle_id, w.title)).fetchone()
        if row:
            return row[0]
    open_ = "SELECT 1 FROM windows WHERE wid IS NOT NULL AND bundle_id = ?"
    if pointer is None and conn.execute(open_, (w.bundle_id,)).fetchone() is None:
        row = conn.execute(closed + " AND pointer IS NULL" + pick, (w.bundle_id,)).fetchone()
        if row:
            return row[0]
    return None


def sync_windows(
    conn: sqlite3.Connection,
    windows: list[WindowIn],
    spaces: list[int] | None,
    now_ms: int,
    live_spaces: list[int] | None = None,
    projects_dir: Path | None = None,
    folders: Sequence[str] = (),
) -> tuple[int, int]:
    """Apply one scan. Returns (upserted, left); `left` counts rows whose window is gone."""
    seen = json.dumps([w.wid for w in windows])
    left = 0
    with conn:
        # A window id that comes back under another app is a different window.
        for w in windows:
            left += _leave(conn, "wid = ? AND bundle_id IS NOT ?", (w.wid, w.bundle_id), now_ms)
        # Rows the scan no longer sees leave first, so a window seen in this same scan can revive them
        # (after a Mac restart every window has a new id).
        if spaces is None:
            left += _leave(conn, "wid NOT IN (SELECT value FROM json_each(?))", (seen,), now_ms)
        else:
            left += _leave(
                conn,
                "space IN (SELECT value FROM json_each(?)) AND wid NOT IN (SELECT value FROM json_each(?))",
                (json.dumps(spaces), seen),
                now_ms,
            )
        if live_spaces:
            # A window this scan lists moved off the vanished Space (it left full screen): it stays.
            gone = "space NOT IN (SELECT value FROM json_each(?))"
            listed = "wid NOT IN (SELECT value FROM json_each(?))"
            left += _leave(conn, f"{gone} AND {listed}", (json.dumps(live_spaces), seen), now_ms)
        in_scan = "SELECT wid FROM windows WHERE wid IN (SELECT value FROM json_each(?))"
        known = {r[0] for r in conn.execute(in_scan, (seen,))}
        for w in windows:
            pointer = pointer_for(w.bundle_id, w.title, w.document, projects_dir, folders)
            live = (
                w.app, w.bundle_id, w.pid, w.title, w.space, w.space_index,
                int(w.fullscreen), int(w.minimized), int(w.hidden), now_ms,
            )  # fmt: skip
            if w.wid in known:
                conn.execute(_UPDATE, (*live, pointer, w.focused_ms, w.wid))
                continue
            match = _closed_match(conn, w, pointer)
            if match is None:
                conn.execute(_INSERT, (w.wid, *live, pointer, w.focused_ms))
            else:
                conn.execute(_REVIVE, (w.wid, *live, pointer, w.focused_ms, match))
            known.add(w.wid)
    return len(windows), left


def remove_app(conn: sqlite3.Connection, pid: int, now_ms: int | None = None) -> int:
    with conn:
        return _leave(conn, "pid = ?", (pid,), _now_ms() if now_ms is None else now_ms)


def _shape(row: sqlite3.Row) -> dict:
    d = dict(row)
    minimized, hidden = d.pop("minimized"), d.pop("hidden")
    d["mode"] = "closed" if d["wid"] is None else "stored" if minimized or hidden else "bar"
    d["fullscreen"], d["locked"] = bool(d["fullscreen"]), bool(d["locked"])
    return d


def list_windows(conn: sqlite3.Connection) -> list[dict]:
    """Live windows first, most recently focused first; then Closed ones, newest first."""
    rows = conn.execute(
        f"SELECT {_COLUMNS} FROM windows ORDER BY wid IS NULL, CASE WHEN wid IS NULL THEN closed_ms END DESC,"
        " focused_ms IS NULL, focused_ms DESC, app, title, id"
    )
    return [_shape(r) for r in rows]


def _get(conn: sqlite3.Connection, row_id: int) -> dict:
    row = conn.execute(f"SELECT {_COLUMNS} FROM windows WHERE id = ?", (row_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "no such window")
    return _shape(row)


router = APIRouter(prefix="/api/windows")


@router.get("")
def get_windows(conn: Conn) -> list[dict]:
    rows = list_windows(conn)
    pids = {r["id"]: r["pid"] for r in conn.execute("SELECT id, pid FROM windows")}
    add_mem_mb(rows, pids)  # G1: read only, nothing is stored
    return rows


@router.put("")
def put_windows(body: WindowsIn, conn: Conn, request: Request) -> dict:
    upserted, left = sync_windows(
        conn,
        body.windows,
        body.spaces,
        now_ms=_now_ms(),
        live_spaces=body.live_spaces,
        projects_dir=request.app.state.settings.projects_dir,
        folders=vscode_folders(request.app.state.settings.vscode_storage),
    )
    request.app.state.windows_pushed_ms = _now_ms()  # O6: Status shows how long ago Hammerspoon pushed
    return {"upserted": upserted, "removed": left}


@router.post("/quit")
def post_quit(body: QuitIn, conn: Conn) -> dict:
    return {"removed": remove_app(conn, body.pid)}


@router.patch("/{row_id}")
def patch_window(row_id: int, body: WindowPatch, conn: Conn) -> dict:
    _get(conn, row_id)
    sets: list[str] = []
    params: list[Any] = []
    if "node_id" in body.model_fields_set:
        sets.append("node_id = ?")
        params.append(body.node_id)
    if "locked" in body.model_fields_set:
        sets.append("locked = ?")
        params.append(int(body.locked))
    if sets:
        try:
            with conn:
                conn.execute(f"UPDATE windows SET {', '.join(sets)} WHERE id = ?", (*params, row_id))
        except sqlite3.IntegrityError:
            raise HTTPException(422, "no such box") from None
    return _get(conn, row_id)


@router.delete("/{row_id}", status_code=204)
def forget_window(row_id: int, conn: Conn) -> Response:
    if _get(conn, row_id)["wid"] is not None:
        raise HTTPException(409, "open windows can't be forgotten")
    with conn:
        conn.execute("DELETE FROM windows WHERE id = ?", (row_id,))
    return Response(status_code=204)
