import json
import time

import pytest
import requests
from google_fixtures import FakeApi, b64, gmail_routes, message, part, thread
from tab_fixtures import post_in_thread, sock

from waypoint.gmail_links import thread_url
from waypoint.google_api import GoogleError, get_state, set_state
from waypoint.google_auth import ACCOUNT
from waypoint.mail import PRIMARY_QUERY, fetch_thread, parse_message, sync_gmail, thread_row

T1 = thread("t1", message("m1", "t1", subject="Lab sync notes", labels=("INBOX", "UNREAD"), date_ms=2000))
T2 = thread(
    "t2",
    message("m2a", "t2", subject="OA due", sender="Recruiting <jobs@example.com>", date_ms=1000),
    message("m2b", "t2", subject="Re: OA due", sender="Me <me@example.com>", labels=("SENT",), date_ms=3000),
)


def rows(conn):
    return {r["thread_id"]: dict(r) for r in conn.execute("SELECT * FROM mail_threads")}


def test_first_sync_stores_inbox_threads(conn):
    api = FakeApi(gmail_routes(T1, T2))
    assert sync_gmail(conn, api) == 2
    got = rows(conn)
    assert got["t1"]["subject"] == "Lab sync notes"
    assert got["t1"]["from_name"] == "Ada Lovelace"
    assert got["t1"]["from_addr"] == "ada@example.com"
    assert got["t1"]["unread"] == 1
    assert got["t1"]["snippet"] == "Notes from today."
    # The thread's subject is its first message's; the sender is the last one that isn't mine.
    assert got["t2"]["subject"] == "OA due"
    assert got["t2"]["from_name"] == "Recruiting"
    assert (got["t2"]["count"], got["t2"]["date_ms"], got["t2"]["unread"]) == (2, 3000, 0)
    assert got["t2"]["message_id"] == "<m2b@mail.example.com>"
    assert get_state(conn, "history_id") == "500"
    params = dict(api.calls)["gmail/v1/users/me/threads"]
    assert (params["labelIds"], params["q"], params["maxResults"]) == ("INBOX", PRIMARY_QUERY, 100)


def test_an_unchanged_thread_is_not_fetched_again(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    set_state(conn, "history_id", None)
    api = FakeApi(gmail_routes(T1, T2, history_id="510"))
    assert sync_gmail(conn, api) == 0
    assert "gmail/v1/users/me/threads/t1" not in api.paths()


def test_history_adds_removes_and_relabels(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    t3 = thread("t3", message("m3", "t3", subject="Welcome", labels=("INBOX", "UNREAD"), date_ms=4000))
    archived = thread("t1", message("m1", "t1", labels=()), history_id="20")
    read = thread(
        "t2", *[dict(m, labelIds=[x for x in m["labelIds"] if x != "UNREAD"]) for m in T2["messages"]]
    )
    history = {
        "history": [
            {
                "id": "501",
                "messages": [{"id": "m3", "threadId": "t3"}],
                "messagesAdded": [
                    {"message": {"id": "m3", "threadId": "t3", "labelIds": ["INBOX", "UNREAD"]}}
                ],
            },
            {
                "id": "502",
                "labelsRemoved": [{"message": {"id": "m1", "threadId": "t1"}, "labelIds": ["INBOX"]}],
            },
            {
                "id": "503",
                "labelsRemoved": [{"message": {"id": "m2a", "threadId": "t2"}, "labelIds": ["UNREAD"]}],
            },
            {"id": "504", "messagesDeleted": [{"message": {"id": "m9", "threadId": "t9"}}]},
        ],
        "historyId": "600",
    }
    api = FakeApi(
        {
            "gmail/v1/users/me/history": history,
            "gmail/v1/users/me/threads/t1": archived,
            "gmail/v1/users/me/threads/t2": read,
            "gmail/v1/users/me/threads/t3": t3,
        }
    )
    assert sync_gmail(conn, api) == 3  # t9 was never in the inbox: not a change
    got = rows(conn)
    assert set(got) == {"t2", "t3"}
    assert got["t3"]["unread"] == 1
    assert get_state(conn, "history_id") == "600"
    assert dict(api.calls)["gmail/v1/users/me/history"]["startHistoryId"] == "500"


def test_expired_history_id_resyncs(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1)))
    routes = gmail_routes(T2, history_id="900")
    routes["gmail/v1/users/me/history"] = GoogleError(404, "notFound")
    assert sync_gmail(conn, FakeApi(routes)) == 2  # t2 added, t1 gone
    assert set(rows(conn)) == {"t2"}
    assert get_state(conn, "history_id") == "900"


