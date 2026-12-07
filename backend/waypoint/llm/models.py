"""K6 model registry: the models a job may name, their prices, and schema trimming.

A spec is `provider:id`: `claude:haiku` runs on Claude Pro through `claude -p`, `anthropic:claude-haiku-5-5`
on the Anthropic API, `ollama:<name>` on a local Ollama, `chatgpt:default` on ChatGPT through the Codex CLI
(K12), `gemini:default` on Gemini through the Gemini CLI on my Google login (K13). Nothing else, and no Opus.
"""

from __future__ import annotations

import copy
import re
from dataclasses import dataclass
from typing import Any, Literal

from pydantic import BaseModel

PROVIDERS = {
    "claude": "Claude Pro",
    "anthropic": "Anthropic API",
    "ollama": "Ollama",
    "chatgpt": "ChatGPT",
    "gemini": "Gemini",
}

# USD per million tokens: in, out, cache read, cache write (docs/token-budget.md).
HAIKU_PRICES = (0.10, 0.50, 0.01, 0.125)
SONNET_PRICES = (2.00, 10.00, 0.10, 2.50)

OLLAMA_NAME = re.compile(r"[A-Za-z0-9._:/-]{1,100}")


@dataclass(frozen=True)
class Model:
    spec: str
    provider: str
    id: str
    family: Literal["haiku", "sonnet", "local", "chatgpt", "gemini"]
    price_in: float
    price_out: float
    price_cache_read: float
    price_cache_write: float


def _model(spec: str, family: Literal["haiku", "sonnet"], prices: tuple[float, float, float, float]) -> Model:
    provider, _, id_ = spec.partition(":")
    return Model(spec, provider, id_, family, *prices)


MODELS: dict[str, Model] = {
    m.spec: m
    for m in (
        _model("claude:haiku", "haiku", HAIKU_PRICES),
        _model("claude:sonnet", "sonnet", SONNET_PRICES),
        _model("anthropic:claude-haiku-5-5", "haiku", HAIKU_PRICES),
        _model("anthropic:claude-sonnet-5-5", "sonnet", SONNET_PRICES),
        # K12: ChatGPT through the Codex CLI on my ChatGPT plan; `default` is the CLI's own model choice.
        Model("chatgpt:default", "chatgpt", "default", "chatgpt", 0.0, 0.0, 0.0, 0.0),
        # K13: Gemini through the Gemini CLI on my Google login; `default` is the CLI's own model choice.
        Model("gemini:default", "gemini", "default", "gemini", 0.0, 0.0, 0.0, 0.0),
    )
}


def parse_spec(spec: str) -> Model:
    if spec in MODELS:
        return MODELS[spec]
    provider, _, name = spec.partition(":")
    if provider == "ollama" and OLLAMA_NAME.fullmatch(name):
        return Model(spec, "ollama", name, "local", 0.0, 0.0, 0.0, 0.0)
    raise ValueError(f"Unknown model {spec}")


def estimate_cost(m: Model, tokens_in: int, tokens_out: int, cache_read: int, cache_write: int) -> float:
    return (
        tokens_in * m.price_in
        + tokens_out * m.price_out
        + cache_read * m.price_cache_read
        + cache_write * m.price_cache_write
    ) / 1_000_000


# Keywords structured output doesn't need: they cost input tokens, and some aren't supported.
DROPPED = {"title", "description", "default", "maxLength", "minLength", "maxItems", "minItems", "pattern"}


def lean_schema(schema: type[BaseModel]) -> dict:
    """The model's JSON schema without descriptive keywords; every object closed and fully required."""
    return _lean(copy.deepcopy(schema.model_json_schema()))


def _lean(node: Any) -> Any:
    if isinstance(node, list):
        return [_lean(v) for v in node]
    if not isinstance(node, dict):
        return node
    out: dict[str, Any] = {}
    for k, v in node.items():
        if k in DROPPED:
            continue
        if k in ("properties", "$defs"):
            # Names, not keywords: a property may be called "title".
            out[k] = {name: _lean(sub) for name, sub in v.items()}
        else:
            out[k] = _lean(v)
    if out.get("type") == "object":
        out["additionalProperties"] = False
        out["required"] = list(out.get("properties", {}))
    return out
