import base64
import hashlib
import json

import pytest
from starlette.websockets import WebSocketDisconnect
from tab_fixtures import WS_URL, post_in_thread, sock

from waypoint.config import REPO_ROOT
from waypoint.tabs import TabIn


def tab(i: int, **kw) -> dict:
    return {
        "id": i,
        "window_id": 1,
        "index": i,
        "title": f"Tab {i}",
        "url": f"https://example.com/{i}",
        "active": False,
        "pinned": False,
        "audible": False,
        "last_accessed": None,
        "group_id": -1,
        **kw,
    }


def test_snapshot_from_the_extension_is_listed(client, settings):
    with sock(client, settings) as ws:
        tabs = [tab(1, last_accessed=10.0), tab(2, last_accessed=20.0), tab(3)]
        ws.send_json({"type": "tabs", "tabs": tabs})
        assert ws.receive_json() == {"type": "ack", "tabs": 3}
        body = client.get("/api/tabs").json()
    assert body["connected"] is True
    assert [t["id"] for t in body["tabs"]] == [2, 1, 3]
    assert body["tabs"][0] == tab(2, last_accessed=20.0)
    assert client.get("/api/tabs").json() == {"connected": False, "tabs": []}  # disconnect clears


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"origin": "https://example.com"},
        {"origin": "chrome-extension://abcdefghijklmnopabcdefghijklmnop"},
    ],
)
def test_socket_from_anything_but_the_extension_is_refused(client, headers):
    with pytest.raises(WebSocketDisconnect) as e, client.websocket_connect(WS_URL, headers=headers):
        pass
    assert e.value.code == 1008


def test_a_new_connection_replaces_the_old_one(client, settings):
    with sock(client, settings) as first:
        first.send_json({"type": "tabs", "tabs": [tab(1)]})
        first.receive_json()
        with sock(client, settings) as second:
            with pytest.raises(WebSocketDisconnect) as e:
                first.receive_json()
            assert e.value.code == 4000
            second.send_json({"type": "tabs", "tabs": [tab(5)]})
            second.receive_json()
            assert [t["id"] for t in client.get("/api/tabs").json()["tabs"]] == [5]


def test_malformed_messages_are_ignored(client, settings):
    with sock(client, settings) as ws:
        ws.send_text("not json")
        ws.send_json({"type": "tabs", "tabs": "nope"})
        ws.send_json({"type": "what"})
        ws.send_json(["a", "list"])
        ws.send_json({"type": "tabs", "tabs": [tab(1)]})
        assert ws.receive_json() == {"type": "ack", "tabs": 1}


def test_ping_gets_no_answer_and_keeps_the_socket(client, settings):
    with sock(client, settings) as ws:
        ws.send_json({"type": "ping"})
        ws.send_json({"type": "tabs", "tabs": []})
        assert ws.receive_json() == {"type": "ack", "tabs": 0}


def test_title_and_url_are_clipped():
    t = TabIn(**tab(1, title="x" * 900, url="https://a/" + "y" * 3000))
    assert (len(t.title), len(t.url)) == (500, 2000)


def test_reload_is_sent_to_the_extension(client, settings):
    r = client.post("/api/tabs/extension/reload")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")
    with sock(client, settings) as ws:
        r = client.post("/api/tabs/extension/reload")
        assert (r.status_code, r.json()) == (202, {"sent": True})
        assert ws.receive_json() == {"type": "reload"}


def test_extension_id_matches_the_manifest_key(settings):
    der = base64.b64decode(json.loads((REPO_ROOT / "extension" / "manifest.json").read_text())["key"])
    digits = hashlib.sha256(der).hexdigest()[:32]
    assert settings.extension_id == "".join(chr(ord("a") + int(c, 16)) for c in digits)


def listed(ws, *ids):
    ws.send_json({"type": "tabs", "tabs": [tab(i) for i in ids]})
    ws.receive_json()


def test_focus_is_relayed_to_the_extension(client, settings):
    with sock(client, settings) as ws:
        listed(ws, 42)
        t, out = post_in_thread(client, "/api/tabs/42/focus")
        msg = ws.receive_json()
        assert (msg["type"], msg["tab_id"]) == ("focus", 42)
        ws.send_json({"type": "result", "id": msg["id"], "ok": True})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()) == (200, {"ok": True})


def test_focus_without_the_extension_says_so(client):
    r = client.post("/api/tabs/42/focus")
    assert (r.status_code, r.json()["detail"]) == (503, "Chrome extension not connected")


def test_a_tab_chrome_cannot_find_is_gone(client, settings):
    with sock(client, settings) as ws:
        t, out = post_in_thread(client, "/api/tabs/42/focus")
        msg = ws.receive_json()
        ws.send_json({"type": "result", "id": msg["id"], "ok": False, "error": "Tab is gone"})
        t.join(2)
    assert (out["r"].status_code, out["r"].json()["detail"]) == (404, "Tab is gone")


def test_an_extension_that_never_answers_times_out(client, settings):
    client.app.state.tabs.timeout_s = 0.2
    with sock(client, settings) as ws:
        r = client.post("/api/tabs/42/focus")
        assert ws.receive_json()["type"] == "focus"
    assert (r.status_code, r.json()["detail"]) == (504, "Chrome did not answer")


def test_close_drops_the_tab_from_the_list_at_once(client, settings):
    with sock(client, settings) as ws:
        listed(ws, 41, 42)
        t, out = post_in_thread(client, "/api/tabs/42/close")
        msg = ws.receive_json()
        assert (msg["type"], msg["tab_id"]) == ("close", 42)
        ws.send_json({"type": "result", "id": msg["id"], "ok": True})
        t.join(2)
        assert out["r"].status_code == 200
        assert [t["id"] for t in client.get("/api/tabs").json()["tabs"]] == [41]


def test_an_answer_nobody_waits_for_is_ignored(client, settings):
    with sock(client, settings) as ws:
        ws.send_json({"type": "result", "id": 999, "ok": True})
        ws.send_json({"type": "result", "id": "x"})
        ws.send_json({"type": "result", "id": [1]})
        listed(ws, 1)
        assert client.get("/api/tabs").json()["connected"] is True


def test_a_disconnect_fails_the_request_waiting_on_it(client, settings):
    with sock(client, settings) as ws:
        t, out = post_in_thread(client, "/api/tabs/42/focus")
        ws.receive_json()
    t.join(2)
    assert (out["r"].status_code, out["r"].json()["detail"]) == (503, "Chrome extension not connected")


def test_tab_list_accepts_groups(client, settings):
    old = {k: v for k, v in tab(1).items() if k != "group_id"}
    with sock(client, settings) as ws:
        ws.send_json({"type": "tabs", "tabs": [old]})  # an extension from before tab groups
        assert ws.receive_json() == {"type": "ack", "tabs": 1}
        assert client.get("/api/tabs").json()["tabs"][0]["group_id"] == -1
        group = {"id": 3, "title": "Docs", "color": "blue", "collapsed": True}
        ws.send_json({"type": "tabs", "tabs": [tab(1, group_id=3)], "groups": [group]})
        assert ws.receive_json() == {"type": "ack", "tabs": 1}
        assert client.app.state.tabs.groups() == [group]
    assert client.app.state.tabs.groups() == []
