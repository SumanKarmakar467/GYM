import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import User from "../models/User.js";
import { Gym } from "../models/gym.js";

test("gym:init previews, links existing staff, preserves data and refuses conflicts", async (t) => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  const uri = db.getUri("gymforge");
  await mongoose.connect(uri);
  await Promise.all([User.init(), Gym.init()]);
  const env = {
    ...process.env,
    MONGO_URI: uri,
    MONGO_DB_NAME: "gymforge",
    NODE_ENV: "test",
    VERIFIED_OWNER_ID: "",
    STAFF_GYM_ID: "",
    GYM_OWNER_EMAIL: "authorized-owner@example.org",
    GYM_TRAINER_EMAIL: "authorized-trainer@example.org",
    OWNER_BOOTSTRAP_PASSWORD: randomUUID(),
    TRAINER_BOOTSTRAP_PASSWORD: randomUUID(),
    BACKUP_CONFIRMED: "true",
  };
  const run = (apply = false, overrides = {}) =>
    execFileSync(
      process.execPath,
      ["scripts/initGym.js", ...(apply ? ["--apply"] : [])],
      {
        env: { ...env, ...overrides },
        encoding: "utf8",
        stdio: "pipe",
        timeout: 30000,
      },
    );
  const owner = await User.create({
    email: env.GYM_OWNER_EMAIL,
    name: "Existing owner",
    role: "customer",
    sessionId: "old-session",
    refreshToken: "old-refresh",
    passwordHash: "unchanged",
  });
  const customer = await User.create({
    email: "member@example.org",
    name: "Existing member",
    role: "customer",
  });
  assert.throws(() => run(true));
  assert.throws(() => run(true, { VERIFIED_OWNER_ID: customer.id }));
  env.VERIFIED_OWNER_ID = owner.id;
  const before = await User.findById(customer._id).lean();
  assert.throws(() => run(true, { BACKUP_CONFIRMED: "false" }));
  assert.throws(() => run(true, { GYM_TRAINER_EMAIL: customer.email }));
  assert.throws(() =>
    run(true, { STAFF_GYM_ID: new mongoose.Types.ObjectId().toString() }),
  );
  assert.match(run(), /Dry run/);
  assert.equal(await Gym.countDocuments(), 0);
  assert.equal(await User.countDocuments(), 2);
  // Simulate an earlier initialization marker and ensure a failed write does not link staff.
  const marker = mongoose.connection.collection("gym_bootstraps");
  await marker.insertOne({ _id: "first-gym" });
  assert.throws(() => run(true));
  assert.equal(await Gym.countDocuments(), 0);
  assert.equal((await User.findById(owner.id)).gymId, undefined);
  await marker.deleteOne({ _id: "first-gym" });
  const result = run(true);
  const gym = await Gym.findOne();
  assert.ok(result.includes("STAFF_GYM_ID=" + gym.id));
  assert.ok(
    !result.includes(env.GYM_OWNER_EMAIL) &&
      !result.includes(env.TRAINER_BOOTSTRAP_PASSWORD),
  );
  assert.equal(String(gym.ownerId), owner.id);
  const linked = await User.findById(owner.id).select("+passwordHash");
  assert.equal(linked.passwordHash, "unchanged");
  assert.equal(linked.role, "owner");
  const raw = await User.collection.findOne({ _id: owner._id });
  assert.equal(raw.sessionId, undefined);
  assert.equal(raw.refreshToken, undefined);
  assert.equal(String(linked.gymId), gym.id);
  const trainer = await User.findOne({ role: "trainer" }).select(
    "+passwordHash",
  );
  assert.equal(String(trainer.gymId), gym.id);
  assert.equal(await User.countDocuments(), 3);
  assert.ok(
    run(true, { STAFF_GYM_ID: gym.id }).includes("STAFF_GYM_ID=" + gym.id),
  );
  assert.equal(
    (await User.findById(trainer.id).select("+passwordHash")).passwordHash,
    trainer.passwordHash,
  );
  assert.equal(await Gym.countDocuments(), 1);
  assert.deepEqual(await User.findById(customer.id).lean(), before);
  assert.throws(() =>
    run(true, {
      GYM_OWNER_EMAIL: "different@example.org",
      VERIFIED_OWNER_ID: "",
    }),
  );
  assert.equal(await Gym.countDocuments(), 1);
});
