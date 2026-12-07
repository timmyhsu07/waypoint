"""G1: internship applications, one row per company and role, moved through the stages by hand.

Plain code, zero tokens. Company names, roles and links are personal: never in a log.
"""

import sqlite3
import time
from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, StringConstraints, field_validator

from waypoint.deps import Conn

STAGES = ["open", "applied", "oa", "interview", "offer"]
CLOSED = ["rejected", "withdrawn"]
ALL_STAGES = STAGES + CLOSED
ALREADY = "Already tracked"

Stage = Literal["open", "applied", "oa", "interview", "offer", "rejected", "withdrawn"]
Track = Literal["quant", "swe", "ml", "other"]
Company = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Url = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]


def _key(s: str) -> str:
    return " ".join((s or "").split()).casefold()


def same(company: str, role: str, other_company: str, other_role: str) -> bool:
    """Same company (case and spacing aside) and the same role, or a role left out on either side."""
    if _key(company) != _key(other_company):
        return False
    return not role.strip() or not other_role.strip() or _key(role) == _key(other_role)


def next_stage(stage: str) -> str:
    """Open → Applied → OA → Interview → Offer; Offer, Rejected and Withdrawn stay."""
    if stage not in STAGES or stage == "offer":
        return stage
    return STAGES[STAGES.index(stage) + 1]


def _web(v: str | None) -> str | None:
    if v is not None and not v.lower().startswith(("http://", "https://")):
        raise ValueError("Links must start with http:// or https://")
    return v


class AppIn(BaseModel):
    company: Company
    role: Short = ""
    track: Track | None = None
    stage: Stage = "open"
    open_date: date | None = None
    verified: bool = False
    source_url: Url | None = None
    deadline: date | None = None
    referral: Short | None = None
    note: Note | None = None

    _check_url = field_validator("source_url")(_web)


class AppPatch(BaseModel):
    """Only the fields sent change; null clears an optional one."""

    company: Company | None = None
    role: Short | None = None
    track: Track | None = None
    stage: Stage | None = None
    open_date: date | None = None
    verified: bool | None = None
    source_url: Url | None = None
    deadline: date | None = None
    referral: Short | None = None
    note: Note | None = None

    _check_url = field_validator("source_url")(_web)


_COLUMNS = (
    "id, company, role, track, stage, open_date, verified, source_url, deadline, referral, note, created_ms,"
    " stage_ms"
)
_ORDER = (
    "ORDER BY CASE stage "
    + " ".join(f"WHEN '{s}' THEN {i}" for i, s in enumerate(ALL_STAGES))
    + " END, deadline IS NULL, deadline, company COLLATE NOCASE, role COLLATE NOCASE, id"
)


def _now_ms() -> int:
    return int(time.time() * 1000)


def _shape(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["verified"] = bool(d["verified"])
    return d


def all_applications(conn: sqlite3.Connection) -> list[dict]:
    return [_shape(r) for r in conn.execute(f"SELECT {_COLUMNS} FROM applications {_ORDER}")]


def get(conn: sqlite3.Connection, app_id: int) -> dict:
    row = conn.execute(f"SELECT {_COLUMNS} FROM applications WHERE id = ?", (app_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "No such application")
    return _shape(row)


def _stored(fields: dict[str, Any]) -> dict[str, Any]:
    out = dict(fields)
    for k in ("open_date", "deadline"):
        if isinstance(out.get(k), date):
            out[k] = out[k].isoformat()
    if "verified" in out and out["verified"] is not None:
        out["verified"] = int(out["verified"])
    return out


def add(conn: sqlite3.Connection, body: AppIn, now_ms: int | None = None) -> dict:
    now = now_ms if now_ms is not None else _now_ms()
    fields = _stored(body.model_dump())
    cols = ", ".join([*fields, "created_ms", "stage_ms"])
    marks = ", ".join("?" * (len(fields) + 2))
    try:
        with conn:
            cur = conn.execute(
                f"INSERT INTO applications ({cols}) VALUES ({marks})", (*fields.values(), now, now)
            )
    except sqlite3.IntegrityError:
        raise HTTPException(409, ALREADY) from None
    return get(conn, cur.lastrowid)


def update(conn: sqlite3.Connection, app_id: int, fields: dict[str, Any]) -> dict:
    current = get(conn, app_id)
    if "company" in fields and fields["company"] is None:
        raise HTTPException(422, "An application needs a company")
    if "role" in fields and fields["role"] is None:
        fields["role"] = ""
    if "verified" in fields and fields["verified"] is None:
        fields["verified"] = False
    if "stage" in fields and fields["stage"] is None:
        del fields["stage"]
    fields = _stored(fields)
    if "stage" in fields and fields["stage"] != current["stage"]:
        fields["stage_ms"] = _now_ms()
    if fields:
        sets = ", ".join(f"{k} = ?" for k in fields)
        try:
            with conn:
                conn.execute(f"UPDATE applications SET {sets} WHERE id = ?", (*fields.values(), app_id))
        except sqlite3.IntegrityError:
            raise HTTPException(409, ALREADY) from None
    return get(conn, app_id)


router = APIRouter(prefix="/api/applications")


@router.get("")
def list_applications(conn: Conn) -> dict:
    apps = all_applications(conn)
    counts = {s: 0 for s in ALL_STAGES}
    for a in apps:
        counts[a["stage"]] += 1
    return {"applications": apps, "counts": counts}


@router.post("", status_code=201)
def create_application(body: AppIn, conn: Conn) -> dict:
    return add(conn, body)


@router.patch("/{app_id}")
def patch_application(app_id: int, body: AppPatch, conn: Conn) -> dict:
    return update(conn, app_id, {k: getattr(body, k) for k in body.model_fields_set})


@router.post("/{app_id}/advance")
def advance(app_id: int, conn: Conn) -> dict:
    return update(conn, app_id, {"stage": next_stage(get(conn, app_id)["stage"])})


@router.delete("/{app_id}", status_code=204)
def delete_application(app_id: int, conn: Conn) -> Response:
    get(conn, app_id)
    with conn:
        conn.execute("DELETE FROM applications WHERE id = ?", (app_id,))
    return Response(status_code=204)
