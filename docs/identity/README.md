# Identity reel

`reel.svg` is the motion identity of kingen-aero: 10 scenes in 27 seconds, looping. It is drawn
in code (SVG and CSS, no video, no script), so GitHub plays it inline. `reel.mp4` is the same reel
at 1920x1080 and 30 fps for sharing, and `poster.png` is its closing frame. With reduced motion
turned on, the SVG shows the closing frame as a still.

Scenes:
1. The KA mark types on.
2. The mark on paper and on ink.
3. Instrument bar: four 270-degree arc gauges with the gallery MFR race drone figures: mass 250 g, CG offset 24.7 %, thrust/weight 1.5:1, hover 27 min. User-entered mass, rough estimates.
4. Wind: streamlines past an airfoil shift cyan, amber, red as a wind indicator rises. No wind numbers.
5. Rocket blueprint with CG, CP and the stability target of about 1 to 2 calibers (a design target).
6. The four verbs: design, analyze, simulate, export.
7. Running it: `docker compose up --build`, `make test`.
8. The ten seeded FDM materials, PLA at 1.24 g/cm3, STL and 3MF export.
9. The stack.
10. Closing lockup.

Every figure in the reel comes from this repository: `docs/GALLERY.md` (250 g, 24.7 %, ~1.5:1, ~27 min; user-entered mass,
rough aero figures), `README.md` (stability target, wind colors, PLA density, quickstart, stack
badges), `backend/db/seed_reference.py` (material names), `Makefile` (`make test`),
`frontend/src/components/InstrumentBar.tsx` (gauge labels), `frontend/src/styles/tokens.css` (colors).
No latency or performance figure is claimed.

Type is Geist Mono (SIL Open Font License 1.1), converted to outlines.
