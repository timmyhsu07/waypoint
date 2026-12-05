from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from waypoint.db import connect, migrate
from waypoint.llm import cooldowns
from waypoint.llm.models import parse_spec

NOW = datetime(2026, 12, 5, 10, 0, tzinfo=ZoneInfo("America/New_York"))
HAIKU = parse_spec("claude:haiku")
SONNET = parse_spec("claude:sonnet")
API = parse_spec("anthropic:claude-haiku-5-5")


def test_cooldowns_survive_a_new_connection(tmp_path):
    c = connect(tmp_path / "w.db")
    migrate(c)
    cooldowns.put(c, "claude", "limit", NOW + timedelta(hours=1), "You've hit your session limit")
    c.close()
    c = connect(tmp_path / "w.db")
    got = cooldowns.blocking(c, HAIKU, NOW)
    assert got is not None
    assert (got.key, got.kind, got.until, got.reason) == (
        "claude",
        "limit",
        NOW + timedelta(hours=1),
        "You've hit your session limit",
    )
    c.close()


def test_model_scope_and_expiry(conn):
    cooldowns.put(conn, "claude:sonnet", "missing", NOW + timedelta(minutes=30), "no sonnet")
    assert cooldowns.blocking(conn, SONNET, NOW).key == "claude:sonnet"
    assert cooldowns.blocking(conn, HAIKU, NOW) is None
    cooldowns.put(conn, "anthropic", "down", NOW + timedelta(minutes=2), "down")
    later = NOW + timedelta(minutes=3)
    assert cooldowns.blocking(conn, API, NOW).kind == "down"
    assert cooldowns.blocking(conn, API, later) is None
    assert [c.key for c in cooldowns.active(conn, later)] == ["claude:sonnet"]
    assert [c.key for c in cooldowns.active(conn, NOW)] == ["anthropic", "claude:sonnet"]  # by end


def test_put_keeps_the_later_end(conn):
    cooldowns.put(conn, "claude", "limit", NOW + timedelta(hours=5), "weekly")
    cooldowns.put(conn, "claude", "down", NOW + timedelta(minutes=2), "blip")
    got = cooldowns.blocking(conn, HAIKU, NOW)
    assert (got.kind, got.until) == ("limit", NOW + timedelta(hours=5))
    cooldowns.put(conn, "claude", "credit", NOW + timedelta(hours=6), "spend")
    assert cooldowns.blocking(conn, HAIKU, NOW).kind == "credit"


def test_clear_removes_a_provider_and_its_models(conn):
    for key in ["claude", "claude:sonnet", "anthropic", "anthropic:claude-haiku-5-5"]:
        cooldowns.put(conn, key, "down", NOW + timedelta(minutes=2), "x")
    cooldowns.clear(conn, "claude")
    assert [c.key for c in cooldowns.active(conn, NOW)] == ["anthropic", "anthropic:claude-haiku-5-5"]
