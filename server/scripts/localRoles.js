// Launched only by the local Vite server. Never connect to the configured application DB.
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";

if (!process.send || process.env.NODE_ENV !== "test") throw Error("Start through local Vite");
const cache = (name) => fileURLToPath(new URL("../../.cache/" + name, import.meta.url));
const accounts = JSON.parse(readFileSync(cache("local-roles.json"), "utf8"));
Object.assign(process.env, {
  MONGO_URI: "",
  JWT_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  FRONTEND_URL: "http://localhost:5173",
  ANTHROPIC_API_KEY: "",
  GOOGLE_CLIENT_ID: "",
  FIREBASE_PROJECT_ID: "",
  ENABLE_DEMO_LOGIN: "false",
});
if (existsSync(cache("mongod.exe"))) process.env.MONGOMS_SYSTEM_BINARY = cache("mongod.exe");
const { app } = await import("../index.js");
const { default: User } = await import("../models/User.js");
const { Gym, TrainerAssignment } = await import("../models/gym.js");
const dbPath = cache("local-roles-db");
mkdirSync(dbPath, { recursive: true });
const repl = await MongoMemoryReplSet.create({
  replSet: { count: 1, ip: "127.0.0.1", storageEngine: "wiredTiger" },
  instanceOpts: [{ dbPath, port: 27954 }],
});
await mongoose.connect(repl.getUri("gymforge_local_roles"));
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
if (!(await User.exists({}))) {
  await mongoose.connection.transaction(async (session) => {
    const gym = new Gym({ name: "GymForge Local" });
    const users = {};
    for (const { role, email, passwordHash } of accounts) {
      users[role] = await new User({
        name: role[0].toUpperCase() + role.slice(1),
        email, passwordHash, role, gymId: gym._id, joinedAt: new Date(), isOnboarded: true,
      }).save({ session });
    }
    gym.ownerId = users.owner._id;
    await gym.save({ session });
    await new TrainerAssignment({
      gymId: gym._id, trainerId: users.trainer._id,
      customerId: users.customer._id, assignedBy: gym.ownerId,
    }).save({ session });
  });
}
const server = app.listen(0, "127.0.0.1", () => process.send({ port: server.address().port }));
process.once("disconnect", async () => {
  server.close();
  await mongoose.disconnect();
  await repl.stop({ doCleanup: false });
});
