import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import { buildAthlete, pose } from "../src/components/three/athlete.js";

for (const variant of [0, 1]) {
  test("Athlete " + (variant + 1) + " stays above the platform with hands on equipment", () => {
    for (const type of ["lower", "hinge", "push", "arms", "pull", "core", "shoulder", "raise", "cardio"]) {
      const rig = buildAthlete(type, variant);
      for (const amount of [0, 0.25, 0.5, 0.75, 1]) {
        pose(rig, type, amount);
        const bounds = new Box3().setFromObject(rig.root, true);
        assert.ok(bounds.min.y >= -0.006 && bounds.max.y < 2.4, type + " floor and overhead clearance");
        for (const { hand, shoeGroup } of rig.limbs) {
          if (type === "lower") {
            assert.ok(Math.abs(hand.position.y - rig.bar.position.y) < 1e-5);
            assert.ok(Math.abs(hand.position.z - rig.bar.position.z) < 1e-5);
          }
          if (!["cardio", "core", "push"].includes(type))
            assert.ok(Math.abs(shoeGroup.position.y - 0.095) < 0.0001);
        }
      }
    }
  });
}
