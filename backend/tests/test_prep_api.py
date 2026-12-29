"""H2 pattern coverage, H4 weekly hours and the /api/prep routes. Code only: no model call."""

from datetime import date, datetime, timedelta

from waypoint.db import connect
from waypoint.prep import stats, store
from waypoint.prep.store import slug_from
from waypoint.today import digest

TODAY = date(2026, 12, 6)  # a Sunday: ISO week 2026-W49 runs Mon 11-30 to Sun 12-06


def at(d: date, hour: int = 12) -> int:
    return int(datetime(d.year, d.month, d.day, hour).timestamp() * 1000)


def solve(conn, slug, tags, day, confidence=3, minutes=None, verdict="Accepted"):
    store.ensure_problem(conn, slug, tags=tags)
    a = {"slug": slug, "verdict": verdict, "confidence": confidence, "minutes": minutes}
    store.add_attempt(conn, {**a, "at_ms": at(day), "source": "manual"}, day)


def test_slug_from_url():
    assert slug_from("two-sum") == "two-sum"
    assert slug_from("  Two-Sum ") == "two-sum"
    assert slug_from("https://leetcode.com/problems/two-sum/description/?envType=daily") == "two-sum"
    assert slug_from("leetcode.com/problems/lru-cache") == "lru-cache"
    assert slug_from("https://www.leetcode.com/problems/3sum/#x") == "3sum"
    assert slug_from("https://neetcode.io/problems/two-integer-sum") == "two-integer-sum"
    assert slug_from("https://www.neetcode.io/problems/3sum/question?list=neetcode150") == "3sum"
    assert slug_from("neetcode.io/problems/lru-cache#x") == "lru-cache"
    for bad in [
        "",
        "two sum",
        "https://example.com/problems/two-sum/",
        "https://neetcode.com/problems/two-sum",
        "https://evil.io/neetcode.io/problems/a",
        "../etc",
        "-x",
        "a" * 200,
    ]:
        assert slug_from(bad) is None


def test_coverage_marks_weak_patterns(conn):
    five_ago, long_ago = TODAY - timedelta(days=5), TODAY - timedelta(days=22)
    for s in ["a", "b"]:
        solve(conn, f"tp-{s}", ["two-pointers"], five_ago)
    for s in ["a", "b", "c"]:
        solve(conn, f"hp-{s}", ["heap-priority-queue"], five_ago)
        solve(conn, f"tr-{s}", ["trie"], long_ago)
    for s, c in [("a", 2), ("b", 2), ("c", 3)]:
        solve(conn, f"bs-{s}", ["binary-search"], five_ago, confidence=c)
    rows = {r["pattern"]: r for r in stats.coverage(conn, TODAY)}
    assert (rows["two pointers"]["solved"], rows["two pointers"]["weak"]) == (2, True)
    assert (rows["heap"]["solved"], rows["heap"]["avg_confidence"], rows["heap"]["weak"]) == (3, 3.0, False)
    assert rows["trie"]["weak"] is True
    assert rows["binary search"]["weak"] is True  # average 2.33
    assert rows["greedy"] == {
        "pattern": "greedy",
        "solved": 0,
        "total": 0,
        "avg_confidence": None,
        "last_ms": None,
        "weak": True,
    }
    order = [r["pattern"] for r in stats.coverage(conn, TODAY)]
    assert order.index("heap") == len(order) - 1  # the one strong pattern comes last


def test_a_wrong_answer_is_not_solved(conn):
    solve(conn, "tp-a", ["two-pointers"], TODAY, verdict="Wrong Answer")
    rows = {r["pattern"]: r for r in stats.coverage(conn, TODAY)}
    assert rows["two pointers"]["solved"] == 0 and rows["two pointers"]["last_ms"] is not None


def test_week_minutes_sum_this_iso_week(conn):
    solve(conn, "a", [], date(2026, 11, 30), minutes=40)  # Monday of this week
    solve(conn, "b", [], TODAY, minutes=25)
    solve(conn, "c", [], date(2026, 11, 29), minutes=90)  # last Sunday
    solve(conn, "d", [], TODAY, minutes=None)
    assert stats.week_minutes(conn, TODAY) == {"week": "2026-W49", "minutes": 65, "target": [720, 900]}


