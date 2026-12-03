"""S3 spike server. Run: uv run --with websockets spikes/s3_server.py
Then load spikes/s3_extension in chrome://extensions (Developer mode > Load unpacked).
Type part of a tab title or URL and press Enter; Chrome should focus that tab."""
import asyncio
import json

import websockets


async def handler(ws):
    print("extension connected")
    first = json.loads(await ws.recv())
    print(f"{len(first.get('tabs', []))} tabs reported, e.g.:")
    for t in first.get("tabs", [])[:8]:
        print(f"  [{t['windowId']}] {t['title'][:70]}")
    while True:
        match = (await asyncio.to_thread(input, "focus tab matching> ")).strip()
        if not match:
            continue
        await ws.send(json.dumps({"cmd": "focus", "match": match}))
        print(json.loads(await ws.recv()))


async def main():
    async with websockets.serve(handler, "localhost", 8765):
        print("listening on ws://localhost:8765 (the extension reconnects within ~30 s)")
        await asyncio.Future()


asyncio.run(main())
