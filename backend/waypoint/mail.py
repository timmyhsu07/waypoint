"""O1 and C5's backend: the Gmail Primary inbox in SQLite.

A sync stores the 100 newest threads of the Primary inbox (headers only: inbox threads in none of Gmail's
other tabs, Promotions, Social, Updates and Forums), then follows history.list from the saved
history ID. A 404 there (Gmail keeps about a week of history) means one full resync. Each sync asks
Google first and writes after, in one transaction with the new history ID, so a failed sync changes
nothing. Message bodies are fetched the first time a thread is opened and served from SQLite after,
until the thread gains or loses a message. Nothing here logs subjects, senders or bodies.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

import base64
import html
import json
import re
import sqlite3
import time
from email.utils import getaddresses, parseaddr
from typing import Annotated, Literal

import requests
from fastapi import APIRouter, HTTPException, Path, Query, Request
from google.auth.exceptions import TransportError
from pydantic import BaseModel

from waypoint.deps import Conn
from waypoint.gmail_links import thread_url
from waypoint.google_api import GoogleApi, GoogleError, get_state, set_state
from waypoint.google_auth import NOT_CONNECTED, api_for
from waypoint.triage import shown

INBOX_LIMIT = 100
# Gmail's Primary tab: the inbox less its other tabs. A message with no category counts as Primary.
OTHER_TABS = frozenset({"CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_UPDATES", "CATEGORY_FORUMS"})
PRIMARY_QUERY = "-category:promotions -category:social -category:updates -category:forums"
META_HEADERS = ["From", "To", "Subject", "Message-ID"]
CHARSET = re.compile(r"charset\s*=\s*\"?([^\";\s]+)", re.I)
ThreadId = Annotated[str, Path(pattern=r"^[A-Za-z0-9]{1,40}$")]


def _headers(payload: dict) -> dict[str, str]:
    return {h["name"].lower(): h["value"] for h in payload.get("headers") or []}


def _sender(value: str) -> tuple[str, str]:
    name, addr = parseaddr(value)
    return (name or addr.split("@")[0], addr)


def _labels(m: dict) -> set[str]:
    return set(m.get("labelIds") or [])


def in_primary(m: dict) -> bool:
    labels = _labels(m)
    return "INBOX" in labels and ("CATEGORY_PERSONAL" in labels or not labels & OTHER_TABS)


def thread_row(t: dict) -> dict | None:
    """The list row for a thread, or None if it is no longer in the Primary inbox."""
    msgs = t.get("messages") or []
    if not any(in_primary(m) for m in msgs):
        return None
    first, last = msgs[0], msgs[-1]
    theirs = [m for m in msgs if "SENT" not in _labels(m)] or msgs
    name, addr = _sender(_headers(theirs[-1]["payload"]).get("from", ""))
    return {
        "thread_id": t["id"],
        "subject": _headers(first["payload"]).get("subject", ""),
        "from_name": name,
        "from_addr": addr,
        "date_ms": int(last.get("internalDate") or 0),
        "snippet": html.unescape(last.get("snippet") or ""),
        "unread": int(any("UNREAD" in _labels(m) for m in msgs)),
        "count": len(msgs),
        "message_id": _headers(last["payload"]).get("message-id"),
        "history_id": t.get("historyId"),
        # For triage (C1, O2): every label on the thread, the newest message, and whether I sent it.
        "labels": json.dumps(sorted(set().union(*(_labels(m) for m in msgs)))),
        "last_id": last["id"],
        "mine_last": int("SENT" in _labels(last)),
    }


def _get_thread(api: GoogleApi, thread_id: str, fmt: str = "metadata") -> dict:
    params: dict = {"format": fmt}
    if fmt == "metadata":
        params["metadataHeaders"] = META_HEADERS
    return api.get(f"gmail/v1/users/me/threads/{thread_id}", params)


def _thread_or_none(api: GoogleApi, thread_id: str) -> dict | None:
    try:
        return thread_row(_get_thread(api, thread_id))
    except GoogleError as e:
        if e.status == 404:
            return None  # deleted
        raise


def _apply(conn: sqlite3.Connection, changes: dict[str, dict | None], history_id: str) -> None:
    with conn:
        for thread_id, row in changes.items():
            if row is None:
                conn.execute("DELETE FROM mail_threads WHERE thread_id = ?", (thread_id,))
                conn.execute("DELETE FROM mail_messages WHERE thread_id = ?", (thread_id,))
                continue
            cols = list(row)
            conn.execute(
                f"INSERT INTO mail_threads ({', '.join(cols)}) VALUES ({', '.join('?' for _ in cols)}) "
                f"ON CONFLICT(thread_id) DO UPDATE SET "
                + ", ".join(f"{c} = excluded.{c}" for c in cols if c != "thread_id"),
                [row[c] for c in cols],
            )
        set_state(conn, "history_id", history_id, commit=False)


def _known(conn: sqlite3.Connection) -> dict[str, str | None]:
    return {r[0]: r[1] for r in conn.execute("SELECT thread_id, history_id FROM mail_threads")}


def _full_sync(conn: sqlite3.Connection, api: GoogleApi) -> int:
    # The history ID comes first, so changes made during the listing are replayed next time.
    history_id = str(api.get("gmail/v1/users/me/profile")["historyId"])
    listed = api.get(
        "gmail/v1/users/me/threads", {"labelIds": "INBOX", "q": PRIMARY_QUERY, "maxResults": INBOX_LIMIT}
    )
    listed = listed.get("threads") or []
    known = _known(conn)
    changes: dict[str, dict | None] = {}
    for t in listed:
        if t["id"] in known and known[t["id"]] == t.get("historyId"):
            continue  # unchanged since it was stored
        changes[t["id"]] = _thread_or_none(api, t["id"])
    keep = {t["id"] for t in listed}
    changes.update({tid: None for tid in known if tid not in keep})
    _apply(conn, changes, history_id)
    return len(changes)


def _history(api: GoogleApi, start: str) -> tuple[set[str], str]:
    threads: set[str] = set()
    page = None
    while True:
        params = {"startHistoryId": start, "maxResults": 500}
        if page:
            params["pageToken"] = page
        body = api.get("gmail/v1/users/me/history", params)
        for h in body.get("history") or []:
            for key in ("messages", "messagesAdded", "messagesDeleted", "labelsAdded", "labelsRemoved"):
                for item in h.get(key) or []:
                    msg = item.get("message", item)
                    if msg.get("threadId"):
                        threads.add(msg["threadId"])
        page = body.get("nextPageToken")
        if not page:
            return threads, str(body["historyId"])


def sync_gmail(conn: sqlite3.Connection, api: GoogleApi) -> int:
    """Brings the inbox up to date; returns how many threads changed. Raises GoogleError, changing nothing."""
    start = get_state(conn, "history_id")
    if start is None:
        return _full_sync(conn, api)
    try:
        touched, history_id = _history(api, start)
    except GoogleError as e:
        if e.status == 404:
            return _full_sync(conn, api)
        raise
    known = _known(conn)
    changes: dict[str, dict | None] = {}
    for thread_id in sorted(touched):
        row = _thread_or_none(api, thread_id)
        if row is not None or thread_id in known:
            changes[thread_id] = row
    _apply(conn, changes, history_id)
    return len(changes)


def _charset(part: dict) -> str:
    m = CHARSET.search(_headers(part).get("content-type", ""))
    return m.group(1) if m else "utf-8"


def _decode(data: str, charset: str) -> str:
    raw = base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))
    try:
        return raw.decode(charset, "replace")
    except LookupError:
        return raw.decode("utf-8", "replace")


def parse_message(payload: dict) -> dict:
    """The first text/plain and text/html parts, decoded, and the attachments' names, types and sizes."""
    out: dict = {"text": None, "html": None, "attachments": []}

    def walk(p: dict) -> None:
        mime = (p.get("mimeType") or "").lower()
        if mime.startswith("multipart/"):
            for child in p.get("parts") or []:
                walk(child)
            return
        body = p.get("body") or {}
        if p.get("filename"):
            out["attachments"].append({"filename": p["filename"], "mime": mime, "size": body.get("size", 0)})
            return
        key = {"text/plain": "text", "text/html": "html"}.get(mime)
        if key and out[key] is None and body.get("data"):
            out[key] = _decode(body["data"], _charset(p))

    walk(payload)
    return out


