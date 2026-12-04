import base64
import hashlib
import json

import pytest
from starlette.websockets import WebSocketDisconnect

from waypoint.config import REPO_ROOT
from waypoint.tabs import TabIn

# The test client names sockets ws://testserver, which TrustedHostMiddleware refuses.
WS_URL = "ws://127.0.0.1:8787/api/tabs/ws"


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
        **kw,
    }


def sock(client, settings):
    """The tab socket, opened the way the extension opens it."""
    return client.websocket_connect(WS_URL, headers={"origin": f"chrome-extension://{settings.extension_id}"})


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
    [{}, {"origin": "https://example.com"}, {"origin": "chrome-extension://abcdefghijklmnopabcdefghijklmnop"}],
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
