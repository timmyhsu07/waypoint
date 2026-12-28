"""Makes the pictures the Control popup shows of each design and color: the gallery's Map.

Run after `npx vite build`, in frontend/, when a design's Map changed: python3 scripts/look-previews.py
Needs playwright and Pillow. Nothing here reads real data: the gallery never calls the API.
"""

import http.server
import io
import pathlib
import re
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
OUT = HERE / "src/gallery/control/previews"
FOLDER = {"code_editor": "code-editor", "wireframe": "phosphor-terminal", "cyber": "cyber-mono"}
FOLDER["cyber_code"] = "cyber-code"


def themes() -> list[tuple[str, str]]:
    text = (HERE / "src/styles/styles.ts").read_text()
    found = []
    for style in FOLDER:
        block = re.search(rf"id: '{style}',.*?themes: \[(.*?)\]", text, re.DOTALL).group(1)
        found += [(style, t) for t in re.findall(r"id: '([a-z-]+)'", block)]
    return found


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a):
        super().__init__(*a, directory=str(HERE / "dist"))

    def log_message(self, *a):
        pass


def main() -> None:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for style, theme in themes():
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.goto(f"http://127.0.0.1:{server.server_port}/gallery/?v={FOLDER[style]}&bare=1&screen=map&theme={theme}&fresh=1")
            page.wait_for_timeout(1800)
            image = Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((640, 400), Image.LANCZOS)
            image.save(OUT / f"{style}-{theme}.webp", quality=70, method=6)
            page.close()
        browser.close()
    server.shutdown()


if __name__ == "__main__":
    main()