def _message_row(m: dict) -> dict:
    h = _headers(m["payload"])
    name, addr = _sender(h.get("from", ""))
    parsed = parse_message(m["payload"])
    return {
        "id": m["id"],
        "thread_id": m["threadId"],
        "from_name": name,
        "from_addr": addr,
        "to_addrs": json.dumps([a for _, a in getaddresses([h.get("to", "")]) if a]),
        "date_ms": int(m.get("internalDate") or 0),
        "labels": json.dumps(sorted(_labels(m))),
        "message_id": h.get("message-id"),
        "text": parsed["text"],
        "html": parsed["html"],
        "attachments": json.dumps(parsed["attachments"]),
        "fetched": 1,
    }


MESSAGE_COLUMNS = (
    "id thread_id from_name from_addr to_addrs date_ms labels message_id text html attachments fetched"
).split()
INSERT_MESSAGE = (
    f"INSERT OR REPLACE INTO mail_messages ({', '.join(MESSAGE_COLUMNS)})"
    f" VALUES ({', '.join(':' + c for c in MESSAGE_COLUMNS)})"
)


def is_cached(conn: sqlite3.Connection, thread_id: str) -> bool:
    row = conn.execute(
        "SELECT t.count, (SELECT COUNT(*) FROM mail_messages m"
        " WHERE m.thread_id = t.thread_id AND m.fetched = 1) FROM mail_threads t WHERE t.thread_id = ?",
        (thread_id,),
    ).fetchone()
    return row is not None and row[0] > 0 and row[0] == row[1]


