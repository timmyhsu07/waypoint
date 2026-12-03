"""`python -m waypoint`: serve the API and UI on 127.0.0.1."""

import uvicorn

from waypoint.app import create_app
from waypoint.config import load_settings

if __name__ == "__main__":
    s = load_settings()
    uvicorn.run(create_app(s), host=s.host, port=s.port, log_level="warning")
