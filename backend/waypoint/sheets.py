"""G2: my internship Sheet. Add on a story suggestion (G7) writes the role into its next empty row.

This is the only Sheets client: one spreadsheet, the one tab its link's gid names, and three calls: the tab
titles, reading ranges of that tab, and writing single cells of it. Nothing reaches another tab (one holds
passwords). The header row is the first of the tab's top rows with a Company cell, and columns are matched
by their header names; a row goes below the last value of every column it writes, so nothing is overwritten.
The link (spreadsheet ID and gid) is kept in google_state. Sheet contents and the ID are never logged.
"""

from __future__ import annotations

import re
import sqlite3
import threading
from typing import Any, Protocol

import requests
from fastapi import APIRouter, HTTPException, Request
from google.auth.exceptions import RefreshError, TransportError
from google.auth.transport.requests import AuthorizedSession
from google.oauth2.credentials import Credentials
from pydantic import BaseModel

from waypoint import applications
from waypoint.deps import Conn
from waypoint.google_api import get_state, set_state
from waypoint.google_auth import NOT_CONNECTED, SHEETS_SCOPE, NotConnected, is_invalid_grant, sheets_allowed

BASE = "https://sheets.googleapis.com/v4/spreadsheets/"
TIMEOUT_S = 20
HEADER_ROWS = 12
HEADER_LAST_COLUMN = "AZ"
TABS_FIELDS = "sheets.properties(sheetId,title)"
MAX_CELL = 2000

NOT_LINKED = "Link your Sheet first"
BAD_LINK = "That isn't a Google Sheets link"
CONNECT_AGAIN = "Press Connect Google again to allow Sheets"
API_OFF = "Turn on the Google Sheets API in your Google Cloud project"
NO_TAB = "The Sheet has no tab with the link's gid"
NO_HEADER = f"No Company column in the tab's top {HEADER_ROWS} rows"
NOT_FOUND = "Google found no such Sheet"
NO_ANSWER = "Google did not answer"
ALREADY = "Already in the sheet"
TAB_FULL = "The tab is full: add rows at its bottom in Google Sheets"

_ID = re.compile(r"[A-Za-z0-9_-]{20,128}")
_LINK = re.compile(r"https://docs\.google\.com/spreadsheets/d/([A-Za-z0-9_-]{20,128})(?:[/?#].*)?")
_GID = re.compile(r"[#?&]gid=(\d{1,12})(?!\d)")
_RANGE = re.compile(r"[A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}(?:[1-9]\d{0,6})?)?")
_CELL = re.compile(r"[A-Z]{1,3}[1-9]\d{0,6}")

# Our fields, by the header names that mean them (matched whole, case and spacing aside, trailing ?:*. off;
# a header "Details / Apply Link" matches by either half). In this order a field claims its column first.
FIELDS: dict[str, tuple[str, ...]] = {
    "company": ("company", "company name", "firm", "organization", "employer"),
    "role": ("position", "role", "title", "job title", "position title", "role title"),
    "link": ("link", "links", "apply link", "application link", "posting", "posting link", "job link", "url"),
    "deadline": ("deadline", "due", "due date", "application deadline", "closes", "close date"),
    "track": ("track",),
    "added": ("date added", "added", "added on", "found", "found on", "date found", "checked on"),
    "source": ("source", "found via", "found through"),
    "notes": ("notes", "note", "comments", "details"),
}
NEVER = "password"  # a column whose header says password is never matched, so never read or written
TRACKS = {"quant": "Quant", "swe": "SWE", "ml": "ML", "other": "Other"}


class SheetError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status, self.message = status, message


def parse_link(url: str) -> tuple[str, int]:
    """(spreadsheet ID, gid) from a Sheets link; gid 0, the first tab, when the link names none."""
    url = url.strip()
    m = _LINK.fullmatch(url)
    if not m:
        raise SheetError(422, BAD_LINK)
    g = _GID.search(url)
    return m.group(1), int(g.group(1)) if g else 0


def quote_tab(tab: str) -> str:
    return "'" + tab.replace("'", "''") + "'"


def column_letter(i: int) -> str:
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def _name(cell: Any) -> str:
    return " ".join(str(cell).split()).casefold().rstrip("?:*. ")


def _names(cell: Any) -> set[str]:
    """A header's names: the whole, and each half around a /. None for a password column."""
    whole = _name(cell)
    if NEVER in whole:
        return set()
    return {whole, *(_name(part) for part in whole.split("/"))}


