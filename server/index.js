import { redis, closeShared } from "./services/shared.js";
import nodemailer from "nodemailer";
import adminRoutes from "./routes/adminRoutes.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import connectDB from "./config/db.js";
import passport from "./config/passport.js";
import workspace from "./routes/workspace.js";
import authRoutes from "./routes/authRoutes.js";
import dietRoutes from "./routes/dietRoutes.js";
import mediaRoutes from "./routes/mediaRoutes.js";
import onboardingRoutes from "./routes/onboardingRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import todoRoutes from "./routes/todoRoutes.js";
import wallpaperRoutes from "./routes/wallpaperRoutes.js";
import workoutRoutes from "./routes/workoutRoutes.js";
import errorHandler from "./middleware/errorHandler.js";
import rateLimiter from "./middleware/rateLimiter.js";
import { isLocalDataFallbackActive } from "./utils/localModel.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, ".env") });

if (process.env.NODE_ENV === "production") {
  const { OTP_HMAC_SECRET, SMTP_FROM, SMTP_URL, REDIS_URL, MONGO_URI } =
    process.env;
  if (
    process.env.SESSION_TTL_SECONDS &&
    process.env.SESSION_TTL_SECONDS !== "86400"
  )
    throw Error("Sessions are fixed at 24 hours");
  if (
    !MONGO_URI ||
    !/^rediss?:\/\//.test(REDIS_URL) ||
    !/^smtps?:\/\//.test(SMTP_URL) ||
    !SMTP_FROM ||
    !OTP_HMAC_SECRET ||
    OTP_HMAC_SECRET.length < 32 ||
    [process.env.JWT_SECRET, process.env.JWT_REFRESH_SECRET].includes(
      OTP_HMAC_SECRET,
    ) ||
    !process.env.FRONTEND_URL?.split(",").every((x) =>
      x.trim().startsWith("https://"),
    )
  )
    throw Error(
      "Configure HTTPS, MongoDB, Redis, SMTP and an independent OTP secret",
    );
  for (const key of [
    "OTP_TTL_SECONDS",
    "OTP_RESEND_COOLDOWN_SECONDS",
    "OTP_MAX_VERIFY_ATTEMPTS",
    "OTP_VERIFY_IP_MAX",
    "OTP_SEND_MAX",
    "OTP_SEND_DAILY_MAX",
    "AUTH_LOGIN_ACCOUNT_MAX",
    "AUTH_LOGIN_IP_MAX",
    "SMS_ACTION_RATE_LIMIT",
    "SMS_DAILY_MAX",
    "API_RATE_LIMIT",
    "ASSISTANT_RATE_LIMIT",
  ])
    if (
      process.env[key] &&
      (!Number.isSafeInteger(+process.env[key]) || +process.env[key] < 1)
    )
      throw Error("Invalid security limit: " + key);
  const { JWT_SECRET, JWT_REFRESH_SECRET, FRONTEND_URL } = process.env;
  if (
    !FRONTEND_URL ||
    [JWT_SECRET, JWT_REFRESH_SECRET].some(
      (s) => !s || s.length < 32 || s.startsWith("replace-with"),
    ) ||
    JWT_SECRET === JWT_REFRESH_SECRET
  )
    throw Error("Set distinct strong JWT secrets and FRONTEND_URL");
}
export const app = express();
if (process.env.TRUST_PROXY_HOPS === "1") app.set("trust proxy", 1);

const DB_READY_WAIT_MS = Number(process.env.DB_READY_WAIT_MS) || 15_000;
const DB_READY_POLL_MS = 250;
const MONGO_RETRY_MS = Number(process.env.MONGO_RETRY_MS) || 10_000;

const defaultOrigins =
  process.env.NODE_ENV === "production" ? [] : ["http://localhost:5173"];
const allowedOrigins = Array.from(
  new Set(
    String(process.env.FRONTEND_URL || defaultOrigins.join(","))
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
      .concat(defaultOrigins),
  ),
);
const isAllowedLocalDevOrigin = (origin) => {
  if (process.env.NODE_ENV === "production") {
    return false;
  }

  try {
    const url = new URL(origin);
    return (
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol)
    );
  } catch {
    return false;
  }
};

app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isAllowedLocalDevOrigin(origin)
      ) {
        callback(null, true);
      } else {
        callback(Object.assign(Error("Forbidden"), { statusCode: 403 }));
      }
    },
    credentials: true,
  }),
);

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    !req.headers.origin &&
    req.headers["x-gymforge"] !== "1"
  )
    return res.status(403).json({ message: "Origin required" });
  next();
});
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(passport.initialize());
let draining = false,
  mailReadyUntil = 0;
