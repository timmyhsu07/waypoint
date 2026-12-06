"""H1: LeetCode topic tags to my pattern list (docs/plan-prep.md). DP 1D vs 2D can't come from the tags:
dynamic-programming maps to DP 1D, and the Prep page can change a problem's patterns."""

from __future__ import annotations

PATTERNS = [
    "two pointers",
    "sliding window",
    "binary search",
    "BFS/DFS",
    "graphs",
    "union find",
    "trie",
    "heap",
    "monotonic stack",
    "intervals",
    "prefix sums",
    "backtracking",
    "greedy",
    "DP 1D",
    "DP 2D",
    "bit manipulation",
]

TAGS = {
    "two-pointers": "two pointers",
    "sliding-window": "sliding window",
    "binary-search": "binary search",
    "breadth-first-search": "BFS/DFS",
    "depth-first-search": "BFS/DFS",
    "tree": "BFS/DFS",
    "binary-tree": "BFS/DFS",
    "graph": "graphs",
    "topological-sort": "graphs",
    "shortest-path": "graphs",
    "union-find": "union find",
    "trie": "trie",
    "heap-priority-queue": "heap",
    "monotonic-stack": "monotonic stack",
    "monotonic-queue": "monotonic stack",
    "line-sweep": "intervals",
    "prefix-sum": "prefix sums",
    "backtracking": "backtracking",
    "greedy": "greedy",
    "dynamic-programming": "DP 1D",
    "bit-manipulation": "bit manipulation",
}


def patterns_for(tag_slugs: list[str], title: str) -> list[str]:
    """My patterns for a problem, in PATTERNS order, without repeats."""
    found = {TAGS[t] for t in tag_slugs if t in TAGS}
    if "interval" in title.lower():
        found.add("intervals")
    return [p for p in PATTERNS if p in found]
