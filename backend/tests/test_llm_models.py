from typing import Literal

import pytest
from pydantic import BaseModel, Field

from waypoint.llm.models import MODELS, PROVIDERS, Model, estimate_cost, lean_schema, parse_spec


def test_specs():
    assert parse_spec("claude:haiku").family == "haiku"
    assert parse_spec("claude:haiku").id == "haiku"
    assert parse_spec("anthropic:claude-sonnet-5-5").id == "claude-sonnet-5-5"
    assert set(MODELS) == {
        "claude:haiku",
        "claude:sonnet",
        "anthropic:claude-haiku-5-5",
        "anthropic:claude-sonnet-5-5",
        "chatgpt:default",
        "gemini:default",
    }
    assert parse_spec("ollama:qwen3:8b") == Model(
        spec="ollama:qwen3:8b",
        provider="ollama",
        id="qwen3:8b",
        family="local",
        price_in=0,
        price_out=0,
        price_cache_read=0,
        price_cache_write=0,
    )
    for bad in ["claude:opus", "openai:gpt", "ollama:", "ollama:a b", "anthropic:claude-opus-5-5", ""]:
        with pytest.raises(ValueError):
            parse_spec(bad)
    assert PROVIDERS == {
        "claude": "Claude Pro",
        "anthropic": "Anthropic API",
        "ollama": "Ollama",
        "chatgpt": "ChatGPT",
        "gemini": "Gemini",
    }


def test_estimate_cost():
    haiku = parse_spec("anthropic:claude-haiku-5-5")
    assert estimate_cost(haiku, 1_000_000, 1_000_000, 0, 0) == pytest.approx(0.60)
    sonnet = parse_spec("claude:sonnet")
    assert estimate_cost(sonnet, 0, 0, 1_000_000, 0) == pytest.approx(0.10)
    assert estimate_cost(haiku, 0, 0, 0, 1_000_000) == pytest.approx(0.125)
    assert estimate_cost(parse_spec("ollama:llama3"), 10**6, 10**6, 0, 0) == 0


class Inner(BaseModel):
    title: str = Field(description="A field named title must survive")
    tags: list[str] = Field(default_factory=list, max_length=3)


class Outer(BaseModel):
    """Docstrings become descriptions."""

    label: Literal["reply", "fyi"]
    note: str = Field(max_length=80, min_length=1, pattern="^[a-z]")
    inner: Inner
    count: int = 0


def walk(node):
    """Every schema node; the maps under properties and $defs are names, not schemas."""
    if isinstance(node, list):
        for v in node:
            yield from walk(v)
        return
    if not isinstance(node, dict):
        return
    yield node
    for k, v in node.items():
        if k in ("properties", "$defs"):
            for sub in v.values():
                yield from walk(sub)
        else:
            yield from walk(v)


def test_lean_schema():
    s = lean_schema(Outer)
    assert s["type"] == "object"
    assert s["properties"]["label"]["enum"] == ["reply", "fyi"]
    assert "$defs" in s and "Inner" in s["$defs"]
    # A property called "title" is a name, not the title keyword.
    assert set(s["$defs"]["Inner"]["properties"]) == {"title", "tags"}
    dropped = {"title", "description", "default", "maxLength", "minLength", "maxItems", "minItems", "pattern"}
    for node in walk(s):
        props = node.get("properties")
        assert not set(node) & dropped, node
        if node.get("type") == "object":
            assert node["additionalProperties"] is False
            assert sorted(node["required"]) == sorted(props or {})
    # The original pydantic schema is untouched.
    assert "title" in Outer.model_json_schema()
