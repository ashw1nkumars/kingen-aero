"""Weight & balance analysis (aerodynamics added in M2)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.designs import get_or_404
from db.session import get_session
from helpers.weight import compute_weight_balance
from schemas.analysis import WeightBalance, WeightBalanceRequest
from schemas.design import DesignParams

router = APIRouter(prefix="/api", tags=["analysis"])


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
