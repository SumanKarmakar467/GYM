import { timed } from "./telemetry.js";

import { createHash } from "node:crypto";
import User from "../models/User.js";
import OnboardingProfile from "../models/OnboardingProfile.js";
import { generatePlan } from "../controllers/workoutController.js";
import { limit } from "./shared.js";

const name = "gymforge-plan-v1";
let queue;
function connection(worker = false) {
  const url = new URL(process.env.REDIS_QUEUE_URL);
  if (
    !["redis:", "rediss:"].includes(url.protocol) ||
    !/^\/\d*$|^$/.test(url.pathname)
  )
    throw Error("Invalid REDIS_QUEUE_URL");
  if (
    process.env.NODE_ENV === "production" &&
    process.env.REDIS_QUEUE_URL === process.env.REDIS_URL
  )
    throw Error("Use dedicated queue storage");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    db: Number(url.pathname.slice(1) || 0),
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    ...(url.protocol === "rediss:"
      ? { tls: { servername: url.hostname } }
      : {}),
    connectTimeout: 3000,
    maxRetriesPerRequest: worker ? null : 1,
    ...(!worker && { commandTimeout: 4000 }),
  };
}
async function producer() {
  const {Queue}=await import("bullmq");
  if (!queue) {
    queue = new Queue(name, { connection: connection() });
    queue.on("error", () => console.warn("Plan queue connection error"));
  }
  return queue;
}
export async function closeQueue() {
  await queue?.close();
  queue = undefined;
}
const unavailable = (res) =>
  res.status(503).json({ message: "Plan queue unavailable. Please retry." });
export async function submitPlan(req, res, next) {
  if (!process.env.REDIS_QUEUE_URL) return generatePlan(req, res, next);
  const { requestId, useProfile } = req.body || {};
  if (
    !useProfile ||
    typeof requestId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(requestId)
  )
    return res.sendStatus(400);
  try {
    const userId = String(req.user._id),
      gymId = String(req.user.gymId || "");
    await limit("plan", userId, 8, 600);
    const profile = await OnboardingProfile.findOne({ userId })
      .select("updatedAt durationMonths dietPreference")
      .lean();
    if (!profile?.durationMonths || !profile.dietPreference)
      return res.status(409).json({ message: "Complete your profile first." });
    const jobId = createHash("sha256")
      .update([userId, gymId, requestId].join("/"))
      .digest("hex");
    await (await producer()).add(
      "generate",
      { userId, gymId, requestId, revision: profile.updatedAt.toISOString() },
      {
        jobId,
        attempts: 3,
        backoff: { type: "exponential", delay: 2500 },
        removeOnComplete: { age: 86400, count: 5000 },
        removeOnFail: { age: 604800, count: 5000 },
      },
    );
    res.status(202).json({ jobId, status: "accepted" });
  } catch (e) {
    if (e.statusCode === 429) return next(e);
    unavailable(res);
  }
}
export async function planStatus(req, res) {
  if (!process.env.REDIS_QUEUE_URL || !/^[a-f0-9]{64}$/.test(req.params.id))
    return res.sendStatus(404);
  try {
    const job = await (await producer()).getJob(req.params.id);
    if (
      !job ||
      job.data.userId !== String(req.user._id) ||
      job.data.gymId !== String(req.user.gymId || "")
    )
      return res.sendStatus(404);
    res.json({ status: await job.getState() });
  } catch {
    unavailable(res);
  }
}
export async function startWorker() {
  const {Worker, UnrecoverableError}=await import("bullmq");
  const worker = new Worker(
    name,
    async ({ data }) => {
      const { userId, gymId, revision, requestId } = data;
      const user = await User.findOne({
        _id: userId,
        role: "customer",
        accountStatus: "active",
      });
      if (!user || String(user.gymId || "") !== gymId)
        throw new UnrecoverableError("Account changed");
      let code = 200;
      const response = {
        status(n) {
          code = n;
          return this;
        },
        json() {
          if (code >= 400) throw new UnrecoverableError("Invalid profile");
        },
      };
      await timed("worker.generate", () =>
        generatePlan(
          { user, revision, body: { requestId, useProfile: true } },
          response,
          () => {
            throw Error("Plan generation failed");
          },
        ),
      );
      return true;
    },
    { connection: connection(true), concurrency: 2, lockDuration: 90000 },
  );
  worker.on("error", () => console.warn("Plan worker unavailable"));
  return worker;
}
