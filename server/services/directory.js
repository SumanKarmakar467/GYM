import User from "../models/User.js";
import { TrainerAssignment, AuditLog } from "../models/gym.js";
import { choice, num, optional } from "../validators/input.js";
export async function directory({ user, query }) {
  const { gymId } = user;
  const page = num(Number(query.page || 1), 1, 100000),
    limit = num(Number(query.limit || 25), 1, 100);
  const role =
    user.role === "trainer" ? "customer" : choice(query.role || "customer", ["trainer", "customer"]);
  const filter = { gymId, role, isDemo: { $ne: true } };
  if (user.role === "trainer") {
    filter._id = {
      $in: await TrainerAssignment.distinct("customerId", { gymId, trainerId: user._id, status: "active" }),
    };
    filter.accountStatus = "active";
  } else if (query.status)
    filter.accountStatus = choice(query.status, ["active", "inactive", "invited", "suspended"]);
  const search = optional(query.search, 80);
  if (search) filter.name = { $regex: search.replace(/[^a-zA-Z0-9 ]/g, "\\$&"), $options: "i" };
  const sort = choice(query.sort || "name", ["name", "joinedAt", "createdAt"]);
  const direction = choice(query.order || "asc", ["asc", "desc"]) === "asc" ? 1 : -1;
  const [items, total] = await Promise.all([
    User.find(filter)
      .select(user.role === "trainer" ? "name shareFitness" : "name email role joinedAt accountStatus")
      .sort({ [sort]: direction, _id: direction })
      .maxTimeMS(2500)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter).maxTimeMS(2500),
  ]);
  return { items, total, page, limit, hasMore: page * limit < total };
}
export async function auditHistory({ user, query }) {
  const page = num(Number(query.page || 1), 1, 100000);
  return AuditLog.find({ gymId: user.gymId })
    .sort({ _id: -1 })
    .skip((page - 1) * 50)
    .limit(50)
    .lean();
}
