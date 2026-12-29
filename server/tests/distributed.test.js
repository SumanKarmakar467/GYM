import { fork } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import User from "../models/User.js";
import {
  Gym,
  TrainerAssignment,
  Dispatch,
  Notification,
} from "../models/gym.js";
import Todo from "../models/TodoItem.js";
import {
  cached,
  redis,
  closeShared,
  keyed,
  limit,
} from "../services/shared.js";

test("Two API processes, shared OTP, limits, session expiry, cache and recovery", async (t) => {
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const children = [];
  t.after(async () => {
    for (const c of children) if (c.exitCode === null) c.kill();
    closeShared();
    await mongoose.disconnect();
    await repl.stop();
  });
  Object.assign(process.env, {
    MONGO_URI: repl.getUri(),
    NODE_ENV: "test",
    OTP_HMAC_SECRET: randomUUID(),
    JWT_SECRET: randomUUID(),
    JWT_REFRESH_SECRET: randomUUID(),
    REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:16387",
    SMTP_URL: "smtp://localhost",
    SMTP_FROM: "qa@example.org",
    FRONTEND_URL: "http://localhost:5173",
    OTP_RESEND_COOLDOWN_SECONDS: "1",
    ANTHROPIC_API_KEY: "",
    SMS_ENABLED: "false",
  });
  await mongoose.connect(repl.getUri());
  const password = randomUUID(),
    passwordHash = await bcrypt.hash(password, 4);
  const account = (name) =>
    User.create({
      name,
      email: name + "@example.org",
      passwordHash,
      role: "customer",
    });
  const u = await account("qa");
  let code;
  async function node() {
    const child = fork(new URL("./replica.mjs", import.meta.url), [], {
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    children.push(child);
    child.on("message", (m) => {
      if (m.code) code = m.code;
    });
    const [{ url }] = await once(child, "message");
    return async (path, body, cookie = "", spoof = "127.0.0.1") => {
      const r = await fetch(url + path, {
        method: body ? "POST" : "GET",
        headers: {
          "x-gymforge": "1",
          "content-type": "application/json",
          cookie,
          "x-forwarded-for": spoof,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return {
        status: r.status,
        cookie: r.headers
          .getSetCookie()
          .map((x) => x.split(";")[0])
          .join("; "),
        data: await r.json().catch(() => null),
        retry: r.headers.get("retry-after"),
      };
    };
  }
  const [a, b] = await Promise.all([node(), node()]);
  const login = async (name, server = a) =>
    server("auth/login", { email: name + "@example.org", password });
  const verify = (server, cookie, digits = code) =>
    server("auth/otp/verify", { code: digits }, cookie);
  const pending = await login("qa");
  assert.equal(pending.status, 202);
  assert.ok(!pending.cookie.includes("gymforge_access"));
  assert.ok(!pending.data.user);
  assert.equal((await b("auth/me", null, pending.cookie)).status, 401);
  const old = code;
  assert.equal((await b("auth/otp/resend", {}, pending.cookie)).status, 429);
  await new Promise((r) => setTimeout(r, 1100));
  const resent = await b("auth/otp/resend", {}, pending.cookie);
  assert.equal(resent.status, 200);
  assert.notEqual(old, code);
  assert.equal((await verify(a, pending.cookie, old)).status, 410);
  assert.equal((await verify(a, resent.cookie, old)).status, 400);
  const results = await Promise.all([
    verify(a, resent.cookie),
    verify(b, resent.cookie),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 410]);
  const session = results.find((x) => x.status === 200);
  assert.equal((await a("auth/me", null, session.cookie)).status, 200);
  const refreshed = await b("auth/refresh", {}, session.cookie);
  assert.equal(refreshed.status, 200);
  assert.equal(
    (await a("auth/me", null, refreshed.cookie)).data.expiresAt,
    session.data.expiresAt,
  );
  assert.equal((await b("auth/refresh", {}, session.cookie)).status, 401);
  const times = [];
  await Promise.all(
    Array.from({ length: 60 }, async (_, i) => {
      const start = performance.now();
      assert.equal(
        (await (i % 2 ? a : b)("auth/me", null, refreshed.cookie)).status,
        200,
      );
      times.push(performance.now() - start);
    }),
  );
  console.log(
    "60 concurrent /auth/me reads p95 ms",
    Math.round(times.sort((x, y) => x - y)[56]),
  );
  await User.updateOne(
    { _id: u._id },
    { sessionUntil: new Date(Date.now() - 1) },
  );
  assert.equal((await b("auth/me", null, refreshed.cookie)).status, 401);
  assert.equal((await a("auth/refresh", {}, refreshed.cookie)).status, 401);
  await account("fail");
  assert.equal((await login("fail")).status, 503);
  await account("blocked");
  const challenge = await login("blocked");
  for (let i = 0; i < 5; i++)
    assert.equal(
      (
        await verify(
          i % 2 ? a : b,
          challenge.cookie,
          code === "000000" ? "000001" : "000000",
        )
      ).status,
      i === 4 ? 410 : 400,
    );
  assert.equal((await verify(b, challenge.cookie)).status, 410);
  const user = await account("zero");
  const zero = await login("zero");
  const doc = await User.findById(user.id).select("+pendingLogin");
  await User.updateOne(
    { _id: user.id },
    { "pendingLogin.verifier": keyed("login", doc.pendingLogin.id, "012345") },
  );
  const accepted = await verify(b, zero.cookie, "012345");
  assert.equal(accepted.status, 200);
  await User.updateOne({ _id: user.id }, { role: "trainer" });
  assert.equal((await a("auth/me", null, accepted.cookie)).status, 401);
  await account("cancel");
  const cancel = await login("cancel");
  assert.equal((await b("auth/otp/cancel", {}, cancel.cookie)).status, 204);
  assert.equal((await verify(a, cancel.cookie)).status, 410);
  const stale = await account("stale");
  const timed = await login("stale");
  await User.updateOne({ _id: stale.id }, { "pendingLogin.expiresAt": 1 });
  assert.equal((await verify(b, timed.cookie)).status, 410);
  for (let i = 0; i < 6; i++) {
    const response = await (i % 2 ? a : b)(
      "auth/login",
      { email: u.email, password: "wrong" },
      "",
      "192.0.2." + i,
    );
    assert.equal(response.status, i === 5 ? 429 : 401);
    if (i === 5) assert.ok(+response.retry > 0);
  }
  let n = 0;
  const ask = (scope = u, revision = 1, q = "What is a plank?") =>
    cached(scope, revision, q, async () => ({ answer: String(++n) }));
  await ask();
  await ask();
  assert.equal(n, 1);
  await ask(u, 2);
  await ask(user);
  await ask({ id: u.id, role: "owner" });
  await ask({ id: u.id, role: u.role, gymId: "other" });
  assert.equal(n, 5);
  await ask(u, 1, "send fees");
  await ask(u, 1, "send fees");
  assert.equal(n, 7);
  const r = await redis(),
    key =
      "gf:faq:" +
      keyed(
        [u.gymId, u.role, u.id, process.env.FORGE_MODEL, "v3"],
        1,
        "what is a plank?",
      );
  assert.ok((await r.ttl(key)) > 0);
  await r.pexpire(key, 1);
  await new Promise((r) => setTimeout(r, 15));
  await ask();
  assert.equal(n, 8);
  const survivor = await account("survivor");
  const signed = await verify(b, (await login("survivor")).cookie);
  assert.equal(signed.status, 200);
  const chat = async (server) => {
    const response = await server(
      "customer/forge/chat",
      { question: "What is a plank?" },
      signed.cookie,
    );
    assert.equal(response.status, 200);
    return response.data.answer;
  };
  const first = await chat(a);
  assert.equal(await chat(b), first);
  await User.updateOne({ _id: survivor.id }, { dietPreference: "non-veg" });
  assert.notEqual(await chat(b), first);
  await Dispatch.init();
  const gym = await Gym.create({
    ownerId: new mongoose.Types.ObjectId(),
    name: "Test gym",
  });
  const coach = await User.create({
    name: "Coach",
    email: "coach@example.org",
    passwordHash,
    role: "trainer",
    gymId: gym._id,
  });
  const trainee = await User.create({
    name: "Member",
    email: "member@example.org",
    role: "customer",
    gymId: gym._id,
    mobile: "+919000000009",
    mobileVerifiedAt: new Date(),
    smsConsent: true,
  });
  await TrainerAssignment.create({
    gymId: gym._id,
    trainerId: coach._id,
    customerId: trainee._id,
    assignedBy: gym.ownerId,
  });
  const coachLogin = await login("coach");
  const staff = await verify(b, coachLogin.cookie);
  const preview = await a(
    "trainer/forge/draft",
    { action: "task" },
    staff.cookie,
  );
  assert.equal(preview.status, 200);
  const body = {
    ...preview.data,
    task: "Practice squats",
    ids: [trainee.id],
    confirm: true,
  };
  const race = await Promise.all(
    children.map(async (child) => {
      const reply = once(child, "message");
      child.send({ actor: coach.id, body });
      return (await reply)[0];
    }),
  );
  assert.ok(race.every((r) => r.ok || r.duplicate));
  assert.equal(
    race.reduce((n, r) => n + r.sends, 0),
    1,
  );
  assert.equal(
    await Dispatch.countDocuments({ key: body.key, status: "queued" }),
    1,
  );
  assert.equal(await Todo.countDocuments({ userId: trainee._id }), 1);
  assert.equal(
    await Notification.countDocuments({ customerId: trainee._id }),
    1,
  );
  children[0].send("stop");
  await once(children[0], "exit");
  assert.equal((await b("health/ready")).status, 200);
  assert.equal((await b("auth/me", null, signed.cookie)).status, 200);
  assert.equal((await b("auth/logout", {}, signed.cookie)).status, 200);
  assert.equal((await b("auth/me", null, signed.cookie)).status, 401);
  closeShared();
  process.env.REDIS_URL = "redis://127.0.0.1:1";
  await assert.rejects(limit("test", "id", 1), { statusCode: 503 });
  await assert.rejects(ask(), { statusCode: 503 });
});
