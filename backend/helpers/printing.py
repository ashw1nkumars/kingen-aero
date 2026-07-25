"""Recommend print settings for a chosen material + design intent.

Advisory only. Kingen Aero never slices or prints; these are settings the user
takes to their own slicer.
"""

from __future__ import annotations

from schemas.analysis import MaterialOut, PrintSettingRec
from schemas.common import VehicleType

# Reasonable temperature fallbacks if no seeded baseline is available.
_TEMP_FALLBACK = {"nozzle_c": 210, "bed_c": 60}


def recommend_settings(
    material: MaterialOut,
    baseline: dict | None,
    vehicle_type: VehicleType,
    use_case: str,
) -> PrintSettingRec:
    layer = baseline["layer_height_mm"] if baseline else 0.2
    infill = baseline["infill_pct"] if baseline else 25
    walls = baseline["walls"] if baseline else 3
    nozzle = baseline["nozzle_c"] if baseline else _TEMP_FALLBACK["nozzle_c"]
    bed = baseline["bed_c"] if baseline else _TEMP_FALLBACK["bed_c"]

    uc = use_case.lower()
    reasons = ["Structural airframe part: layer lines should run across the main load path."]

    if any(k in uc for k in ("race", "light", "speed", "freestyle")):
        infill = max(10, infill - 8)
        reasons.append("Lightweight intent: reduced infill to shave grams.")
    elif any(k in uc for k in ("durable", "cargo", "heavy", "payload", "outdoor")):
        infill = min(60, infill + 15)
        walls += 1
        reasons.append("Durable intent: extra walls and infill for strength.")

    supports = False
    if vehicle_type == "rocket":
        reasons.append("Print the nose cone tip-up and fins flat to avoid supports.")
    elif vehicle_type == "drone":
        reasons.append("Print arms flat along their length for the strongest layer orientation.")
    else:
        reasons.append("Print the fuselage in halves and wings flat to minimize supports.")

    return PrintSettingRec(
        material=material.name,
        part_class="structural",
        layer_height_mm=layer,
        infill_pct=int(infill),
        walls=int(walls),
        orientation_hint=baseline["orientation_hint"]
        if baseline and baseline.get("orientation_hint")
        else "Largest flat face on the bed.",
        supports=supports,
        nozzle_c=int(nozzle),
        bed_c=int(bed),
        rationale=" ".join(reasons),
    )
