"""H1: the public problem details lookup. No account, no cookie, no writes (docs/plan-prep.md)."""

import json
from pathlib import Path

import pytest
import requests

from waypoint.db import connect, migrate
from waypoint.prep import store
from waypoint.prep.leetcode import LeetCode, LeetCodeError, fill_details

RECORDED = json.loads((Path(__file__).parent / "fixtures" / "leetcode_question.json").read_text())


class FakeLeetCode(requests.adapters.BaseAdapter):
    """Answers every request with one body and keeps what was sent."""

    def __init__(self, body, status=200, fail=False):
        super().__init__()
        self.body, self.status, self.fail, self.sent = body, status, fail, []

    def send(self, request, **kw):
        self.sent.append((request, kw))
        if self.fail:
            raise requests.ConnectionError("offline")
        r = requests.Response()
        r.status_code = self.status
        r._content = json.dumps(self.body).encode()
        r.request, r.url = request, request.url
        return r

    def close(self):
        pass


def client(body, **kw):
    fake = FakeLeetCode(body, **kw)
    s = requests.Session()
    s.mount("https://", fake)
    return LeetCode(s), fake, s


@pytest.fixture
def conn(tmp_path):
    c = connect(tmp_path / "w.db")
    migrate(c)
    yield c
    c.close()


def test_question_reads_the_recorded_response():
    lc, _, _ = client(RECORDED)
    q = lc.question("pair-sum-finder")
    assert q == {"title": "Pair Sum Finder", "difficulty": "Medium", "tags": ["array", "two-pointers"]}


def test_requests_carry_no_cookie():
    lc, fake, s = client(RECORDED)
    s.cookies.set("csrftoken", "abc", domain="leetcode.com")  # as if a response had set one
    lc.question("pair-sum-finder")
    lc.question("pair-sum-finder")
    for req, kw in fake.sent:
        assert req.method == "POST" and req.url == "https://leetcode.com/graphql"
        assert "Cookie" not in req.headers
        assert req.headers["Referer"] == "https://leetcode.com"
        assert kw["timeout"] == 10
        assert json.loads(req.body)["variables"] == {"titleSlug": "pair-sum-finder"}


def test_an_unknown_problem_is_none():
    lc, _, _ = client({"data": {"question": None}})
    assert lc.question("no-such-problem") is None


@pytest.mark.parametrize(
    "kw",
    [
        {"body": {}, "status": 500},
        {"body": {"errors": [{"message": "rate limited"}]}},
        {"body": {}, "fail": True},
    ],
)
def test_failures_raise_leetcode_error(kw):
    lc, _, _ = client(kw.pop("body"), **kw)
    with pytest.raises(LeetCodeError):
        lc.question("pair-sum-finder")


def test_details_are_looked_up_once(conn):
    lc, fake, _ = client(RECORDED)
    store.ensure_problem(conn, "pair-sum-finder")
    assert fill_details(conn, lc, "pair-sum-finder") is True
    p = store.problem(conn, "pair-sum-finder")
    assert (p["title"], p["difficulty"], p["patterns"]) == ("Pair Sum Finder", "Medium", ["two pointers"])
    assert fill_details(conn, lc, "pair-sum-finder") is False
    assert len(fake.sent) == 1


def test_a_failed_lookup_keeps_the_problem(conn):
    lc, _, _ = client({}, fail=True)
    store.ensure_problem(conn, "pair-sum-finder")
    assert fill_details(conn, lc, "pair-sum-finder") is False
    p = store.problem(conn, "pair-sum-finder")
    assert (p["title"], p["difficulty"]) == ("Pair Sum Finder", None)