def test_a_failed_sync_leaves_the_history_id(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    before = rows(conn)
    history = {
        "history": [
            {
                "id": "501",
                "labelsRemoved": [{"message": {"id": "m1", "threadId": "t1"}, "labelIds": ["INBOX"]}],
            },
            {
                "id": "502",
                "labelsRemoved": [{"message": {"id": "m2a", "threadId": "t2"}, "labelIds": ["UNREAD"]}],
            },
        ],
        "historyId": "600",
    }
    api = FakeApi(
        {
            "gmail/v1/users/me/history": history,
            "gmail/v1/users/me/threads/t1": thread("t1", message("m1", "t1", labels=())),
            "gmail/v1/users/me/threads/t2": GoogleError(500, "backendError"),
        }
    )
    with pytest.raises(GoogleError):
        sync_gmail(conn, api)
    assert rows(conn) == before
    assert get_state(conn, "history_id") == "500"


def test_parse_plain_html_nested_and_charset():
    payload = {
        "mimeType": "multipart/mixed",
        "parts": [
            {
                "mimeType": "multipart/alternative",
                "parts": [part("text/plain", "Café at 3?", "iso-8859-1"), part("text/html", "<p>Café</p>")],
            },
            {
                "mimeType": "application/pdf",
                "filename": "slides.pdf",
                "body": {"attachmentId": "a1", "size": 1234},
            },
        ],
    }
    assert parse_message(payload) == {
        "text": "Café at 3?",
        "html": "<p>Café</p>",
        "attachments": [{"filename": "slides.pdf", "mime": "application/pdf", "size": 1234}],
    }
    html_only = {"mimeType": "text/html", "headers": [], "body": {"data": b64("<b>hi</b>")}}
    assert parse_message(html_only) == {"text": None, "html": "<b>hi</b>", "attachments": []}
    bad_charset = part("text/plain", "plain")
    bad_charset["headers"] = [{"name": "Content-Type", "value": "text/plain; charset=x-no-such-charset"}]
    assert parse_message(bad_charset)["text"] == "plain"


def test_thread_bodies_are_fetched_once(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    t2 = thread("t2", *[dict(m) for m in T2["messages"]])
    t2["messages"][1] = message(
        "m2b",
        "t2",
        subject="Re: OA due",
        sender="Me <me@example.com>",
        labels=("SENT",),
        date_ms=3000,
        html="<p>Sure.</p>",
    )
    api = FakeApi({"gmail/v1/users/me/threads/t2": t2})
    first = fetch_thread(conn, api, "t2")
    second = fetch_thread(conn, None, "t2")
    assert first == second
    assert api.calls == [("gmail/v1/users/me/threads/t2", {"format": "full"})]
    assert first["subject"] == "OA due"
    assert [m["from_name"] for m in first["messages"]] == ["Recruiting", "Me"]  # oldest first
    assert first["messages"][1]["html"] == "<p>Sure.</p>"
    assert first["messages"][0]["to"] == ["me@example.com", "bob@example.com"]


def test_a_new_message_refetches_the_thread(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1)))
    fetch_thread(conn, FakeApi({"gmail/v1/users/me/threads/t1": T1}), "t1")
    grown = thread("t1", *T1["messages"], message("m1b", "t1", date_ms=5000), history_id="30")
    sync_gmail(conn, _resync(conn, grown))
    api = FakeApi({"gmail/v1/users/me/threads/t1": grown})
    assert len(fetch_thread(conn, api, "t1")["messages"]) == 2
    assert len(api.calls) == 1


def _resync(conn, *threads):
    set_state(conn, "history_id", None)
    return FakeApi(gmail_routes(*threads, history_id="510"))


def test_mail_list_filters_unread(client, settings):
    from waypoint.db import connect

    c = connect(settings.db_path)
    try:
        sync_gmail(c, FakeApi(gmail_routes(T1, T2)))
    finally:
        c.close()
    every = client.get("/api/mail").json()["threads"]
    assert [t["thread_id"] for t in every] == ["t2", "t1"]  # newest first
    assert set(every[0]) == {
        "thread_id",
        "subject",
        "from_name",
        "from_addr",
        "date_ms",
        "snippet",
        "unread",
        "count",
        "priority",
        "triage",
        "triage_by",
    }
    unread = client.get("/api/mail", params={"filter": "unread"}).json()["threads"]
    assert [t["thread_id"] for t in unread] == ["t1"]
    assert client.get("/api/mail", params={"filter": "spam"}).status_code == 422


