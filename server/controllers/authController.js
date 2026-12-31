import {startLogin,issue,otpHandler} from "../services/emailLogin.js";
import {getAccessTokenFromRequest,verifyAccessToken} from "../services/tokenService.js";
import { active, digest, nonce } from "../services/session.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import OnboardingProfile from "../models/OnboardingProfile.js";
import { editAccount } from "../services/owner.js";
import TodoItem from "../models/TodoItem.js";
import User from "../models/User.js";

import WorkoutPlan from "../models/WorkoutPlan.js";
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  verifyRefreshToken,
} from "../services/tokenService.js";
import { recordActivity } from "../services/activityService.js";
import { verifyFirebaseIdToken } from "../services/firebaseAuth.js";
import { isLocalDataFallbackActive } from "../utils/localModel.js";

const normalizeEmail = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();
const getFrontendUrl = () =>
  String(process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((value) => value.trim())
    .find(Boolean) || "http://localhost:5173";

const isDemoLoginEnabled = () => isLocalDataFallbackActive() && process.env.ENABLE_DEMO_LOGIN === "true";
const buildDemoPlan = (userId) => ({
  userId,
  planName: "Demo Muscle Builder",
  goal: "Build Muscle",
  level: "Intermediate",
  daysPerWeek: "",
  durationLabel: "1 month",
  equipment: "Full Gym",
  environment: "gym",
  durationWeeks: 4,
  generatedAt: new Date(),
  weeks: Array.from({ length: 4 }).map((_, weekIndex) => ({
    weekNumber: weekIndex + 1,
    theme: weekIndex === 0 ? "Foundation" : "Progressive Overload",
    days: [
      {
        dayName: "Monday",
        focus: "Push Strength",
        isRestDay: false,
        warmup: "5 min incline walk + shoulder mobility",
        exercises: [
          { name: "Barbell Bench Press", sets: 4, reps: "6-8", rest: "90s", notes: "Control the eccentric." },
          { name: "Dumbbell Shoulder Press", sets: 3, reps: "8-10", rest: "75s", notes: "Keep ribs down." },
          { name: "Incline Cable Fly", sets: 3, reps: "12-15", rest: "60s", notes: "Squeeze at the top." },
        ],
        cooldown: "Chest and triceps stretch",
      },
      {
        dayName: "Tuesday",
        focus: "Pull Hypertrophy",
        isRestDay: false,
        warmup: "Band pull-aparts + light rows",
        exercises: [
          { name: "Lat Pulldown", sets: 4, reps: "8-12", rest: "75s", notes: "Drive elbows down." },
          { name: "Cable Row", sets: 3, reps: "10-12", rest: "75s", notes: "Pause on each rep." },
          { name: "Incline Curl", sets: 3, reps: "10-12", rest: "60s", notes: "Slow negative." },
        ],
        cooldown: "Lat and biceps stretch",
      },
      {
        dayName: "Wednesday",
        focus: "Lower Body",
        isRestDay: false,
        warmup: "Bike + hip mobility",
        exercises: [
          { name: "Bodyweight Squat", sets: 4, reps: "12-15", rest: "60s", notes: "Full depth." },
          { name: "Bulgarian Split Squat", sets: 3, reps: "8-10 each", rest: "75s", notes: "Stay balanced." },
          { name: "Barbell Calf Raise", sets: 4, reps: "12-15", rest: "45s", notes: "Pause at peak." },
        ],
        cooldown: "Quad and hamstring stretch",
      },
      {
        dayName: "Thursday",
        focus: "Recovery",
        isRestDay: true,
        warmup: "Easy walk",
        exercises: [],
        cooldown: "10 min mobility flow",
      },
      {
        dayName: "Friday",
        focus: "Upper Volume",
        isRestDay: false,
        warmup: "Dynamic upper body mobility",
        exercises: [
          { name: "Dumbbell Press", sets: 3, reps: "10-12", rest: "75s", notes: "Smooth tempo." },
          { name: "Pull-up", sets: 4, reps: "AMRAP", rest: "90s", notes: "Use assistance if needed." },
          { name: "Cable Lateral Raise", sets: 3, reps: "12-15", rest: "45s", notes: "Lead with elbows." },
        ],
        cooldown: "Shoulder mobility",
      },
      {
        dayName: "Saturday",
        focus: "Conditioning",
        isRestDay: false,
        warmup: "5 min easy cardio",
        exercises: [
          { name: "Push-up", sets: 4, reps: "12-20", rest: "45s", notes: "Keep a straight line." },
          { name: "Barbell Lunge", sets: 3, reps: "10 each", rest: "60s", notes: "Soft landing." },
          { name: "Core / Finisher", sets: 3, reps: "45s", rest: "45s", notes: "Stay braced." },
        ],
        cooldown: "Full-body stretch",
      },
      {
        dayName: "Sunday",
        focus: "Rest & Mobility",
        isRestDay: true,
        warmup: "Breathing reset",
        exercises: [],
        cooldown: "Light stretching",
      },
    ],
  })),
});

const formatDateYmd = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const seedDemoTodos = async (userId, plan) => {
  const existing = await TodoItem.countDocuments({ userId });
  if (existing > 0) {
    return;
  }

  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);

  const todos = [];
  plan.weeks.forEach((week, weekIndex) => {
    week.days.forEach((day, dayIndex) => {
      if (day.isRestDay) {
        return;
      }

      const date = new Date(startDate);
      date.setDate(startDate.getDate() + weekIndex * 7 + dayIndex);

      day.exercises.forEach((exercise, exerciseIndex) => {
        todos.push({
          userId,
          date: formatDateYmd(date),
          weekNum: week.weekNumber,
          dayNum: dayIndex + 1,
          exerciseId: `demo-w${week.weekNumber}-d${dayIndex + 1}-e${exerciseIndex + 1}`,
          exerciseName: exercise.name,
          exerciseIndex,
          completed: weekIndex === 0 && dayIndex < 2,
          completedAt: weekIndex === 0 && dayIndex < 2 ? new Date() : null,
        });
      });
    });
  });

  if (todos.length > 0) {
    await TodoItem.insertMany(todos);
  }
};

