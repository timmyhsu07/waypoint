"""Secrets in the login Keychain, through /usr/bin/security (hardening Z5).

The secret goes to `security -i` on stdin, never in argv where `ps` would show it. Items made by `security`
are readable by `security` without a prompt, so Python upgrades never ask again. A read that fails for
any reason (locked Keychain, no item, no binary) is no key: the router then skips the API.
"""

from __future__ import annotations

import re
import subprocess

SECURITY = "/usr/bin/security"
SERVICE = "waypoint"
ANTHROPIC_ACCOUNT = "anthropic-api"
NOT_FOUND = 44
API_KEY = re.compile(r"sk-ant-[A-Za-z0-9_-]{20,200}")


class KeychainError(Exception):
    pass


def valid_api_key(s: str) -> bool:
    return API_KEY.fullmatch(s or "") is not None


def run_security(args: list[str], stdin: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(args, input=stdin, capture_output=True, text=True, timeout=10)


class Keychain:
    def __init__(self, runner=run_security, service: str = SERVICE):
        self.runner = runner
        self.service = service

    def read(self, account: str) -> str | None:
        try:
            p = self.runner([SECURITY, "find-generic-password", "-s", self.service, "-a", account, "-w"])
        except (OSError, subprocess.SubprocessError):
            return None
        secret = (p.stdout or "").strip()
        return secret if p.returncode == 0 and secret else None

    def write(self, account: str, secret: str) -> None:
        if not valid_api_key(secret):
            raise KeychainError("That isn't an Anthropic API key")
        command = f'add-generic-password -U -s {self.service} -a {account} -w "{secret}"\n'
        try:
            self.runner([SECURITY, "-i"], command)
        except (OSError, subprocess.SubprocessError):
            raise KeychainError("Couldn't save the key in the Keychain") from None
        # `security -i` exits 0 even when a command fails: read it back to know.
        if self.read(account) != secret:
            raise KeychainError("Couldn't save the key in the Keychain")

    def delete(self, account: str) -> None:
        try:
            p = self.runner([SECURITY, "delete-generic-password", "-s", self.service, "-a", account])
        except (OSError, subprocess.SubprocessError):
            raise KeychainError("Couldn't remove the key from the Keychain") from None
        if p.returncode not in (0, NOT_FOUND):
            raise KeychainError("Couldn't remove the key from the Keychain")


class MemoryKeychain:
    """The same three methods over a dict: for tests and the demo, which never touch the real Keychain."""

    def __init__(self):
        self.items: dict[str, str] = {}

    def read(self, account: str) -> str | None:
        return self.items.get(account)

    def write(self, account: str, secret: str) -> None:
        if not valid_api_key(secret):
            raise KeychainError("That isn't an Anthropic API key")
        self.items[account] = secret

    def delete(self, account: str) -> None:
        self.items.pop(account, None)
