# Waypoint commands. Backend: FastAPI + SQLite (uv) on 127.0.0.1:8787, serving the built UI.
# UI: Vite React TypeScript in frontend/, built into frontend/dist.
.PHONY: test build run dev ui-dev lint install-agent uninstall-agent restart-agent hooks

test:  ## backend tests (pytest, quiet via pyproject addopts), then UI tests (vitest)
	cd backend && uv run pytest
	cd frontend && npm test

build:  ## build the UI into frontend/dist (the backend serves it at /)
	cd frontend && npm run build

run:  ## serve the API and the built UI on http://127.0.0.1:8787 (the LaunchAgent must be stopped)
	packaging/install-agent.sh check-free && cd backend && uv run python -m waypoint

dev:  ## backend with auto-reload on http://127.0.0.1:8787 (the LaunchAgent must be stopped)
	packaging/install-agent.sh check-free && cd backend && uv run uvicorn waypoint.app:create_app --factory --reload --host 127.0.0.1 --port 8787

ui-dev:  ## Vite dev server on http://localhost:5173 (proxies /api and /health to 8787)
	cd frontend && npm run dev

lint:
	cd backend && uv run ruff check .
	cd backend && uv run ruff format --check .
	cd frontend && npm run lint

install-agent:  ## run the backend at login as a LaunchAgent (com.timhsu.waypoint), restarted after a crash
	packaging/install-agent.sh install

uninstall-agent:  ## stop the LaunchAgent and remove its plist
	packaging/install-agent.sh uninstall

restart-agent:  ## restart the LaunchAgent's backend (after backend changes)
	packaging/install-agent.sh restart

hooks:  ## require a commit body (.githooks/commit-msg) and use .gitmessage as the commit template
	git config core.hooksPath .githooks
	git config commit.template .gitmessage
