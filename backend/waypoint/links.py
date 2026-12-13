"""Useful links per workspace: a title and an http(s) URL, kept in SQLite.

Link titles and URLs are personal: nothing here logs them. A node's links go with it (foreign key cascade).
"""

import sqlite3
import time
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints, field_validator

from waypoint.deps import Conn

MAX_URL = 2000
MAX_TITLE = 120
MAX_LINKS = 200

router = APIRouter(prefix="/api")


class LinkIn(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_TITLE)] = ""
    url: Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_URL)]

    @field_validator("url")
    @classmethod
    def _http_url(cls, v: str) -> str:
        try:
            parts = urlsplit(v)
            host = parts.hostname
        except ValueError:
            raise ValueError("not a web link") from None
        if parts.scheme not in ("http", "https") or not host:
            raise ValueError("a link must be http or https with a host")
        if parts.username is not None or parts.password is not None:
            raise ValueError("a link may not hold a user name or password")
        return v


def _title(body: LinkIn) -> str:
    return body.title or urlsplit(body.url).hostname or body.url


def _node(conn: sqlite3.Connection, node_id: int) -> None:
    if conn.execute("SELECT 1 FROM nodes WHERE id = ?", (node_id,)).fetchone() is None:
        raise HTTPException(404, "no such box")


def _get(conn: sqlite3.Connection, link_id: int) -> dict:
    row = conn.execute("SELECT id, node_id, title, url FROM links WHERE id = ?", (link_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "no such link")
    return dict(row)


@router.get("/nodes/{node_id}/links")
def list_links(node_id: int, conn: Conn) -> list[dict]:
    _node(conn, node_id)
    rows = conn.execute(
        "SELECT id, node_id, title, url FROM links WHERE node_id = ? ORDER BY created_ms, id", (node_id,)
    )
    return [dict(r) for r in rows]


@router.post("/nodes/{node_id}/links", status_code=201)
def add_link(node_id: int, body: LinkIn, conn: Conn) -> dict:
    _node(conn, node_id)
    if conn.execute("SELECT count(*) FROM links WHERE node_id = ?", (node_id,)).fetchone()[0] >= MAX_LINKS:
        raise HTTPException(409, f"a workspace holds at most {MAX_LINKS} links")
    with conn:
        cur = conn.execute(
            "INSERT INTO links (node_id, title, url, created_ms) VALUES (?, ?, ?, ?)",
            (node_id, _title(body), body.url, int(time.time() * 1000)),
        )
    return _get(conn, cur.lastrowid)


@router.put("/links/{link_id}")
def edit_link(link_id: int, body: LinkIn, conn: Conn) -> dict:
    _get(conn, link_id)
    with conn:
        conn.execute("UPDATE links SET title = ?, url = ? WHERE id = ?", (_title(body), body.url, link_id))
    return _get(conn, link_id)


@router.delete("/links/{link_id}")
def delete_link(link_id: int, conn: Conn) -> dict:
    _get(conn, link_id)
    with conn:
        conn.execute("DELETE FROM links WHERE id = ?", (link_id,))
    return {"deleted": 1}
