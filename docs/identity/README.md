# Identity reel

## v2 (current)

`v2/reel.svg` is the motion identity of kingen-aero: 10 scenes in 28 seconds, looping. It is drawn
in code (SVG and CSS, no video, no script), so GitHub plays it inline. `v2/reel.mp4` is the same reel
at 2560x1440 and 30 fps for sharing, and `v2/poster.png` is its closing frame. With reduced motion
turned on, the SVG shows the closing frame as a still.

Scenes:
1. Pre-flight: a flight HUD with a tilted artificial horizon, pitch ladder, bank scale and heading tape; the horizon rolls level and KA arrives as the aircraft reference symbol between two waterline wings.
2. Instrument bar: four 270-degree arc gauges with the gallery MFR race drone figures (mass 250 g, CG offset 24.7 %, thrust/weight 1.5:1, hover 27 min), each value rolling into place on an odometer. User-entered mass, rough estimates.
3. Wind: streamlines past an airfoil shift cyan, amber, red as a wind indicator rises. No wind numbers.
4. Rocket blueprint with CG, CP and the stability target of about 1 to 2 calibers (a design target).
5. Construction: the KA mark drawn as a type specimen, with baseline, x-height and cap-height guides on Geist Mono metrics (0, 538, 710), outline strokes on, then the fill.
6. The four verbs: design, analyze, simulate, export, over a low-opacity dot-matrix wave.
7. Running it: `docker compose up --build`, `make test`.
8. The ten seeded FDM materials as a split-flap board, PLA at 1.24 g/cm3, STL and 3MF export.
9. The stack.
10. Layers: print layers of a nose cone stack up like a slicer preview, then resolve into a 270-degree gauge around KA, labelled STL / 3MF, with the name, tagline and URL.

Collect UI-style effects used: odometer (gauge values), type-specimen construction (KA), split-flap board (materials), dot-matrix wave (verbs).

Every figure in the reel comes from this repository: `docs/GALLERY.md` (250 g, 24.7 %, ~1.5:1, ~27 min; user-entered mass,
rough aero figures), `README.md` (stability target, wind colors, PLA density, quickstart, stack
badges, STL and 3MF export), `backend/db/seed_reference.py` (material names), `Makefile` (`make test`),
`frontend/src/components/InstrumentBar.tsx` (gauge labels), `frontend/src/styles/tokens.css` (colors).
Pitch, bank and heading values in the intro are illustrative. No latency or performance figure is claimed.

Type is Geist Mono (SIL Open Font License 1.1), converted to outlines.

## First cut

The first cut (`reel.svg`, `reel.mp4`, `poster.png` in this folder, 1920x1080 MP4) is kept unchanged: 10 scenes in 27 seconds, opening with the KA mark typed on and the paper and ink lockups, then the instrument bar, wind, rocket blueprint, four verbs, run it, materials and stack scenes, closing on the shared lockup.
