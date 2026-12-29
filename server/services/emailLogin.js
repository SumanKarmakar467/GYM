import nodemailer from "nodemailer";
import { randomInt, timingSafeEqual } from "node:crypto";
import User from "../models/User.js";
import { nonce, digest, active } from "./session.js";
import { keyed, problem, setting, limit, redis } from "./shared.js";
import {
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
} from "./tokenService.js";
const cookie = "gymforge_pending";
const options = () => ({
  httpOnly: true,
  path: "/api/auth/otp",
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
});
const expired = () => problem(410, "Verification expired. Sign in again.");
const fingerprint = (u) =>
  keyed("account", u.id, u.role, u.email, u.passwordHash, u.gymId);
const max = () => setting("OTP_MAX_VERIFY_ATTEMPTS", 5);
const select = "+pendingLogin +passwordHash";
const info = (u, p) => ({
  role: u.role,
  destination: u.email[0] + "***@" + u.email.split("@")[1],
  expiresAt: p.expiresAt,
  resendAt: p.resendAt,
  serverTime: Date.now(),
});
const criteria = (u) => ({
  _id: u._id,
  role: u.role,
  email: u.email,
  accountStatus: "active",
  passwordHash: u.passwordHash ?? null,
  gymId: u.gymId ?? null,
});
async function deliver(req, res, u, old) {
  const ttl = setting("OTP_TTL_SECONDS", 300),
    cooldown = setting("OTP_RESEND_COOLDOWN_SECONDS", 60);
  const now = Date.now(),
    token = nonce(),
    id = digest(token);
  await limit("cooldown", u.id, 1, cooldown);
  await limit("send", u.id, setting("OTP_SEND_MAX", 3));
  await limit("daily", u.id, setting("OTP_SEND_DAILY_MAX", 10), 86400);
  await limit("send-ip", req.ip, 20);
  let code;
  do {
    code = String(randomInt(1000000)).padStart(6, "0");
  } while (old && keyed("login", old.id, code) === old.verifier);
  const pendingLogin = {
    id,
    credential: fingerprint(u),
    attempts: old?.attempts || 0,
    verifier: keyed("login", id, code),
    expiresAt: now + ttl * 1000,
    resendAt: now + cooldown * 1000,
  };
  const filter = criteria(u);
  if (old)
    Object.assign(filter, {
      "pendingLogin.id": old.id,
      "pendingLogin.attempts": old.attempts,
      "pendingLogin.expiresAt": { $gt: Date.now() },
    });
  const result = await User.updateOne(filter, { $set: { pendingLogin } });
  if (!result.modifiedCount) throw expired();
  try {
    const { SMTP_URL, SMTP_FROM } = process.env;
    if (
      !SMTP_URL ||
      !SMTP_FROM ||
      !/^([^@\s,;<>"]+)@[^@\s,;<>"]+$/.test(u.email)
    )
      throw Error();
    const mail = nodemailer.createTransport({
      url: SMTP_URL,
      requireTLS: true,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const sent = await mail.sendMail({
      from: SMTP_FROM,
      to: { address: u.email },
      subject: "Verify your GymForge sign-in",
      text:
        "GymForge sign-in code: " +
        code +
        "\nExpires in " +
        ttl +
        " seconds. Never share this code. Ignore this email if you did not request it.",
    });
    if (!sent?.accepted?.length) throw Error();
  } catch {
    await User.updateOne(
      { _id: u._id, "pendingLogin.id": id },
      { $unset: { pendingLogin: 1 } },
    );
    throw problem(503, "Verification email unavailable. Sign in again later.");
  }
  res.cookie(cookie, token, { ...options(), maxAge: ttl * 1000 });
  return info(u, pendingLogin);
}
export async function startLogin(req, res, user) {
  const u = await User.findById(user._id).select(select);
  if (
    !active(u) ||
    u.email !== user.email ||
    u.role !== user.role ||
    (user.passwordHash && user.passwordHash !== u.passwordHash) ||
    (req.body?.requestedRole && req.body.requestedRole !== u.role)
  )
    throw problem(401, "Invalid credentials or role.");
  if (req.attemptKey && req.route.path !== "/register")
    await (await redis()).del(req.attemptKey);
  const data = await deliver(req, res, u);
  if (req.route.path === "/google/callback")
    return res.redirect(process.env.FRONTEND_URL.split(",")[0] + "/verify");
  return res.status(202).json(data);
}
export async function issue(res, u, previous) {
  const sid = previous ? u.sessionId : nonce();
  const until = previous ? u.sessionUntil : new Date(Date.now() + 86400000);
  if (!(until > Date.now())) throw expired();
  const access = signAccessToken(u.id, sid, until),
    refresh = signRefreshToken(u.id, sid, until);
  const filter = criteria(u);
  if (previous)
    Object.assign(filter, {
      refreshToken: digest(previous),
      sessionId: sid,
      sessionRole: u.role,
      sessionUntil: { $gt: new Date() },
    });
  else
    Object.assign(filter, {
      "pendingLogin.id": u.pendingLogin.id,
      "pendingLogin.expiresAt": { $gt: Date.now() },
      "pendingLogin.attempts": { $lt: max() },
    });
  const result = await User.updateOne(filter, {
    $set: {
      sessionId: sid,
      sessionRole: u.role,
      sessionUntil: until,
      refreshToken: digest(refresh),
    },
    ...(!previous ? { $unset: { pendingLogin: 1 } } : {}),
  });
  if (!result.modifiedCount) throw expired();
  setAuthCookies(res, access, refresh, until);
  return until;
}
export const otpHandler = (sanitize) => async (req, res, next) => {
  try {
    const id = digest(req.cookies[cookie] || "");
    if (req.route.path === "/otp/cancel") {
      await User.updateOne(
        { "pendingLogin.id": id },
        { $unset: { pendingLogin: 1 } },
      );
      return res.clearCookie(cookie, options()).sendStatus(204);
    }
    const u = await User.findOne({ "pendingLogin.id": id }).select(select);
    const p = u?.pendingLogin;
    if (
      !active(u) ||
      !p ||
      p.expiresAt <= Date.now() ||
      p.attempts >= max() ||
      p.credential !== fingerprint(u)
    )
      throw expired();
    if (req.route.path === "/otp/status") return res.json(info(u, p));
    if (req.route.path === "/otp/resend") {
      if (p.resendAt > Date.now())
        throw problem(429, "Wait before resending.", {
          retryAfter: Math.ceil((p.resendAt - Date.now()) / 1000),
        });
      return res.json(await deliver(req, res, u, p));
    }
    const key = await limit("verify", u.id, 10);
    const code = req.body?.code;
    if (
      typeof code !== "string" ||
      !/^\d{6}$/.test(code) ||
      !timingSafeEqual(
        Buffer.from(p.verifier),
        Buffer.from(keyed("login", id, code)),
      )
    ) {
      const after = await User.findOneAndUpdate(
        { "pendingLogin.id": id, "pendingLogin.attempts": { $lt: max() } },
        { $inc: { "pendingLogin.attempts": 1 } },
        { returnDocument: "after" },
      ).select(select);
      if (!after || after.pendingLogin.attempts >= max()) throw expired();
      throw problem(400, "Incorrect code. Try again.");
    }
    const expiresAt = await issue(res, u);
    res.clearCookie(cookie, options());
    await redis()
      .then((db) => db.del(key))
      .catch(() => {});
    return res.json({ user: sanitize(u), expiresAt });
  } catch (e) {
    next(e);
  }
};
