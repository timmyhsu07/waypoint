"""N3 window inventory: Hammerspoon pushes what it sees on each Space; the switcher reads it."""

import json
import sqlite3
import time
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field, field_validator

from waypoint.deps import Conn

MAX_APP = 200
MAX_TITLE = 500


class WindowIn(BaseModel):
    wid: int = Field(gt=0)
    app: str
    bundle_id: str | None = None
    pid: int | None = None
    title: str = ""
    space: int
    space_index: int | None = None
    fullscreen: bool = False
    focused_ms: int | None = None

    @field_validator("app", mode="before")
    @classmethod
    def _clip_app(cls, v: Any) -> Any:
        return v[:MAX_APP] if isinstance(v, str) else v

    @field_validator("title", mode="before")
    @classmethod
    def _clip_title(cls, v: Any) -> Any:
        return v[:MAX_TITLE] if isinstance(v, str) else v


class WindowsIn(BaseModel):
    windows: list[WindowIn]
    # None: a full sweep of every Space. A list: only these Spaces were scanned.
    spaces: list[int] | None = None
    # Every Space that exists now; rows on any other Space are dropped (a closed full-screen app's Space).
    # Empty means unknown: there is always at least one Space, and hs.spaces can briefly report none.
    live_spaces: list[int] | None = None

    @field_validator("windows", "spaces", "live_spaces", mode="before")
    @classmethod
    def _lua_empty_table(cls, v: Any) -> Any:
        # Lua encodes an empty table as {}.
        return [] if v == {} else v


class QuitIn(BaseModel):
    pid: int


def sync_windows(
    conn: sqlite3.Connection,
    windows: list[WindowIn],
    spaces: list[int] | None,
    now_ms: int,
    live_spaces: list[int] | None = None,
) -> tuple[int, int]:
    """Upsert the scanned windows, then drop the ones the scan no longer sees. Returns (upserted, removed)."""
    seen = json.dumps([w.wid for w in windows])
    with conn:
        conn.executemany(
            "INSERT INTO windows (wid, app, bundle_id, pid, title, space, space_index, fullscreen,"
            " focused_ms, seen_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
            " ON CONFLICT(wid) DO UPDATE SET app = excluded.app, bundle_id = excluded.bundle_id,"
            " pid = excluded.pid, title = excluded.title, space = excluded.space,"
            " space_index = excluded.space_index, fullscreen = excluded.fullscreen,"
            " focused_ms = COALESCE(excluded.focused_ms, windows.focused_ms), seen_ms = excluded.seen_ms",
            [
                (
                    w.wid,
                    w.app,
                    w.bundle_id,
                    w.pid,
                    w.title,
                    w.space,
                    w.space_index,
                    int(w.fullscreen),
                    w.focused_ms,
                    now_ms,
                )
                for w in windows
            ],
        )
        if spaces is None:
            cur = conn.execute(
                "DELETE FROM windows WHERE wid NOT IN (SELECT value FROM json_each(?))", (seen,)
            )
        else:
            cur = conn.execute(
                "DELETE FROM windows WHERE space IN (SELECT value FROM json_each(?))"
                " AND wid NOT IN (SELECT value FROM json_each(?))",
                (json.dumps(spaces), seen),
            )
        removed = cur.rowcount
        if live_spaces:
            removed += conn.execute(
                "DELETE FROM windows WHERE space NOT IN (SELECT value FROM json_each(?))",
                (json.dumps(live_spaces),),
            ).rowcount
    return len(windows), removed


def remove_app(conn: sqlite3.Connection, pid: int) -> int:
    with conn:
        return conn.execute("DELETE FROM windows WHERE pid = ?", (pid,)).rowcount


def list_open(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute(
        "SELECT wid, app, bundle_id, title, space, space_index, fullscreen, focused_ms FROM windows"
        " ORDER BY focused_ms IS NULL, focused_ms DESC, app, title"
    )
    return [{**dict(r), "fullscreen": bool(r["fullscreen"])} for r in rows]


router = APIRouter(prefix="/api/windows")


@router.get("")
def get_windows(conn: Conn) -> list[dict]:
    return list_open(conn)


@router.put("")
def put_windows(body: WindowsIn, conn: Conn) -> dict:
    upserted, removed = sync_windows(
        conn, body.windows, body.spaces, now_ms=int(time.time() * 1000), live_spaces=body.live_spaces
    )
    return {"upserted": upserted, "removed": removed}


@router.post("/quit")
def post_quit(body: QuitIn, conn: Conn) -> dict:
    return {"removed": remove_app(conn, body.pid)}
