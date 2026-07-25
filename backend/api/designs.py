"""CRUD for designs."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.session import get_session
from models import Design
from schemas.design import DesignCreate, DesignOut, DesignSummary, DesignUpdate
from schemas.specification import SpecificationInput
from services.recommendation import build_base_model

router = APIRouter(prefix="/api/designs", tags=["designs"])


async def get_or_404(session: AsyncSession, design_id: int) -> Design:
    design = await session.get(Design, design_id)
    if design is None:
        raise HTTPException(status_code=404, detail="Design not found")
    return design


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
