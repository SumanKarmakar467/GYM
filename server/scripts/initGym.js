import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import connect from "../config/db.js";
import User from "../models/User.js";
import { Gym } from "../models/gym.js";
import { check, localDate, str } from "../validators/input.js";
import { audit, tx } from "../services/ledger.js";

mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);
const env = process.env;
const apply = process.argv.includes("--apply");
const roles = ["owner", "trainer"];

async function inspect(session) {
  const staff = [];
  for (const role of roles) {
    const email = env["GYM_" + role.toUpperCase() + "_EMAIL"]
      ?.trim()
      .toLowerCase();
    check(
      email &&
        /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) &&
        email !== staff[0]?.email,
      "Set two distinct approved staff emails.",
    );
    const matches = await User.collection
      .find(
        { email },
        {
          session,
          collation: { locale: "en", strength: 2 },
          projection: {
            email: 1,
            role: 1,
            accountStatus: 1,
            gymId: 1,
            isDemo: 1,
          },
        },
      )
      .limit(2)
      .toArray();
    const u = matches[0];
    if (role === "owner" && env.VERIFIED_OWNER_ID) {
      check(
        u && String(u._id) === env.VERIFIED_OWNER_ID,
        "Verified owner ID does not match the configured account.",
      );
    }
    const promote =
      role === "owner" &&
      u?.role === "customer" &&
      u.gymId == null &&
      !!env.VERIFIED_OWNER_ID;
    if (role === "owner" && u?.role === "customer" && !promote) {
      check(
        false,
        "Configured owner is a customer. Verify identity independently and supply VERIFIED_OWNER_ID for that exact account.",
      );
    }
    check(
      matches.length < 2 &&
        (!u ||
          (u.email === email &&
            (u.role === role || promote) &&
            u.accountStatus === "active" &&
            !u.isDemo)),
      role + " identity, role or status conflict. Review manually.",
    );
    staff.push({ role, email, u, promote });
  }
  const gyms = await Gym.find({})
    .select("ownerId")
    .limit(2)
    .session(session)
    .lean();
  const gym = gyms[0];
  check(
    !gym || !staff[0].promote,
    "Owner conversion is only for an empty gym collection.",
  );
  check(
    !gym ||
      (gyms.length === 1 &&
        staff[0].u &&
        String(gym.ownerId) === String(staff[0].u._id)),
    "Existing gym ownership differs or multiple gyms exist. Review manually.",
  );
  check(
    !env.STAFF_GYM_ID || env.STAFF_GYM_ID === String(gym?._id),
    "STAFF_GYM_ID conflicts with the database.",
  );
  for (const { role, u } of staff) {
    check(
      u?.gymId == null || (gym && String(u.gymId) === String(gym._id)),
      role + " has an existing or dangling gym link. Review manually.",
    );
  }
  return { staff, gym };
}

try {
  check(
    process.argv.slice(2).every((arg) => arg === "--apply"),
    "Use no flags for preview or --apply to write.",
  );
  check(
    env.MONGO_DB_NAME === "gymforge",
    "Set MONGO_DB_NAME=gymforge explicitly.",
  );
  check(
    !apply || env.BACKUP_CONFIRMED === "true",
    "Confirm a tested backup before applying.",
  );
  await connect();
  check(mongoose.connection.name === "gymforge", "Unexpected database.");
  const preview = await tx(inspect);
  const name = str(env.GYM_NAME || "GymForge");
  localDate(env.GYM_TIMEZONE || "Asia/Kolkata");
  const hashes = {};
  console.log("Gym:", preview.gym ? "reuse" : "create");
  for (const { role, u, promote } of preview.staff) {
    console.log(
      role,
      promote
        ? "convert verified customer to owner and revoke sessions"
        : u
          ? u.gymId
            ? "unchanged"
            : "link existing"
          : "create and link",
    );
    if (!u) {
      const secret = env[role.toUpperCase() + "_BOOTSTRAP_PASSWORD"];
      check(
        secret?.length >= 12 && Buffer.byteLength(secret) <= 72,
        "Missing or invalid " + role + " bootstrap password.",
      );
      if (apply) hashes[role] = await bcrypt.hash(secret, 12);
    }
  }
  if (!apply) {
    console.log("Dry run. No writes.");
    if (preview.gym) console.log("STAFF_GYM_ID=" + preview.gym._id);
  } else {
    const id = await tx(async (session) => {
      const { staff, gym } = await inspect(session);
      for (const [i, entry] of staff.entries()) {
        check(
          String(entry.u?._id) === String(preview.staff[i].u?._id),
          "Staff changed. Repeat preview.",
        );
      }
      const ownerId = staff[0].u?._id || new mongoose.Types.ObjectId();
      const target = gym || new Gym({ ownerId, name });
      if (!gym) {
        // The unique _id serializes competing first-gym initializations, even with different emails.
        await mongoose.connection
          .collection("gym_bootstraps")
          .insertOne({ _id: "first-gym", gymId: target._id }, { session });
        await target.save({ session });
      }
      const actor = { _id: ownerId, gymId: target._id };
      for (const { role, email, u, promote } of staff) {
        if (u?.gymId) continue;
        let userId = u?._id;
        if (u) {
          const result = await User.updateOne(
            {
              _id: userId,
              role: u.role,
              email,
              accountStatus: "active",
              isDemo: { $ne: true },
              gymId: null,
            },
            promote
              ? {
                  $set: { gymId: target._id, role: "owner" },
                  $unset: {
                    sessionId: 1,
                    sessionRole: 1,
                    sessionUntil: 1,
                    refreshToken: 1,
                    pendingLogin: 1,
                    resetHash: 1,
                    resetExpires: 1,
                    setupHash: 1,
                    setupExpires: 1,
                  },
                }
              : { $set: { gymId: target._id } },
            { session, runValidators: true },
          );
          check(result.modifiedCount === 1, "Staff changed. Repeat preview.");
        } else {
          const user = new User({
            ...(role === "owner" ? { _id: ownerId } : {}),
            role,
            email,
            name: role === "owner" ? "Owner" : "Trainer",
            gymId: target._id,
            passwordHash: hashes[role],
            joinedAt: new Date(),
          });
          await user.save({ session });
          userId = user._id;
        }
        await audit(
          actor,
          "role.bootstrap",
          userId,
          session,
          promote ? { role, from: "customer" } : { role },
        );
      }
      return target._id;
    });
    console.log("STAFF_GYM_ID=" + id);
  }
} catch (e) {
  console.error(
    e.expose
      ? e.message
      : e.code === 11000
        ? "Duplicate or concurrent initialization. Recheck with a dry run."
        : "Initialization failed. Check database access and settings, then repeat the dry run.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
