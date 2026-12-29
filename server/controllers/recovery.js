import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import User from "../models/User.js";
import { nonce, digest } from "../services/session.js";

export async function forgot(req, res, next) {
  const { SMTP_URL, SMTP_FROM, FRONTEND_URL } = process.env;
  const origin = FRONTEND_URL?.split(",")[0].trim();
  if (
    !SMTP_URL ||
    !SMTP_FROM ||
    !origin ||
    (process.env.NODE_ENV === "production" && !origin.startsWith("https://"))
  )
    return res.status(503).json({ message: "Email recovery is unavailable. Contact your gym for help." });
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const token = nonce();
  try {
    const user = await User.findOneAndUpdate(
      {
        email,
        accountStatus: "active",
        passwordHash: { $type: "string" },
        $or: [
          { resetExpires: { $exists: false } },
          { resetExpires: { $lt: new Date(Date.now() + 14 * 60000) } },
        ],
      },
      { $set: { resetHash: digest(token), resetExpires: new Date(Date.now() + 15 * 60000) } },
    );
    res.sendStatus(202);
    if (user) {
      const mail = nodemailer.createTransport({
        url: SMTP_URL,
        requireTLS: true,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      await mail.sendMail({
        from: SMTP_FROM,
        to: user.email,
        subject: "Reset your GymForge password",
        text:
          "Use this link within 15 minutes to reset your password. If you did not request this, ignore this email.\n" +
          new URL("/reset-password#" + token, origin).href,
      });
    }
  } catch (err) {
    if (!res.headersSent) return next(err);
    console.error("Could not deliver password reset email");
  }
}
export async function reset(req, res, next) {
  const { token, password } = req.body;
  const invalid = () => res.status(400).json({ message: "Invalid or expired link. Request another reset." });
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return invalid();
  if (typeof password !== "string" || password.length < 12 || Buffer.byteLength(password) > 72)
    return res.status(400).json({ message: "Use at least 12 characters and at most 72 bytes." });
  try {
    const query = { resetHash: digest(token), accountStatus: "active", resetExpires: { $gt: new Date() } };
    if (!(await User.exists(query))) return invalid();
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.findOneAndUpdate(
      { ...query, resetExpires: { $gt: new Date() } },
      {
        $set: { passwordHash, sessionId: null, refreshToken: null },
        $unset: { resetHash: 1, resetExpires: 1, pendingLogin:1 },
      },
    );
    if (!user) return invalid();
    res.sendStatus(204);
  } catch (err) {
    next(err);
  }
}
