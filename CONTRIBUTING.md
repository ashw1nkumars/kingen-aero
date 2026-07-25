# Contributing to Kingen Aero

Thanks for your interest! Kingen Aero is a personal open-source project and
contributions are welcome.

## Ways to contribute

-  Report bugs or unexpected physics/analysis results (with the inputs).
-  Propose features - check [`docs/ROADMAP.md`](docs/ROADMAP.md) first.
-  Improve the analytical models (aerodynamics, weight, wind, cost).
-  Add parametric part builders or reference materials.
-  Improve docs.

## Dev setup

Requires [uv](https://docs.astral.sh/uv/), Node 22, and (for the full stack)
Docker. Fastest path:

```bash
docker compose up --build   # whole stack
```

Or run the pieces locally - see **Development** in the [README](README.md).

## Before you open a PR

Run the same checks CI runs:

```bash
cd backend && uv run ruff check . && uv run pytest   # LLM_PROVIDER defaults to mock in tests
cd frontend && npm run build                         # tsc + vite build
```

Or `make lint && make test`.

## Guidelines

- **Keep it focused** - one logical change per PR.
- **Match the style** - ruff for Python (`make fmt`), the existing TS/React
  patterns for the frontend.
- **Add tests** for new backend math, and assert against known-good numbers.
- **Never commit secrets.** `.env` is git-ignored; keep keys out of the repo.
- Physics changes should note the model/assumptions in the code or PR.

## Workflow

1. Fork and branch: `git checkout -b feat/my-change`.
2. Commit using [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat:`, `fix:`, `docs:`, `refactor:`…).
3. Open a PR against `main`. Keep `main` runnable.