def fetch_thread(conn: sqlite3.Connection, api: GoogleApi | None, thread_id: str) -> dict:
    """The thread with its messages, oldest first. Fetches the bodies from Gmail unless cached
    (api may be None then). Raises KeyError for a thread that isn't in the inbox."""
    head = conn.execute("SELECT subject FROM mail_threads WHERE thread_id = ?", (thread_id,)).fetchone()
    if head is None:
        raise KeyError(thread_id)
    if not is_cached(conn, thread_id):
        if api is None:
            raise ValueError("thread not cached and no Google client")
        rows = [_message_row(m) for m in _get_thread(api, thread_id, "full").get("messages") or []]
        with conn:
            conn.execute("DELETE FROM mail_messages WHERE thread_id = ?", (thread_id,))
            conn.executemany(INSERT_MESSAGE, rows)
            # The thread row's count follows what Gmail just returned.
            conn.execute("UPDATE mail_threads SET count = ? WHERE thread_id = ?", (len(rows), thread_id))
    msgs = conn.execute(
        "SELECT * FROM mail_messages WHERE thread_id = ? ORDER BY date_ms, id", (thread_id,)
    ).fetchall()
    return {
        "thread_id": thread_id,
        "subject": head["subject"],
        "messages": [
            {
                "id": m["id"],
                "from_name": m["from_name"],
                "from_addr": m["from_addr"],
                "to": json.loads(m["to_addrs"]),
                "date_ms": m["date_ms"],
                "unread": "UNREAD" in json.loads(m["labels"]),
                "text": m["text"],
                "html": m["html"],
                "attachments": json.loads(m["attachments"]),
            }
            for m in msgs
        ],
    }


# DEC6: Open in Gmail uses this Chrome tab group (made when missing).
GMAIL_GROUP = "classwork"

