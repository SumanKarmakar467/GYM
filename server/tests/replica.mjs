import mongoose from "mongoose";
import nodemailer from "nodemailer";
import { closeShared } from "../services/shared.js";
import User from "../models/User.js";
import { Gym } from "../models/gym.js";
import { dispatch } from "../services/forge.js";
if (
  process.env.NODE_ENV !== "test" ||
  !process.send ||
  !process.env.MONGO_URI.startsWith("mongodb://127.0.0.1:")
)
  throw Error("Test only");
// Never perform external model requests from a test replica.
process.env.ANTHROPIC_API_KEY = "local-test";
globalThis.fetch = async () =>
  new Response(
    JSON.stringify({
      content: [{ type: "text", text: "Synthetic response " + process.pid }],
    }),
    { headers: { "content-type": "application/json" } },
  );
const { app } = await import("../index.js");
nodemailer.createTransport = () => ({
  verify: async () => true,
  sendMail: async ({ to, text }) => {
    if (to.address.startsWith("fail")) throw Error("simulated failure");
    process.send({ code: text.match(/\d{6}/)[0] });
    return { accepted: [to.address] };
  },
});
await mongoose.connect(process.env.MONGO_URI);
const server = app.listen(0, "127.0.0.1", () =>
  process.send({ url: "http://127.0.0.1:" + server.address().port + "/api/" }),
);
process.on("message", async (message) => {
  if (message !== "stop") {
    // This IPC-only call races the same signed draft with a fake transport.
    let sends = 0;
    try {
      const user = await User.findById(message.actor);
      const gym = await Gym.findById(user.gymId);
      await dispatch(
        { user, gym, today: "2026-12-29", body: message.body },
        async () => {
          sends++;
          return { status: "queued", id: "test" };
        },
      );
      process.send({ sends, ok: true });
    } catch (error) {
      process.send({ sends, duplicate: error.code === 11000 });
    }
    return;
  }
  server.close(async () => {
    closeShared();
    await mongoose.disconnect();
    process.exit(0);
  });
});
process.on("disconnect", () => process.exit(0));
