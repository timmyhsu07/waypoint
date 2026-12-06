"""H1: the prep tables and the LeetCode tag-to-pattern map."""

from waypoint.db import connect, migrate
from waypoint.prep.patterns import PATTERNS, patterns_for


def test_tags_map_to_my_patterns():
    assert patterns_for(["array", "two-pointers", "sorting"], "3Sum") == ["two pointers"]
    assert patterns_for(["dynamic-programming", "depth-first-search"], "Word Break") == ["BFS/DFS", "DP 1D"]
    assert patterns_for(["array", "sorting"], "Merge Intervals") == ["intervals"]
    assert patterns_for(["tree", "binary-tree", "breadth-first-search"], "Level Order") == ["BFS/DFS"]
    assert patterns_for(["array", "hash-table"], "Two Sum") == []
    assert len(PATTERNS) == 16


def test_migration_7_adds_the_prep_tables(tmp_path):
    conn = connect(tmp_path / "w.db")
    assert migrate(conn) >= 7
    names = {r["name"] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    assert {"problems", "attempts", "reviews"} <= names
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(attempts)")}
    assert {"slug", "at_ms", "verdict", "source", "minutes", "confidence", "hint", "note"} <= cols
    conn.close()
