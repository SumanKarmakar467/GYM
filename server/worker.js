import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import { startWorker } from "./services/planQueue.js";
await connectDB();
const worker = await startWorker();
async function shutdown() {
  await worker.close();
  await globalThis.shutdownTracing?.();
  await mongoose.disconnect();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