router = APIRouter(prefix="/api/mail")
LIST_COLUMNS = "thread_id, subject, from_name, from_addr, date_ms, snippet, unread, count"
TRIAGE_COLUMNS = "last_id, triage, triage_by, triage_id"


@router.get("")
def list_mail(
    conn: Conn,
    filter: Literal["all", "unread", "priority"] = "all",
    limit: Annotated[int, Query(ge=1, le=INBOX_LIMIT)] = INBOX_LIMIT,
) -> dict:
    where = {"unread": "WHERE unread = 1", "priority": "WHERE f.thread_id IS NOT NULL"}.get(filter, "")
    cols = ", ".join(f"t.{c}" for c in f"{LIST_COLUMNS}, {TRIAGE_COLUMNS}".split(", "))
    rows = conn.execute(
        f"SELECT {cols}, f.thread_id IS NOT NULL AS priority FROM mail_threads t"
        f" LEFT JOIN mail_flags f ON f.thread_id = t.thread_id {where}"
        " ORDER BY t.date_ms DESC, t.thread_id LIMIT ?",
        (limit,),
    ).fetchall()
    now = int(time.time() * 1000)
    keep = LIST_COLUMNS.split(", ")
    out = []
    for r in rows:
        label, by = shown(r, now)
        out.append(
            {
                **{k: r[k] for k in keep},
                "unread": bool(r["unread"]),
                "priority": bool(r["priority"]),
                "triage": label,
                "triage_by": by,
            }
        )
    return {"threads": out}


class PriorityBody(BaseModel):
    on: bool


@router.put("/{thread_id}/priority")
def set_priority(thread_id: ThreadId, body: PriorityBody, conn: Conn) -> dict:
    """DEC5: flags or unflags a thread. The flag has its own table, so a sync keeps it."""
    if conn.execute("SELECT 1 FROM mail_threads WHERE thread_id = ?", (thread_id,)).fetchone() is None:
        raise HTTPException(404, "No such thread in the inbox")
    with conn:
        if body.on:
            conn.execute(
                "INSERT INTO mail_flags (thread_id, priority_ms) VALUES (?, ?)"
                " ON CONFLICT(thread_id) DO UPDATE SET priority_ms = excluded.priority_ms",
                (thread_id, int(time.time() * 1000)),
            )
        else:
            conn.execute("DELETE FROM mail_flags WHERE thread_id = ?", (thread_id,))
    return {"thread_id": thread_id, "priority": body.on}


@router.get("/threads/{thread_id}")
def get_thread(thread_id: ThreadId, request: Request, conn: Conn) -> dict:
    if conn.execute("SELECT 1 FROM mail_threads WHERE thread_id = ?", (thread_id,)).fetchone() is None:
        raise HTTPException(404, "No such thread in the inbox")
    api = None if is_cached(conn, thread_id) else api_for(request.app)
    try:
        return fetch_thread(conn, api, thread_id)
    except GoogleError as e:
        raise HTTPException(502, f"Gmail said {e.reason}") from None
    except (requests.RequestException, TransportError):  # offline: its message holds the request URL
        raise HTTPException(502, "Gmail did not answer") from None


@router.post("/threads/{thread_id}/original")
async def original(thread_id: ThreadId, request: Request, conn: Conn) -> dict:
    """C6, DEC6: shows the thread in Gmail, in a Gmail tab in the "classwork" tab group or a new one there."""
    row = conn.execute("SELECT message_id FROM mail_threads WHERE thread_id = ?", (thread_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "No such thread in the inbox")
    account = request.app.state.google.account()
    if account is None:
        raise HTTPException(409, NOT_CONNECTED)
    match, hint, hash_, url = thread_url(account, thread_id, row["message_id"] or "")
    answer = await request.app.state.tabs.request(
        "show", match=match, title_hint=hint, hash=hash_, url=url, group=GMAIL_GROUP
    )
    return {"ok": True, "created": bool(answer.get("created"))}
