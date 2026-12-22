import subprocess

import pytest

from waypoint import memory

PS = """
  1 0 100
 10 1 10240
 11 10 20480
 12 11 30720
 20 1 5120
"""


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    monkeypatch.setattr(memory, "_cache", None)
    monkeypatch.setattr(memory, "_last_warn", None)


def test_tree_sum_with_grandchildren():
    table = memory.parse_ps(PS)
    assert memory.tree_mb(table, 10) == 60
    assert memory.tree_mb(table, 20) == 5
    assert memory.tree_mb(table, 999) == 0


def test_split_and_closed(monkeypatch):
    monkeypatch.setattr(memory, "_run_ps", lambda: PS)
    rows = [
        {"id": 1, "mode": "bar"},
        {"id": 2, "mode": "stored"},
        {"id": 3, "mode": "closed"},
        {"id": 4, "mode": "bar"},
    ]
    memory.add_mem_mb(rows, {1: 10, 2: 10, 3: 10, 4: None})
    assert [r["mem_mb"] for r in rows] == [30, 30, None, None]


def test_ps_failure(monkeypatch):
    def boom():
        raise subprocess.TimeoutExpired("ps", 2)

    monkeypatch.setattr(memory, "_run_ps", boom)
    rows = [{"id": 1, "mode": "bar"}, {"id": 2, "mode": "bar"}]
    memory.add_mem_mb(rows, {1: 10, 2: 20})
    assert [r["mem_mb"] for r in rows] == [None, None]


def test_cache_reuse(monkeypatch):
    calls = []
    now = [100.0]
    monkeypatch.setattr(memory, "_run_ps", lambda: calls.append(1) or PS)
    monkeypatch.setattr(memory.time, "monotonic", lambda: now[0])
    memory.rss_by_pid()
    now[0] = 129.0
    memory.rss_by_pid()
    assert len(calls) == 1
    now[0] = 131.0
    memory.rss_by_pid()
    assert len(calls) == 2
