import test from "node:test";
import assert from "node:assert/strict";
import { poolOptions } from "../config/db.js";
import { collectText } from "../services/chatStream.js";
test("bounded pool configuration", () => {
  assert.equal(poolOptions({}).maxPoolSize, 15);
  assert.throws(() => poolOptions({ MONGO_POOL_MIN: "16" }));
  assert.throws(() => poolOptions({ MONGO_POOL_MAX: "0" }));
});
const delta = (text) => ({ delta: { type: "text_delta", text } });
test("incremental reply protects split contact data and rejects incomplete streams", async () => {
  const { signal } = new AbortController();
  let sent = "";
  async function* provider() {
    yield delta("Try squats. 987");
    assert.equal(sent, "Try squats");
    yield delta("6543210 then rest");
    yield { type: "message_stop" };
  }
  const result = await collectText(
    provider(),
    (x) => {
      sent += x;
    },
    signal,
  );
  assert.equal(result.answer, sent);
  assert.ok(sent.includes("[private]") && !sent.includes("987"));
  await assert.rejects(collectText([delta("partial")], () => {}, signal));
  await assert.rejects(
    collectText([delta("cancel")], () => {}, AbortSignal.abort()),
  );
});
