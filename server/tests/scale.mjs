import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import User from "../models/User.js";
import { TrainerAssignment } from "../models/gym.js";
import { directory } from "../services/directory.js";
import { roster } from "../services/coaching.js";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  await mongoose.connect(db.getUri(), { monitorCommands: true });
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
  let commands = 0;
  mongoose.connection.getClient().on("commandStarted", (e) => {
    if (["find", "count", "distinct", "aggregate"].includes(e.commandName))
      commands++;
  });
  let previous;
  for (const n of [10, 100]) {
    const gymId = new mongoose.Types.ObjectId(),
      trainerId = new mongoose.Types.ObjectId();
    const users = await User.insertMany(
      Array.from({ length: n }, (_, i) => ({
        name: "Member " + i,
        email: n + "-" + i + "@example.org",
        role: "customer",
        gymId,
        shareFitness: true,
      })),
    );
    await TrainerAssignment.collection.insertMany(
      users.map((u) => ({
        customerId: u._id,
        gymId,
        trainerId,
        status: "active",
      })),
    );
    const user = { role: "trainer", gymId, _id: trainerId };
    commands = 0;
    const d = await directory({ user, query: { limit: 10 } });
    assert.equal(d.total, n);
    assert.equal(d.hasMore, n > 10);
    const reads = commands;
    commands = 0;
    await roster({ user, today: "2026-12-29" });
    const batch = commands;
    const explain = await User.find({
      gymId,
      role: "customer",
      isDemo: { $ne: true },
    })
      .sort({ name: 1, _id: 1 })
      .limit(10)
      .explain("executionStats");
    console.log({
      n,
      reads,
      batch,
      docs: explain.executionStats.totalDocsExamined,
      index: JSON.stringify(explain.queryPlanner.winningPlan).includes(
        "directory_name_v4",
      ),
    });
    if (previous) assert.deepEqual([reads, batch], previous);
    previous = [reads, batch];
  }
} finally {
  await mongoose.disconnect();
  await db.stop();
}
