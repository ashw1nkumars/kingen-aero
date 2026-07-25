# Gallery: real models, simulated

Five community 3D-print models dropped straight into Kingen Aero's
**upload-a-model** flow. Each was merged from its STL parts, reduced for smooth
in-browser rendering, displayed as its actual mesh, and run through the same
weight & balance, aerodynamics and wind analysis as a parametric design.

> Analysis for an imported mesh is estimated from its bounding box and mass
> properties (there is no wing/tail/fin decomposition), so the aerodynamic
> figures are rough. The mass, center of gravity and balance are real
> mesh-derived quantities. Masses below are plausible all-up values entered by
> the user, not the raw print weight.

## MFR 3-inch FPV race drone

![MFR 3-inch FPV race drone](gallery/mfr-race-drone.jpg)

Drone, 250 g. Balance: CG 24.7% off the model center (slightly off). Thrust-to-weight ~1.5:1, ~27 min hover. 5 STL parts, ~45k faces after reduction, 117 x 121 x 60 mm.

## Dragonfly FPV drone

![Dragonfly FPV drone](gallery/dragonfly-drone.jpg)

Drone, 520 g. Balance: CG 8.7% off center (balanced). Thrust-to-weight ~1.65:1, ~14 min hover. 20 STL parts, ~45k faces after reduction, 213 x 49 x 217 mm.

## F-22 Raptor

![F-22 Raptor](gallery/f22-raptor.jpg)

Plane, 1200 g. Balance: CG 29.4% off center (slightly off). Aspect ratio ~3.0, estimated stall ~142 km/h, L/D ~7. 5 STL parts, ~100k faces after reduction, 266 x 112 x 175 mm.

## Star Wars X-Wing

![Star Wars X-Wing](gallery/x-wing.jpg)

Plane, 800 g. Balance: CG 33.9% off center (unbalanced - the advisor flags it and suggests moving mass). Aspect ratio ~3.5, estimated stall ~67 km/h, L/D ~8. 22 STL parts, ~45k faces after reduction, 329 x 426 x 132 mm.

## Afterburner variable nozzle

![Afterburner variable nozzle](gallery/afterburner-nozzle.jpg)

Treated as a rocket component, 150 g. Balance: CG 8.7% off center (balanced). 10 STL parts, ~45k faces after reduction, 116 x 137 x 121 mm.

---

Try it yourself: open the editor, use **Upload model** in the left rail, pick a
vehicle type, drop in one or more STL / OBJ / PLY / 3MF files (or a zip), and
the model renders and is analyzed in place.
