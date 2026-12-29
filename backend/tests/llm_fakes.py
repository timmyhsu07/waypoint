"""Fake model backends for router and API tests: scripted answers, no process, no network, no Keychain."""

from waypoint.llm.backends.base import BackendError, Raw


class FakeBackend:
    def __init__(self, provider, answers=(), connected=True, models=None, tokens=(100, 10)):
        self.provider = provider
        self.answers = list(answers)
        self.is_connected = connected
        self.sign_in = True
        self.model_names = models
        self.tokens = tokens
        self.calls = []
        self.reads_images = provider == "chatgpt"

    def connected(self):
        return self.is_connected

    def signed_in(self):
        if isinstance(self.sign_in, BackendError):
            raise self.sign_in
        return self.sign_in

    def models(self):
        return list(self.model_names or [])

    def run(self, model, system, prompt, schema, max_output_tokens, images=()):
        self.calls.append(
            {
                "model": model.spec,
                "system": system,
                "prompt": prompt,
                "schema": schema,
                "max_output_tokens": max_output_tokens,
                "images": images,
            }
        )
        if not self.answers:
            raise AssertionError(f"{self.provider} has no scripted answer left")
        a = self.answers.pop(0)
        if isinstance(a, BackendError):
            raise a
        text = a if isinstance(a, str) else str(a)
        data = a if isinstance(a, dict) else None
        cost = 0.0002 if self.provider == "anthropic" else 0.0
        return Raw(
            text=text,
            data=data,
            model=model.id,
            tokens_in=self.tokens[0],
            tokens_out=self.tokens[1],
            cache_read=0,
            cache_write=0,
            est_cost_usd=cost,
            duration_ms=12,
        )


def fake_backends(pro=(), api=(), local=(), api_connected=True, local_models=None, local_connected=None):
    return {
        "claude": FakeBackend("claude", pro),
        "anthropic": FakeBackend("anthropic", api, connected=api_connected),
        "ollama": FakeBackend(
            "ollama",
            local,
            connected=bool(local_models) if local_connected is None else local_connected,
            models=local_models,
        ),
    }
