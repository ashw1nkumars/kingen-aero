"""Reference data: printable materials and recommended print settings."""

from __future__ import annotations

from sqlalchemy import Boolean, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base


class Material(Base):
    __tablename__ = "materials"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    density_g_cm3: Mapped[float] = mapped_column(nullable=False)
    tensile_mpa: Mapped[float] = mapped_column(nullable=False)
    hdt_c: Mapped[float] = mapped_column(nullable=False)  # heat-deflection temp
    cost_per_kg: Mapped[float] = mapped_column(nullable=False)
    printability: Mapped[str] = mapped_column(String(200), default="")
    notes: Mapped[str] = mapped_column(Text, default="")

    print_settings: Mapped[list[PrintSetting]] = relationship(
        back_populates="material", cascade="all, delete-orphan"
    )


class PrintSetting(Base):
    __tablename__ = "print_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    material_id: Mapped[int] = mapped_column(
        ForeignKey("materials.id", ondelete="CASCADE"), index=True, nullable=False
    )
    # structural | aero | cosmetic | mechanical
    part_class: Mapped[str] = mapped_column(String(40), nullable=False)
    layer_height_mm: Mapped[float] = mapped_column(nullable=False)
    infill_pct: Mapped[int] = mapped_column(nullable=False)
    walls: Mapped[int] = mapped_column(nullable=False)
    orientation_hint: Mapped[str] = mapped_column(String(160), default="")
    supports: Mapped[bool] = mapped_column(Boolean, default=False)
    nozzle_c: Mapped[int] = mapped_column(nullable=False)
    bed_c: Mapped[int] = mapped_column(nullable=False)

    material: Mapped[Material] = relationship(back_populates="print_settings")
