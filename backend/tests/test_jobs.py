import pytest

from waypoint.llm.jobs import JOBS, order_for, reset_order, set_order


def test_set_and_reset_order(conn):
    assert set_order(conn, "triage", ["anthropic:claude-haiku-5-5", "claude:haiku"]) == (
        "anthropic:claude-haiku-5-5",
        "claude:haiku",
    )
    assert order_for(conn, "triage") == ("anthropic:claude-haiku-5-5", "claude:haiku")
    reset_order(conn, "triage")
    assert order_for(conn, "triage") == JOBS["triage"].order
    assert conn.execute("SELECT COUNT(*) FROM settings WHERE key = 'llm.order.triage'").fetchone()[0] == 0
    set_order(conn, "story_internships", ["ollama:qwen3:8b"])
    assert order_for(conn, "story_internships") == ("ollama:qwen3:8b",)


@pytest.mark.parametrize(
    "job, specs, message",
    [
        ("triage", [], "Pick at least one model"),
        ("triage", "claude:haiku", "Pick at least one model"),
        ("triage", ["claude:haiku", "claude:sonnet", "ollama:a", "ollama:b", "ollama:c"], "At most 4 models"),
        ("triage", ["claude:haiku", "claude:haiku"], "claude:haiku is in the list twice"),
        ("triage", ["claude:opus"], "Unknown model claude:opus"),
        ("triage", [7], "Unknown model 7"),
        ("test", ["claude:haiku"], "The Test job's models can't be changed"),
        ("nope", ["claude:haiku"], "No such job"),
    ],
)
def test_order_is_checked(conn, job, specs, message):
    with pytest.raises(ValueError) as e:
        set_order(conn, job, specs)
    assert str(e.value) == message
    assert conn.execute("SELECT COUNT(*) FROM settings").fetchone()[0] == 0


def test_set_daily_cap(conn):
    from waypoint.llm.jobs import daily_cap, set_daily_cap

    assert set_daily_cap(conn, 60_000) == 60_000
    assert daily_cap(conn, 300_000) == 60_000
    for bad in [5_000, 1_010_000, 55_000, True, "60000", 60_000.0]:
        with pytest.raises(ValueError) as e:
            set_daily_cap(conn, bad)
        assert str(e.value) == "Pick 10,000 to 1,000,000 tokens, in steps of 10,000"
    assert daily_cap(conn, 300_000) == 60_000
