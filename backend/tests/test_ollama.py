import json

import pytest
import requests

from waypoint.llm.backends.base import BackendError
from waypoint.llm.backends.ollama import Ollama
from waypoint.llm.models import parse_spec

QWEN = parse_spec("ollama:qwen3:8b")
S = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}},
    "required": ["ok"],
    "additionalProperties": False,
}


class Resp:
    def __init__(self, status, body):
        self.status_code = status
        self.body = body
        self.text = body if isinstance(body, str) else json.dumps(body)

    def json(self):
        if isinstance(self.body, str):
            raise json.JSONDecodeError("x", self.body, 0)
        return self.body


class FakeHttp:
    def __init__(self, get=None, post=None, down=False):
        self.get_resp, self.post_resp, self.down = get, post, down
        self.calls = []

    def get(self, url, timeout=None):
        self.calls.append(("GET", url, None, timeout))
        if self.down:
            raise requests.ConnectionError("refused")
        return self.get_resp

    def post(self, url, json=None, timeout=None):
        self.calls.append(("POST", url, json, timeout))
        if self.down:
            raise requests.ConnectionError("refused")
        return self.post_resp


def test_chat_request_and_reply():
    reply = {
        "message": {"content": '{"ok": true}'},
        "prompt_eval_count": 40,
        "eval_count": 5,
        "model": "qwen3:8b",
    }
    http = FakeHttp(post=Resp(200, reply))
    raw = Ollama(http=http).run(QWEN, "Return JSON.", "ping", S, 400)
    method, url, body, timeout = http.calls[0]
    assert (method, url, timeout) == ("POST", "http://127.0.0.1:11434/api/chat", 120)
    assert body == {
        "model": "qwen3:8b",
        "messages": [{"role": "system", "content": "Return JSON."}, {"role": "user", "content": "ping"}],
        "stream": False,
        "format": S,
        "options": {"num_predict": 400},
    }
    assert "think" not in body
    assert raw.data == {"ok": True}
    assert (raw.tokens_in, raw.tokens_out, raw.est_cost_usd) == (40, 5, 0)


def test_no_schema_sends_no_format():
    http = FakeHttp(post=Resp(200, {"message": {"content": "pong"}}))
    raw = Ollama(http=http).run(QWEN, "s", "ping", None, 50)
    assert "format" not in http.calls[0][2]
    assert (raw.text, raw.data, raw.tokens_in) == ("pong", None, 0)


def test_models_and_connected():
    tags = {"models": [{"name": "qwen3:8b"}, {"name": "llama3.2:3b"}]}
    http = FakeHttp(get=Resp(200, tags))
    o = Ollama(http=http)
    assert o.models() == ["qwen3:8b", "llama3.2:3b"]
    assert o.connected() is True
    assert http.calls[0][1] == "http://127.0.0.1:11434/api/tags" and http.calls[0][3] == 1
    down = Ollama(http=FakeHttp(down=True))
    assert down.connected() is False and down.models() == []


def test_errors():
    with pytest.raises(BackendError) as e:
        Ollama(http=FakeHttp(down=True)).run(QWEN, "s", "p", S, 50)
    assert e.value.status is None and not e.value.output
    msg = 'model "qwen3:8b" not found, try pulling it first'
    with pytest.raises(BackendError) as e:
        Ollama(http=FakeHttp(post=Resp(404, {"error": msg}))).run(QWEN, "s", "p", S, 50)
    assert (e.value.status, e.value.message) == (404, msg)
    bad = {"message": {"content": "not json SECRET-OUT"}}
    with pytest.raises(BackendError) as e:
        Ollama(http=FakeHttp(post=Resp(200, bad))).run(QWEN, "s", "p", S, 50)
    assert e.value.output is True and "SECRET-OUT" not in e.value.message
    with pytest.raises(BackendError) as e:
        Ollama(http=FakeHttp(post=Resp(500, "<html>"))).run(QWEN, "s", "p", S, 50)
    assert e.value.status == 500
