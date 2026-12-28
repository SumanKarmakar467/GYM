import { TorusGeometry } from "three";
export const segments = 192;
export const indicesPerStep = 8 * 6;
// Three stores faces in strips around the tube. Draw complete cross-sections along the arc instead.
export function progressGeometry(radius) {
  const g = new TorusGeometry(radius, 0.065, 8, segments);
  const source = g.index.array,
    indices = [];
  for (let step = 0; step < segments; step++)
    for (let strip = 0; strip < 8; strip++) {
      const offset = (strip * segments + step) * 6;
      indices.push(...source.subarray(offset, offset + 6));
    }
  g.setIndex(indices);
  g.setDrawRange(0, 0);
  return g;
}
