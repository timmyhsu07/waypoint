"""The Map's right panels (O12): the run log's last rows for Log (11).

Each row is the run log's own text (a result such as "3 threads changed", or a classified error), which is
already safe to log; nothing here reads mail, tabs or windows.
"""

# No `from __future__ import annotations` here: FastAPI resolves route annotations at runtime.

from typing import Annotated

from fastapi import APIRouter, Query

from waypoint.deps import Conn

router = APIRouter(prefix="/api")


@router.get("/runs")
def recent_runs(conn: Conn, limit: Annotated[int, Query(ge=1, le=20)] = 6) -> dict:
    rows = conn.execute(
        """SELECT ts, job, feature_id, model, tokens_in + tokens_out + cache_read + cache_write AS tokens,
                  result, error
           FROM runs ORDER BY id DESC LIMIT ?""",
        (limit,),
    ).fetchall()
    return {"runs": [dict(r) | {"ok": r["error"] is None} for r in rows]}
