"""CRUD for designs + 3D-model upload."""

from __future__ import annotations

import shutil
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import get_settings
from db.session import get_session
from helpers.mesh_import import (
    build_upload_params,
    decimate,
    load_parts,
    part_meta,
    to_glb,
)
from models import Design
from schemas.common import VehicleType
from schemas.design import DesignCreate, DesignOut, DesignSummary, DesignUpdate
from schemas.specification import SpecificationInput
from services.recommendation import build_base_model

router = APIRouter(prefix="/api/designs", tags=["designs"])


def _mesh_dir(design_id: int) -> Path:
    directory = Path(get_settings().mesh_dir) / str(design_id)
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def _part_path(design_id: int, part_id: str) -> Path:
    return _mesh_dir(design_id) / f"{part_id}.glb"


async def get_or_404(session: AsyncSession, design_id: int) -> Design:
    design = await session.get(Design, design_id)
    if design is None:
        raise HTTPException(status_code=404, detail="Design not found")
    return design


@router.post("/upload", response_model=DesignOut, status_code=201)
async def upload_design(
    files: list[UploadFile] = File(...),
    name: str = Form(...),
    vehicle_type: VehicleType = Form(...),
    mass_g: float | None = Form(None),
    session: AsyncSession = Depends(get_session),
) -> Design:
    payloads = [(f.filename or "model.stl", await f.read()) for f in files]

    def _process():
        named = load_parts(payloads)
        reduced = [decimate(mesh) for _, mesh in named]
        with_meta = [
            (mesh, part_meta(mesh, name, f"part_{i}"))
            for i, ((name, _), mesh) in enumerate(zip(named, reduced, strict=True))
        ]
        params = build_upload_params(vehicle_type, with_meta, mass_g)
        glbs = {meta.id: to_glb(mesh) for mesh, meta in with_meta}
        return params, glbs

    try:
        params, glbs = await run_in_threadpool(_process)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    design = Design(
        name=name, vehicle_type=vehicle_type, params=params.model_dump(), notes=""
    )
    session.add(design)
    await session.commit()
    await session.refresh(design)
    for part_id, glb in glbs.items():
        _part_path(design.id, part_id).write_bytes(glb)
    return design


@router.get("/{design_id}/parts/{part_id}/model.glb")
async def get_part_glb(
    design_id: int, part_id: str, session: AsyncSession = Depends(get_session)
) -> Response:
    await get_or_404(session, design_id)
    path = _part_path(design_id, part_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="No uploaded mesh for this part")
    return Response(
        content=path.read_bytes(),
        media_type="model/gltf-binary",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.post("", response_model=DesignOut, status_code=201)
async def create_design(body: DesignCreate, session: AsyncSession = Depends(get_session)) -> Design:
    params = body.params or build_base_model(body.vehicle_type, SpecificationInput())
    design = Design(
        name=body.name,
        vehicle_type=body.vehicle_type,
        params=params.model_dump(),
        notes=body.notes,
    )
    session.add(design)
    await session.commit()
    await session.refresh(design)
    return design


@router.get("", response_model=list[DesignSummary])
async def list_designs(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Design).order_by(Design.updated_at.desc()))
    return result.scalars().all()


@router.get("/{design_id}", response_model=DesignOut)
async def get_design(design_id: int, session: AsyncSession = Depends(get_session)) -> Design:
    return await get_or_404(session, design_id)


@router.patch("/{design_id}", response_model=DesignOut)
async def update_design(
    design_id: int, body: DesignUpdate, session: AsyncSession = Depends(get_session)
) -> Design:
    design = await get_or_404(session, design_id)
    if body.name is not None:
        design.name = body.name
    if body.notes is not None:
        design.notes = body.notes
    if body.params is not None:
        design.params = body.params.model_dump()
    await session.commit()
    await session.refresh(design)
    return design


@router.delete("/{design_id}", status_code=204)
async def delete_design(design_id: int, session: AsyncSession = Depends(get_session)) -> None:
    design = await get_or_404(session, design_id)
    await session.delete(design)
    await session.commit()
    mesh_dir = _mesh_dir(design_id)
    if mesh_dir.exists():
        shutil.rmtree(mesh_dir)
