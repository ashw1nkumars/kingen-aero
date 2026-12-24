<div align="center">

# Kingen Aero

**Design → analyze → simulate → export** for hobbyist aircraft.

_A self-hostable web app for designing, simulating and exporting print-ready
parts for drones, model rockets and RC planes - with real-time feedback on
aerodynamics, weight and balance **before** you burn filament._

<p align="center"><img src="docs/identity/v2/reel.svg" alt="kingen-aero identity reel" width="100%"></p>

<sub>Identity reel, also as [MP4](docs/identity/v2/reel.mp4). The first cut is kept in [docs/identity](docs/identity).</sub>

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

<img src="docs/img/editor-plane-desktop.png" alt="The Kingen Aero editor: instrument bar with mass, CG, margin and wind gauges, the 3D viewport with dimension lines, and the analysis rail" width="860" />

<img src="docs/img/landing-desktop.png" alt="The Kingen Aero landing page" width="860" />

</div>

> **Status:** the core v1 loop (design → analyze → simulate → export) is complete,
> plus model upload, an animated wind view, and a bring-your-own LLM advisor.
> `main` stays runnable at all times. Accounts and a community layer are v2
> (see [`docs/ROADMAP.md`](docs/ROADMAP.md)).

Kingen Aero **never talks to a printer and never slices.** It produces a
**print-ready file** (STL / 3MF) you download and hand to your own slicer or a
print service, plus **advisory** slicer-setting recommendations and a cost
estimate - so you validate a design before committing filament to it.

<div align="center">

<img src="docs/demo.gif" alt="Kingen Aero demo: design a part in 3D, see live weight/balance, aerodynamics and wind limits, then export a print-ready file" width="860" />

<sub>Recorded with the previous interface; it shows real imported models.</sub>

</div>

## Table of contents

