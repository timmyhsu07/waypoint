"""K8 accounts API: the Models page's status, the API key, and Test.

The key arrives in a PUT body and goes straight to the Keychain. It is never stored elsewhere, logged,
or sent back, and no error repeats what was sent: the body is read as plain JSON, not through a model
whose validation errors would echo it.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Body, HTTPException, Request

from waypoint.deps import Conn, Llm
from waypoint.llm import cooldowns
from waypoint.llm.keychain import ANTHROPIC_ACCOUNT, KeychainError, valid_api_key
from waypoint.llm.models import PROVIDERS
from waypoint.llm.router import NoModelAvailable, RouterError

router = APIRouter(prefix="/api/models")

BAD_KEY = "That isn't an Anthropic API key (it starts with sk-ant-)"


@router.get("")
def models_status(llm: Llm) -> dict:
    return llm.status()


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
