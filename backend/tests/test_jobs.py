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
    set_order(conn, "chat", ["ollama:qwen3:8b"])
    assert order_for(conn, "chat") == ("ollama:qwen3:8b",)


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
