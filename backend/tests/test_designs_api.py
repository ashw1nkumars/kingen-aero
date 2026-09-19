from __future__ import annotations

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from db.session import get_session
from main import app
from models import Base


@pytest_asyncio.fixture
async def client():
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    session_maker = async_sessionmaker(engine, expire_on_commit=False)

    async def _override():
        async with session_maker() as session:
            yield session

    app.dependency_overrides[get_session] = _override
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
    await engine.dispose()


async def test_design_lifecycle_and_analysis(client):
    # create (seeds a recommended base model)
    resp = await client.post("/api/designs", json={"name": "Test Quad", "vehicle_type": "drone"})
    assert resp.status_code == 201, resp.text
    design = resp.json()
    did = design["id"]
    assert design["params"]["geometry"]["kind"] == "drone"
    assert len(design["params"]["components"]) > 0

    # weight & balance
    resp = await client.get(f"/api/designs/{did}/analysis/weight-balance")
    assert resp.status_code == 200
    wb = resp.json()
    assert wb["total_mass_g"] > 0
    assert wb["stability"]["metric"] == "cg_offset_mm"

    # export STL + 3MF
    resp = await client.get(f"/api/designs/{did}/export", params={"fmt": "stl"})
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("model/stl")
    assert len(resp.content) > 100
    resp = await client.get(f"/api/designs/{did}/export", params={"fmt": "3mf"})
    assert resp.status_code == 200 and len(resp.content) > 100

    # list / patch / delete
    resp = await client.get("/api/designs")
    assert resp.status_code == 200 and len(resp.json()) == 1
    resp = await client.patch(f"/api/designs/{did}", json={"name": "Renamed"})
    assert resp.status_code == 200 and resp.json()["name"] == "Renamed"
    resp = await client.delete(f"/api/designs/{did}")
    assert resp.status_code == 204
    resp = await client.get(f"/api/designs/{did}")
    assert resp.status_code == 404


async def test_recommend_then_stateless_analysis(client):
    resp = await client.post("/api/recommend", json={"vehicle_type": "plane", "spec": {}})
    assert resp.status_code == 200, resp.text
    params = resp.json()
    assert params["geometry"]["kind"] == "plane"

    resp = await client.post(
        "/api/analysis/weight-balance",
        json={"vehicle_type": "plane", "params": params},
    )
    assert resp.status_code == 200
    assert resp.json()["stability"]["metric"] == "static_margin_pct"


async def test_full_analysis_endpoints(client):
    resp = await client.post("/api/designs", json={"name": "Quad", "vehicle_type": "drone"})
    design = resp.json()
    did = design["id"]

    resp = await client.post(
        "/api/analysis/full",
        json={"vehicle_type": "drone", "params": design["params"], "spec": {}},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["weight_balance"]["total_mass_g"] > 0
    assert body["aerodynamics"]["vehicle_type"] == "drone"
    assert "materials" in body and "weaknesses" in body

    resp = await client.get(f"/api/designs/{did}/analysis")
    assert resp.status_code == 200
    assert resp.json()["aerodynamics"]["summary"]

    resp = await client.get("/api/materials")
    assert resp.status_code == 200  # empty in the test DB (seed runs in the app)


async def test_upload_model_and_serve_glb(client):
    import trimesh

    stl = trimesh.creation.box(extents=(120, 80, 20)).export(file_type="stl")
    if not isinstance(stl, bytes):
        stl = stl.encode()

    resp = await client.post(
        "/api/designs/upload",
        data={"name": "Uploaded Jet", "vehicle_type": "plane", "mass_g": "800"},
        files=[("files", ("box.stl", stl, "model/stl"))],
    )
    assert resp.status_code == 201, resp.text
    design = resp.json()
    did = design["id"]
    assert design["params"]["source"] == "upload"
    assert design["params"]["mesh"]["faces"] > 0
    assert len(design["params"]["parts"]) == 1
    assert design["params"]["parts"][0]["id"] == "part_0"
    assert design["params"]["components"][0]["mass_g"] == 800

    resp = await client.get(f"/api/designs/{did}/parts/part_0/model.glb")
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "model/gltf-binary"
    assert len(resp.content) > 0

    # analysis runs on the uploaded design
    resp = await client.post(
        "/api/analysis/full",
        json={"vehicle_type": "plane", "params": design["params"], "spec": {}},
    )
    assert resp.status_code == 200
    assert resp.json()["weight_balance"]["total_mass_g"] == 800

    # delete removes the mesh directory
    resp = await client.delete(f"/api/designs/{did}")
    assert resp.status_code == 204
    resp = await client.get(f"/api/designs/{did}/parts/part_0/model.glb")
    assert resp.status_code == 404


async def test_upload_multiple_files_stay_separate_parts(client):
    import trimesh

    def _box(extents):
        data = trimesh.creation.box(extents=extents).export(file_type="stl")
        return data if isinstance(data, bytes) else data.encode()

    resp = await client.post(
        "/api/designs/upload",
        data={"name": "Uploaded Assembly", "vehicle_type": "drone"},
        files=[
            ("files", ("fuselage.stl", _box((120, 80, 20)), "model/stl")),
            ("files", ("wing.stl", _box((200, 30, 5)), "model/stl")),
        ],
    )
    assert resp.status_code == 201, resp.text
    design = resp.json()
    did = design["id"]
    params = design["params"]

    # Each uploaded file is its own tracked part, not merged into one shape.
    assert len(params["parts"]) == 2
    assert {p["filename"] for p in params["parts"]} == {"fuselage.stl", "wing.stl"}
    assert len(params["components"]) == 2
    assert {c["id"] for c in params["components"]} == {"part_0", "part_1"}

    for part in params["parts"]:
        resp = await client.get(f"/api/designs/{did}/parts/{part['id']}/model.glb")
        assert resp.status_code == 200
        assert len(resp.content) > 0


async def test_providers_and_advice(client):
    resp = await client.get("/api/providers")
    assert resp.status_code == 200
    body = resp.json()
    assert body["available"]["mock"] is True
    assert body["resolved"]

    resp = await client.post("/api/designs", json={"name": "Q", "vehicle_type": "drone"})
    design = resp.json()
    resp = await client.post(
        "/api/analysis/advice",
        json={"vehicle_type": "drone", "params": design["params"], "spec": {}},
    )
    assert resp.status_code == 200, resp.text
    advice = resp.json()
    assert advice["provider"] == "mock"
    assert advice["feedback"]


async def test_specification_upsert(client):
    resp = await client.post("/api/designs", json={"name": "Plane", "vehicle_type": "plane"})
    did = resp.json()["id"]
    resp = await client.put(
        f"/api/designs/{did}/specification",
        json={"payload_g": 120, "battery": {"mass_g": 220}},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["data"]["payload_g"] == 120
    resp = await client.get(f"/api/designs/{did}/specification")
    assert resp.status_code == 200 and resp.json()["data"]["battery"]["mass_g"] == 220
