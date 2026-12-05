"""Request dependencies shared by the routers."""

import sqlite3
from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request

from waypoint.db import connect
from waypoint.llm.router import Router


def get_conn(request: Request) -> Iterator[sqlite3.Connection]:
    """One SQLite connection per request, closed afterwards."""
    conn = connect(request.app.state.settings.db_path)
    try:
        yield conn
    finally:
        conn.close()


Conn = Annotated[sqlite3.Connection, Depends(get_conn)]


def get_llm(request: Request) -> Router:
    """The app's one model router (K6): every model call goes through it."""
    return request.app.state.llm


Llm = Annotated[Router, Depends(get_llm)]
