import json

import pytest

from waypoint.google_auth import ACCOUNT
from waypoint.triage import apply_rules, correct, delete_rule, rule_for, shown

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


# -- O2: rules before any model ------------------------------------------------------------------------------

AUTO = object()


def put(
    conn,
    tid,
    *,
    sender="ada@example.com",
    labels=("INBOX",),
    last_id=AUTO,
    mine_last=0,
    date_ms=NOW - DAY,
    triage=None,
    by=None,
    triage_id=None,
):
    conn.execute(
        "INSERT INTO mail_threads (thread_id, subject, from_name, from_addr, date_ms, snippet, unread, count,"
        " labels, last_id, mine_last, triage, triage_by, triage_id)"
        " VALUES (?, 'Subject', 'Name', ?, ?, 'Snippet', 1, 1, ?, ?, ?, ?, ?, ?)",
        (
            tid,
            sender,
            date_ms,
            json.dumps(sorted(labels)),
            f"{tid}-m" if last_id is AUTO else last_id,
            mine_last,
            triage,
            by,
            triage_id,
        ),
    )
    conn.commit()


def labels_of(conn):
    return {
        r[0]: tuple(r[1:])
        for r in conn.execute(
            "SELECT thread_id, triage, triage_by, triage_id FROM mail_threads ORDER BY thread_id"
        )
    }


def test_rule_order():
    def r(sender="ada@example.com", labels=("INBOX",), mine_last=0):
        return {"from_addr": sender, "labels": json.dumps(list(labels)), "mine_last": mine_last}

    rules = {"ada@example.com": "reply", "deals@shop.example.com": "fyi"}
    assert rule_for(r(mine_last=1), rules) == ("fyi", "replied")  # I replied last: nothing to answer
    assert rule_for(r(), rules) == ("reply", "rule")
    assert rule_for(r(sender="Ada@Example.com"), rules) == ("reply", "rule")
    # My rule beats Gmail's category.
    assert rule_for(r(sender="deals@shop.example.com", labels=("CATEGORY_PROMOTIONS",)), rules) == (
        "fyi",
        "rule",
    )
    assert rule_for(r(sender="x@shop.example.com", labels=("CATEGORY_PROMOTIONS",)), {}) == (
        "ignore",
        "gmail",
    )
    assert rule_for(r(sender="x@friends.example.com", labels=("CATEGORY_SOCIAL",)), {}) == ("ignore", "gmail")
    for addr in (
        "no-reply@x.com",
        "noreply@x.com",
        "donotreply@x.com",
        "do-not-reply@x.com",
        "notifications@github.com",
        "Notification@x.com",
    ):
        assert rule_for(r(sender=addr), {}) == ("fyi", "noreply"), addr
    assert rule_for(r(sender="reply@x.com"), {}) is None
    assert rule_for(r(sender="bob@x.com", labels=("CATEGORY_UPDATES", "CATEGORY_FORUMS")), {}) is None


def test_apply_rules_labels_only_untriaged_messages(conn):
    put(conn, "a", sender="no-reply@x.com")
    put(
        conn, "b", sender="no-reply@x.com", triage="reply", by="me", triage_id="b-m"
    )  # mine, for this message
    put(
        conn, "c", sender="no-reply@x.com", triage="ignore", by="model", triage_id="older"
    )  # a new message came
    put(conn, "d", sender="no-reply@x.com", last_id=None)  # synced before migration 12
    put(conn, "e", sender="bob@x.com")  # no rule: left for the model
    assert apply_rules(conn) == 2
    assert labels_of(conn) == {
        "a": ("fyi", "noreply", "a-m"),
        "b": ("reply", "me", "b-m"),
        "c": ("fyi", "noreply", "c-m"),
        "d": (None, None, None),
        "e": (None, None, None),
    }


def test_correction_saves_a_sender_rule_and_relabels(conn):
    put(conn, "a", sender="Ada@Example.com")
    put(conn, "b", sender="ada@example.com", triage="ignore", by="model", triage_id="b-m")
    put(conn, "c", sender="ada@example.com", triage="ignore", by="me", triage_id="c-m")
    put(conn, "d", sender="ada@example.com", mine_last=1, triage="fyi", by="replied", triage_id="d-m")
    put(conn, "e", sender="bob@example.com")
    out = correct(conn, "a", "reply", NOW)
    assert (out["triage"], out["triage_by"], out["relabeled"]) == ("reply", "me", 1)
    assert (out["rule"]["sender"], out["rule"]["label"]) == ("ada@example.com", "reply")
    assert labels_of(conn) == {
        "a": ("reply", "me", "a-m"),
        "b": ("reply", "rule", "b-m"),
        "c": ("ignore", "me", "c-m"),  # my own label for this message stays
        "d": ("fyi", "replied", "d-m"),  # I replied last
        "e": (None, None, None),
    }
    # A second correction for the same sender replaces the rule's label.
    correct(conn, "b", "fyi", NOW + 1)
    assert [tuple(r) for r in conn.execute("SELECT sender, label FROM mail_rules")] == [
        ("ada@example.com", "fyi")
    ]
    assert labels_of(conn)["a"] == ("reply", "me", "a-m")
    # No rule for my own address or a missing one.
    put(conn, "f", sender=ACCOUNT.upper())
    put(conn, "g", sender="")
    assert correct(conn, "f", "fyi", NOW)["rule"] is None
    assert correct(conn, "g", "fyi", NOW)["rule"] is None
    with pytest.raises(KeyError):
        correct(conn, "nope", "fyi", NOW)
    with pytest.raises(ValueError):
        correct(conn, "a", "spam", NOW)


def test_deleting_a_rule_reopens_its_threads(conn):
    put(conn, "a", sender="ada@example.com")
    put(conn, "b", sender="ada@example.com")
    put(conn, "c", sender="bob@example.com")
    put(conn, "d", sender="bob@example.com")
    ada = correct(conn, "a", "fyi", NOW)["rule"]["id"]
    correct(conn, "c", "ignore", NOW)
    assert labels_of(conn)["b"] == ("fyi", "rule", "b-m")
    assert delete_rule(conn, ada) is True
    assert labels_of(conn) == {
        "a": ("fyi", "me", "a-m"),
        "b": (None, None, None),  # back to the model
        "c": ("ignore", "me", "c-m"),
        "d": ("ignore", "rule", "d-m"),
    }
    assert delete_rule(conn, ada) is False


def test_triage_routes(client, conn):
    put(conn, "t1")
    put(conn, "t2")
    r = client.post("/api/mail/threads/t1/triage", json={"label": "fyi"})
    assert r.status_code == 200
    body = r.json()
    assert (body["triage"], body["triage_by"], body["relabeled"], body["rule"]["sender"]) == (
        "fyi",
        "me",
        1,
        "ada@example.com",
    )
    rules = client.get("/api/mail/rules").json()["rules"]
    assert [(x["sender"], x["label"]) for x in rules] == [("ada@example.com", "fyi")]
    assert client.post("/api/mail/threads/t1/triage", json={"label": "spam"}).status_code == 422
    assert client.post("/api/mail/threads/nope/triage", json={"label": "fyi"}).status_code == 404
    assert client.delete(f"/api/mail/rules/{rules[0]['id']}").status_code == 204
    assert client.get("/api/mail/rules").json()["rules"] == []
    assert client.delete(f"/api/mail/rules/{rules[0]['id']}").status_code == 404
