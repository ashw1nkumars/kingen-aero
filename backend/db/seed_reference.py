"""Seed reference data: printable FDM materials + baseline print settings.

Idempotent - safe to run repeatedly. Run with:

    uv run python -m db.seed_reference
"""

from __future__ import annotations

import asyncio

from sqlalchemy import select

from db.session import SessionLocal
from models import Material, PrintSetting

# name, density g/cm3, tensile MPa, HDT °C, cost/kg USD, printability, notes
MATERIALS: list[tuple[str, float, float, float, float, str, str]] = [
    (
        "PLA",
        1.24,
        50,
        55,
        20,
        "Very easy",
        "Stiff, low heat resistance. Great for prototypes and light cosmetic parts.",
    ),
    (
        "PLA+",
        1.24,
        60,
        60,
        25,
        "Very easy",
        "Tougher, less brittle PLA. Good default for most light structural parts.",
    ),
    (
        "PETG",
        1.27,
        50,
        70,
        25,
        "Easy",
        "Tough and slightly flexible with better heat/UV resistance than PLA.",
    ),
    (
        "ABS",
        1.04,
        40,
        98,
        22,
        "Moderate (enclosure)",
        "Heat resistant and machinable but warps; needs a warm, draft-free build.",
    ),
    (
        "ASA",
        1.07,
        44,
        100,
        30,
        "Moderate (enclosure)",
        "UV-stable ABS alternative. Best choice for parts that live outdoors.",
    ),
    (
        "Nylon (PA12)",
        1.01,
        50,
        95,
        60,
        "Advanced (dry, hot)",
        "Very tough and fatigue resistant; hygroscopic, must be dried.",
    ),
    (
        "PC (Polycarbonate)",
        1.20,
        65,
        115,
        45,
        "Advanced (hot)",
        "High strength and heat resistance for demanding structural parts.",
    ),
    (
        "CF-PETG",
        1.30,
        60,
        80,
        45,
        "Moderate (hardened nozzle)",
        "Carbon-filled PETG: stiffer and dimensionally stable, matte finish.",
    ),
    (
        "CF-Nylon",
        1.15,
        90,
        120,
        80,
        "Advanced (hardened nozzle)",
        "Highest stiffness-to-weight here; premium structural frames.",
    ),
    (
        "TPU (95A)",
        1.21,
        35,
        60,
        35,
        "Moderate (slow)",
        "Flexible/impact absorbing. Landing gear, bumpers, vibration mounts.",
    ),
]

# baseline (part_class="general") settings, keyed by material name
SETTINGS: dict[str, dict] = {
    "PLA": dict(layer_height_mm=0.20, infill_pct=20, walls=3, nozzle_c=205, bed_c=60),
    "PLA+": dict(layer_height_mm=0.20, infill_pct=25, walls=3, nozzle_c=215, bed_c=60),
    "PETG": dict(layer_height_mm=0.24, infill_pct=25, walls=3, nozzle_c=240, bed_c=80),
    "ABS": dict(layer_height_mm=0.24, infill_pct=30, walls=3, nozzle_c=245, bed_c=100),
    "ASA": dict(layer_height_mm=0.24, infill_pct=30, walls=3, nozzle_c=250, bed_c=100),
    "Nylon (PA12)": dict(layer_height_mm=0.24, infill_pct=35, walls=4, nozzle_c=260, bed_c=70),
    "PC (Polycarbonate)": dict(
        layer_height_mm=0.24, infill_pct=40, walls=4, nozzle_c=270, bed_c=110
    ),
    "CF-PETG": dict(layer_height_mm=0.24, infill_pct=30, walls=3, nozzle_c=245, bed_c=80),
    "CF-Nylon": dict(layer_height_mm=0.24, infill_pct=40, walls=4, nozzle_c=265, bed_c=80),
    "TPU (95A)": dict(layer_height_mm=0.24, infill_pct=20, walls=3, nozzle_c=230, bed_c=50),
}


async def seed() -> int:
    added = 0
    async with SessionLocal() as session:
        for name, density, tensile, hdt, cost, printability, notes in MATERIALS:
            existing = (
                await session.execute(select(Material).where(Material.name == name))
            ).scalar_one_or_none()
            if existing is not None:
                continue
            material = Material(
                name=name,
                density_g_cm3=density,
                tensile_mpa=tensile,
                hdt_c=hdt,
                cost_per_kg=cost,
                printability=printability,
                notes=notes,
            )
            session.add(material)
            await session.flush()
            session.add(
                PrintSetting(
                    material_id=material.id,
                    part_class="general",
                    orientation_hint="Lay the largest flat face on the bed; align layers across the main load path.",
                    supports=False,
                    **SETTINGS[name],
                )
            )
            added += 1
        await session.commit()
    return added


if __name__ == "__main__":
    n = asyncio.run(seed())
    print(f"Seeded {n} new material(s) + baseline print settings.")
