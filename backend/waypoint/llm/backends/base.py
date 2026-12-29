"""What every backend gives the router: one answer (Raw) or one failure (BackendError)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from waypoint.llm.models import Model


@dataclass
class Raw:
    text: str
    data: dict | None
    model: str
    tokens_in: int
    tokens_out: int
    cache_read: int
    cache_write: int
    est_cost_usd: float
    duration_ms: int


class BackendError(Exception):
    """A failed attempt. `output` means the reply failed (refusal, cut off, bad JSON), not the provider."""

    def __init__(
        self,
        message: str,
        *,
        status: int | None = None,
        error_type: str | None = None,
        error_code: str | None = None,
        retry_after_s: float | None = None,
        output: bool = False,
        duration_ms: int = 0,
    ):
        super().__init__(message)
        self.message = message
        self.status = status
        self.error_type = error_type
        self.error_code = error_code
        self.retry_after_s = retry_after_s
        self.output = output
        self.duration_ms = duration_ms


def no_images(images: tuple[Path, ...]) -> None:
    """A backend that can't read images refuses them; the router doesn't send it any (reads_images)."""
    if images:
        raise BackendError("This model can't read images")


class Backend(Protocol):
    provider: str
    # Whether run() takes images (K12): only ChatGPT through Codex does. The router reads it with getattr.
    reads_images: bool

    def connected(self) -> bool: ...

    # Test's first step (T3): whether the account is signed in now, asked without a model call.
    def signed_in(self) -> bool: ...

    def run(
        self,
        model: Model,
        system: str,
        prompt: str,
        schema: dict | None,
        max_output_tokens: int,
        images: tuple[Path, ...] = (),
    ) -> Raw: ...
