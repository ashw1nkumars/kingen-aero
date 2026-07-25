"""Build-spec input/retrieval + base-model recommendation."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.session import get_session
from models import Design, Specification
from schemas.design import DesignParams
from schemas.specification import (
    SpecificationBundle,
    SpecificationInput,
    SpecificationOut,
)
from services.recommendation import build_base_model

router = APIRouter(prefix="/api", tags=["specifications"])


@router.post("/recommend", response_model=DesignParams)
async def recommend_base_model(bundle: SpecificationBundle) -> DesignParams:
    """Preview a recommended base model for a vehicle type + build inputs."""
    return build_base_model(bundle.vehicle_type, bundle.spec)


@router.put("/designs/{design_id}/specification", response_model=SpecificationOut)
async def set_specification(
    design_id: int, spec: SpecificationInput, session: AsyncSession = Depends(get_session)
) -> SpecificationOut:
    design = await session.get(Design, design_id)
    if design is None:
        raise HTTPException(status_code=404, detail="Design not found")
    existing = (
        (await session.execute(select(Specification).where(Specification.design_id == design_id)))
        .scalars()
        .first()
    )
    if existing is None:
        existing = Specification(design_id=design_id, data=spec.model_dump())
        session.add(existing)
    else:
        existing.data = spec.model_dump()
    await session.commit()
    await session.refresh(existing)
    return SpecificationOut(id=existing.id, design_id=design_id, data=spec)


@router.get("/designs/{design_id}/specification", response_model=SpecificationOut)
async def get_specification(
    design_id: int, session: AsyncSession = Depends(get_session)
) -> SpecificationOut:
    existing = (
        (await session.execute(select(Specification).where(Specification.design_id == design_id)))
        .scalars()
        .first()
    )
    if existing is None:
        raise HTTPException(status_code=404, detail="No specification for this design")
    return SpecificationOut(
        id=existing.id, design_id=design_id, data=SpecificationInput(**existing.data)
    )