app.get(["/health/live", "/api/health/live"], (req, res) =>
  res.json({ live: true }),
);
app.get(["/health/ready", "/api/health/ready"], async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (draining || mongoose.connection.readyState !== 1) throw Error();
    const check = async () => {
      await Promise.all([
        mongoose.connection.db.admin().ping(),
        redis().then((r) => r.ping()),
      ]);
      if (mailReadyUntil < Date.now()) {
        await nodemailer
          .createTransport({
            url: process.env.SMTP_URL,
            requireTLS: true,
            connectionTimeout: 2000,
            greetingTimeout: 2000,
            socketTimeout: 2500,
          })
          .verify();
        mailReadyUntil = Date.now() + 60000;
      }
    };
    await Promise.race([
      check(),
      new Promise((_, reject) => setTimeout(reject, 3500)),
    ]);
    res.json({
      ready: true,
      optional:
        process.env.ANTHROPIC_API_KEY && process.env.SMS_ENABLED === "true"
          ? "configured"
          : "degraded",
    });
  } catch {
    res.status(503).json({ ready: false });
  }
});
app.use(rateLimiter);
mongoose.set("bufferCommands", false);

const waitForMongoConnection = async (timeoutMs = DB_READY_WAIT_MS) => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, DB_READY_POLL_MS));
    if (mongoose.connection.readyState === 1) {
      return true;
    }
  }

  return mongoose.connection.readyState === 1;
};

// In production, hold non-health API requests briefly while MongoDB finishes
// connecting. This avoids a Render cold-start race where the app is already
// serving traffic but registration receives an immediate 503.
app.use("/api", async (req, res, next) => {
  const isHealthCheck =
    req.path === "/health" || req.path.startsWith("/health");
  if (
    !isHealthCheck &&
    req.path !== "/auth/logout" &&
    mongoose.connection.readyState !== 1 &&
    !isLocalDataFallbackActive()
  ) {
    const isReady = await waitForMongoConnection();
    if (isReady) {
      return next();
    }

    return res.status(503).json({
      message:
        "Database is still starting up. Please try again in a few seconds.",
    });
  }
  return next();
});

app.get("/api/health", (req, res) => {
  if (process.env.NODE_ENV === "production")
    return res.json({
      ok: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString(),
    });
  const mongoConnected = mongoose.connection.readyState === 1;
  const localFallbackActive = isLocalDataFallbackActive();

  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    database: mongoConnected
      ? "mongodb"
      : localFallbackActive
        ? "local-json-fallback"
        : "unavailable",
    mongoConnected,
    localFallbackActive,
    mongoReadyState: mongoose.connection.readyState,
    mongoUriConfigured: Boolean(process.env.MONGO_URI),
    retryMongo: process.env.RETRY_MONGO !== "false",
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", workspace);
app.use("/api/diet", dietRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/onboarding", onboardingRoutes);
app.use("/api/workout", workoutRoutes);
app.use("/api/todos", todoRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/wallpaper", wallpaperRoutes);

app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);

const connectWithRetry = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.warn(
      isLocalDataFallbackActive()
        ? "MongoDB connection failed. Using local JSON database fallback."
        : "MongoDB connection failed. Database-backed routes are unavailable until it connects.",
    );

    if (process.env.RETRY_MONGO !== "false") {
      setTimeout(connectWithRetry, MONGO_RETRY_MS);
    }
  }
};

const start = async () => {
  const port = Number(process.env.PORT) || 5000;
  const server = app.listen(port, process.env.BIND_HOST || "0.0.0.0", () => {
    console.log(`GymForge server running on port ${port}`);
  });

  server.on("error", (error) => {
    if (error?.code === "EADDRINUSE") {
      console.error(
        `Port ${port} is already in use. Stop the existing server or set a different PORT.`,
      );
      process.exit(1);
    }

    throw error;
  });

  const stop = () => {
    if (draining) return;
    draining = true;
    const deadline = setTimeout(() => process.exit(1), 30000);
    deadline.unref();
    server.close(async () => {
      closeShared();
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  await connectWithRetry();
};

if (process.env.NODE_ENV !== "test")
  start().catch((error) => {
    console.error("Server start failed");
    process.exit(1);
  });
