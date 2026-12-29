import Redis from "ioredis";
import { createHmac, randomUUID } from "node:crypto";
let client, connecting;
export const problem = (statusCode, message, more = {}) =>
  Object.assign(Error(message), { statusCode, expose: true, ...more });
export function keyed(...parts) {
  const secret = process.env.OTP_HMAC_SECRET;
  if (!secret || secret.length < 32)
    throw problem(503, "Verification is unavailable.");
  return createHmac("sha256", secret)
    .update(JSON.stringify(parts))
    .digest("hex");
}
export async function redis() {
  if (!process.env.REDIS_URL)
    throw problem(503, "Security service unavailable.");
  if (!client) {
    client = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 1500,
      commandTimeout: 2000,
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      retryStrategy: (n) => Math.min(5000, 200 * n),
    });
    client.on("error", () => {});
    connecting = client
      .connect()
      .catch(() => {})
      .finally(() => {
        connecting = null;
      });
  }
  if (connecting) await connecting;
  if (client.status !== "ready")
    throw problem(503, "Security service unavailable.");
  return client;
}
export function closeShared() {
  client?.disconnect();
  client = null;
}
export const setting = (name, fallback) =>
  Number(process.env[name] || fallback);
const increment =
  "local v=redis.call('incrby',KEYS[1],ARGV[1]); if v==tonumber(ARGV[1]) then redis.call('expire',KEYS[1],ARGV[2]) end; return {v,redis.call('ttl',KEYS[1])}";
export async function limit(type, id, max, seconds = 900, count = 1) {
  const key = "gf:limit:" + keyed(type, String(id));
  try {
    const [n, ttl] = await (
      await redis()
    ).eval(increment, 1, key, count, seconds);
    if (n > max)
      throw problem(429, "Too many attempts. Try again later.", {
        retryAfter: Math.max(1, ttl),
      });
    return key;
  } catch (e) {
    if (e.statusCode === 429) throw e;
    throw problem(503, "Security service unavailable. Please retry.");
  }
}
export async function authLimit(req, res, next) {
  try {
    const path = req.path
      .toLowerCase()
      .replace(/\/+$/, "")
      .replace("admin-login", "login");
    const kind =
      /^\/(?:otp\/(?:status|verify|cancel|resend)|me|login|firebase|register|logout|refresh|setup|password|reset-password|forgot-password|google(?:\/callback)?)$/.test(
        path,
      )
        ? path
        : "other";
    if (kind === "/me" || kind === "/logout") return next();
    const verify = kind === "/otp/verify";
    await limit(
      "auth" + kind,
      req.ip,
      verify
        ? setting("OTP_VERIFY_IP_MAX", 30)
        : kind === "/refresh" || kind === "/otp/status"
          ? 100
          : setting("AUTH_LOGIN_IP_MAX", 20),
    );
    if (["/login", "/register", "/forgot-password"].includes(kind)) {
      const email = String(req.body?.email || "")
        .trim()
        .toLowerCase();
      req.attemptKey = await limit(
        kind,
        email,
        setting("AUTH_LOGIN_ACCOUNT_MAX", 5),
      );
    }
    next();
  } catch (e) {
    next(e);
  }
}
export async function userLimits(req) {
  const id = req.user.id,
    path = req.path.toLowerCase().replace(/\/+$/, "");
  await limit("api", id, setting("API_RATE_LIMIT", 120), 60);
  if (path.endsWith("/forge/chat"))
    await limit("chat", id, setting("ASSISTANT_RATE_LIMIT", 10), 60);
  if (path.endsWith("/forge/confirm")) {
    await limit("sms", id, setting("SMS_ACTION_RATE_LIMIT", 5), 60);
    await limit(
      "sms-day",
      id,
      setting("SMS_DAILY_MAX", 250),
      86400,
      Array.isArray(req.body?.ids)
        ? Math.min(50, Math.max(1, req.body.ids.length))
        : 1,
    );
  }
  if (path.endsWith("/forge/contact")) await limit("contact", id, 10);
}
export const metrics = { hits: 0, misses: 0, errors: 0, readMs: 0 };
export async function cached(user, revision, question, load) {
  const scope = [user.gymId, user.role, user.id, process.env.FORGE_MODEL, "v3"];
  const safe =
    /^(how (do i|to) (squat|warm up|do a push-up)|what is (a plank|a squat|progressive overload))\??$/i.test(
      question,
    );
  const key = "gf:faq:" + keyed(scope, revision, question.toLowerCase());
  const lock = "gf:model:" + keyed(scope),
    token = randomUUID();
  let db;
  try {
    db = await redis();
    if (safe) {
      const start = Date.now(),
        hit = await db.get(key);
      metrics.readMs += Date.now() - start;
      if (hit && hit.length < 4096) {
        const data = JSON.parse(hit);
        if (data.v === 1 && typeof data.answer === "string") {
          metrics.hits++;
          return { answer: data.answer };
        }
      }
      metrics.misses++;
    }
    if (!(await db.set(lock, token, "EX", 25, "NX")))
      throw problem(429, "Please wait for your previous answer.", {
        retryAfter: 3,
      });
  } catch (e) {
    metrics.errors++;
    throw e.statusCode ? e : problem(503, "Assistant temporarily unavailable.");
  }
  try {
    const result = await load(safe);
    const raw = JSON.stringify({ v: 1, answer: result.answer });
    if (safe && Buffer.byteLength(raw) < 4096 && !/@|\d{6}|https?:/i.test(raw))
      await db
        .set(key, raw, "EX", 125 + Math.floor(Math.random() * 45))
        .catch(() => metrics.errors++);
    return result;
  } finally {
    await db
      .eval(
        "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end",
        1,
        lock,
        token,
      )
      .catch(() => metrics.errors++);
  }
}
