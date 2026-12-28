import test from "node:test";
import assert from "node:assert/strict";
import { valley, elevation } from "../src/components/three/Valley.js";
test("Scroll follows the valley both ways, with clearance and a summit climb", () => {
  const world = valley(true),
    camera = world.camera;
  const move = (scroll) => world.step(1, { x: 0, y: 0 }, scroll, 390 / 850, 1);
  move(0);
  const start = camera.position.clone();
  for (let i = 1; i <= 100; i++) {
    const last = camera.position.clone();
    move(i / 100);
    const { x, y, z } = camera.position;
    assert.ok(y > elevation(x, -z) + 3);
    assert.ok(z < last.z && camera.position.distanceTo(last) < 3);
  }
  assert.ok(camera.position.y > start.y + 10);
  for (let i = 99; i >= 0; i--) move(i / 100);
  assert.ok(camera.position.distanceTo(start) < 0.1);
  world.dispose();
});
import { progressGeometry, indicesPerStep, segments } from "../src/components/three/ringGeometry.js";
test("A quarter of a progress ring covers exactly a quarter turn", () => {
  const g = progressGeometry(1);
  const u = Array.from(g.index.array.slice(0, (indicesPerStep * segments) / 4), (i) =>
    g.attributes.uv.getX(i),
  );
  assert.equal(Math.min(...u), 0);
  assert.equal(Math.max(...u), 0.25);
  g.dispose();
});