- [The problem](#the-problem)
- [How it compares](#how-it-compares)
- [What it does](#what-it-does)
- [How the simulation works](#how-the-simulation-works)
- [How your inputs change the simulation](#how-your-inputs-change-the-simulation)
- [Bring your own model (upload)](#bring-your-own-model-upload)
- [The LLM design advisor (bring your own provider)](#the-llm-design-advisor-bring-your-own-provider)
- [Architecture](#architecture)
- [Data model](#data-model)
- [Quickstart](#quickstart)
- [Configuration](#configuration)
- [Project layout](#project-layout)
- [Development, testing and CI](#development-testing-and-ci)
- [Limitations and honesty](#limitations-and-honesty)
- [Roadmap](#roadmap)
- [Security and secrets](#security-and-secrets)
- [Contributing](#contributing)
- [License](#license)

## The problem

Building a drone, model rocket or RC plane usually means designing a part in
CAD, printing it over several hours, and only *then* discovering it is too
heavy, badly balanced, or the wrong shape for the rest of the build. The result
is a familiar loop: wasted filament, wasted print time, and expensive
trial-and-error. The information you need to avoid that - will this be nose
heavy, will it even fly, is this the right plastic, what will it cost - is
scattered across separate calculators, desktop simulators and slicer tools, and
none of them talk to each other.

Kingen Aero closes that feedback loop *before* the print. You describe the build
(vehicle type, motor, battery, airframe size, payload, intended use), shape a
parametric part in an interactive 3D viewer, and immediately see how each choice
affects weight, center of gravity, stability, aerodynamics, wind tolerance,
material choice and cost. When you are happy, you export a print-ready STL or
3MF. Already have a model? Drop the STL parts in and it renders and analyzes
your actual mesh.

## How it compares

There are excellent focused tools in this space. Kingen Aero deliberately trades
depth for breadth and speed: one browser tool that spans the whole
design → analyze → print-prep loop across all three vehicle types, free and
self-hostable.

| Tool | What it is great at | Where Kingen Aero differs |
|---|---|---|
| [eCalc](https://www.ecalc.ch/) | Deep electric-propulsion math for drones and RC (motor / prop / battery → thrust, current, flight time) | Kingen Aero adds design, balance, geometry, materials, print prep and export, and covers rockets and planes too - but its propulsion model is a lightweight estimate, not eCalc's motor database |
| [OpenRocket](https://openrocket.info/) / RockSim | Full model-rocket flight simulation (Barrowman stability, motor thrust curves, staged recovery, apogee) | Kingen Aero is browser-based and multi-vehicle with a live 3D editor; its rocket model is a fast estimate, not a full flight sim |
| [XFLR5](https://www.xflr5.tech/xflr5.htm) | Serious airfoil and plane aerodynamics (VLM / lifting-line) | Kingen Aero is far simpler and quicker to iterate; XFLR5 is the tool when you need real aero fidelity |
| Fusion 360 / SolidWorks + CFD, Ansys | Full parametric CAD and computational fluid dynamics | Kingen Aero is not CAD or CFD; it is a fast analytical estimator for early design decisions |
| Slicers (PrusaSlicer, Cura, OrcaSlicer) | Exact print settings, time and filament cost for a specific printer | Kingen Aero gives advisory settings and a rough cost while you are still designing; you still slice the exported file in your own slicer |
| Printables / Thingiverse / MakerWorld | Sharing and downloading models | Kingen Aero analyzes a model rather than hosting it (community sharing is a v2 idea) |

In short: eCalc, OpenRocket and XFLR5 each go deep in one lane; CAD/CFD suites are
heavy and expensive; slicers live downstream of design. Kingen Aero sits earlier
and wider - a quick, unified, self-hostable "will this work, and what will it
take to print it" check.

## What it does

1. **Design** - pick a vehicle type (drone / rocket / plane), enter your build
   inputs (motor, battery, airframe, payload, use case) and customize a
   parametric part in an interactive **3D viewer** (orbit / pan / zoom). A
   recommended base model is seeded from your inputs and even pre-balanced.
2. **Analyze** - compute **weight and balance** (mass, center of gravity,
   stability), **aerodynamics** (lift, drag, stall, thrust-to-weight,
   endurance), a **wind operating-envelope**, plus **material** and
   **print-setting** recommendations and a **cost** estimate. The analysis panel
   is organized into collapsible modules so you expand only what you care about.
3. **Simulate** - tweak any parameter and watch every number update live, with an
   animated wind field that intensifies with wind speed and force vectors that
   show how the craft reacts ("stable up to X km/h wind, unstable beyond Y").
4. **Export** - download a **print-ready STL / 3MF** to slice and print
   externally.

All physics is computed **analytically** in the backend - it never depends on an
LLM. The optional LLM only writes design suggestions and plain-language feedback.

## How the simulation works

Everything is a fast, closed-form analytical model (numpy), so it recomputes in
milliseconds as you drag a slider. The math lives in `backend/helpers/` and is
unit tested against known-good numbers.

**Weight and balance** (`helpers/weight.py`). Total mass is the sum of the
component masses; the center of gravity (CG) is the mass-weighted mean of their
positions. Stability is then geometry-based per vehicle:

- **Plane:** longitudinal **static margin** = `(x_np - x_cg) / MAC`, where the
  neutral point `x_np` comes from the wing plus horizontal-tail volume
  coefficient and finite-wing lift-curve slopes `a = 2 pi AR / (AR + 2)` with a
  downwash factor. Target ~5 to 15% of the mean chord.
- **Rocket:** **stability caliber** = `(x_cp - x_cg) / body_diameter`, with the
  center of pressure `x_cp` from the **Barrowman** equations (nose plus fins with
  a body-interference factor). Target ~1 to 2 calibers.
- **Drone:** CG **offset** from the rotor centroid (a multirotor should balance
  around its center).

**Aerodynamics** (`helpers/aerodynamics.py`).

- **Plane:** aspect ratio `AR = b^2 / S`; stall speed
  `V_stall = sqrt(2 W / (rho S CL_max))`; drag polar `CD = CD0 + CL^2 / (pi e AR)`;
  best lift-to-drag `L/D_max = 0.5 sqrt(pi e AR / CD0)`; a best-glide cruise
  speed; wing loading; and the static thrust needed to hold cruise.
- **Drone:** thrust-to-weight, hover throttle, disk loading, momentum-theory
  hover power `P = T^1.5 / sqrt(2 rho A)` divided by a figure of merit, and hover
  endurance from usable battery energy.
- **Rocket:** launch thrust-to-weight, reference area, and a rough apogee from a
  constant-thrust boost plus coast.

**Wind operating-envelope** (`helpers/wind.py`). Turns the above into practical
limits: for a plane a comfortable and a maximum-penetrable headwind plus a
crosswind and gust limit; for a drone the wind it can hold position against by
tilting the rotors into it (trimmed by thrust headroom); for a rocket a safe
launch wind from thrust-off-the-rail versus weathercocking. The 3D view animates
this - a flowing particle field that speeds up and shifts cyan → amber → red as
you approach the limit, with the model leaning, crabbing or weathercocking in
response.

**Materials, print settings and cost** (`helpers/materials.py`,
`helpers/printing.py`, `helpers/cost.py`). Ten seeded FDM materials are scored on
specific strength (tensile / density), heat resistance, cost and printability,
weighted by your use case (racing / durable / budget / general). The top pick
drives recommended slicer settings (layer height, infill, walls, temperatures,
orientation) and a cost estimate (printed-part mass at the chosen material
density, times price per kg, plus a print-time estimate).

## How your inputs change the simulation

The whole point is a tight feedback loop: change one thing and see everything
downstream move, live. Concretely:

**Change a weight (a component mass, e.g. the battery or payload).**
- Total mass goes up, and the CG shifts toward the heavier component. That
  directly moves the **static margin** (plane), **caliber** (rocket) or **CG
  offset** (drone) - so a heavier tail battery can flip a plane from stable to
  unstable, and the stability pill and gauge update immediately.
- Heavier means a higher **stall speed** (`V_stall` grows with the square root of
  weight), higher **wing loading**, lower **thrust-to-weight**, and for a drone a
  higher **hover throttle**, higher **hover power** and shorter **endurance**. For
  a rocket, apogee drops.
- Because the wind envelope is derived from those (thrust margin, stall speed),
  the safe wind limits tighten too.

**Change a dimension (a geometry slider).**
- Widen the **wingspan** or change the **chord** and the wing area and aspect
  ratio change: more area lowers stall speed and wing loading, higher aspect
  ratio raises `L/D` (efficiency) but is more fragile. Move the wing or tail and
  the neutral point moves, changing the static margin.
- On a rocket, bigger or more swept **fins** move the center of pressure aft
  (more caliber, more weathercocking in wind); a longer **nose** or **body**
  changes both the CP and the apogee.
- On a drone, longer **arms** or a bigger **prop** change the rotor disk area
  (affecting hover power and endurance) and the frontal area (affecting how much
  wind it can hold against).

**Change the filament (material).**
- Each material has a **density**, so switching from PLA (1.24 g/cm3) to, say,
  CF-Nylon or PC rescales the estimated **printed-part mass** - which feeds back
  into total weight, and therefore CG, stability, stall speed and the wind
  envelope. A denser plastic makes the part heavier and can shift the balance.
- **Tensile strength and heat resistance** change the **material recommendation**
  ranking and whether a material suits your use case (a racing frame wants
  strength-to-weight; an outdoor build wants heat and UV tolerance).
- **Cost per kg** changes the **cost estimate**, and the recommended **print
  settings** (temperatures, infill, walls) change with the material.

Every edit is debounced and re-runs the full analysis through one endpoint
(`POST /api/analysis/full`), and expensive results are cached in Redis by an
input hash, so iteration stays instant.

## Bring your own model (upload)

You do not have to design from scratch. In the editor, use **Upload model** and
drop in one or more STL / OBJ / PLY / 3MF files (or a zip of parts). The backend
merges the parts with [trimesh](https://trimesh.org/), decimates the mesh for
smooth in-browser rendering, and serves it as a compact glTF that renders as your
**actual model** in the 3D viewer, with the CG marker, wind field and force
vectors overlaid. Its bounding box and mass properties feed the same analysis
pipeline (labelled as an estimate, since an arbitrary mesh has no wing/tail/fin
breakdown), and balance is reported honestly as the CG offset from the model's
center.

Five real community print models run through this - two FPV drones, an F-22, an
X-Wing and a jet afterburner nozzle - are in [`docs/GALLERY.md`](docs/GALLERY.md).

<img src="docs/gallery/mfr-race-drone.jpg" alt="An uploaded FPV race-drone frame rendered and analyzed in Kingen Aero" width="820" />

## The LLM design advisor (bring your own provider)

The analysis is 100% analytical. The one optional AI feature is the **Design
advisor**: it turns the computed results into plain-language feedback and
suggestions. It **defaults to a deterministic offline mock** so the app works
with zero configuration and no network, and you can **pick the model at runtime**
from a dropdown in the analysis panel.

Set `LLM_PROVIDER` (or just pick in the UI) to use any of:

| `LLM_PROVIDER` | Needs | Notes |
|---|---|---|
| `auto` _(default)_ | - | Probe cloud keys below, else fall back to `mock`. |
| `mock` | - | Deterministic offline text. No key, no network. |
| `openai` | `OPENAI_API_KEY` | Any OpenAI-compatible base URL (OpenAI, Groq, Together, a local vLLM, ...). |
| `anthropic` | `ANTHROPIC_API_KEY` | Anthropic Messages API. |
| `openrouter` | `OPENROUTER_API_KEY` | 100+ models via one key. |
| `ollama` | - | Local, OpenAI-compatible; set `OLLAMA_BASE_URL`. |

Because the `openai` provider takes a configurable base URL, any
OpenAI-compatible endpoint works, including a fully local, free model via Ollama
or LM Studio. Full setup in [`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md).

## Architecture

```mermaid
flowchart LR
  UI["React + Three.js<br/>(design . sim . export)"] -->|/api| API["FastAPI"]
  API --> ENG["Analytical engine<br/>(numpy . trimesh)"]
  API --> PG[("PostgreSQL<br/>designs . results . reference")]
  API --> RD[("Redis<br/>compute cache")]
  API -.optional.-> LLM["BYO LLM<br/>(mock . OpenAI-compat . Anthropic . Ollama)"]
  WK["Celery worker"] --> RD
```

- **Backend** - FastAPI. Route handlers in `backend/api/` (one module per
  purpose), pure reusable math in `backend/helpers/`, Pydantic schemas in
  `backend/schemas/`, business logic and the provider layer in
  `backend/services/`, and the ORM datamodel in `backend/models/`.
- **Persistence** - PostgreSQL (primary store) via async SQLAlchemy + Alembic.
  Uploaded meshes are stored on a data volume and served as glTF.
- **Cache / async** - Redis caches expensive analyses by input hash; a Celery
  worker is wired for heavier async work.
- **Frontend** - Vite + React + TypeScript, with a dedicated `three/` rendering
  layer (react-three-fiber) for the parametric and uploaded meshes and the wind
  and force overlays, and a Zustand store driving live recompute.

## Data model

PostgreSQL, single-user in v1 (no `users` table yet - that is v2):

- **`designs`** - name, vehicle type, and a `params` JSON blob (parametric
  geometry + component layout, or, for uploads, `source: "upload"` plus mesh
  metadata).
- **`specifications`** - the build inputs (motor, battery, airframe, payload, use
  case, air density) per design.
- **`simulation_results`** - stored analysis snapshots (weight/balance, aero,
  wind, verdicts).
- **`materials`** and **`print_settings`** - seeded reference data (10 FDM
  materials with density, tensile strength, heat-deflection temperature, cost per
  kg, printability, and a baseline print profile each).

## Quickstart

**One command (Docker):**

```bash
git clone https://github.com/ashw1nkumars/kingen-aero.git
cd kingen-aero
docker compose up --build
```

Then open **http://localhost:5173** (the animated landing page; the editor is at
`/editor`). The API is at **http://localhost:8000** (`/api/health`, interactive
docs at `/docs`). No API key is required - it runs fully offline with a
deterministic mock LLM by default. If those ports are busy, set `BACKEND_PORT`
and `FRONTEND_PORT` (see [`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md)).

## Configuration

Copy [`.env.example`](.env.example) to `.env` and edit as needed - every value
has a working default. Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | local Postgres DSN | Primary store (asyncpg). |
| `REDIS_URL` | `redis://localhost:6379/0` | Compute cache. |
| `LLM_PROVIDER` | `auto` | Which LLM the advisor uses (see table above). |
| `LLM_MAX_TOKENS` | `4000` | Max tokens for advisor text. |
| `BACKEND_PORT` / `FRONTEND_PORT` | `8000` / `5173` | Host ports the stack publishes. |
| `RATE_LIMIT_ANALYZE` | `240` | Advisor requests per window per IP. |

## Project layout

```text
kingen-aero/
├── backend/
│   ├── api/          # FastAPI routers - designs, specifications, analysis, printing, providers
│   ├── helpers/      # Pure math: aerodynamics, weight, geometry, wind, printing, cost, export, mesh_import
│   ├── schemas/      # Pydantic request/response models
│   ├── models/       # SQLAlchemy ORM (the datamodel)
│   ├── services/     # recommendation, analysis, advisor + providers/ (BYO LLM)
│   ├── core/         # env-based config
│   ├── db/           # session, redis, Alembic migrations, reference seed
│   └── main.py       # app factory
├── frontend/
│   └── src/
│       ├── api/         # typed API client
│       ├── three/       # 3D layer: meshes/ (parametric + uploaded), overlays/ (CG, wind, forces)
│       ├── components/  # panels + collapsible analysis modules
│       ├── pages/       # Landing + Editor
│       ├── store/ schemas/ styles/
├── demo/             # Playwright walkthrough + ffmpeg encode script
├── docs/             # ROADMAP, SELF_HOSTING, GALLERY + media
├── docker-compose.yml
└── .github/workflows # CI (ruff + pytest + tsc/vite build)
```

## Development, testing and CI

Local (without Docker) needs Postgres + Redis, [uv](https://docs.astral.sh/uv/)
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

Tests: the backend has unit tests asserting known-good physics numbers (aspect
ratio, stall speed, thrust-to-weight, CG, Barrowman CP, wind ordering, mesh
import and export round-trips) plus in-memory API tests, all runnable offline on
the mock provider. CI (`.github/workflows/ci.yml`) runs ruff + pytest for the
backend and a strict `tsc` + Vite build for the frontend on every push and PR.

## Limitations and honesty

These are fast analytical estimates meant for early iteration, not certified
engineering results:

- The aerodynamics use simple whole-vehicle coefficients, not CFD. For real
  fidelity use XFLR5 or a CFD suite.
- The propulsion model is a lightweight estimate; for exact motor/prop numbers
  use eCalc or bench data.
- The rocket apogee is a rough constant-thrust, drag-light estimate; OpenRocket
  is the tool for a real flight profile.
- For an uploaded mesh there is no wing/tail/fin decomposition, so its aero
  figures are rough and balance is reported as CG offset from center, not a true
  static margin.
- Kingen Aero does not slice or print. It exports a file for your slicer.

## Roadmap

Delivered in v1: MVP (spec → weight/balance → 3D viewer → STL/3MF export),
analysis (aerodynamics + material/print/cost recommendations), simulation (live
tweaking + wind envelope + 3D overlays), self-hosting polish (BYO providers,
one-command Docker), a scripted demo and animated landing page, plus
upload-and-simulate for your own models and a runtime model picker.

Accounts / auth and the community layer (sharing, comments, discovery) are **v2**;
higher-fidelity offline CFD and richer part libraries are stretch ideas. See
[`docs/ROADMAP.md`](docs/ROADMAP.md).

## Security and secrets

- Never commit real API keys. `.env` is git-ignored; `.env.example` ships empty.
- v1 is single-user with no login by design (self-host and go). Accounts arrive
  in v2.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Please also read the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © 2026 Ashwin Kumar
