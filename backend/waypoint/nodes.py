"""N1 categories (nodes in the code, "Category" on screen): add, rename, delete.

Deleting a category moves its windows, Closed ones included, to Unsorted (node_id NULL) through the
foreign key; their locks are kept.
"""

import sqlite3
import time
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints

from waypoint.deps import Conn

MAX_NAME = 60


class NodeIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NAME)]


_SELECT = (
    "SELECT n.id, n.name, (SELECT COUNT(*) FROM windows w WHERE w.node_id = n.id) AS windows"
    " FROM nodes n"
)

router = APIRouter(prefix="/api/nodes")


def _get(conn: sqlite3.Connection, node_id: int) -> dict:
    row = conn.execute(_SELECT + " WHERE n.id = ?", (node_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "no such category")
    return dict(row)


def _name_taken(conn: sqlite3.Connection, name: str) -> HTTPException:
    # name is UNIQUE COLLATE NOCASE, so this finds the existing spelling.
    row = conn.execute("SELECT name FROM nodes WHERE name = ?", (name,)).fetchone()
    return HTTPException(409, f"A category named {row['name'] if row else name} already exists")


@router.get("")
def list_nodes(conn: Conn) -> list[dict]:
    return [dict(r) for r in conn.execute(_SELECT + " ORDER BY n.name COLLATE NOCASE, n.id")]


@router.post("", status_code=201)
def create_node(body: NodeIn, conn: Conn) -> dict:
    try:
        with conn:
            cur = conn.execute(
                "INSERT INTO nodes (name, created_ms) VALUES (?, ?)", (body.name, int(time.time() * 1000))
            )
    except sqlite3.IntegrityError:
        raise _name_taken(conn, body.name) from None
    return _get(conn, cur.lastrowid)


@router.patch("/{node_id}")
def rename_node(node_id: int, body: NodeIn, conn: Conn) -> dict:
    _get(conn, node_id)
    try:
        with conn:
            conn.execute("UPDATE nodes SET name = ? WHERE id = ?", (body.name, node_id))
    except sqlite3.IntegrityError:
        raise _name_taken(conn, body.name) from None
    return _get(conn, node_id)


@router.delete("/{node_id}")
def delete_node(node_id: int, conn: Conn) -> dict:
    moved = _get(conn, node_id)["windows"]
    with conn:
        conn.execute("DELETE FROM nodes WHERE id = ?", (node_id,))
    return {"moved": moved}