const ensureDemoAccount = async () => {
  const email = normalizeEmail(process.env.DEMO_EMAIL || "demo@gymforge.app");
  let user = await User.findOne({ email }).select("+refreshToken");

  if (!user) {
    user = await User.create({
      name: "Demo Athlete",
      email,
      role: "customer",
      isDemo: true,
      dietPreference: "non-veg",
      isOnboarded: true,
    });
    user = await User.findById(user._id).select("+refreshToken");
  } else if (!user.isDemo) throw Error("Demo unavailable");
  else if (!user.isOnboarded) {
    user.isOnboarded = true;
    await user.save();
  }

  await OnboardingProfile.findOneAndUpdate(
    { userId: user._id },
    {
      userId: user._id,
      age: 24,
      weightKg: 74,
      heightCm: 176,
      gender: "male",
      goal: "bodybuilder",
      environment: "gym",
      durationWeeks: 4,
      dietPreference: "non-veg",
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  let plan = await WorkoutPlan.findOne({ userId: user._id });
  if (!plan) {
    plan = await WorkoutPlan.create(buildDemoPlan(user._id));
  }

  await seedDemoTodos(user._id, plan);
  return user;
};

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isDemo: user.isDemo,
  avatar: user.avatar,
  dietPreference: user.dietPreference ?? null,
  isOnboarded: Boolean(user.isOnboarded),
  hasPassword: Boolean(user.passwordHash),
  createdAt: user.createdAt,
});

const isDatabaseConnected = () => {
  if (mongoose.connection.readyState === 1) return true;
  return isLocalDataFallbackActive();
};

const databaseUnavailableResponse = (res) =>
  res.status(503).json({
    message:
      "Service temporarily unavailable. The database is still starting up — please try again in a few seconds.",
  });

export const otp=otpHandler(sanitizeUser);
export const setup = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (
      !/^[a-f0-9]{64}$/.test(String(token)) ||
      typeof password !== "string" ||
      password.length < 12 ||
      Buffer.byteLength(password) > 72
    )
      return res.status(400).json({ message: "Use a valid invitation and a password of 12 to 72 bytes." });
    const user = await User.findOneAndUpdate(
      { setupHash: digest(String(token)), accountStatus: "invited", setupExpires: { $gt: new Date() } },
      {
        $set: {
          accountStatus: "active",
          joinedAt: new Date(),
          passwordHash: await bcrypt.hash(password, 12),
        },
        $unset: { setupHash: 1, setupExpires: 1 },
      },
      { new: true },
    );
    if (!user) return res.status(400).json({ message: "Invitation expired or already used." });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};
