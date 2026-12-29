import { once } from "node:events";
import { localDate } from "../validators/input.js";
import { ask } from "./forge.js";

// Hold a possible phone number across provider chunks until the suffix is unambiguous.
export async function collectText(events, emit, signal) {
  let tail = "",
    answer = "",
    stopped = false;
  async function flush(final) {
    const keep = final ? "" : tail.match(/[0-9.()+\s-]+$/)?.[0] || "";
    const safe = tail
      .slice(0, tail.length - keep.length)
      .replace(/(?:\d[\s.()+-]*){7,}/g, "[private]");
    tail = keep;
    if (safe) {
      answer += safe;
      await emit(safe);
    }
  }
  for await (const event of events) {
    signal.throwIfAborted();
    if (event.type === "message_stop") stopped = true;
    if (event.delta?.type === "text_delta") {
      tail += event.delta.text;
      if (answer.length + tail.length > 12000) throw Error("Reply too long");
      await flush(false);
    }
  }
  signal.throwIfAborted();
  if (!stopped) throw Error("Incomplete response");
  await flush(true);
  if (!answer.trim()) throw Error("Empty response");
  return { answer };
}

export async function streamChat(req, res, next) {
  const control = new AbortController(),
    { signal } = control;
  const abort = () => control.abort();
  const total = setTimeout(abort, 45000);
  let idle = setTimeout(abort, 16000);
  res.once("close", abort);
  async function send(event) {
    signal.throwIfAborted();
    if (!res.headersSent)
      res.set({
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "private, no-store, no-transform",
        "X-Accel-Buffering": "no",
      });
    if (!res.write(JSON.stringify(event) + "\n"))
      await once(res, "drain", { signal });
  }
  try {
    const result = await ask({
      user: req.user,
      body: req.body,
      today: localDate(req.gym?.timezone),
      signal,
      streamDelta: async (delta) => {
        clearTimeout(idle);
        idle = setTimeout(abort, 12000);
        await send({ delta });
      },
    });
    await send({ done: true, answer: result.answer });
    res.end();
  } catch (e) {
    if (res.destroyed) return;
    if (res.headersSent) res.end(JSON.stringify({ error: true }) + "\n");
    else if (e.expose) next(e);
    else
      res
        .status(signal.aborted ? 504 : 502)
        .json({ message: "Assistant unavailable. Please retry." });
  } finally {
    clearTimeout(total);
    clearTimeout(idle);
    res.off("close", abort);
    abort();
  }
}
