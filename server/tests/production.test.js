import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import test from "node:test";
import assert from "node:assert/strict";

test("production startup and fail-closed mail readiness", async (t) => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const tmp = createServer().listen(0, "127.0.0.1");
  await once(tmp, "listening");
  const port = tmp.address().port;
  tmp.close();
  const child = spawn(process.execPath, ["index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      MONGO_URI: db.getUri(),
      MONGO_DB_NAME: "startup",
      PORT: String(port),
      BIND_HOST: "127.0.0.1",
      FRONTEND_URL: "https://localhost",
      JWT_SECRET: randomUUID(),
      JWT_REFRESH_SECRET: randomUUID(),
      OTP_HMAC_SECRET: randomUUID(),
      REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:16387",
      SMTP_URL: "smtp://127.0.0.1:1",
      SMTP_FROM: "test@example.org",
      SMS_ENABLED: "false",
      RETRY_MONGO: "false",
    },
  });
  t.after(async () => {
    child.kill();
    await db.stop();
  });
  const url = "http://127.0.0.1:" + port + "/api/health/";
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) assert.fail("Production server exited");
    const r = await fetch(url + "live").catch(() => null);
    if (r?.ok) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  assert.equal((await fetch(url + "live")).status, 200);
  assert.equal((await fetch(url + "ready")).status, 503);
  assert.equal((await fetch(url)).status, 200);
});
