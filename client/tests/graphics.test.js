import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { activityMetrics, ratio } from "../src/components/three/activityMetrics.js";
import { muscles } from "../src/components/three/muscleGroups.js";

test("Only complete scheduled sessions count, checklist progress includes individual goals", () => {
  const rows = activityMetrics(
    { today: "2026-12-26", steps: [{ date: "2026-12-26", steps: 9600 }], dailyGoal: 8000 },
    [
      { workoutPlanId: "a", completed: true },
      { workoutPlanId: "a", completed: false },
      { workoutPlanId: "b", completed: true },
      { completed: true },
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.slice(1, 3)),
    [
      [9600, 8000],
      [1, 2],
      [3, 4],
    ],
  );
  assert.deepEqual(
    rows.map((r) => ratio(r[1], r[2])),
    [1, 0.5, 0.75],
  );
  assert.equal(ratio(1, 0), 0);
  assert.equal(ratio(undefined, 10), 0);
  assert.equal(activityMetrics({ steps: [] }, undefined)[1][1], null);
});
test("Anatomy targets all match named meshes in the licensed file", () => {
  const b = readFileSync(new URL("../public/models/human-anatomy.glb", import.meta.url));
  const gltf = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  for (const [name, pattern] of Object.values(muscles))
    assert.ok(
      gltf.nodes.some((x) => x.mesh != null && pattern.test(x.extras.name)),
      name,
    );
});
