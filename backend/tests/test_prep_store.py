"""H1: the review schedule (1, 3, 7, 14, 30 days, then 60-day checks), attempts and the due list."""

from datetime import date, timedelta

import pytest

from waypoint.db import connect, migrate
from waypoint.prep import store
from waypoint.prep.schedule import next_review

TODAY = date(2026, 12, 6)


def ac(confidence=None, hint=False):
    return {"verdict": "Accepted", "confidence": confidence, "hint": hint}


def due_row(step, days_from_today=0):
    return {"step": step, "due_date": (TODAY + timedelta(days=days_from_today)).isoformat()}


@pytest.fixture
def conn(tmp_path):
    c = connect(tmp_path / "w.db")
    migrate(c)
    yield c
    c.close()


def attempt(slug, verdict="Accepted", confidence=3, at_ms=1_000, **kw):
    a = {"slug": slug, "verdict": verdict, "confidence": confidence, "at_ms": at_ms, "source": "manual"}
    return {**a, **kw}


def test_first_accepted_is_due_tomorrow():
    r = next_review(None, ac(4), TODAY)
    assert (r["step"], r["due_date"]) == (0, "2026-12-07")


def test_a_failed_first_attempt_sets_no_review():
    assert next_review(None, {"verdict": "Wrong Answer", "confidence": 2, "hint": False}, TODAY) is None


def test_due_review_steps():
    r = next_review(due_row(0), ac(4), TODAY)
    assert (r["step"], r["due_date"], r["last_result"]) == (1, "2026-12-09", "pass")
    r = next_review(due_row(2), ac(2), TODAY)
    assert (r["step"], r["due_date"], r["last_result"]) == (2, "2026-12-13", "repeat")
    r = next_review(due_row(3), {"verdict": "Wrong Answer", "confidence": 4, "hint": False}, TODAY)
    assert (r["step"], r["due_date"], r["last_result"]) == (0, "2026-12-07", "reset")
    r = next_review(due_row(3), ac(4, hint=True), TODAY)
    assert (r["step"], r["last_result"]) == (0, "reset")
    r = next_review(due_row(1, -2), ac(None), TODAY)  # overdue, no confidence: moves on
    assert (r["step"], r["due_date"]) == (2, "2026-12-13")


def test_the_30_day_step_passes_to_60_day_checks():
    r = next_review(due_row(4), ac(3), TODAY)
    assert (r["step"], r["due_date"]) == (5, (TODAY + timedelta(days=60)).isoformat())
    r = next_review(due_row(5), ac(4), TODAY)
    assert (r["step"], r["due_date"]) == (5, (TODAY + timedelta(days=60)).isoformat())


def test_an_attempt_before_its_due_date_leaves_the_schedule(conn):
    store.ensure_problem(conn, "two-sum")
    store.add_attempt(conn, attempt("two-sum", confidence=4), TODAY)
    before = dict(conn.execute("SELECT * FROM reviews WHERE slug = 'two-sum'").fetchone())
    assert store.add_attempt(conn, attempt("two-sum", "Wrong Answer", at_ms=90_000_000), TODAY) is not None
    after = dict(conn.execute("SELECT * FROM reviews WHERE slug = 'two-sum'").fetchone())
    assert before == after
    assert conn.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 2


def test_a_double_submit_is_one_attempt(conn):
    store.ensure_problem(conn, "two-sum")
    assert store.add_attempt(conn, attempt("two-sum", at_ms=1_000), TODAY) is not None
    assert store.add_attempt(conn, attempt("two-sum", at_ms=50_000), TODAY) is None
    assert store.add_attempt(conn, attempt("two-sum", "Wrong Answer", at_ms=50_000), TODAY) is not None
    assert store.add_attempt(conn, attempt("two-sum", at_ms=70_000), TODAY) is not None


def test_the_due_list_shows_five_oldest_first(conn):
    for i in range(7):
        slug = f"p{i}"
        store.ensure_problem(conn, slug)
        conn.execute(
            "INSERT INTO reviews (slug, step, due_date) VALUES (?, 1, ?)",
            (slug, (TODAY - timedelta(days=i)).isoformat()),
        )
    store.ensure_problem(conn, "later")
    conn.execute("INSERT INTO reviews (slug, step, due_date) VALUES ('later', 1, '2026-12-20')")
    d = store.due(conn, TODAY)
    assert [x["slug"] for x in d["items"]] == ["p6", "p5", "p4", "p3", "p2"]
    assert d["more"] == 2
    assert d["items"][0]["title"] == "P6" and d["items"][0]["url"] == "https://leetcode.com/problems/p6/"


def test_a_due_review_carries_its_patterns_and_last_confidence(conn):
    store.ensure_problem(conn, "two-sum")
    store.set_patterns(conn, "two-sum", ["DP 2D"])
    store.add_attempt(conn, attempt("two-sum", confidence=2, at_ms=1_000), TODAY)
    store.add_attempt(conn, attempt("two-sum", confidence=4, at_ms=90_000_000), TODAY)
    conn.execute("UPDATE reviews SET due_date = ? WHERE slug = 'two-sum'", (TODAY.isoformat(),))
    row = store.due(conn, TODAY)["items"][0]
    assert row["patterns"] == ["DP 2D"]
    assert row["confidence"] == 4


def test_unknown_pattern_names_are_refused(conn):
    store.ensure_problem(conn, "two-sum")
    store.set_patterns(conn, "two-sum", ["DP 2D", "greedy"])
    assert store.problem(conn, "two-sum")["patterns"] == ["greedy", "DP 2D"]
    with pytest.raises(ValueError):
        store.set_patterns(conn, "two-sum", ["vibes"])
    store.set_patterns(conn, "two-sum", None)
    assert store.problem(conn, "two-sum")["patterns"] == []
