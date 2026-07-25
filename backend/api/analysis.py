"""Analysis endpoints: weight & balance, aerodynamics, recommendations, cost."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.designs import get_or_404
from db.session import get_session
from helpers.weight import compute_weight_balance
from models import Material, PrintSetting, Specification
from schemas.analysis import (
    AnalysisFull,
    AnalysisRequest,
    MaterialOut,
    WeightBalance,
    WeightBalanceRequest,
)
from schemas.design import DesignParams
from schemas.specification import SpecificationInput
from services.analysis import build_full_analysis

router = APIRouter(prefix="/api", tags=["analysis"])


async def _load_reference(session: AsyncSession) -> tuple[list[MaterialOut], dict[str, dict]]:
    mats = (await session.execute(select(Material))).scalars().all()
    materials = [
        MaterialOut(
            id=m.id,
            name=m.name,
            density_g_cm3=m.density_g_cm3,
            tensile_mpa=m.tensile_mpa,
            hdt_c=m.hdt_c,
            cost_per_kg=m.cost_per_kg,
            printability=m.printability,
            notes=m.notes,
        )
        for m in mats
    ]
    name_by_id = {m.id: m.name for m in mats}
    rows = (
        (await session.execute(select(PrintSetting).where(PrintSetting.part_class == "general")))
        .scalars()
        .all()
    )
    baselines: dict[str, dict] = {}
    for p in rows:
        name = name_by_id.get(p.material_id)
        if name:
            baselines[name] = {
                "layer_height_mm": p.layer_height_mm,
                "infill_pct": p.infill_pct,
                "walls": p.walls,
                "nozzle_c": p.nozzle_c,
                "bed_c": p.bed_c,
                "orientation_hint": p.orientation_hint,
            }
    return materials, baselines


@router.get("/materials", response_model=list[MaterialOut])
async def list_materials(session: AsyncSession = Depends(get_session)) -> list[MaterialOut]:
    materials, _ = await _load_reference(session)
    return materials


@router.post("/analysis/weight-balance", response_model=WeightBalance)
async def weight_balance(req: WeightBalanceRequest) -> WeightBalance:
    return compute_weight_balance(req.vehicle_type, req.params.geometry, req.params.components)


@router.get("/designs/{design_id}/analysis/weight-balance", response_model=WeightBalance)
async def weight_balance_for_design(
    design_id: int, session: AsyncSession = Depends(get_session)
) -> WeightBalance:
    design = await get_or_404(session, design_id)
    params = DesignParams(**design.params)
    return compute_weight_balance(design.vehicle_type, params.geometry, params.components)


@router.post("/analysis/full", response_model=AnalysisFull)
async def analysis_full(
    req: AnalysisRequest, session: AsyncSession = Depends(get_session)
) -> AnalysisFull:
    materials, baselines = await _load_reference(session)
    return build_full_analysis(
        req.vehicle_type, req.params, req.spec, materials, baselines, req.material_name
    )


@router.get("/designs/{design_id}/analysis", response_model=AnalysisFull)
async def analysis_for_design(
    design_id: int,
    material_name: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> AnalysisFull:
    design = await get_or_404(session, design_id)
    params = DesignParams(**design.params)
    spec_row = (
        (await session.execute(select(Specification).where(Specification.design_id == design_id)))
        .scalars()
        .first()
    )
    spec = SpecificationInput(**spec_row.data) if spec_row else SpecificationInput()
    materials, baselines = await _load_reference(session)
    return build_full_analysis(
        design.vehicle_type, params, spec, materials, baselines, material_name
    )
