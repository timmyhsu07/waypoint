# Waypoint commands. Backend: FastAPI + SQLite (uv) on 127.0.0.1:8787, serving the built UI.
# UI: Vite React TypeScript in frontend/, built into frontend/dist.
.PHONY: test build run dev ui-dev lint

test:  ## backend tests (pytest, quiet via pyproject addopts), then UI tests (vitest)
	cd backend && uv run pytest
	cd frontend && npm test

build:  ## build the UI into frontend/dist (the backend serves it at /)
	cd frontend && npm run build

run:  ## serve the API and the built UI on http://127.0.0.1:8787
	cd backend && uv run python -m waypoint

dev:  ## backend with auto-reload on http://127.0.0.1:8787
	cd backend && uv run uvicorn waypoint.app:create_app --factory --reload --host 127.0.0.1 --port 8787

ui-dev:  ## Vite dev server on http://localhost:5173 (proxies /api and /health to 8787)
	cd frontend && npm run dev

lint:
	cd backend && uv run ruff check .
	cd frontend && npm run lint
