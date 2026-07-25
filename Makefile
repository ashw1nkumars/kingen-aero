.DEFAULT_GOAL := help
.PHONY: help up down logs build test lint fmt migrate seed clean be-dev fe-dev

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

up: ## Build + start the full stack (app + worker + Postgres + Redis + frontend)
	docker compose up --build

down: ## Stop the stack
	docker compose down

logs: ## Follow logs
	docker compose logs -f

build: ## Build all images
	docker compose build

test: ## Run backend tests (offline mock provider)
	cd backend && LLM_PROVIDER=mock uv run pytest

lint: ## Lint backend (ruff) + type-check frontend (tsc)
	cd backend && uv run ruff check .
	cd frontend && npm run typecheck

fmt: ## Auto-fix + format backend
	cd backend && uv run ruff check --fix . && uv run ruff format .

migrate: ## Apply DB migrations against a running Postgres
	docker compose exec backend alembic upgrade head

seed: ## Seed reference data (materials + print settings)
	docker compose exec backend python -m db.seed_reference

be-dev: ## Run the backend locally (needs local Postgres + Redis)
	cd backend && uv run uvicorn main:app --reload --port 8000

fe-dev: ## Run the frontend dev server
	cd frontend && npm run dev

clean: ## Stop the stack and remove volumes
	docker compose down -v
