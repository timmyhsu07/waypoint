import shlex
import subprocess

import pytest

from waypoint.llm.keychain import (
    ANTHROPIC_ACCOUNT,
    SERVICE,
    Keychain,
    KeychainError,
    MemoryKeychain,
    valid_api_key,
)

KEY = "sk-ant-api03-" + "A1b2_C3d4-" * 4


class FakeSecurity:
    """Stands in for /usr/bin/security: records argv and stdin, keeps items in a dict."""

    def __init__(self, fail=None):
        self.calls = []
        self.items = {}
        self.fail = fail

    def __call__(self, args, stdin=None):
        self.calls.append((args, stdin))
        if self.fail == "oserror":
            raise OSError("no security")
        if self.fail == "51":
            return subprocess.CompletedProcess(args, 51, "", "User interaction is not allowed.")
        if args[1:] == ["-i"]:
            words = shlex.split(stdin)
            assert words[0] == "add-generic-password"
            opts = dict(zip(words[2::2], words[3::2], strict=False))  # after -U
            self.items[(opts["-s"], opts["-a"])] = opts["-w"]
            return subprocess.CompletedProcess(args, 0, "", "")
        cmd, opts = args[1], dict(zip(args[2::2], args[3::2], strict=False))
        item = (opts["-s"], opts["-a"])
        if item not in self.items:
            return subprocess.CompletedProcess(args, 44, "", "The specified item could not be found.")
        if cmd == "find-generic-password":
            return subprocess.CompletedProcess(args, 0, self.items[item] + "\n", "")
        if cmd == "delete-generic-password":
            del self.items[item]
            return subprocess.CompletedProcess(args, 0, "", "")
        raise AssertionError(args)


def test_write_passes_the_secret_on_stdin():
    sec = FakeSecurity()
    Keychain(runner=sec).write(ANTHROPIC_ACCOUNT, KEY)
    args, stdin = sec.calls[0]
    assert args == ["/usr/bin/security", "-i"]
    assert stdin == f'add-generic-password -U -s waypoint -a anthropic-api -w "{KEY}"\n'
    assert all(KEY not in a for args, _ in sec.calls for a in args)
    assert sec.items[(SERVICE, ANTHROPIC_ACCOUNT)] == KEY


def test_read_and_delete():
    sec = FakeSecurity()
    kc = Keychain(runner=sec)
    assert kc.read(ANTHROPIC_ACCOUNT) is None  # exit 44
    kc.write(ANTHROPIC_ACCOUNT, KEY)
    assert kc.read(ANTHROPIC_ACCOUNT) == KEY
    find = [a for a, _ in sec.calls if a[1] == "find-generic-password"][-1]
    assert find == [
        "/usr/bin/security",
        "find-generic-password",
        "-s",
        "waypoint",
        "-a",
        "anthropic-api",
        "-w",
    ]
    kc.delete(ANTHROPIC_ACCOUNT)
    assert kc.read(ANTHROPIC_ACCOUNT) is None
    kc.delete(ANTHROPIC_ACCOUNT)  # exit 44: already gone is fine


@pytest.mark.parametrize("fail", ["oserror", "51"])
def test_a_failing_security_read_is_no_key(fail):
    assert Keychain(runner=FakeSecurity(fail)).read(ANTHROPIC_ACCOUNT) is None


def test_a_failing_write_raises_without_the_key():
    with pytest.raises(KeychainError) as e:
        Keychain(runner=FakeSecurity("51")).write(ANTHROPIC_ACCOUNT, KEY)
    assert KEY not in str(e.value)


def test_bad_keys_are_refused():
    sec = FakeSecurity()
    for bad in ["sk-ant-short", 'sk-ant-x"; rm -rf ~', "sk-ant-" + "a" * 20 + "\nfind-generic-password", ""]:
        assert not valid_api_key(bad)
        with pytest.raises(KeychainError) as e:
            Keychain(runner=sec).write(ANTHROPIC_ACCOUNT, bad)
        assert bad not in str(e.value) or bad == ""
        with pytest.raises(KeychainError):
            MemoryKeychain().write(ANTHROPIC_ACCOUNT, bad)
    assert sec.calls == []
    assert valid_api_key(KEY)


def test_memory_keychain():
    kc = MemoryKeychain()
    assert kc.read(ANTHROPIC_ACCOUNT) is None
    kc.write(ANTHROPIC_ACCOUNT, KEY)
    assert kc.read(ANTHROPIC_ACCOUNT) == KEY
    kc.delete(ANTHROPIC_ACCOUNT)
    kc.delete(ANTHROPIC_ACCOUNT)
    assert kc.read(ANTHROPIC_ACCOUNT) is None
