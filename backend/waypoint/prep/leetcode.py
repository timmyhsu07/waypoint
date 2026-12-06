"""H1: LeetCode's public problem details. Read-only and signed out: no account, no cookie, no writes.

A problem added by hand gets its title, difficulty and tags from `question(titleSlug)` once; after that
the row is kept. The submissions sync is left for later (no LeetCode account, 2026-12-06)."""

from __future__ import annotations

import sqlite3

import requests

from waypoint.prep import store

URL = "https://leetcode.com/graphql"
HEADERS = {"Referer": "https://leetcode.com", "Content-Type": "application/json"}
TIMEOUT = 10
QUESTION = (
    "query q($titleSlug: String!) {"
    " question(titleSlug: $titleSlug) { title titleSlug difficulty topicTags { name slug } } }"
)


class LeetCodeError(Exception):
    pass


class LeetCode:
    def __init__(self, session: requests.Session | None = None):
        self.session = session or requests.Session()

    def _post(self, query: str, variables: dict) -> dict:
        self.session.cookies.clear()  # never send back a cookie LeetCode set
        try:
            r = self.session.post(
                URL, json={"query": query, "variables": variables}, headers=HEADERS, timeout=TIMEOUT
            )
        except requests.RequestException as e:
            raise LeetCodeError(f"LeetCode unreachable: {type(e).__name__}") from None
        if r.status_code != 200:
            raise LeetCodeError(f"LeetCode answered {r.status_code}")
        try:
            body = r.json()
        except ValueError:
            raise LeetCodeError("LeetCode sent something other than JSON") from None
        if body.get("errors"):
            raise LeetCodeError("LeetCode refused the query")
        if "data" not in body:
            raise LeetCodeError("LeetCode's answer has no data")
        return body["data"]

    def question(self, slug: str) -> dict | None:
        """{title, difficulty, tags: tag slugs}, or None for a problem LeetCode doesn't have."""
        q = self._post(QUESTION, {"titleSlug": slug}).get("question")
        if not q:
            return None
        return {
            "title": q.get("title"),
            "difficulty": q.get("difficulty"),
            "tags": [t["slug"] for t in q.get("topicTags") or []],
        }


def fill_details(conn: sqlite3.Connection, client: LeetCode, slug: str) -> bool:
    """Look up a problem that has no difficulty yet. True when its row changed. A failed lookup keeps
    the row as it is; the next attempt on it tries again."""
    p = store.problem(conn, slug)
    if p is None or p["difficulty"]:
        return False
    try:
        q = client.question(slug)
    except LeetCodeError:
        return False
    if q is None:
        return False
    store.ensure_problem(conn, slug, title=q["title"], difficulty=q["difficulty"], tags=q["tags"])
    return True
