# Self-hosting Kingen Aero

Kingen Aero is designed to run entirely on your own machine. It is single-user
in v1 (no accounts, no login), so there is nothing to configure before you can
start designing. The default configuration runs fully offline with a
deterministic mock LLM, so no API key is required.

## Prerequisites

- Docker + Docker Compose (the only requirement for the one-command path).
- Or, for local development: Python 3.12 + [uv](https://docs.astral.sh/uv/) and Node 22.

## One command

```bash
git clone https://github.com/ashw1nkumars/kingen-aero.git
cd kingen-aero
docker compose up --build
```

Then open http://localhost:5173. The API is at http://localhost:8000 (with
interactive docs at http://localhost:8000/docs). The stack is five services:
`postgres`, `redis`, `backend` (FastAPI), `worker` (Celery), and `frontend`
(nginx serving the built SPA and proxying `/api` to the backend).

On startup the backend runs database migrations and seeds the reference
materials automatically.

## Configuration

Copy `.env.example` to `.env` and edit as needed. Every value has a working
default, so an empty `.env` (or none at all) still runs. `.env` is git-ignored;
never commit real keys.

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_PORT` | `8000` | Host port for the API. Change if it is in use. |
| `FRONTEND_PORT` | `5173` | Host port for the web app. |
| `DATABASE_URL` | local Postgres DSN | Primary store (set for you in compose). |
| `REDIS_URL` | `redis://localhost:6379/0` | Cache. |
| `LLM_PROVIDER` | `auto` | Which LLM to use (see below). |
| `LLM_MAX_TOKENS` | `4000` | Token cap for advisor text. |
| `RATE_LIMIT_ANALYZE` | `240` | Advisor requests per window per IP. |

If a port is already taken (for example you run another stack on 8000/5173):

```bash
BACKEND_PORT=8010 FRONTEND_PORT=5174 docker compose up --build
```

## Choosing an LLM provider (bring your own)

The LLM only writes the optional "Design advisor" text (suggestions, feedback,
plain-language explanations). All aerodynamics, weight and balance, wind, and
cost figures are computed analytically and never depend on an LLM.

`LLM_PROVIDER` selects the backend:

- `auto` (default): probe the cloud keys below in order, else fall back to `mock`.
- `mock`: deterministic offline text. No key, no network. Great for CI and demos.
- `openai`: any OpenAI-compatible endpoint. Set `OPENAI_API_KEY`, and optionally
  `OPENAI_BASE_URL` + `OPENAI_MODEL`. This is the most flexible option (see below).
- `anthropic`: the Anthropic Messages API. Set `ANTHROPIC_API_KEY`.
- `openrouter`: the OpenRouter aggregator. Set `OPENROUTER_API_KEY`.
- `ollama`: a local, OpenAI-compatible runner. No key. Set `OLLAMA_BASE_URL`.

### Fully local and free (Ollama or LM Studio)

Run a model locally and point Kingen Aero at its OpenAI-compatible endpoint. No
cloud key, no data leaving your machine:

```bash
ollama serve
ollama pull llama3.1
# .env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434/v1   # host.docker.internal from inside compose
OLLAMA_MODEL=llama3.1
```

### Any OpenAI-compatible service

Because the `openai` provider takes a configurable base URL, you can point it at
any OpenAI-compatible API (OpenAI, Groq, Together, a local vLLM, and many more):

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=your-key
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_MODEL=llama-3.3-70b-versatile
```

Adding a brand-new provider is one small file in `backend/services/providers/`
plus one branch in `get_provider()`; the shared `openai_compat.chat_complete`
client handles the HTTP details.

## Data and persistence

Postgres data lives in the `pgdata` Docker volume and survives restarts. To wipe
everything (designs and reference data):

```bash
docker compose down -v
```

## Health and troubleshooting

- Liveness: `GET /api/health`. Readiness (DB + Redis): `GET /api/health/ready`.
- Providers: `GET /api/providers` reports which provider resolves and which keys
  are configured (never the keys themselves).
- If the advisor says it is unavailable, the numeric analysis is unaffected;
  check `LLM_PROVIDER` and the relevant key, or fall back to `mock`.
- Ports already in use: set `BACKEND_PORT` / `FRONTEND_PORT` as shown above.
