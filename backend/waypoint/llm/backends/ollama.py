"""The Ollama backend: a local model server on 127.0.0.1:11434, free to call.

Optional: it isn't installed until the user installs it, and no job uses it unless the picker adds it.
No `think` flag (models without thinking refuse it in some versions); the schema goes in `format`.
"""

from __future__ import annotations

import json
from pathlib import Path
from time import monotonic
from typing import Any

import requests

from waypoint.llm.backends.base import BackendError, Raw, no_images
from waypoint.llm.models import Model

BASE_URL = "http://127.0.0.1:11434"
TIMEOUT_S = 120
PROBE_S = 1
MAX_ERROR = 300


class Ollama:
    provider = "ollama"

    def __init__(self, base_url: str = BASE_URL, http: Any = None):
        self.base_url = base_url.rstrip("/")
        self.http = http or requests.Session()

    def _tags(self) -> list[str] | None:
        try:
            r = self.http.get(f"{self.base_url}/api/tags", timeout=PROBE_S)
            if r.status_code != 200:
                return None
            return [str(m["name"]) for m in r.json().get("models", []) if m.get("name")]
        except (requests.RequestException, ValueError, AttributeError, TypeError, KeyError):
            return None

    def connected(self) -> bool:
        return self._tags() is not None

    def signed_in(self) -> bool:
        return self.connected()

    def models(self) -> list[str]:
        return self._tags() or []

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
        body: dict[str, Any] = {
            "model": model.id,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "stream": False,
            "options": {"num_predict": max_output_tokens},
        }
        if schema is not None:
            body["format"] = schema
        started = monotonic()

        def elapsed_ms() -> int:
            return int((monotonic() - started) * 1000)

        try:
            r = self.http.post(f"{self.base_url}/api/chat", json=body, timeout=TIMEOUT_S)
        except requests.RequestException:
            raise BackendError("Ollama: not running", duration_ms=elapsed_ms()) from None
        duration_ms = elapsed_ms()
        try:
            out = r.json()
        except ValueError:
            out = None
        if r.status_code != 200:
            error = out.get("error") if isinstance(out, dict) else None
            message = str(error or f"Ollama error {r.status_code}")[:MAX_ERROR]
            raise BackendError(message, status=r.status_code, duration_ms=duration_ms)
        if not isinstance(out, dict):
            raise BackendError("Ollama returned non-JSON output", duration_ms=duration_ms)
        text = str((out.get("message") or {}).get("content") or "")
        data = None
        if schema is not None:
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                data = None
            if not isinstance(data, dict):
                raise BackendError("Ollama returned no JSON object", output=True, duration_ms=duration_ms)
        return Raw(
            text=text,
            data=data,
            model=str(out.get("model") or model.id),
            tokens_in=int(out.get("prompt_eval_count") or 0),
            tokens_out=int(out.get("eval_count") or 0),
            cache_read=0,
            cache_write=0,
            est_cost_usd=0.0,
            duration_ms=duration_ms,
        )
