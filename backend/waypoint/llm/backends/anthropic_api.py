"""The Anthropic API backend: the official SDK, with the key read from the Keychain for each call.

The client is built per call with the key, one retry and a 60 s timeout, and an explicit base URL, so no
environment variable can change where the key goes. Low effort and no extended thinking: Haiku turns
thinking off; Sonnet 5.5 refuses that, so it gets `between_tools`, its off switch, and server-side
refusal fallbacks.
"""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from time import monotonic
from typing import Any

import anthropic

from waypoint.llm.backends.base import BackendError, Raw, no_images
from waypoint.llm.models import Model, estimate_cost

BASE_URL = "https://api.anthropic.com"
TIMEOUT_S = 60
CHECK_S = 10
FALLBACK_BETA = "server-side-fallback-2026-07-01"
MAX_ERROR = 300


class AnthropicApi:
    provider = "anthropic"

    def __init__(
        self, key: Callable[[], str | None], client_factory: Callable[..., Any] = anthropic.Anthropic
    ):
        self.key = key
        self.client_factory = client_factory

    def connected(self) -> bool:
        return self.key() is not None

    def signed_in(self) -> bool:
        """Whether the API takes the key: the list of models, which costs nothing."""
        key = self.key()
        if key is None:
            return False
        try:
            client = self.client_factory(api_key=key, base_url=BASE_URL, max_retries=1, timeout=CHECK_S)
            client.models.list(limit=1)
        except (anthropic.AuthenticationError, anthropic.PermissionDeniedError):
            return False
        except anthropic.APIError as e:
            raise BackendError(
                "Couldn't reach the Anthropic API", status=getattr(e, "status_code", None)
            ) from None
        return True

    def run(
        self,
        model: Model,
        system: str,
        prompt: str,
        schema: dict | None,
        max_output_tokens: int,
        images: tuple[Path, ...] = (),
    ) -> Raw:
        no_images(images)
        key = self.key()
        if key is None:
            raise BackendError("Anthropic API: no key", status=401)
        output_config: dict[str, Any] = {"effort": "low"}
        if schema is not None:
            output_config["format"] = {"type": "json_schema", "schema": schema}
        request: dict[str, Any] = {
            "model": model.id,
            "max_tokens": max_output_tokens,
            "system": system,
            "messages": [{"role": "user", "content": prompt}],
            "output_config": output_config,
        }
        started = monotonic()

        def elapsed_ms() -> int:
            return int((monotonic() - started) * 1000)

        try:
            client = self.client_factory(api_key=key, base_url=BASE_URL, max_retries=1, timeout=TIMEOUT_S)
            if model.family == "sonnet":
                msg = client.beta.messages.create(
                    **request,
                    thinking={"type": "between_tools"},
                    betas=[FALLBACK_BETA],
                    fallbacks="default",
                )
            else:
                msg = client.messages.create(**request, thinking={"type": "disabled"})
        except anthropic.APIStatusError as e:
            raise _status_error(e, key, elapsed_ms()) from None
        except anthropic.APIConnectionError:
            raise BackendError("Connection error.", duration_ms=elapsed_ms()) from None
        duration_ms = elapsed_ms()

        if msg.stop_reason in ("refusal", "max_tokens"):
            raise BackendError(
                f"Anthropic API stopped: {msg.stop_reason}", output=True, duration_ms=duration_ms
            )
        text = "".join(b.text for b in msg.content if getattr(b, "type", None) == "text")
        data = None
        if schema is not None:
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                data = None
            if not isinstance(data, dict):
                raise BackendError(
                    "Anthropic API returned no JSON object", output=True, duration_ms=duration_ms
                )
        u = msg.usage
        tokens = {
            "tokens_in": int(u.input_tokens or 0),
            "tokens_out": int(u.output_tokens or 0),
            "cache_read": int(getattr(u, "cache_read_input_tokens", 0) or 0),
            "cache_write": int(getattr(u, "cache_creation_input_tokens", 0) or 0),
        }
        return Raw(
            text=text,
            data=data,
            model=str(msg.model or model.id),
            est_cost_usd=estimate_cost(model, **tokens),
            duration_ms=duration_ms,
            **tokens,
        )


def _status_error(e: anthropic.APIStatusError, key: str, duration_ms: int) -> BackendError:
    body = e.body if isinstance(e.body, dict) else {}
    error = body.get("error") if isinstance(body.get("error"), dict) else {}
    message = str(error.get("message") or f"Anthropic API error {e.status_code}")
    message = message.replace(key, "[key]")[:MAX_ERROR]
    retry = e.response.headers.get("retry-after") if e.response is not None else None
    try:
        retry_after_s = float(retry) if retry else None
    except ValueError:
        retry_after_s = None
    return BackendError(
        message,
        status=e.status_code,
        error_type=getattr(e, "type", None) or error.get("type"),
        error_code=getattr(e, "error_code", None),
        retry_after_s=retry_after_s,
        duration_ms=duration_ms,
    )
