import test from "node:test";
import assert from "node:assert/strict";
import { getPostAuthRoute } from "../src/utils/authRoute.js";
test("backend roles, onboarding, local return paths", () => {
  for (const role of ["customer", "owner", "trainer"]) {
    const u = { role, isOnboarded: true };
    for (const from of [
      "//example.com",
      "https://example.com",
      "/" + role + "/../evil",
      "/" + role + "/\\host",
    ])
      assert.equal(getPostAuthRoute(u, from), "/" + role + "/dashboard");
  }
  assert.equal(getPostAuthRoute({ role: "customer" }), "/onboarding");
  assert.equal(getPostAuthRoute({ role: "trainer" }, "/trainer/schedule"), "/trainer/schedule");
  assert.equal(
    getPostAuthRoute({ role: "customer", isOnboarded: true }, "/owner/reports"),
    "/customer/dashboard",
  );
});