def test_thread_route(client, settings):
    from waypoint.db import connect

    c = connect(settings.db_path)
    try:
        sync_gmail(c, FakeApi(gmail_routes(T1)))
    finally:
        c.close()
    assert client.get("/api/mail/threads/nope").status_code == 404
    assert client.get("/api/mail/threads/t1").json() == {"detail": "Google not connected"}  # nothing cached
    client.app.state.google = connected_auth(settings)
    client.app.state.api_factory = lambda creds: FakeApi({"gmail/v1/users/me/threads/t1": T1})
    body = client.get("/api/mail/threads/t1").json()
    assert body["subject"] == "Lab sync notes"
    assert body["messages"][0]["text"] == "Notes from today."


def test_thread_route_offline(client, settings):
    from google_fixtures import offline_auth

    synced(settings, T1)
    client.app.state.google = offline_auth(settings.data_dir)
    r = client.get("/api/mail/threads/t1")
    assert (r.status_code, r.json()["detail"]) == (503, "Google did not answer")
    client.app.state.google = connected_auth(settings)
    down = requests.ConnectionError("HTTPSConnectionPool(host='gmail.googleapis.com', port=443)")
    client.app.state.api_factory = lambda creds: FakeApi({"gmail/v1/users/me/threads/t1": down})
    r = client.get("/api/mail/threads/t1")
    assert (r.status_code, r.json()["detail"]) == (502, "Gmail did not answer")


def connected_auth(settings):
    from google_fixtures import MemoryStore, make_auth, stored

    return make_auth(settings.data_dir, store=MemoryStore(stored()))


def synced(settings, *threads):
    from waypoint.db import connect

    c = connect(settings.db_path)
    try:
        sync_gmail(c, FakeApi(gmail_routes(*threads)))
    finally:
        c.close()


def test_thread_link_goes_to_the_thread_or_its_message_id():
    assert thread_url("me@example.com", "18c2f0a1", "<abc+1@mail.example.com>") == (
        "https://mail.google.com/*",
        "me@example.com",
        "#all/18c2f0a1",
        "https://mail.google.com/mail/u/me@example.com/#all/18c2f0a1",
    )
    _, _, hash_, url = thread_url(
        "me@example.com", "18c2f0a1", "<abc+1@mail.example.com>", by_message_id=True
    )
    assert hash_ == "#search/rfc822msgid%3Aabc%2B1%40mail.example.com"
    assert url.endswith("/mail/u/me@example.com/" + hash_)


def test_original_relays_a_show_command(client, settings):
    synced(settings, T1)
    assert client.post("/api/mail/threads/nope/original").status_code == 404
    with sock(client, settings) as ws:
        t, out = post_in_thread(client, "/api/mail/threads/t1/original")
        msg = ws.receive_json()
        assert {k: v for k, v in msg.items() if k != "id"} == {
            "type": "show",
            "match": "https://mail.google.com/*",
            "title_hint": ACCOUNT,
            "hash": "#all/t1",
            "url": f"https://mail.google.com/mail/u/{ACCOUNT}/#all/t1",
            "group": "classwork",
        }
        ws.send_json({"type": "result", "id": msg["id"], "ok": True, "created": True})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()) == (200, {"ok": True, "created": True})


def test_original_without_the_extension_says_so(client, settings):
    synced(settings, T1)
    r = client.post("/api/mail/threads/t1/original")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")


def test_thread_row_keeps_labels_last_id_and_mine_last(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    got = rows(conn)
    assert json.loads(got["t1"]["labels"]) == ["INBOX", "UNREAD"]
    assert (got["t1"]["last_id"], got["t1"]["mine_last"]) == ("m1", 0)
    # The newest message in t2 is mine (SENT): the labels are every message's.
    assert json.loads(got["t2"]["labels"]) == ["INBOX", "SENT"]
    assert (got["t2"]["last_id"], got["t2"]["mine_last"]) == ("m2b", 1)


def test_a_sync_keeps_the_triage_label(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1)))
    conn.execute("UPDATE mail_threads SET triage = 'fyi', triage_by = 'model', triage_id = 'm1'")
    conn.commit()
    conn.execute("DELETE FROM google_state WHERE key = 'history_id'")
    conn.commit()
    t1 = thread("t1", message("m1", "t1", labels=("INBOX",), date_ms=2000), history_id="11")
    assert sync_gmail(conn, FakeApi(gmail_routes(t1))) == 1
    got = rows(conn)["t1"]
    assert (got["triage"], got["triage_by"], got["triage_id"], got["unread"]) == ("fyi", "model", "m1", 0)


