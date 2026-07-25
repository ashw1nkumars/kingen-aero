# Kingen Aero - Roadmap & Future Plans

This document tracks features intentionally deferred beyond **v1** to keep the
initial scope focused. v1 delivers the core **single-user** loop -
**design → analyze → simulate → export** - for drones, model rockets, and RC
planes. Everything below is planned for later.

> This is the single source of truth for "not now, but planned." When a deferred
> item is picked up, move it out of here into the main spec / issues.

## V2 - Accounts & Community

Deferred from v1 by design. v1 runs single-user with no login so a self-hoster
can `docker compose up` and start designing immediately.

### Accounts / auth
- **User accounts** - signup / login / sessions (JWT), password hashing.
- **Per-user designs** - scope `designs` to an owner; a `users` table and an
  `owner_id` FK on `designs`.
- **Scaffold additions when built:** `backend/api/auth.py`,
  `backend/schemas/auth.py`, `backend/core/security.py`, and an auth-gated
  frontend shell.

### Community (the social layer)
Large surface (sharing, moderation, discovery, notifications) not required for
the core value of designing and validating a part.

- **Design sharing** - publish a design to a public gallery.
- **Comments & peer feedback** - browse others' designs and leave feedback.
- **Discovery** - search / filter / tag shared designs.
- **Profiles** - per-user public pages listing their designs.

**Data-model additions when built:** a `feedback` / comments table, sharing &
visibility fields on `designs`, and any social tables (likes, follows) as needed.

**Scaffold additions when built:** `backend/api/community.py`,
`backend/schemas/feedback.py`, and community route-level views under
`frontend/src/pages/`.

## Later / Stretch Ideas

- **Higher-fidelity aerodynamics** - optional *offline* CFD for accurate results,
  as a complement to the fast analytical / empirical model used in the live sim.
  (The live sim stays real-time; CFD is a heavier, non-interactive path.)
- **Wind visualization in 3D** - richer airflow streamlines and force vectors in
  the 3D view. Basic force/CG overlays ship in v1 (wind *phase 2*); this tracks
  going further (particle fields, pressure maps).
- **More airframe types & parametric part libraries** - richer presets for
  wings, rotors, fins, fuselages.
- **Slicer / print-service integrations** - hand the exported STL/3MF straight
  to a slicer or a print-on-demand service, instead of only downloading it.
  (v1 deliberately stops at the shareable file - Kingen Aero never slices or
  prints itself.)
- **Multi-user collaboration** - shared or real-time editing of a design.

## Notes

- Keep v1 self-hostable and single-user-complete before starting V2.
- Revisit this list at the end of each milestone.
