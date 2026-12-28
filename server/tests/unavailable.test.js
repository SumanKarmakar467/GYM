import test from "node:test";
import assert from "node:assert/strict";
import { requireGymAccess } from "../middleware/access.js";
import errorHandler from "../middleware/errorHandler.js";
test("An unavailable database blocks gym writes and returns a safe retry response", async () => {
  const res = {
    status(n) {
      this.code = n;
      return this;
    },
    json(payload) {
      this.body = payload;
    },
  };
  await requireGymAccess({ method: "POST", user: { role: "owner" } }, res, () =>
    assert.fail("write handler was reached"),
  );
  assert.equal(res.code, 503);
  res.code = 0;
  errorHandler(
    Object.assign(new Error("private network details"), { name: "MongoNetworkError" }),
    {},
    res,
    () => assert.fail(),
  );
  assert.equal(res.code, 503);
  assert.match(res.body.message, /retry/i);
  assert.doesNotMatch(res.body.message, /private/);
});