def test_list_shows_triage(client, settings):
    from waypoint.db import connect

    hour_ago = int(time.time() * 1000) - 3_600_000
    t3 = thread("t3", message("m3", "t3", subject="Lab sync agenda", date_ms=hour_ago))
    c = connect(settings.db_path)
    try:
        sync_gmail(c, FakeApi(gmail_routes(T1, T2, t3)))
        # t2: labeled for its newest message. t3: labeled for an older one, so its newest waits (new).
        c.execute(
            "UPDATE mail_threads SET triage = 'reply', triage_by = 'model', triage_id = 'm2b'"
            " WHERE thread_id = 't2'"
        )
        c.execute(
            "UPDATE mail_threads SET triage = 'fyi', triage_by = 'rule', triage_id = 'older'"
            " WHERE thread_id = 't3'"
        )
        c.commit()
    finally:
        c.close()
    got = {t["thread_id"]: (t["triage"], t["triage_by"]) for t in client.get("/api/mail").json()["threads"]}
    # t1 was never triaged and is older than 7 days: no label.
    assert got == {"t1": (None, None), "t2": ("reply", "model"), "t3": ("new", None)}


# O1: only the Primary inbox.


def test_only_primary_threads_are_listed():
    def labeled(*labels):
        return thread("t", message("m", "t", labels=labels))

    assert thread_row(labeled("INBOX", "CATEGORY_PROMOTIONS")) is None
    assert thread_row(labeled("INBOX", "CATEGORY_SOCIAL", "UNREAD")) is None
    assert thread_row(labeled("INBOX", "CATEGORY_UPDATES")) is None
    assert thread_row(labeled("INBOX", "CATEGORY_FORUMS")) is None
    assert thread_row(labeled("INBOX", "CATEGORY_PERSONAL"))["thread_id"] == "t"
    assert thread_row(labeled("INBOX"))["thread_id"] == "t"  # no category: Primary
    # My reply carries no category; the thread is in Promotions all the same.
    promo = thread(
        "t",
        message("m1", "t", labels=("INBOX", "CATEGORY_PROMOTIONS")),
        message("m2", "t", labels=("SENT",)),
    )
    assert thread_row(promo) is None


def test_a_thread_moved_out_of_primary_leaves(conn):
    sync_gmail(conn, FakeApi(gmail_routes(T1, T2)))
    moved = thread("t1", message("m1", "t1", labels=("INBOX", "CATEGORY_PROMOTIONS")), history_id="20")
    history = {
        "history": [
            {
                "id": "501",
                "labelsAdded": [
                    {"message": {"id": "m1", "threadId": "t1"}, "labelIds": ["CATEGORY_PROMOTIONS"]}
                ],
            }
        ],
        "historyId": "600",
    }
    api = FakeApi({"gmail/v1/users/me/history": history, "gmail/v1/users/me/threads/t1": moved})
    assert sync_gmail(conn, api) == 1
    assert set(rows(conn)) == {"t2"}


def test_priority_flag_filter_and_sync(client, settings):
    from waypoint.db import connect

    c = connect(settings.db_path)
    try:
        sync_gmail(c, FakeApi(gmail_routes(T1, T2)))
        assert client.put("/api/mail/t1/priority", json={"on": True}).json()["priority"] is True
        got = {t["thread_id"]: t["priority"] for t in client.get("/api/mail").json()["threads"]}
        assert got == {"t1": True, "t2": False}
        only = client.get("/api/mail", params={"filter": "priority"}).json()["threads"]
        assert [t["thread_id"] for t in only] == ["t1"]
        sync_gmail(c, _resync(c, T1, T2))
        only = client.get("/api/mail", params={"filter": "priority"}).json()["threads"]
        assert [t["thread_id"] for t in only] == ["t1"]
        client.put("/api/mail/t1/priority", json={"on": False})
        assert client.get("/api/mail", params={"filter": "priority"}).json()["threads"] == []
    finally:
        c.close()


def test_priority_unknown_thread_is_404(client):
    assert client.put("/api/mail/nope/priority", json={"on": True}).status_code == 404
