"""Core design entities: designs, specifications, simulation results.

V1 is single-user (no auth), so designs are not owner-scoped. A `users` table
and an `owner_id` FK are deferred to V2 (see docs/ROADMAP.md).
"""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from models.base import Base, TimestampMixin


class Design(Base, TimestampMixin):
    __tablename__ = "designs"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    # drone | rocket | plane
    vehicle_type: Mapped[str] = mapped_column(String(20), nullable=False)
    # Parametric geometry + component layout; shape enforced by Pydantic schemas.
    params: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)

    specifications: Mapped[list[Specification]] = relationship(
        back_populates="design", cascade="all, delete-orphan"
    )
    simulation_results: Mapped[list[SimulationResult]] = relationship(
        back_populates="design", cascade="all, delete-orphan"
    )


class Specification(Base, TimestampMixin):
    __tablename__ = "specifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    design_id: Mapped[int] = mapped_column(
        ForeignKey("designs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    # Build inputs: motor, battery, airframe, payload, use_case, environment.
    data: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    design: Mapped[Design] = relationship(back_populates="specifications")


class SimulationResult(Base, TimestampMixin):
    __tablename__ = "simulation_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    design_id: Mapped[int] = mapped_column(
        ForeignKey("designs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    inputs: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    weight_balance: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    aerodynamics: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    wind_envelope: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    verdicts: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    design: Mapped[Design] = relationship(back_populates="simulation_results")
