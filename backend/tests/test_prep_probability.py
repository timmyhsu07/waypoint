"""0.19 F9: the probability question log."""

from waypoint.prep import probability

ASK = {
    "question": "Expected flips to see HH",
    "topic": "Expectation",
    "result": "right",
    "minutes": 9,
    "confidence": 3,
}


def log(conn, question, topic, result, at_ms):
    row = {"question": question, "topic": topic, "result": result, "minutes": None, "confidence": None}
    return probability.add(conn, {**row, "at_ms": at_ms})


def test_log_and_remove_over_the_api(client):
    r = client.post("/api/prep/probability", json=ASK)
    assert r.status_code == 201
    assert {k: r.json()[k] for k in ASK} == ASK
    assert client.post("/api/prep/probability", json=ASK).status_code == 409
    got = client.get("/api/prep").json()["probability"]
    assert [q["question"] for q in got["recent"]] == [ASK["question"]]
    assert got["topics"] == [{"topic": "Expectation", "right": 1, "total": 1}]
    assert got["all_topics"] == probability.TOPICS
    row = f"/api/prep/probability/{r.json()['id']}"
    assert client.delete(row).status_code == 204
    assert client.delete(row).status_code == 404
    assert client.get("/api/prep").json()["probability"]["recent"] == []


def test_refuses_what_it_cannot_keep(client):
    for bad in [
        {"question": "  "},
        {"topic": "Knots"},
        {"result": "maybe"},
        {"confidence": 5},
        {"minutes": 0},
    ]:
        assert client.post("/api/prep/probability", json={**ASK, **bad}).status_code == 422


def test_a_question_counts_once_by_its_last_try_and_the_weakest_topic_is_first(conn):
    log(conn, "Two aces", "Conditional", "wrong", 1)
    log(conn, "two  ACES", "Conditional", "right", 100_000)
    log(conn, "Random walk", "Markov chains", "hint", 2)
    log(conn, "Stick in three", "Markov chains", "right", 3)
    assert probability.topics(conn) == [
        {"topic": "Markov chains", "right": 1, "total": 2},
        {"topic": "Conditional", "right": 1, "total": 1},
    ]
    assert [q["at_ms"] for q in probability.recent(conn)] == [100_000, 3, 2, 1]


def test_the_same_try_twice_in_a_minute_is_one(conn):
    assert log(conn, "Two aces", "Conditional", "right", 100_000)
    assert log(conn, "Two aces", "Conditional", "right", 130_000) is None
    assert log(conn, "Two aces", "Conditional", "wrong", 130_000)
    assert log(conn, "Two aces", "Conditional", "right", 170_000)
