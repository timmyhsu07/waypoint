"""C6: where Gmail shows a thread, for the Chrome extension's show command.

The extension looks among the Gmail tabs for one whose title names the account (Gmail titles its tab
"Inbox (3) - <account> - Gmail") and gives it the thread's hash, keeping that tab's own /mail/u/<n>/ path;
with none, it opens the URL, which picks the account by address.
"""

from urllib.parse import quote

GMAIL_MATCH = "https://mail.google.com/*"


def thread_url(
    email: str, thread_id: str, message_id: str, *, by_message_id: bool = False
) -> tuple[str, str, str, str]:
    """(match pattern, title hint, hash, URL for a new tab). The thread's own link (#all/<thread id>), or a
    search for its Message-ID header if that link stops landing on the thread."""
    if by_message_id:
        hash_ = "#search/" + quote("rfc822msgid:" + message_id.strip().strip("<>"), safe="")
    else:
        hash_ = f"#all/{thread_id}"
    return GMAIL_MATCH, email, hash_, f"https://mail.google.com/mail/u/{email}/{hash_}"
