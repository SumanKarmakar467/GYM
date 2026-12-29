import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { productionErrors } from "../config/production.js";

const env = {
  FRONTEND_URL: "https://example.org/, https://app.example.org",
  MONGO_URI: "mongodb+srv://db.example.org/gym",
  REDIS_URL: "rediss://redis.example.org:6379",
  SMTP_URL: "smtp://mail.example.org:2525",
  SMTP_FROM: "GymForge <test@example.org>",
  OTP_HMAC_SECRET: randomUUID(),
  JWT_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
};
test("production accepts secure origins, distinct secrets and supported services", () => {
  assert.deepEqual(productionErrors(env), []);
  assert.deepEqual(
    productionErrors({
      ...env,
      REDIS_URL: "redis://internal:6379",
      SMTP_URL: "smtps://mail.example.org",
    }),
    [],
  );
});
test("incomplete production configuration names every problem without values", () => {
  const errors = productionErrors({
    ...env,
    REDIS_URL: "",
    SMTP_FROM: "",
    SMTP_URL: "https://private.example.org",
    FRONTEND_URL: "http://private.example.org",
    OTP_HMAC_SECRET: env.JWT_SECRET,
  });
  for (const key of [
    "REDIS_URL",
    "SMTP_FROM",
    "SMTP_URL",
    "FRONTEND_URL",
    "OTP_HMAC_SECRET",
  ])
    assert.ok(errors.some((message) => message.startsWith(key)));
  assert.ok(!errors.join().includes(env.JWT_SECRET));
  assert.ok(!errors.join().includes("private.example.org"));
});
test("missing keys and invalid limits still fail closed", () => {
  assert.equal(productionErrors({}).length, 8);
  assert.equal(
    productionErrors({
      ...env,
      SESSION_TTL_SECONDS: "3600",
      OTP_SEND_MAX: "0",
      OTP_HMAC_SECRET: "short",
    }).length,
    3,
  );
});
