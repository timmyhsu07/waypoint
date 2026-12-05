"""Talking to the backend the way the Chrome extension does (L2, L3, C6, B4)."""

import threading

# The test client names sockets ws://testserver, which TrustedHostMiddleware refuses.
WS_URL = "ws://127.0.0.1:8787/api/tabs/ws"


def sock(client, settings):
    """The tab socket, opened the way the extension opens it."""
    return client.websocket_connect(WS_URL, headers={"origin": f"chrome-extension://{settings.extension_id}"})


def post_in_thread(client, path):
    """POST from another thread: the request waits for the extension's answer on the socket."""
    out = {}
    t = threading.Thread(target=lambda: out.update(r=client.post(path)))
    t.start()
    return t, out
