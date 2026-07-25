<div align="center">

# Kingen Aero

**Design → analyze → simulate → export** for hobbyist aircraft.

_A self-hostable web app for designing, simulating and exporting print-ready
parts for drones, model rockets and RC planes - with real-time feedback on
aerodynamics, weight and balance **before** you burn filament._

![CI](https://github.com/ashw1nkumars/kingen-aero/actions/workflows/ci.yml/badge.svg)
![Python](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-r169-000000?logo=three.js&logoColor=white)
![Postgres](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-black)

<br/>

<img src="docs/demo.gif" alt="Kingen Aero: design a part in 3D, see live weight/balance, aerodynamics and wind limits, then export a print-ready file" width="860" />

</div>

> **Status:** the core v1 loop (design → analyze → simulate → export) is complete
> and `main` stays runnable at all times. See the [roadmap](#roadmap) and
> [`docs/ROADMAP.md`](docs/ROADMAP.md).

Kingen Aero **never talks to a printer and never slices**. It produces a
**print-ready file** (STL / 3MF) you download and hand to your own slicer or a
print service, plus **advisory** slicer-setting recommendations and a cost
estimate - so you validate a design before committing filament to it.

## Table of contents

- [What it does](#what-it-does)
- [Quickstart](#quickstart)
- [Architecture](#architecture)
- [LLM providers (bring your own)](#llm-providers-bring-your-own)
- [Configuration](#configuration)
- [Project layout](#project-layout)
- [Development](#development)
- [Roadmap](#roadmap)
- [Security & secrets](#security--secrets)
- [Contributing](#contributing)
- [License](#license)

## Gallery: bring your own model

Upload one or more STL / OBJ / PLY / 3MF files (or a zip) and Kingen Aero merges
the parts, renders your actual mesh, and runs the same analysis on it. Five real
community print models put through it are in [`docs/GALLERY.md`](docs/GALLERY.md).

<img src="docs/gallery/mfr-race-drone.jpg" alt="An uploaded FPV race-drone frame rendered and analyzed in Kingen Aero" width="860" />

## What it does

1. **Design** - pick a vehicle type (drone / rocket / plane), enter your build
   inputs (motor, battery, airframe, payload, use case) and customize a
   parametric part in an interactive **3D viewer** (orbit / pan / zoom).
2. **Analyze** - compute **weight & balance** (mass, center of gravity, stability
   margin), **aerodynamics** (lift, drag, stall), and get **material** and
   **print-setting** recommendations plus a **cost** estimate.
3. **Simulate** - tweak parameters and watch performance update live, with a
   **wind operating-envelope** ("stable up to X m/s, unstable beyond Y").
4. **Export** - download a **print-ready STL / 3MF** to share and print
   externally.

All physics is computed **analytically** in the backend - it never depends on an
LLM. The optional LLM only writes design suggestions and plain-language feedback.

## Quickstart

**One command (Docker):**

```bash
git clone https://github.com/ashw1nkumars/kingen-aero.git
cd kingen-aero
docker compose up --build
```

Then open **http://localhost:5173**. The API is at **http://localhost:8000**
(`/api/health`, and interactive docs at `/docs`). No API key is required - it
runs fully offline with a deterministic mock LLM by default.

## Architecture

```mermaid
flowchart LR
  UI["React + Three.js<br/>(design · sim · export)"] -->|/api| API["FastAPI"]
  API --> ENG["Analytical engine<br/>(numpy · trimesh)"]
  API --> PG[("PostgreSQL<br/>designs · results · reference")]
  API --> RD[("Redis<br/>cache")]
  API -.optional.-> LLM["BYO LLM<br/>(mock · OpenAI-compat · Anthropic · Ollama)"]
  WK["Celery worker"] --> RD
```

- **Backend** - FastAPI. Route handlers in `backend/api/` (one module per
  purpose), reusable math in `backend/helpers/`, pure Pydantic schemas in
  `backend/schemas/`, ORM/datamodel in `backend/models/`.
- **Persistence** - PostgreSQL (primary store) via async SQLAlchemy + Alembic.
- **Cache / async** - Redis for expensive computations; Celery for heavy sims.
- **Frontend** - Vite + React + TypeScript, with a dedicated `three/` rendering
  layer (react-three-fiber).

## LLM providers (bring your own)

The LLM layer is fully swappable and **defaults to an offline mock** so the app
works with zero configuration. Set `LLM_PROVIDER` to plug in any
OpenAI-compatible endpoint (including local **Ollama / LM Studio**, free and
self-hosted) or Anthropic:

| `LLM_PROVIDER` | Needs | Notes |
|---|---|---|
| `auto` _(default)_ | - | Probe cloud keys below, else fall back to `mock`. |
| `mock` | - | Deterministic offline text. No key, no network. |
| `openai` | `OPENAI_API_KEY` | Any OpenAI-compatible base URL. |
| `anthropic` | `ANTHROPIC_API_KEY` | Anthropic Messages API. |
| `openrouter` | `OPENROUTER_API_KEY` | 100+ models via one key. |
| `ollama` | - | Local, OpenAI-compatible; set `OLLAMA_BASE_URL`. |

The optional **Design advisor** (in the analysis panel) is the only feature that
uses the LLM: it turns the analytical results into plain-language feedback and
suggestions. Everything else is analytical. For a fully local, free setup, point
`ollama` (or the `openai` provider's base URL) at a model running on your own
machine. Full details in [`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md).

## Configuration

Copy [`.env.example`](.env.example) to `.env` and edit as needed - every value
has a working default. Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | local Postgres DSN | Primary store (asyncpg). |
| `REDIS_URL` | `redis://localhost:6379/0` | Cache / broker. |
| `LLM_PROVIDER` | `auto` | Which LLM to use (see table above). |
| `LLM_MAX_TOKENS` | `4000` | Max tokens for LLM text. |
| `RATE_LIMIT_ANALYZE` | `240` | Requests per window per IP. |
| `CORS_ORIGINS` | dev origins | Allowed browser origins (dev). |

## Project layout

```text
kingen-aero/
├── backend/
│   ├── api/          # FastAPI routers - one module per purpose
│   ├── helpers/      # Pure math: aerodynamics, weight, geometry, printing, cost, export
│   ├── schemas/      # Pydantic request/response models
│   ├── models/       # SQLAlchemy ORM (the datamodel)
│   ├── services/     # Business logic + BYO providers/
│   ├── core/         # config
│   ├── db/           # session, redis, Alembic migrations, seed
│   └── main.py       # app factory
├── frontend/
│   └── src/
│       ├── api/         # typed API client
│       ├── three/       # 3D rendering layer (react-three-fiber)
│       ├── simulation/  # physics bindings + live viz
│       ├── components/ pages/ hooks/ helpers/ schemas/ store/ styles/
├── infra/            # deployment helpers
├── docs/             # ROADMAP.md and assets
├── docker-compose.yml
└── .github/workflows # CI (ruff + pytest + tsc build)
```

## Development

Local (without Docker) - needs Postgres + Redis running, [uv](https://docs.astral.sh/uv/)
and Node 22:

```bash
# backend
cd backend
uv sync
uv run alembic upgrade head
uv run python -m db.seed_reference
uv run uvicorn main:app --reload   # http://localhost:8000

# frontend (new shell)
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Handy `make` targets: `make up`, `make test`, `make lint`, `make fmt`,
`make migrate`, `make seed`.

## Roadmap

- **M1 - MVP:** spec input → weight & balance → 3D viewer → STL export.
- **M2 - Analysis:** aerodynamics + material/print recommendations + cost.
- **M3 - Simulation:** live tweaking + numeric wind envelope (+ 3D force overlays).
- **M4 - Self-hosting polish:** BYO providers, one-command Docker, docs.
- **M5 - Showcase:** scripted demo video + animated landing page.

Accounts / auth and the community layer are **v2** - see [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Security & secrets

- Never commit real API keys. `.env` is git-ignored; `.env.example` ships empty.
- v1 is single-user with no login by design (self-host and go). Accounts arrive
  in v2.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Please also read the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © 2026 Ashwin Kumar