def test_add_an_attempt_and_read_it_back(client):
    r = client.post(
        "/api/prep/attempts",
        json={
            "problem": "https://leetcode.com/problems/two-sum/",
            "verdict": "Accepted",
            "confidence": 4,
            "minutes": 20,
            "note": "hash map",
        },
    )
    assert r.status_code == 201, r.text
    assert (r.json()["slug"], r.json()["source"]) == ("two-sum", "manual")
    body = client.get("/api/prep").json()
    assert set(body) == {"due", "more", "recent", "coverage", "week", "timer", "notes", "probability"}
    assert [a["slug"] for a in body["recent"]] == ["two-sum"]
    assert body["recent"][0]["title"] == "Two Sum"
    assert body["week"]["minutes"] == 20
    assert body["due"] == [] and body["more"] == 0  # due tomorrow


def test_bad_attempts_are_422(client):
    for bad in [
        {"problem": "not a slug!", "verdict": "Accepted"},
        {"problem": "two-sum", "verdict": "Nailed it"},
        {"problem": "two-sum", "verdict": "Accepted", "confidence": 5},
        {"problem": "two-sum", "verdict": "Accepted", "minutes": 0},
    ]:
        assert client.post("/api/prep/attempts", json=bad).status_code == 422, bad


def test_a_duplicate_attempt_is_409(client):
    body = {"problem": "two-sum", "verdict": "Accepted", "confidence": 3}
    assert client.post("/api/prep/attempts", json=body).status_code == 201
    r = client.post("/api/prep/attempts", json=body)
    assert r.status_code == 409 and r.json()["detail"] == "Already logged"


def test_a_new_problem_gets_its_details_looked_up(client):
    asked = []

    class Fake:
        def question(self, slug):
            asked.append(slug)
            return {"title": "Pair Sum Finder", "difficulty": "Medium", "tags": ["two-pointers"]}

    client.app.state.leetcode = Fake()
    client.post("/api/prep/attempts", json={"problem": "pair-sum-finder", "verdict": "Accepted"})
    client.post("/api/prep/attempts", json={"problem": "pair-sum-finder", "verdict": "Wrong Answer"})
    assert asked == ["pair-sum-finder"]
    row = client.get("/api/prep").json()["recent"][0]
    assert (row["title"], row["difficulty"], row["patterns"]) == (
        "Pair Sum Finder",
        "Medium",
        ["two pointers"],
    )


def test_pattern_override_round_trip(client):
    client.post("/api/prep/attempts", json={"problem": "two-sum", "verdict": "Accepted"})
    r = client.put("/api/prep/problems/two-sum/patterns", json={"patterns": ["DP 2D", "greedy"]})
    assert r.status_code == 200 and r.json()["patterns"] == ["greedy", "DP 2D"]
    assert client.get("/api/prep").json()["recent"][0]["patterns"] == ["greedy", "DP 2D"]
    assert client.put("/api/prep/problems/two-sum/patterns", json={"patterns": ["vibes"]}).status_code == 422
    assert client.put("/api/prep/problems/nope/patterns", json={"patterns": None}).status_code == 404
    r = client.put("/api/prep/problems/two-sum/patterns", json={"patterns": None})
    assert r.json()["patterns"] == []


def test_today_counts_due_reviews(conn):
    now = datetime(2026, 12, 6, 9, 0).astimezone()
    assert digest(conn, now)["prep"] == {"due": 0, "first": None}
    for i, slug in enumerate(["old", "new"]):
        store.ensure_problem(conn, slug)
        conn.execute(
            "INSERT INTO reviews (slug, step, due_date) VALUES (?, 1, ?)",
            (slug, (TODAY - timedelta(days=2 - i)).isoformat()),
        )
    conn.commit()
    p = digest(conn, now)["prep"]
    assert p == {
        "due": 2,
        "first": {"slug": "old", "title": "Old", "url": "https://leetcode.com/problems/old/"},
    }


def dump(path) -> list[str]:
    c = connect(path)
    try:
        return list(c.iterdump())
    finally:
        c.close()


def test_get_prep_changes_nothing(client, settings):
    client.post("/api/prep/attempts", json={"problem": "two-sum", "verdict": "Accepted"})
    before = dump(settings.db_path)
    client.get("/api/prep")
    client.get("/api/prep")
    assert dump(settings.db_path) == before
