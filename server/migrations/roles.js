import mongoose from "mongoose";
import { Gym, AuditLog } from "../models/gym.js";
import { check, str } from "../validators/input.js";
import { tx } from "../services/ledger.js";
export async function migrate(mapping = {}, apply = false) {
  const users = mongoose.connection.collection("users");
  const report = { customers: 0, owners: [], unmapped: [] };
  for await (const row of users.find(
    { role: { $in: ["user", "admin"] } },
    { projection: { email: 1, role: 1 } },
  )) {
    const owner = row.role === "admin",
      entry = mapping[String(row._id)];
    if (owner) {
      if (!entry || entry.verified !== true || entry.email !== row.email) {
        report.unmapped.push(String(row._id));
        continue;
      }
      str(entry.gymName);
      report.owners.push(String(row._id));
    } else report.customers++;
    if (!apply) continue;
    await tx(async (session) => {
      const role = owner ? "owner" : "customer";
      const gym = owner
        ? await Gym.findOneAndUpdate(
            { ownerId: row._id },
            { $setOnInsert: { name: entry.gymName } },
            { session, upsert: true, new: true },
          )
        : null;
      const result = await users.updateOne(
        { _id: row._id, role: row.role },
        {
          $set: {
            role,
            ...(gym ? { gymId: gym._id } : {}),
            updatedAt: new Date(),
            refreshToken: null,
            sessionId: null,
          },
        },
        { session },
      );
      check(result.modifiedCount, "Retry migration");
      await users.updateOne(
        { _id: row._id, accountStatus: { $exists: false } },
        { $set: { accountStatus: "active" } },
        { session },
      );
      await new AuditLog({
        actorId: row._id,
        recordId: row._id,
        gymId: gym?._id,
        action: "role.migration",
        details: { from: row.role, to: role, actor: "migration" },
      }).save({ session });
    });
  }
  return report;
}
