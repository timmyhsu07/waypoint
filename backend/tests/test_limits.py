from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from waypoint.llm.backends.base import BackendError
from waypoint.llm.limits import COOLDOWN_S, MAX_COOLDOWN, classify, parse_reset
from waypoint.llm.models import parse_spec

NY = ZoneInfo("America/New_York")
LA = ZoneInfo("America/Los_Angeles")
NOW = datetime(2026, 12, 5, 16, 0, tzinfo=NY)
PRO = parse_spec("claude:haiku")
API = parse_spec("anthropic:claude-haiku-5-5")
LOCAL = parse_spec("ollama:qwen3:8b")


def pro(message):
    return classify(PRO, BackendError(message), NOW)


def api(status, message="x", **kw):
    return classify(API, BackendError(message, status=status, **kw), NOW)


def minutes(f):
    return (f.until - NOW) / timedelta(minutes=1)


def test_pro_messages():
    f = pro("You've hit your session limit · resets 3pm (America/Los_Angeles)")
    assert (f.kind, f.key, f.until) == ("limit", "claude", datetime(2026, 12, 5, 15, 0, tzinfo=LA))
    assert pro("Usage limit reached · limit resets 5:30pm").until == datetime(2026, 12, 5, 17, 30, tzinfo=NY)
    f = pro("You've hit your weekly limit · resets Dec 9, 10am")
    assert (f.kind, f.until) == ("limit", datetime(2026, 12, 9, 10, 0, tzinfo=NY))
    epoch = int((NOW + timedelta(hours=2)).timestamp())
    f = pro(f"Claude AI usage limit reached|{epoch}")
    assert (f.kind, f.until) == ("limit", NOW + timedelta(hours=2))
    past = int((NOW - timedelta(hours=2)).timestamp())
    assert minutes(pro(f"Claude AI usage limit reached|{past}")) == 5
    for m in [
        "You've hit your monthly spend limit · /usage-credits to raise it",
        "Credit balance is too low",
    ]:
        f = pro(m)
        assert (f.kind, f.key, minutes(f)) == ("credit", "claude", 60)
    for m in [
        "API Error: 401 Invalid API key · Please run /login",
        "Not logged in · Please run /login",
        "OAuth token has expired",
    ]:
        f = pro(m)
        assert (f.kind, f.key, minutes(f)) == ("auth", "claude", 10), m
    f = pro("Repeated 529 Overloaded errors")
    assert (f.kind, f.key, minutes(f)) == ("busy", "claude:haiku", 2)
    f = pro(
        "There's an issue with the selected model (haiku). It may not exist or you may not have access to it."
    )
    assert (f.kind, f.key, minutes(f)) == ("missing", "claude:haiku", 30)
    for m in [
        'API Error: 500 {"type":"error","error":{"type":"api_error"}}',
        "Connection error.",
        "claude CLI not found: claude",
    ]:
        f = pro(m)
        assert (f.kind, f.key, minutes(f)) == ("down", "claude", 2), m
    f = classify(PRO, BackendError("x", output=True), NOW)
    assert (f.kind, f.key, f.until) == ("output", None, None)


def test_status_codes_inside_numbers_are_not_statuses():
    # An epoch with 401 or 403 in its digits is still a limit, not a sign-in failure.
    f = pro("Claude AI usage limit reached|1765403401")
    assert f.kind == "limit"


def test_api_errors():
    f = api(429, error_type="rate_limit_error", retry_after_s=30)
    assert (f.kind, f.key, f.until) == ("limit", "anthropic", NOW + timedelta(seconds=30))
    assert api(429, error_code="enforced_spend_limit_reached").kind == "credit"
    assert api(402, error_type="billing_error").kind == "credit"
    assert api(400, "Your credit balance is too low to access the Anthropic API.").kind == "credit"
    assert api(401).kind == "auth" and api(403).kind == "auth"
    f = api(404)
    assert (f.kind, f.key) == ("missing", "anthropic:claude-haiku-5-5")
    f = api(529, error_type="overloaded_error")
    assert (f.kind, f.key) == ("busy", "anthropic:claude-haiku-5-5")
    assert api(500).kind == "down" and api(None, "Connection error.").kind == "down"
    f = api(400, "max_tokens: 100000 > 64000")
    assert (f.kind, f.until) == ("output", None)


def test_ollama_errors():
    f = classify(LOCAL, BackendError("Ollama: connection refused", status=None), NOW)
    assert (f.kind, f.key) == ("down", "ollama")
    msg = 'model "qwen3:8b" not found, try pulling it first'
    f = classify(LOCAL, BackendError(msg, status=404), NOW)
    assert (f.kind, f.key) == ("missing", "ollama:qwen3:8b")


def test_a_past_reset_time_means_tomorrow_in_its_zone():
    assert parse_reset("resets 9am (America/New_York)", NOW) == datetime(2026, 12, 6, 9, 0, tzinfo=NY)
    # 2pm Los Angeles is 17:00 here: still today.
    assert parse_reset("resets 2pm (America/Los_Angeles)", NOW) == datetime(2026, 12, 5, 14, 0, tzinfo=LA)
    # An unknown zone name means local time.
    assert parse_reset("resets 6pm (Mars/Olympus)", NOW) == datetime(2026, 12, 5, 18, 0, tzinfo=NY)


def test_an_unreadable_reset_gets_the_default():
    f = pro("You've hit your session limit · resets sometime soon")
    assert (f.kind, f.until) == ("limit", NOW + timedelta(seconds=COOLDOWN_S["limit"]))
    assert parse_reset("resets sometime soon", NOW) is None


def test_a_far_reset_is_capped():
    epoch = int((NOW + timedelta(days=30)).timestamp())
    assert pro(f"Claude AI usage limit reached|{epoch}").until == NOW + MAX_COOLDOWN
    assert MAX_COOLDOWN == timedelta(days=8)


def test_try_again_in():
    assert parse_reset("Rate limited. Try again in 20 minutes.", NOW) == NOW + timedelta(minutes=20)
    assert parse_reset("try again in 2 hours", NOW) == NOW + timedelta(hours=2)


@pytest.mark.parametrize(
    "text, expected",
    [
        ("resets Dec 9", datetime(2026, 12, 9, 0, 0, tzinfo=NY)),
        ("resets Jan 2, 10am", datetime(2027, 1, 2, 10, 0, tzinfo=NY)),  # next year
        ("resets at 11:15pm", datetime(2026, 12, 5, 23, 15, tzinfo=NY)),
        ("resets Dec 5, 10am", None),  # earlier today: over already, so the default applies
    ],
)
def test_dates(text, expected):
    assert parse_reset(text, NOW) == expected
