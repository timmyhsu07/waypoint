"""D1: tasks (to dos on screen) with a box, due date, length, importance, status and link.

A task's box is a node (N1); deleting the box keeps its tasks with no box. Refusals carry plain words the UI
shows as they are. Every change moves touched_ms, which D4's priority counts days from.
"""

import re
import sqlite3
import time
from datetime import date
from typing import Annotated, Literal
from urllib.parse import unquote

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, StringConstraints

from waypoint import todo_pages
from waypoint.deps import Conn
from waypoint.notes import valid_path
from waypoint.priority import rank, scored

MAX_TITLE = 200
MAX_LINK = 2000
MAX_NOTES = 500
LINK = re.compile(r"^https?://\S+$", re.I)
NOTE_LINK = re.compile(r"^note:(\S+)$")

Title = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_TITLE)]
Link = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_LINK)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_NOTES)]
Minutes = Annotated[int, Field(ge=1, le=1440)]


class TaskIn(BaseModel):
    title: Title
    node_id: int | None = None
    due: date | None = None
    minutes: Minutes | None = None
    importance: Literal[1, 2, 3] = 2
    link: Link | None = None
    notes: Notes | None = None


class TaskPatch(BaseModel):
    """Only the fields sent change; null clears node_id, due, minutes, link or notes."""

    title: Title = ""
    node_id: int | None = None
    due: date | None = None
    minutes: Minutes | None = None
    importance: Literal[1, 2, 3] = 2
    status: Literal["open", "done"] = "open"
    link: Link | None = None
    notes: Notes | None = None


_SELECT = (
    "SELECT t.id, t.title, t.node_id, n.name AS box, t.due, t.minutes, t.importance, t.status, t.link,"
    " t.notes, t.created_ms, t.touched_ms, t.done_ms FROM tasks t LEFT JOIN nodes n ON n.id = t.node_id"
)

router = APIRouter(prefix="/api/tasks")


def task_rows(conn: sqlite3.Connection, where: str = "", params: tuple = ()) -> list[dict]:
    """Tasks with their box's name as `box`; where is the SQL after FROM (WHERE, ORDER BY), on alias t."""
    return [dict(r) for r in conn.execute(f"{_SELECT} {where}", params)]


def now_ms() -> int:
    return int(time.time() * 1000)


def _get(conn: sqlite3.Connection, task_id: int) -> dict:
    rows = task_rows(conn, "WHERE t.id = ?", (task_id,))
    if not rows:
        raise HTTPException(404, "No such to do")
    return rows[0]


def _good_link(link: str) -> bool:
    """A web link, or I2's note:<page path> (spaces as %20) naming a page the Notes folder could hold."""
    if LINK.match(link):
        return True
    m = NOTE_LINK.match(link)
    return m is not None and valid_path(unquote(m[1]))


def _checked(conn: sqlite3.Connection, fields: dict) -> dict:
    """The fields as stored: refuses an empty title, a non-web link or an unknown box."""
    if "title" in fields and fields["title"] == "":
        raise HTTPException(422, "A to do needs a title")
    if fields.get("link") is not None and not _good_link(fields["link"]):
        raise HTTPException(422, "Links must start with http:// or https://, or be a note: page")
    if "notes" in fields and not fields["notes"]:
        fields["notes"] = None  # empty means none
    if fields.get("node_id") is not None:
        if conn.execute("SELECT 1 FROM nodes WHERE id = ?", (fields["node_id"],)).fetchone() is None:
            raise HTTPException(404, "No such box")
    if fields.get("due") is not None:
        fields["due"] = fields["due"].isoformat()
    return fields


@router.get("")
def list_tasks(conn: Conn, status: Literal["open", "done", "all"] = "open") -> dict:
    """Open tasks ranked by priority (D4); done ones newest first; all is open, then done."""
    today = date.today()
    rows = []
    if status != "done":
        rows = rank(task_rows(conn, "WHERE t.status = 'open'"), today)
    if status != "open":
        rows += scored(task_rows(conn, "WHERE t.status = 'done' ORDER BY t.done_ms DESC, t.id DESC"), today)
    return {"tasks": rows}


@router.post("", status_code=201)
def create_task(body: TaskIn, conn: Conn, request: Request) -> dict:
    fields = _checked(conn, body.model_dump())
    now = now_ms()
    with conn:
        cur = conn.execute(
            "INSERT INTO tasks (title, node_id, due, minutes, importance, link, notes, created_ms,"
            " touched_ms) VALUES (:title, :node_id, :due, :minutes, :importance, :link, :notes, :now, :now)",
            {**fields, "now": now},
        )
    todo_pages.changed(conn, request.app.state.notes, fields["node_id"])  # I4
    return _get(conn, cur.lastrowid)


@router.patch("/{task_id}")
def update_task(task_id: int, body: TaskPatch, conn: Conn, request: Request) -> dict:
    task = _get(conn, task_id)
    fields = _checked(conn, body.model_dump(exclude_unset=True))
    now = now_ms()
    if "status" in fields and fields["status"] != task["status"]:
        fields["done_ms"] = now if fields["status"] == "done" else None
    fields["touched_ms"] = now
    with conn:
        conn.execute(
            f"UPDATE tasks SET {', '.join(f'{k} = :{k}' for k in fields)} WHERE id = :id",
            {**fields, "id": task_id},
        )
    after = _get(conn, task_id)
    todo_pages.changed(conn, request.app.state.notes, task["node_id"], after["node_id"])  # I4
    return after


@router.delete("/{task_id}")
def delete_task(task_id: int, conn: Conn, request: Request) -> dict:
    task = _get(conn, task_id)
    with conn:
        conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    todo_pages.changed(conn, request.app.state.notes, task["node_id"])  # I4
    return {"deleted": task_id}
