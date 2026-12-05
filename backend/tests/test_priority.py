"""D4: priority from due date, importance and days since the task was last touched."""

from datetime import date, datetime

import pytest

from waypoint.priority import is_hot, priority, rank

TODAY = date(2026, 12, 5)


@pytest.mark.parametrize(
    ("due", "importance", "touched", "score"),
    [
        (TODAY, 2, TODAY, 115),
        (date(2026, 12, 6), 3, TODAY, 118),
        (date(2026, 12, 12), 2, date(2026, 12, 2), 37),
        (None, 3, date(2026, 11, 15), 50),
        (date(2026, 12, 3), 1, TODAY, 110),
        (date(2026, 11, 1), 2, TODAY, 165),
    ],
)
def test_priority_scores(due, importance, touched, score):
    assert priority(due, importance, touched, TODAY) == score


def test_hot():
    assert is_hot(date(2026, 12, 3), 1, TODAY)  # overdue
    assert is_hot(TODAY, 1, TODAY)
    assert is_hot(date(2026, 12, 6), 1, TODAY)  # tomorrow
    assert not is_hot(date(2026, 12, 7), 2, TODAY)
    assert is_hot(None, 3, TODAY)
    assert not is_hot(None, 2, TODAY)


def ms(d: date) -> int:
    return int(datetime(d.year, d.month, d.day, 12).timestamp() * 1000)


def task(id: int, due: str | None, *, importance: int = 2, created: int = 0) -> dict:
    return {
        "id": id,
        "due": due,
        "importance": importance,
        "touched_ms": ms(TODAY),
        "created_ms": created,
    }


def test_rank_breaks_ties_by_due_then_age():
    a = task(1, "2026-12-10", created=5)  # 40 + 15 = 55
    b = task(2, "2026-12-10", created=1)  # 55, and older than a
    c = task(3, None)  # 15
    d = task(4, "2026-12-11", importance=3)  # 28 + 30 = 58
    ranked = rank([a, b, c, d], TODAY)
    assert [t["id"] for t in ranked] == [4, 2, 1, 3]
    assert [t["score"] for t in ranked] == [58, 55, 55, 15]
    assert [t["hot"] for t in ranked] == [True, False, False, False]
    # Equal scores: a dated task comes before one with no due date.
    undated = task(5, None, importance=3)  # 30
    dated = task(6, "2026-12-11", importance=1, created=9)  # 28 + 0, touched yesterday: + 2 = 30
    dated["touched_ms"] = ms(date(2026, 12, 4))
    assert [t["id"] for t in rank([undated, dated], TODAY)] == [6, 5]


def test_open_tasks_come_ranked(client):
    low = client.post("/api/tasks", json={"title": "low", "importance": 1}).json()
    soon = client.post("/api/tasks", json={"title": "soon", "due": date.today().isoformat()}).json()
    high = client.post("/api/tasks", json={"title": "high", "importance": 3}).json()
    rows = client.get("/api/tasks").json()["tasks"]
    assert [t["id"] for t in rows] == [soon["id"], high["id"], low["id"]]
    assert [t["score"] for t in rows] == [115, 30, 0]
    assert [t["hot"] for t in rows] == [True, True, False]


def test_done_tasks_stay_newest_first(client):
    first = client.post("/api/tasks", json={"title": "first", "importance": 3}).json()
    second = client.post("/api/tasks", json={"title": "second", "importance": 1}).json()
    for t in (first, second):
        client.patch(f"/api/tasks/{t['id']}", json={"status": "done"})
    rows = client.get("/api/tasks", params={"status": "done"}).json()["tasks"]
    assert [t["id"] for t in rows] == [second["id"], first["id"]]
    assert all("score" in t and "hot" in t for t in rows)
