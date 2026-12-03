"""S4 spike: Google sign-in, today's events, last 10 inbox subjects. Read-only scopes.
Setup (docs/setup.md, Google section): put the OAuth desktop client JSON at spikes/credentials.json.
Run: uv run --with google-api-python-client --with google-auth-oauthlib spikes/s4_google.py
token.json is written next to this file (git-ignored)."""
import datetime as dt
import pathlib
import time

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build

HERE = pathlib.Path(__file__).parent
SCOPES = [
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/gmail.readonly",
]


def creds():
    tok = HERE / "token.json"
    c = Credentials.from_authorized_user_file(tok, SCOPES) if tok.exists() else None
    if c and c.expired and c.refresh_token:
        c.refresh(Request())
    if not c or not c.valid:
        c = InstalledAppFlow.from_client_secrets_file(HERE / "credentials.json", SCOPES).run_local_server(port=0)
    tok.write_text(c.to_json())
    return c


def main():
    c = creds()
    t0 = time.perf_counter()
    now = dt.datetime.now(dt.timezone.utc)
    end = now + dt.timedelta(days=1)
    cal = build("calendar", "v3", credentials=c)
    events = cal.events().list(calendarId="primary", timeMin=now.isoformat(), timeMax=end.isoformat(),
                               singleEvents=True, orderBy="startTime", maxResults=20).execute().get("items", [])
    print(f"== next 24 h: {len(events)} events")
    for e in events:
        start = e["start"].get("dateTime", e["start"].get("date"))
        print(f"  {start[:16]}  {e.get('summary', '(no title)')}")

    gm = build("gmail", "v1", credentials=c)
    ids = gm.users().messages().list(userId="me", q="in:inbox", maxResults=10).execute().get("messages", [])
    print(f"== last {len(ids)} inbox messages (metadata only)")
    for m in ids:
        msg = gm.users().messages().get(userId="me", id=m["id"], format="metadata",
                                        metadataHeaders=["From", "Subject"]).execute()
        h = {x["name"]: x["value"] for x in msg["payload"]["headers"]}
        print(f"  {h.get('From', '')[:30]:30}  {h.get('Subject', '')[:60]}")
    print(f"done in {time.perf_counter() - t0:.2f} s")


if __name__ == "__main__":
    main()