export const register = async (req, res, next) => {
  try {
    if (!isDatabaseConnected()) {
      return databaseUnavailableResponse(res);
    }

    const name = String(req.body?.name || "").trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const dietPreference = req.body?.dietPreference ?? undefined;
    if (dietPreference !== undefined && !["veg","non-veg"].includes(dietPreference)) {
      return res.status(400).json({message:"Invalid diet preference."});
    }

    if (
      typeof req.body?.password !== "string" ||
      typeof req.body?.email !== "string" ||
      typeof req.body?.name !== "string" ||
      name.length > 100 ||
      email.length > 254 ||
      !name ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      !password ||
      Buffer.byteLength(password) > 72
    ) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const mobile = typeof req.body.mobile==="string"? req.body.mobile.replace(/[\s()-]/g,"").replace(/^(?:\+91)?([6-9]\d{9})$/,"+91$1"):"";
if(!/^\+91[6-9]\d{9}$/.test(mobile))return res.status(400).json({message:"Enter a 10-digit Indian mobile number."});
    const existingUser = await User.findOne({ email }).select("+passwordHash +mobile");
    if (existingUser?.passwordHash) {
      // A previous attempt may have saved the customer before SMTP failed.
      // Reuse that record without replacing any credentials or profile fields.
      if (existingUser.role === "customer" && active(existingUser) &&
          !existingUser.isOnboarded && !existingUser.gymId &&
          existingUser.mobile === mobile &&
          await bcrypt.compare(password, existingUser.passwordHash)) {
        return startLogin(req, res, existingUser).catch(next);
      }
      return res.status(409).json({ message: "Email already registered. Sign in to continue or reset your password." });
    }

    if (existingUser && !existingUser.passwordHash) {
      return res.status(409).json({ message: "This email is registered with Google. Use Google Sign In." });
    }

    if (/@resend\.dev(?:>|$)/i.test(process.env.SMTP_FROM?.trim() || "") &&
        email !== process.env.RESEND_TEST_RECIPIENT?.trim().toLowerCase()) {
      return res.status(503).json({
        message: "New registrations are temporarily unavailable. The gym must enable email verification for new members.",
      });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      mobile,
      role: "customer",
      dietPreference,
      passwordHash,
    });

    if (!active(user)) return res.status(403).json({ message: "Account unavailable" });
    return startLogin(req,res,user).catch(next);
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email)
      return res.status(409).json({ message: "Email already registered. Sign in to continue." });
    return res.status(500).json({ message: "Registration failed." });
  }
};

const dummyHash=bcrypt.hashSync(nonce(),12);
export const login = async (req, res, next) => {
  try {
    if (!isDatabaseConnected()) {
      return databaseUnavailableResponse(res);
    }

    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");

    if (!email || !password || typeof req.body.password!=="string" || typeof req.body.email!=="string") {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+passwordHash +refreshToken");

    const valid=await bcrypt.compare(password,user?.passwordHash||dummyHash);
    if(!valid||!user?.passwordHash||!active(user)||Buffer.byteLength(password)>72||req.body.requestedRole&&req.body.requestedRole!==user.role)return res.status(401).json({message:"Invalid credentials or role."});
    return startLogin(req,res,user).catch(next);
  } catch (error) {
    return res.status(500).json({ message: "Login failed." });
  }
};

export const demoLogin = async (req, res, next) => {
  try {
    if (!isDemoLoginEnabled()) {
      return res.status(404).json({ message: "Demo login is not enabled." });
    }

    if (!isDatabaseConnected()) {
      return databaseUnavailableResponse(res);
    }

    const user = await ensureDemoAccount();
    if (!active(user)) return res.status(403).json({ message: "Account unavailable" });
    return startLogin(req,res,user).catch(next);
  } catch (error) {
    return res.status(500).json({ message: "Demo login failed." });
  }
};

export const me = async (req, res) => {
  return res.json({ user: sanitizeUser(req.user),expiresAt:req.user.sessionUntil });
};

export const firebaseAuth = async (req, res, next) => {
  try {
    const idToken = String(req.body?.idToken || "");
    const payload = await verifyFirebaseIdToken(idToken);

    const firebaseUid = String(payload.user_id || payload.sub || "");
    const email = normalizeEmail(payload.email);
    const name = String(payload.name || email.split("@")[0] || "GymForge User");
    const avatar = String(payload.picture || "");

    if (!firebaseUid || !email) {
      return res.status(400).json({ message: "Invalid Firebase token payload." });
    }

    let user = await User.findOne({
      $or: [{ firebaseUid }, { email }],
    }).select("+refreshToken");

    if(req.body.requestedRole && req.body.requestedRole!==(user?.role||"customer"))return res.status(401).json({message:"Invalid credentials or role."});
    if (!user) {
      user = await User.create({
        name,
        email,
        role: "customer",
        firebaseUid,
        avatar,
      });
      user = await User.findById(user._id).select("+refreshToken");
      await recordActivity(user._id, "register", "Registered with Google.");
    } else {
      let changed = false;
      if (!active(user) || user.email !== email || (user.firebaseUid && user.firebaseUid !== firebaseUid))
        return res.status(403).json({ message: "Identity unavailable" });
      if (!user.firebaseUid) {
        user.firebaseUid = firebaseUid;
        changed = true;
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
        changed = true;
      }
      if (!user.name && name) {
        user.name = name;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    }

    if (!active(user)) return res.status(403).json({ message: "Account unavailable" });
    return startLogin(req,res,user).catch(next);
  } catch {
    return res.status(401).json({ message: "Firebase authentication failed." });
  }
};

export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    let sid;try{sid=verifyAccessToken(getAccessTokenFromRequest(req)).sid}catch{}
    if (refreshToken||sid) {
      await User.updateOne(
        { $or:[...(sid?[{sessionId:sid}]:[]),...(refreshToken?[{refreshToken:digest(refreshToken)}]:[])] },
        { $set: { refreshToken: null, sessionId: null } },
      );
    }

    clearAuthCookies(res);
    return res.json({ message: "Logged out." });
  } catch {
    clearAuthCookies(res);
    return res.status(503).json({ message: "Could not revoke session." });
  }
};

