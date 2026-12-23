// Installs `page.route` stubs for every /api call the app makes, using the
// fixtures in fixtures.mjs. Options let a run force the slow or failing paths
// (advisor latency, upload failure, backend down, empty list).

import {
  advice,
  analysisFor,
  buildGlb,
  makeDesigns,
  makeUploadDesign,
  materials,
  providers,
  spec,
} from "./fixtures.mjs";

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

export async function installStubs(page, opts = {}) {
  const { glb, bbox } = buildGlb();
  const designs = opts.empty ? [] : makeDesigns(bbox);
  const state = { designs };

  await page.route((u) => u.pathname.startsWith("/api/"), async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, "");
    const method = req.method();

    if (opts.down) return route.abort("connectionrefused");

    if (path === "/health") return json(route, { status: "ok", service: "kingen-aero", version: "0.1.0" });
    if (path === "/providers") return json(route, providers);
    if (path === "/materials") return json(route, materials);

    if (path === "/designs" && method === "GET") {
      return json(
        route,
        state.designs.map((d) => ({ id: d.id, name: d.name, vehicle_type: d.vehicle_type, updated_at: d.updated_at })),
      );
    }
    if (path === "/designs" && method === "POST") {
      const body = JSON.parse(req.postData() || "{}");
      const base = makeDesigns(bbox).find((d) => d.vehicle_type === body.vehicle_type) ?? makeDesigns(bbox)[0];
      const d = { ...base, id: 10 + state.designs.length, name: body.name };
      state.designs.push(d);
      return json(route, d, 201);
    }
    if (path === "/designs/upload") {
      if (opts.uploadDelayMs) await new Promise((r) => setTimeout(r, opts.uploadDelayMs));
      if (opts.uploadFail) {
        return json(route, { detail: "race-frame-5in.stl is not a valid mesh: no faces found." }, 422);
      }
      const d = makeUploadDesign(30, "race-frame-5in", bbox);
      state.designs.push(d);
      return json(route, d, 201);
    }
    let m = path.match(/^\/designs\/(\d+)\/model\.glb$/);
    if (m) return route.fulfill({ status: 200, contentType: "model/gltf-binary", body: glb });
    m = path.match(/^\/designs\/(\d+)\/specification$/);
    if (m) return method === "PUT" ? json(route, { id: 1, design_id: Number(m[1]), data: JSON.parse(req.postData()) }) : json(route, { id: 1, design_id: Number(m[1]), data: spec });
    m = path.match(/^\/designs\/(\d+)\/export$/);
    if (m) return route.fulfill({ status: 200, contentType: "application/octet-stream", body: "solid stub\nendsolid stub\n" });
    m = path.match(/^\/designs\/(\d+)$/);
    if (m) {
      const d = state.designs.find((x) => x.id === Number(m[1]));
      if (!d) return json(route, { detail: "not found" }, 404);
      if (method === "GET") return json(route, d);
      if (method === "PATCH") return json(route, d);
      if (method === "DELETE") return route.fulfill({ status: 204 });
    }
    if (path === "/analysis/full") {
      if (opts.analysisDelayMs) await new Promise((r) => setTimeout(r, opts.analysisDelayMs));
      const body = JSON.parse(req.postData());
      return json(route, analysisFor(body.vehicle_type, body.params));
    }
    if (path === "/analysis/advice") {
      if (opts.adviceDelayMs) await new Promise((r) => setTimeout(r, opts.adviceDelayMs));
      return json(route, advice);
    }
    return json(route, { detail: "not stubbed" }, 404);
  });
  return state;
}
