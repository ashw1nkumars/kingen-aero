// Renders one part of an uploaded design's actual mesh, loaded as binary
// glTF from
//   GET /api/designs/{designId}/parts/{partId}/model.glb
// A multi-file upload is one `UploadedMesh` per part (see Scene.tsx), so
// parts stay visually and logically separate instead of being merged into
// one shape. Each part's GLB is expressed in millimetres in the same shared
// design frame (x forward, y right, z up) as the parametric meshes - the
// whole set of parts is centred at the origin together, so a part's own
// position keeps it correctly placed relative to its siblings. It drops
// straight into the scaled + recentred group in Scene.tsx and lines up with
// the CG marker, wind field and force vectors. We keep the GLB geometry but
// override its materials with a single dark, slightly metallic surface with
// a faint cyan accent so imports match the app aesthetic.
//
// The file is NOT draco-compressed, so useGLTF is called with draco disabled.
// This component suspends while loading; Scene.tsx wraps it in a Suspense
// boundary with a null fallback so the rest of the scene keeps rendering.

import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { api } from "../../api/client";

export function UploadedMesh({
  designId,
  partId,
}: {
  designId: number;
  partId: string;
}) {
  const { scene } = useGLTF(api.partModelUrl(designId, partId), false);

  // One shared material for every mesh in the import. DoubleSide keeps
  // non-watertight uploads from showing gaps where normals face away.
  const material = useMemo(
    () =>
      // Low metalness on purpose: MeshStandardMaterial with high metalness and
      // no environment map renders near-black. A mostly-diffuse light surface
      // reads clearly under the scene lights, with a faint cyan self-glow so
      // edge-on faces never go fully dark.
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#c2ccd8"),
        metalness: 0.1,
        roughness: 0.55,
        emissive: new THREE.Color("#2b5f78"),
        emissiveIntensity: 0.18,
        side: THREE.DoubleSide,
      }),
    [],
  );

  // Clone so we never mutate the URL-cached scene (geometries stay shared),
  // then swap every mesh material for our own.
  const model = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = material;
      // Decimated imports often arrive without vertex normals, which leaves the
      // surface unlit (near-black). Recompute them if missing so the lights and
      // material actually shade the model.
      const geom = mesh.geometry as THREE.BufferGeometry;
      if (geom && !geom.getAttribute("normal")) geom.computeVertexNormals();
    });
    return cloned;
  }, [scene, material]);

  useEffect(() => () => material.dispose(), [material]);

  return <primitive object={model} />;
}