export const refresh = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (!refreshToken) {
      return res.status(401).json({ message: "Missing refresh token." });
    }

    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.id).select("+refreshToken +sessionId +sessionRole +sessionUntil +passwordHash");

    if (req.headers["x-gymforge-user"] && req.headers["x-gymforge-user"] !== decoded.id)
      return res.sendStatus(403);
    if (
      !user ||
      user.sessionRole!==user.role||!(user.sessionUntil>Date.now())||decoded.type !== "refresh" ||
      !decoded.sid ||
      decoded.sid !== user.sessionId ||
      user.refreshToken !== digest(refreshToken)
    ) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "Invalid refresh token." });
    }

    if (!active(user)) return res.status(403).json({ message: "Account unavailable" });
    await issue(res, user, refreshToken);

    return res.json({ user: sanitizeUser(user) });
  } catch {
    clearAuthCookies(res);
    return res.status(401).json({ message: "Refresh token expired." });
  }
};

export const changePassword = async (req, res) => {
  try {
    const oldPassword = String(req.body?.oldPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (!newPassword) {
      return res.status(400).json({ message: "New password is required." });
    }

    if (newPassword.length < 8 || Buffer.byteLength(newPassword) > 72) {
      return res.status(400).json({ message: "New password must be at least 8 characters." });
    }

    const user = await User.findById(req.user._id).select("+passwordHash +resetHash +resetExpires");

    if (!user) {
      return res.status(400).json({ message: "Password change is unavailable for this account." });
    }

    if (!user.passwordHash) {
      user.pendingLogin=undefined;user.sessionId = null;
      user.refreshToken = null;
      user.resetHash = undefined;
      user.resetExpires = undefined;
      user.passwordHash = await bcrypt.hash(newPassword, 12);
      await user.save();
      clearAuthCookies(res);
      return res.json({ message: "Password added successfully." });
    }

    if (!oldPassword) {
      return res.status(400).json({ message: "Old password is required." });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Old password is incorrect." });
    }

    user.pendingLogin=undefined;user.sessionId = null;
    user.refreshToken = null;
    user.resetHash = undefined;
    user.resetExpires = undefined;
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    clearAuthCookies(res);
    return res.json({ message: "Password updated successfully." });
  } catch {
    return res.status(500).json({ message: "Failed to update password." });
  }
};

export const deleteMe = async (req, res) => {
  try {
    const userId = req.user._id;

    if (req.user.role !== "customer") return res.sendStatus(403);
    if (isLocalDataFallbackActive())
      await User.updateOne(
        { _id: userId },
        { $set: { accountStatus: "inactive", sessionId: null, refreshToken: null } },
      );
    else await editAccount({ user: req.user, params: { id: userId }, body: { accountStatus: "inactive" } });

    clearAuthCookies(res);
    return res.json({ message: "Account deactivated." });
  } catch {
    return res.status(500).json({ message: "Failed to delete account." });
  }
};

export const googleAuthUnavailable = (req, res) => {
  return res.status(503).json({ message: "Google OAuth is not configured on this server." });
};

export const googleCallback = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+refreshToken");

    if (!active(user)) return res.status(403).json({ message: "Account unavailable" });
    return startLogin(req,res,user).catch(next);
  } catch {
    const frontendUrl = getFrontendUrl();
    return res.redirect(`${frontendUrl}/login?error=google_callback_failed`);
  }
};