def find_columns(rows: list[list[str]]) -> tuple[int, dict[str, int]]:
    """The header row (1-based) and each matched field's column (0-based); two fields may share one."""
    for i, row in enumerate(rows[:HEADER_ROWS]):
        names = [_names(c) for c in row]
        if not any(n & set(FIELDS["company"]) for n in names):
            continue
        cols: dict[str, int] = {}
        for field, alts in FIELDS.items():
            j = next((j for j, n in enumerate(names) if n & set(alts)), None)
            if j is not None:
                cols[field] = j
        return i + 1, cols
    raise SheetError(422, NO_HEADER)


class Session(Protocol):
    def get(self, url: str, params: dict | None = None, timeout: float | None = None) -> Any: ...
    def post(self, url: str, json: dict | None = None, timeout: float | None = None) -> Any: ...


def _refusal(resp: Any) -> SheetError:
    try:
        err = resp.json().get("error") or {}
    except (ValueError, AttributeError):
        err = {}
    err = err if isinstance(err, dict) else {}
    message = str(err.get("message") or "")
    reasons = {str(d.get("reason")) for d in err.get("details") or [] if isinstance(d, dict)}
    reasons |= {str(d.get("reason")) for d in err.get("errors") or [] if isinstance(d, dict)}
    if reasons & {"SERVICE_DISABLED", "accessNotConfigured"} or "has not been used" in message:
        return SheetError(503, API_OFF)
    if reasons & {"ACCESS_TOKEN_SCOPE_INSUFFICIENT", "insufficientPermissions"}:
        return SheetError(409, CONNECT_AGAIN)
    if resp.status_code == 400 and "Unable to parse range" in message:
        return SheetError(409, NO_TAB)
    if resp.status_code == 400 and "exceeds grid limits" in message:
        return SheetError(409, TAB_FULL)
    if resp.status_code == 404:
        return SheetError(404, NOT_FOUND)
    return SheetError(502, f"Google Sheets said {resp.status_code}")


class SheetsApi:
    """SheetsApi(AuthorizedSession(creds), sheet_id): the one spreadsheet's tabs, and one tab's ranges."""

    def __init__(self, session: Session, sheet_id: str) -> None:
        if not _ID.fullmatch(sheet_id):
            raise ValueError("spreadsheet ID not allowed")
        self._session = session
        self._url = BASE + sheet_id

    def _check(self, tab: str, ranges: Any, pattern: re.Pattern) -> None:
        prefix = quote_tab(tab) + "!"
        for r in ranges:
            if not (r.startswith(prefix) and pattern.fullmatch(r[len(prefix) :])):
                raise ValueError("Sheet range not allowed")

    def _call(self, method: str, url: str, **kw: Any) -> dict:
        try:
            resp = getattr(self._session, method)(url, timeout=TIMEOUT_S, **kw)
        except RefreshError as e:  # a refused grant: the next sync signs Waypoint out
            raise SheetError(503, NOT_CONNECTED if is_invalid_grant(e) else NO_ANSWER) from None
        except (requests.RequestException, TransportError):
            raise SheetError(503, NO_ANSWER) from None
        if resp.status_code >= 400:
            raise _refusal(resp)
        return resp.json()

    def tabs(self) -> dict[int, str]:
        """Each tab's gid and title: no cell of any tab."""
        body = self._call("get", self._url, params={"fields": TABS_FIELDS})
        return {
            int(s["properties"]["sheetId"]): str(s["properties"]["title"]) for s in body.get("sheets", [])
        }

    def read(self, tab: str, ranges: list[str], major: str = "ROWS") -> list[list[list[str]]]:
        self._check(tab, ranges, _RANGE)
        if major not in ("ROWS", "COLUMNS"):
            raise ValueError("majorDimension not allowed")
        body = self._call(
            "get", self._url + "/values:batchGet", params={"ranges": list(ranges), "majorDimension": major}
        )
        return [vr.get("values", []) for vr in body.get("valueRanges", [])]

    def write(self, tab: str, cells: dict[str, str]) -> None:
        """Single cells only, as if typed (dates and links stay dates and links)."""
        self._check(tab, cells, _CELL)
        data = [{"range": r, "values": [[v]]} for r, v in cells.items()]
        self._call(
            "post", self._url + "/values:batchUpdate", json={"valueInputOption": "USER_ENTERED", "data": data}
        )


def _cell(value: str) -> str:
    """Typed as text when it would be a formula: story text comes from a model reading pictures."""
    value = str(value)[:MAX_CELL]
    return "'" + value if value[:1] in ("=", "+", "-", "@") else value


def _tab(api: Any, gid: int) -> str:
    tab = api.tabs().get(gid)
    if tab is None:
        raise SheetError(409, NO_TAB)
    return tab


def _header(api: Any, tab: str) -> tuple[int, dict[str, int]]:
    (rows,) = api.read(tab, [f"{quote_tab(tab)}!A1:{HEADER_LAST_COLUMN}{HEADER_ROWS}"])
    return find_columns(rows)


