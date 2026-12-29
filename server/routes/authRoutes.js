import { forgot, reset } from "../controllers/recovery.js";
import { nonce } from "../services/session.js";
import express from "express";
import { authLimit } from "../services/shared.js";
import { otp } from "../controllers/authController.js";
import {
  setup,
  changePassword,
  deleteMe,
  demoLogin,
  firebaseAuth,
  googleAuthUnavailable,
  googleCallback,
  login,
  logout,
  me,
  refresh,
  register,
} from "../controllers/authController.js";
import passport, { ensureGoogleStrategy } from "../config/passport.js";
import protect from "../middleware/protect.js";

const router = express.Router();
router.use(authLimit);
router.get("/otp/status", otp);
for (const path of ["verify", "resend", "cancel"])
  router.post("/otp/" + path, otp);
const getFrontendUrl = () =>
  String(process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((value) => value.trim())
    .find(Boolean) || "http://localhost:5173";

router.post("/forgot-password", forgot);
router.post("/reset-password", reset);
router.post("/register", register);
router.post("/login", login);
router.post("/demo", demoLogin);
router.post("/setup", setup);
router.post("/admin-login", login);
router.post("/firebase", firebaseAuth);
router.post("/logout", logout);
router.post("/refresh", refresh);
router.get("/me", protect, me);
router.patch("/password", protect, changePassword);
router.delete("/me", protect, deleteMe);

router.get("/google", (req, res, next) => {
  if (!ensureGoogleStrategy()) {
    return googleAuthUnavailable(req, res);
  }

  const state =
    (["trainer", "owner", "customer"].includes(req.query.role)
      ? req.query.role
      : "customer") +
    "." +
    nonce();
  res.cookie("oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600000,
  });
  return passport.authenticate("google", {
    state,
    scope: ["profile", "email"],
    session: false,
  })(req, res, next);
});

router.get(
  "/google/callback",
  (req, res, next) => {
    if (!ensureGoogleStrategy()) {
      return googleAuthUnavailable(req, res);
    }

    if (!req.cookies.oauth_state || req.cookies.oauth_state !== req.query.state)
      return res.sendStatus(403);
    req.body = { requestedRole: req.query.state.split(".")[0] };
    res.clearCookie("oauth_state");
    return passport.authenticate("google", {
      session: false,
      failureRedirect: `${getFrontendUrl()}/login?error=google_auth`,
    })(req, res, next);
  },
  googleCallback,
);

export default router;
