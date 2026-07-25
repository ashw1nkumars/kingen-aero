"""Print-ready export (STL / 3MF).

Kingen Aero never slices or prints; it hands back a print-ready file the user
takes to their own slicer / print service. Print-setting recommendations and
cost estimates arrive in M2.
"""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from api.designs import get_or_404
from db.session import get_session
from helpers.export import export_3mf, export_stl
from helpers.geometry import build_mesh, mesh_stats
from schemas.common import VehicleType
from schemas.design import DesignParams

router = APIRouter(prefix="/api", tags=["printing"])


class ExportRequest(BaseModel):
    vehicle_type: VehicleType
    params: DesignParams
    name: str = "design"


def _serve_mesh(params: DesignParams, fmt: str, filename: str) -> Response:
    mesh = build_mesh(params.geometry)
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", filename).strip("_") or "design"
    if fmt == "3mf":
        return Response(
            content=export_3mf(mesh),
            media_type="model/3mf",
            headers={"Content-Disposition": f'attachment; filename="{safe}.3mf"'},
        )
    return Response(
        content=export_stl(mesh),
        media_type="model/stl",
        headers={"Content-Disposition": f'attachment; filename="{safe}.stl"'},
    )


@router.get("/designs/{design_id}/export")
async def export_design(
    design_id: int,
    fmt: str = Query("stl", pattern="^(stl|3mf)$"),
    session: AsyncSession = Depends(get_session),
) -> Response:
    design = await get_or_404(session, design_id)
    params = DesignParams(**design.params)
    return _serve_mesh(params, fmt, design.name)


@router.post("/export")
async def export_params(
    req: ExportRequest, fmt: str = Query("stl", pattern="^(stl|3mf)$")
) -> Response:
    return _serve_mesh(req.params, fmt, req.name)


@router.get("/designs/{design_id}/mesh-stats")
async def design_mesh_stats(design_id: int, session: AsyncSession = Depends(get_session)) -> dict:
    design = await get_or_404(session, design_id)
    params = DesignParams(**design.params)
    return mesh_stats(build_mesh(params.geometry))
