import json
from types import SimpleNamespace

import anthropic
import httpx2
import pytest

from waypoint.llm.backends.anthropic_api import AnthropicApi
from waypoint.llm.backends.base import BackendError
from waypoint.llm.models import parse_spec

KEY = "sk-ant-api03-" + "A1b2_C3d4-" * 4
HAIKU = parse_spec("anthropic:claude-haiku-5-5")
SONNET = parse_spec("anthropic:claude-sonnet-5-5")
S = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}},
    "required": ["ok"],
    "additionalProperties": False,
}
REQ = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")


def message(text='{"ok": true}', stop="end_turn", model="claude-haiku-5-5"):
    usage = SimpleNamespace(
        input_tokens=1000, output_tokens=200, cache_read_input_tokens=0, cache_creation_input_tokens=0
    )
    return SimpleNamespace(
        content=[SimpleNamespace(type="text", text=text)], stop_reason=stop, usage=usage, model=model
    )


class FakeClient:
    def __init__(self, reply=None, error=None):
        self.reply = message() if reply is None else reply
        self.error = error
        self.init = None
        self.sent = None
        self.beta_sent = None
        self.messages = SimpleNamespace(create=self._create)
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._beta_create))

    def __call__(self, **kw):
        self.init = kw
        return self

    def _create(self, **kw):
        self.sent = kw
        if self.error:
            raise self.error
        return self.reply

    def _beta_create(self, **kw):
        self.beta_sent = kw
        if self.error:
            raise self.error
        return self.reply


def run(client, model=HAIKU, schema=S):
    return AnthropicApi(lambda: KEY, client_factory=client).run(model, "Return JSON.", "ping", schema, 50)


def test_haiku_request():
    c = FakeClient()
    raw = run(c)
    assert c.init["api_key"] == KEY and c.init["max_retries"] == 1 and c.init["timeout"] == 60
    assert c.init["base_url"] == "https://api.anthropic.com"
    kw = c.sent
    assert kw["model"] == "claude-haiku-5-5" and kw["max_tokens"] == 50
    assert kw["thinking"] == {"type": "disabled"}
    assert kw["output_config"] == {"effort": "low", "format": {"type": "json_schema", "schema": S}}
    assert kw["system"] == "Return JSON."
    assert kw["messages"] == [{"role": "user", "content": "ping"}]
    assert raw.data == {"ok": True} and raw.text == '{"ok": true}'
    assert (raw.tokens_in, raw.tokens_out) == (1000, 200)
    assert raw.est_cost_usd == pytest.approx((1000 * 0.10 + 200 * 0.50) / 1e6)
    assert c.beta_sent is None


def test_no_schema_sends_effort_only():
    c = FakeClient(reply=message("pong"))
    raw = run(c, schema=None)
    assert c.sent["output_config"] == {"effort": "low"}
    assert (raw.text, raw.data) == ("pong", None)


def test_sonnet_request():
    c = FakeClient(reply=message(model="claude-sonnet-5-5"))
    run(c, model=SONNET)
    kw = c.beta_sent
    assert kw["thinking"] == {"type": "between_tools"}
    assert kw["betas"] == ["server-side-fallback-2026-07-01"]
    assert kw["fallbacks"] == "default"
    assert c.sent is None


def test_stop_reasons_are_output_failures():
    for stop in ["refusal", "max_tokens"]:
        with pytest.raises(BackendError) as e:
            run(FakeClient(reply=message(stop=stop)))
        assert e.value.output is True
    with pytest.raises(BackendError) as e:
        run(FakeClient(reply=message("not json SECRET-OUT")))
    assert e.value.output is True and "SECRET-OUT" not in e.value.message


def status_error(cls, status, etype, headers=None, code=None):
    error = {"type": etype, "message": f"{etype} happened"}
    if code:
        error["details"] = {"error_code": code}
    body = {"type": "error", "error": error}
    resp = httpx2.Response(status, headers=headers or {}, json=body, request=REQ)
    return cls(f"Error code: {status}", response=resp, body=body)


def failure(error):
    with pytest.raises(BackendError) as e:
        run(FakeClient(error=error))
    return e.value


def test_sdk_errors_become_backend_errors():
    e = failure(status_error(anthropic.RateLimitError, 429, "rate_limit_error", {"retry-after": "30"}))
    assert (e.status, e.error_type, e.retry_after_s) == (429, "rate_limit_error", 30)
    assert e.message == "rate_limit_error happened"
    e = failure(
        status_error(anthropic.RateLimitError, 429, "rate_limit_error", code="enforced_spend_limit_reached")
    )
    assert e.error_code == "enforced_spend_limit_reached"
    assert failure(status_error(anthropic.AuthenticationError, 401, "authentication_error")).status == 401
    assert failure(status_error(anthropic.NotFoundError, 404, "not_found_error")).status == 404
    e = failure(status_error(anthropic.InternalServerError, 529, "overloaded_error"))
    assert (e.status, e.error_type) == (529, "overloaded_error")
    e = failure(anthropic.APIConnectionError(request=REQ))
    assert e.status is None and e.message == "Connection error."
    assert all(not err.output for err in [e])


def test_no_key_is_not_connected():
    assert AnthropicApi(lambda: None).connected() is False
    assert AnthropicApi(lambda: KEY).connected() is True
    with pytest.raises(BackendError) as e:
        AnthropicApi(lambda: None, client_factory=FakeClient()).run(HAIKU, "s", "p", None, 50)
    assert e.value.status == 401


def test_the_key_never_reaches_the_error():
    body = {"type": "error", "error": {"type": "authentication_error", "message": f"invalid x-api-key {KEY}"}}
    resp = httpx2.Response(401, json=body, request=REQ)
    e = failure(anthropic.AuthenticationError("Error code: 401", response=resp, body=body))
    assert KEY not in e.message and KEY not in json.dumps(vars(e), default=str)


def test_signed_in_lists_models_and_calls_none():
    asked = []

    def client(error=None):
        def listed(**kw):
            asked.append(kw)
            if error:
                raise error

        return lambda **_: SimpleNamespace(models=SimpleNamespace(list=listed))

    assert AnthropicApi(lambda: KEY, client_factory=client()).signed_in() is True
    assert asked == [{"limit": 1}]
    refused = anthropic.AuthenticationError("no", response=httpx2.Response(401, request=REQ), body=None)
    assert AnthropicApi(lambda: KEY, client_factory=client(refused)).signed_in() is False
    with pytest.raises(BackendError) as e:
        AnthropicApi(
            lambda: KEY, client_factory=client(anthropic.APIConnectionError(request=REQ))
        ).signed_in()
    assert e.value.message == "Couldn't reach the Anthropic API"
    assert AnthropicApi(lambda: None, client_factory=client()).signed_in() is False
