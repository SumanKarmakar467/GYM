import bcrypt from "bcrypt";
import "dotenv/config";
import fs from "node:fs";
import mongoose from "mongoose";
import connect from "../config/db.js";
import User from "../models/User.js";
import { Gym } from "../models/gym.js";
import { migrate } from "../migrations/roles.js";
import { check, str } from "../validators/input.js";
import { invitation } from "../services/owner.js";
import { tx, audit } from "../services/ledger.js";
const apply = process.argv.includes("--apply");
mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);
try {
  await connect();
  if (process.argv[2] === "staff") {
    check(
      process.env.MONGO_URI &&
        process.env.GYM_OWNER_EMAIL &&
        process.env.GYM_TRAINER_EMAIL,
      "Set both approved staff emails and database",
    );
    check(
      !apply || process.env.BACKUP_CONFIRMED === "true",
      "Confirm backup first",
    );
    const emails = ["OWNER", "TRAINER"].map((k) =>
      process.env["GYM_" + k + "_EMAIL"].trim().toLowerCase(),
    );
    check(
      emails[0] !== emails[1] &&
        emails.every((e) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@]+$/.test(e)),
      "Invalid staff emails",
    );
    await tx(async (session) => {
      let owner, gym;
      for (const [index, role] of ["owner", "trainer"].entries()) {
        const email = emails[index];
        let u = await User.findOne({ email }).session(session);
        check(
          !u || (u.role === role && u.accountStatus === "active"),
          "Existing role or status conflict. Review manually.",
        );
        if (index === 0) {
          owner = u || new User({ role, email, name: "Owner" });
          gym = u
            ? await Gym.findOne({ _id: u.gymId, ownerId: u._id }).session(
                session,
              )
            : new Gym({
                ownerId: owner._id,
                name: process.env.GYM_NAME || "GymForge",
              });
          check(
            gym &&
              (!process.env.STAFF_GYM_ID ||
                gym.id === process.env.STAFF_GYM_ID),
            "Gym ownership conflict",
          );
          if (!u && apply) await gym.save({ session });
        }
        if (u) {
          check(String(u.gymId) === gym.id, "Gym mismatch");
          console.log(role, "already active, unchanged");
          continue;
        }
        if (!apply) {
          console.log(role, "would create");
          continue;
        }
        const secret = process.env[role.toUpperCase() + "_BOOTSTRAP_PASSWORD"];
        check(
          secret?.length >= 12 && Buffer.byteLength(secret) <= 72,
          "Missing or invalid private password",
        );
        u = index ? new User({ role, email, name: "Trainer" }) : owner;
        u.gymId = gym._id;
        u.passwordHash = await bcrypt.hash(secret, 12);
        u.joinedAt = new Date();
        await u.save({ session });
        await audit(owner, "role.bootstrap", u._id, session, { role });
      }
    });
  } else if (process.argv[2] === "owner") {
    const email = str(process.env.OWNER_BOOTSTRAP_EMAIL).toLowerCase();
    check(/^\S+@\S+\.\S+$/.test(email), "Invalid owner email");
    const url = await tx(async (session) => {
      let owner = await User.findOne({ email })
        .select("+passwordHash")
        .session(session);
      check(
        !owner || owner.role === "owner",
        "Existing non-owner. Use reviewed migration.",
      );
      if (
        owner &&
        owner.accountStatus !== "invited" &&
        (owner.accountStatus !== "active" ||
          owner.passwordHash ||
          owner.googleId ||
          owner.firebaseUid)
      )
        return "Owner already exists";
      const { setupUrl, credentials } = invitation();
      if (!owner) {
        owner = new User({ name: "Owner", email, role: "owner" });
        const gym = await new Gym({
          name: process.env.GYM_NAME || "GymForge",
          ownerId: owner._id,
        }).save({
          session,
        });
        owner.gymId = gym._id;
        await audit(owner, "role.bootstrap", owner._id, session);
      }
      Object.assign(owner, credentials);
      await owner.save({ session });
      return setupUrl;
    });
    console.log(url);
  } else {
    check(
      !apply || process.env.BACKUP_CONFIRMED === "true",
      "Confirm a tested backup first",
    );
    const mapping = process.env.OWNER_MAP_FILE
      ? JSON.parse(fs.readFileSync(process.env.OWNER_MAP_FILE, "utf8"))
      : {};
    console.log(apply ? "Executed" : "Dry run", await migrate(mapping, apply));
  }
} catch (e) {
  console.error(
    e.expose
      ? e.message
      : "Management command failed. Check configuration and database access.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
