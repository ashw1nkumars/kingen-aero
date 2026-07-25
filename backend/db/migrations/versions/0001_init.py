"""initial schema: designs, specifications, simulation_results, materials, print_settings

Revision ID: 0001
Revises:
Create Date: 2026-07-25

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "materials",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=60), nullable=False, unique=True),
        sa.Column("density_g_cm3", sa.Float(), nullable=False),
        sa.Column("tensile_mpa", sa.Float(), nullable=False),
        sa.Column("hdt_c", sa.Float(), nullable=False),
        sa.Column("cost_per_kg", sa.Float(), nullable=False),
        sa.Column("printability", sa.String(length=200), server_default="", nullable=False),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
    )

    op.create_table(
        "print_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "material_id",
            sa.Integer(),
            sa.ForeignKey("materials.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("part_class", sa.String(length=40), nullable=False),
        sa.Column("layer_height_mm", sa.Float(), nullable=False),
        sa.Column("infill_pct", sa.Integer(), nullable=False),
        sa.Column("walls", sa.Integer(), nullable=False),
        sa.Column("orientation_hint", sa.String(length=160), server_default="", nullable=False),
        sa.Column("supports", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("nozzle_c", sa.Integer(), nullable=False),
        sa.Column("bed_c", sa.Integer(), nullable=False),
    )
    op.create_index("ix_print_settings_material_id", "print_settings", ["material_id"])

    op.create_table(
        "designs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("vehicle_type", sa.String(length=20), nullable=False),
        sa.Column("params", sa.JSON(), nullable=False),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )

    op.create_table(
        "specifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "design_id",
            sa.Integer(),
            sa.ForeignKey("designs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("data", sa.JSON(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_specifications_design_id", "specifications", ["design_id"])

    op.create_table(
        "simulation_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "design_id",
            sa.Integer(),
            sa.ForeignKey("designs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("inputs", sa.JSON(), nullable=False),
        sa.Column("weight_balance", sa.JSON(), nullable=False),
        sa.Column("aerodynamics", sa.JSON(), nullable=False),
        sa.Column("wind_envelope", sa.JSON(), nullable=False),
        sa.Column("verdicts", sa.JSON(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_simulation_results_design_id", "simulation_results", ["design_id"])


def downgrade() -> None:
    op.drop_index("ix_simulation_results_design_id", table_name="simulation_results")
    op.drop_table("simulation_results")
    op.drop_index("ix_specifications_design_id", table_name="specifications")
    op.drop_table("specifications")
    op.drop_table("designs")
    op.drop_index("ix_print_settings_material_id", table_name="print_settings")
    op.drop_table("print_settings")
    op.drop_table("materials")
