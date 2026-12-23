from datetime import UTC, date, datetime, timedelta

from waypoint.prep import store
from waypoint.prep.stats import coverage, week_minutes

UTC = UTC
TODAY = date(2026, 12, 9)  # a Wednesday; the week runs Mon 12-07 to Sun 12-13


def ms(y, m, d, h=12):
    return int(datetime(y, m, d, h, tzinfo=UTC).timestamp() * 1000)


def session(conn, start, minutes):
    conn.execute(
        "INSERT INTO prep_sessions (start_ms, end_ms, minutes) VALUES (?, ?, ?)",
        (start, start + minutes * 60000, minutes),
    )


def test_week_minutes_adds_sessions_that_start_in_the_week(conn):
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 0
    session(conn, ms(2026, 12, 6, 23), 40)  # Sunday before: out
    session(conn, ms(2026, 12, 7, 0), 30)  # Monday 00:00: in
    session(conn, ms(2026, 12, 13, 23), 20)  # Sunday night: in
    session(conn, ms(2026, 12, 14, 0), 50)  # next Monday: out
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 50
    assert week_minutes(conn, TODAY + timedelta(days=7), UTC)["minutes"] == 50


def test_week_minutes_still_counts_attempts(conn):
    conn.execute(
        "INSERT INTO problems (slug, title, difficulty, url, added_ms) VALUES ('a', 'A', 'Easy', 'u', 0)"
    )
    conn.execute(
        "INSERT INTO attempts (slug, at_ms, verdict, source, minutes)"
        " VALUES ('a', ?, 'Accepted', 'manual', 25)",
        (ms(2026, 12, 8),),
    )
    session(conn, ms(2026, 12, 9), 35)
    assert week_minutes(conn, TODAY, UTC)["minutes"] == 60


def note(conn, slug, category):
    conn.execute(
        "INSERT INTO prep_notes (slug, path, category, title, body, mtime_ms) VALUES (?, ?, ?, ?, '', 0)",
        (slug, f"{slug}.md", category, slug),
    )


def attempt(conn, slug, tags, at_ms, confidence=3):
    store.ensure_problem(conn, slug, tags=tags)
    conn.execute(
        "INSERT INTO attempts (slug, at_ms, verdict, confidence, source)"
        " VALUES (?, ?, 'Accepted', ?, 'manual')",
        (slug, at_ms, confidence),
    )


def rows(conn):
    return {r["pattern"]: r for r in coverage(conn, TODAY, UTC)}


def test_coverage_totals_come_through_the_category_map(conn):
    note(conn, "g1", "Graphs")
    note(conn, "g2", " advanced graphs ")
    note(conn, "t1", "Trees")
    note(conn, "s1", "Stack")
    note(conn, "h1", "Heap / Priority Queue")
    note(conn, "d1", "1-D Dynamic Programming")
    note(conn, "d2", "2-D Dynamic Programming")
    note(conn, "r1", "Tries")
    r = rows(conn)
    totals = {p: r[p]["total"] for p in r if r[p]["total"]}
    assert totals == {
        "graphs": 2,
        "BFS/DFS": 1,
        "monotonic stack": 1,
        "heap": 1,
        "DP 1D": 1,
        "DP 2D": 1,
        "trie": 1,
    }


def test_coverage_total_includes_problems_solved_outside_the_notes(conn):
    note(conn, "n1", "Greedy")
    note(conn, "n2", "Greedy")
    attempt(conn, "n1", ["greedy"], ms(2026, 12, 8))  # in the notes: counted once
    attempt(conn, "other", ["greedy"], ms(2026, 12, 8))
    attempt(conn, "uf", ["union-find"], ms(2026, 12, 8))
    r = rows(conn)
    assert (r["greedy"]["solved"], r["greedy"]["total"]) == (2, 3)
    assert (r["union find"]["solved"], r["union find"]["total"]) == (1, 1)


def test_coverage_ignores_unknown_categories_and_works_without_notes(conn):
    assert [r["total"] for r in rows(conn).values()] == [0] * 16
    note(conn, "a1", "Arrays & Hashing")
    note(conn, "x1", "Something New")
    note(conn, "x2", None)
    assert [r["total"] for r in rows(conn).values()] == [0] * 16


def test_coverage_is_weakest_first(conn):
    old, new = ms(2026, 12, 1), ms(2026, 12, 8)
    # strong (3 solved, confident, recent): heap has the whole set, greedy only 3 of 4
    for i in range(3):
        attempt(conn, f"hp{i}", ["heap-priority-queue"], new)
        attempt(conn, f"gr{i}", ["greedy"], new)
    note(conn, "gr-left", "Greedy")
    # weak, all of their notes solved
    attempt(conn, "tr", ["trie"], new)
    # weak, share 1/2: lower confidence first, none lowest, then the oldest practice
    for slug, tag, category, at_ms, confidence in [
        ("tp", "two-pointers", "Two Pointers", new, 3),
        ("sw", "sliding-window", "Sliding Window", old, 3),
        ("bs", "binary-search", "Binary Search", new, 2),
        ("bt", "backtracking", "Backtracking", new, None),
    ]:
        attempt(conn, slug, [tag], at_ms, confidence)
        note(conn, f"{slug}-left", category)
    order = [r["pattern"] for r in coverage(conn, TODAY, UTC)]
    # nothing solved: share 0, in PATTERNS order
    assert order[:3] == ["BFS/DFS", "graphs", "union find"]
    assert order[-7:] == [
        "backtracking",
        "binary search",
        "sliding window",
        "two pointers",
        "trie",
        "greedy",
        "heap",
    ]
