"""K8 accounts API: the Models page's status, the API key, and Test.

The key arrives in a PUT body and goes straight to the Keychain. It is never stored elsewhere, logged,
or sent back, and no error repeats what was sent: the body is read as plain JSON, not through a model
whose validation errors would echo it.
"""

from datetime import date, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Body, HTTPException, Query, Request

from waypoint.deps import Conn, Llm
from waypoint.llm import cooldowns
from waypoint.llm.jobs import JOBS, reset_order, set_daily_cap, set_order
from waypoint.llm.keychain import ANTHROPIC_ACCOUNT, KeychainError, valid_api_key
from waypoint.llm.models import PROVIDERS
from waypoint.llm.router import NoModelAvailable, RouterError
from waypoint.runlog import usage_by_day

router = APIRouter(prefix="/api/models")

USAGE_DAYS = (7, 14, 30)
BAD_KEY = "That isn't an Anthropic API key (it starts with sk-ant-)"


@router.get("")
def models_status(llm: Llm) -> dict:
    return llm.status()


@router.get("/usage")
def usage(conn: Conn, llm: Llm, days: Annotated[int, Query()] = 14) -> dict:
    """K11: tokens per local day for the last 7, 14 or 30 days (today last), with the cap and API spend."""
    if days not in USAGE_DAYS:
        raise HTTPException(422, "days is 7, 14 or 30")
    today = date.today()
    span = [today - timedelta(days=i) for i in range(days - 1, -1, -1)]
    return {"days": usage_by_day(conn, span), "cap": llm.cap_status()}


@router.put("/anthropic/key")
def save_key(request: Request, conn: Conn, body: Annotated[Any, Body()] = None) -> dict:
    key = body.get("key") if isinstance(body, dict) else None
    key = key.strip() if isinstance(key, str) else ""
    if not valid_api_key(key):
        raise HTTPException(422, BAD_KEY)
    try:
        request.app.state.keychain.write(ANTHROPIC_ACCOUNT, key)
    except KeychainError:
        raise HTTPException(503, "Couldn't save the key in the Keychain") from None
    cooldowns.clear(conn, "anthropic")  # a new key gets a fresh try
    return {"connected": True}


@router.delete("/anthropic/key")
def remove_key(request: Request) -> dict:
    try:
        request.app.state.keychain.delete(ANTHROPIC_ACCOUNT)
    except KeychainError:
        raise HTTPException(503, "Couldn't remove the key from the Keychain") from None
    return {"connected": False}


@router.post("/{provider}/check")
def check_account(provider: str, llm: Llm) -> dict:
    """T3: Test's first step: whether the account is signed in. No model is called, nothing is logged."""
    if provider not in PROVIDERS:
        raise HTTPException(404, "No such account")
    ok, message = llm.check(provider)
    return {"ok": ok, "message": message}


@router.post("/{provider}/test")
def test_account(provider: str, llm: Llm) -> dict:
    # A plain def: FastAPI runs it in its thread pool, since `claude -p` takes seconds.
    if provider not in PROVIDERS:
        raise HTTPException(404, "No such account")
    try:
        r = llm.test(provider)
    except NoModelAvailable as e:
        return {"ok": False, "kind": e.last_kind or e.kind, "message": e.message}
    except RouterError as e:
        return {"ok": False, "kind": e.kind, "message": e.message}
    return {"ok": True, "model": r.model, "ms": r.duration_ms, "tokens": r.tokens_in + r.tokens_out}


@router.put("/jobs/{job}")
def save_order(job: str, conn: Conn, llm: Llm, body: Annotated[Any, Body()] = None) -> dict:
    """K10: the job's models, in order (1-4, none twice). The Test job's can't be changed."""
    if job not in JOBS:
        raise HTTPException(404, "No such job")
    try:
        set_order(conn, job, body.get("order") if isinstance(body, dict) else None)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    return llm.job_status(job)


@router.delete("/jobs/{job}")
def default_order(job: str, conn: Conn, llm: Llm) -> dict:
    """K10: Reset: back to the job's built-in models."""
    if job not in JOBS:
        raise HTTPException(404, "No such job")
    reset_order(conn, job)
    return llm.job_status(job)


@router.put("/cap")
def save_cap(conn: Conn, llm: Llm, body: Annotated[Any, Body()] = None) -> dict:
    """K2: the daily token cap, 10,000 to 1,000,000 in steps of 10,000 (the page's − and + buttons)."""
    try:
        set_daily_cap(conn, body.get("daily_token_cap") if isinstance(body, dict) else None)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    return llm.cap_status()
