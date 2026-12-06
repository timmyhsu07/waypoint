from waypoint.triage import shown

NOW = 1_800_000_000_000
DAY = 86_400_000


def row(**kw):
    base = {"last_id": "m2", "triage": None, "triage_by": None, "triage_id": None, "date_ms": NOW - DAY}
    return {**base, **kw}


def test_shown():
    assert shown(row(triage="reply", triage_by="model", triage_id="m2"), NOW) == ("reply", "model")
    # Labeled for an older message: the newest waits, as new while it's under 7 days old.
    assert shown(row(triage="fyi", triage_by="rule", triage_id="m1"), NOW) == ("new", None)
    assert shown(row(), NOW) == ("new", None)
    assert shown(row(date_ms=NOW - 8 * DAY), NOW) == (None, None)
    # Synced before migration 12: nothing to triage yet.
    assert shown(row(last_id=None), NOW) == (None, None)
    # The model left it out: triaged, no label.
    assert shown(row(triage_by="model", triage_id="m2"), NOW) == (None, "model")