def columns(api: Any, gid: int) -> dict:
    """What Add would write where: our field names and column letters, never a cell."""
    tab = _tab(api, gid)
    header, cols = _header(api, tab)
    return {"tab": tab, "header_row": header, "columns": {f: column_letter(c) for f, c in cols.items()}}


_lock = threading.Lock()  # two Adds at once must not pick the same row


def append(api: Any, gid: int, fields: dict[str, str | None]) -> dict:
    """Writes the fields that have a column into the row below the last value of each of those columns;
    refuses a company and role already in the Sheet. Returns the tab and the row."""
    with _lock:
        tab = _tab(api, gid)
        header, cols = _header(api, tab)
        fields = dict(fields)
        if "source" not in cols and not fields.get("notes"):
            fields["notes"] = fields.get("source")
        want: dict[str, str] = {}
        for f in FIELDS:  # one field per column: the first in FIELDS with a value
            v = fields.get(f)
            if f in cols and v and cols[f] not in {cols[w] for w in want}:
                want[f] = v
        used = sorted(
            {cols[f] for f in want} | {cols["company"]} | ({cols["role"]} if "role" in cols else set())
        )
        q = quote_tab(tab)
        found = api.read(
            tab, [f"{q}!{column_letter(c)}{header + 1}:{column_letter(c)}" for c in used], "COLUMNS"
        )
        values = {c: (v[0] if v else []) for c, v in zip(used, found, strict=True)}
        companies = values[cols["company"]]
        roles = values.get(cols["role"], []) if "role" in cols else []
        for i, company in enumerate(companies):
            role = roles[i] if i < len(roles) else ""
            if str(company).strip() and applications.same(
                fields["company"] or "", fields.get("role") or "", company, role
            ):
                raise SheetError(409, ALREADY)
        row = header + 1 + max(len(v) for v in values.values())
        api.write(tab, {f"{q}!{column_letter(cols[f])}{row}": _cell(v) for f, v in want.items()})
        return {"tab": tab, "row": row}


def session_sheets(creds: Credentials, sheet_id: str) -> SheetsApi:
    return SheetsApi(AuthorizedSession(creds), sheet_id)


def _link(conn: sqlite3.Connection) -> tuple[str, int] | None:
    sheet_id, gid = get_state(conn, "sheet_id"), get_state(conn, "sheet_gid")
    return (sheet_id, int(gid)) if sheet_id and gid is not None else None


def client(app: Any, conn: sqlite3.Connection) -> tuple[Any, int]:
    """The linked Sheet's client and the tab's gid; SheetError when unlinked, signed out or not allowed."""
    link = _link(conn)
    if link is None:
        raise SheetError(409, NOT_LINKED)
    try:
        creds = app.state.google.credentials()
    except NotConnected:
        raise SheetError(503, NOT_CONNECTED) from None
    except (RefreshError, TransportError):
        raise SheetError(503, NO_ANSWER) from None
    if not sheets_allowed(creds):
        raise SheetError(409, CONNECT_AGAIN)
    return app.state.sheets_factory(creds, link[0]), link[1]


router = APIRouter(prefix="/api/sheet")


class LinkIn(BaseModel):
    url: str


def _state(request: Request, conn: sqlite3.Connection) -> dict:
    """No network: the link, and whether the stored sign-in allowed Sheets."""
    link = _link(conn)
    auth = request.app.state.google
    connected = auth.status()["connected"]
    return {
        "linked": link is not None,
        "gid": link[1] if link else None,
        "connected": connected,
        "allowed": connected and SHEETS_SCOPE in auth.granted_scopes(),
    }


@router.get("")
def sheet_state(request: Request, conn: Conn) -> dict:
    return _state(request, conn)


@router.put("")
def link_sheet(body: LinkIn, request: Request, conn: Conn) -> dict:
    try:
        sheet_id, gid = parse_link(body.url)
    except SheetError as e:
        raise HTTPException(e.status, e.message) from None
    set_state(conn, "sheet_id", sheet_id, commit=False)
    set_state(conn, "sheet_gid", str(gid))
    return _state(request, conn)


@router.delete("")
def unlink_sheet(request: Request, conn: Conn) -> dict:
    set_state(conn, "sheet_id", None, commit=False)
    set_state(conn, "sheet_gid", None)
    return _state(request, conn)


@router.get("/columns")
def sheet_columns(request: Request, conn: Conn) -> dict:
    """Reads the tab titles and the header rows only: which of our fields Add would write, and where."""
    try:
        api, gid = client(request.app, conn)
        return columns(api, gid)
    except SheetError as e:
        raise HTTPException(e.status, e.message) from None
