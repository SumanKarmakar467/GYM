// Offline bake of GymForge's own standing pose. Only compact vertex positions and triangle indices ship.
import { MeshoptSimplifier } from "meshoptimizer";
import { buildAthlete, pose } from "../src/components/three/athlete.js";
import { writeFileSync } from "node:fs";
import { Vector3 } from "three";
await MeshoptSimplifier.ready;
const rig = buildAthlete("general", 0);
pose(rig, "general", 0);
rig.root.updateMatrixWorld();
const positions = [],
  indices = [];
rig.root.traverse((o) => {
  if (!o.isMesh) return;
  const v = new Vector3(),
    g = o.geometry,
    base = positions.length / 3;
  for (let i = 0; i < g.attributes.position.count; i++) {
    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld);
    positions.push(...v);
  }
  for (const i of g.index.array) indices.push(i + base);
});
const [tri] = MeshoptSimplifier.simplifySloppy(
  new Uint32Array(indices),
  new Float32Array(positions),
  3,
  null,
  5100,
  1,
);
const map = new Map(),
  points = [],
  index = [];
for (const id of tri) {
  if (!map.has(id)) {
    map.set(id, points.length / 3);
    points.push(...positions.slice(id * 3, id * 3 + 3).map((v) => Math.round(v * 10000)));
  }
  index.push(map.get(id));
}
writeFileSync(
  new URL("../src/components/three/standing.json", import.meta.url),
  JSON.stringify({ points, index }),
);
console.log(index.length / 3, "triangles");
