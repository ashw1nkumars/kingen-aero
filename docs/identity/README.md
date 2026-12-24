# Identity reel

`reel.svg` is the motion identity of kingen-aero: 9 scenes in 28 seconds, looping. It is drawn
in code (SVG and CSS, no video, no script), so GitHub plays it inline. `reel.mp4` is the same reel
at 2560x1440 and 30 fps for sharing, and `poster.png` is its closing frame. With reduced motion
turned on, the SVG shows the closing frame as a still.

Scenes:
1. Pre-flight: a flight HUD with a tilted artificial horizon, a pitch ladder, a bank scale and a heading tape; the horizon rolls level and KA arrives as the aircraft reference symbol between two waterline wings. Pitch, bank and heading values are illustrative.
2. Instrument bar: four 270-degree arc gauges with the gallery MFR race drone figures: mass 250 g, CG offset 24.7 %, thrust/weight 1.5:1, hover 27 min. User-entered mass, rough estimates.
3. Wind: streamlines past an airfoil shift cyan, amber, red as a wind indicator rises. No wind numbers.
4. Rocket blueprint with CG, CP and the stability target of about 1 to 2 calibers (a design target).
5. The four verbs: design, analyze, simulate, export.
6. Running it: `docker compose up --build`, `make test`.
7. The ten seeded FDM materials, PLA at 1.24 g/cm3, STL and 3MF export.
8. The stack.
9. Layers: print layers of a nose cone stack up like a slicer preview, then resolve into a 270-degree gauge around KA, labelled STL / 3MF, with the name, tagline and URL.

Every figure in the reel comes from this repository: `docs/GALLERY.md` (250 g, 24.7 %, ~1.5:1, ~27 min; user-entered mass,
rough aero figures), `README.md` (stability target, wind colors, PLA density, quickstart, stack
badges), `backend/db/seed_reference.py` (material names), `Makefile` (`make test`),
`frontend/src/components/InstrumentBar.tsx` (gauge labels), `frontend/src/styles/tokens.css` (colors).
No latency or performance figure is claimed.

Type is Geist Mono (SIL Open Font License 1.1), converted to outlines.
