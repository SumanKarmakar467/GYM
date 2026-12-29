import {timed} from "./telemetry.js";
import {redis} from "./shared.js";
import User from "../models/User.js";
import {
  Gym,
  TrainerProfile,
  TrainerAssignment,
  MembershipPlan,
  Membership,
  Invoice,
  Payment,
  Attendance,
} from "../models/gym.js";
import { digest, nonce } from "./session.js";
import { tx, audit, notify, term, balances, net } from "./ledger.js";
import { check, id, num, str, optional, choice, date, add, localDate } from "../validators/input.js";
export function invitation() {
  const token = nonce();
  return {
    credentials: {
      setupHash: digest(token),
      setupExpires: new Date(Date.now() + 86400000),
      accountStatus: "invited",
    },
    setupUrl:
      (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/$/, "") +
      "/setup#" +
      token,
  };
}
export function invite({ user, body: b }) {
  const { gymId } = user,
    role = choice(b.role, ["customer", "trainer"]),
    email = str(b.email, 254).toLowerCase();
  check(/^\S+@\S+\.\S+$/.test(email), "Invalid email");
  return tx(async (session) => {
    const { credentials, setupUrl } = invitation();
    let person = await User.findOne({ email }).session(session);
    if (person) {
      check(
        person.accountStatus === "invited" && person.role === role && String(person.gymId) === String(gymId),
        "Account already registered",
        409,
      );
      Object.assign(person, credentials);
    } else person = new User({ gymId, role, email, name: str(b.name, 90), ...credentials });
    await person.save({ session });
    await audit(user, "role.invited", person._id, session, { role });
    return { setupUrl };
  });
}
export function editAccount({ user, params, body: b }) {
  return tx(async (session) => {
    const { gymId } = user;
    const person = await User.findOne({
      _id: id(params.id),
      gymId,
      role: { $in: ["trainer", "customer"] },
    }).session(session);
    check(person, "Account unavailable", 404);
    if (b.name !== undefined) person.name = str(b.name, 90);
    if (b.accountStatus !== undefined) {
      check(person.accountStatus !== "invited", "Invitation pending", 409);
      person.accountStatus = choice(b.accountStatus, ["inactive", "active"]);
      person.pendingLogin=undefined;
      person.sessionId = null;
      person.refreshToken = null;
      if (person.role === "trainer")
        await TrainerProfile.updateOne(
          { gymId, userId: person._id },
          { accountStatus: person.accountStatus },
          { session },
        );
      if (person.accountStatus === "inactive") {
        await TrainerAssignment.updateMany(
          { gymId, status: "active", [person.role + "Id"]: person._id },
          { status: "ended", endedAt: new Date() },
          { session },
        );
        await Attendance.updateMany(
          { gymId, customerId: person._id, checkOutAt: null },
          { checkOutAt: new Date() },
          { session },
        );
      }
      await audit(user, "account." + person.accountStatus, person._id, session);
    }
    await person.save({ session });
    return { ok: true };
  });
}
export function assign({ user, body: b }) {
  const { gymId, _id: assignedBy } = user,
    customerId = id(b.customerId),
    trainerId = id(b.trainerId);
  return tx(async (session) => {
    for (const [role, _id] of [
      ["customer", customerId],
      ["trainer", trainerId],
    ]) {
      check(
        await User.findOneAndUpdate(
          { _id, gymId, role, accountStatus: "active" },
          { $inc: { assignmentRevision: 1 } },
          { session },
        ),
        "Account unavailable",
        404,
      );
    }
    const scope = { gymId, customerId, status: "active" };
    const old = await TrainerAssignment.findOne(scope).session(session);
    if (old && String(old.trainerId) === trainerId) return old;
    await TrainerAssignment.updateOne(scope, { status: "ended", endedAt: new Date() }, { session });
    const link = await new TrainerAssignment({ ...scope, assignedBy, trainerId }).save({ session });
    await audit(user, "trainer.assigned", link._id, session);
    await notify(customerId, "trainer:" + link.id, "Your trainer assignment changed.", session);
    return link;
  });
}
export async function attendance({ user, body: b }) {
  const { gymId, _id: recordedBy } = user,
    customerId = id(b.customerId);
  const scope = { gymId, customerId, checkOutAt: null };
  if (b.out === true) {
    const row = await Attendance.findOneAndUpdate(scope, { checkOutAt: new Date() }, { new: true });
    check(row, "No open visit", 409);
    return row;
  }
  check(
    await User.exists({ _id: customerId, gymId, accountStatus: "active", role: "customer" }),
    "Customer unavailable",
    404,
  );
  return Attendance.create({ ...scope, checkInAt: new Date(), recordedBy, source: "owner" });
}
const planKey = gymId => "gf:"+process.env.NODE_ENV+":v4:owner:definitions:"+gymId;
async function definitions(scope){
  const load=()=>timed("mongo.planDefinitions",()=>MembershipPlan.find(scope).lean());
  if(!process.env.REDIS_URL)return load();
  const key=planKey(scope.gymId);
  let cache, version;
  try {
    cache=await redis();
    version=await cache.get(key+":revision") || "0";
    const hit=await timed("redis.planDefinitions",()=>cache.get(key+":"+version));
    if(hit && hit.length<131072){
      const plans=JSON.parse(hit);
      if(Array.isArray(plans) && plans.every(p=>String(p.gymId)===String(scope.gymId)))return plans;
    }
  } catch {return load()}
  const plans=await load();
  const raw=JSON.stringify(plans);
  if(raw.length<131072) await cache.set(key+":"+version,raw,"EX",60+Math.floor(Math.random()*20)).catch(()=>{});
  return plans;
}
export async function createPlan({ user, body: b }) {
  const durationUnit = choice(b.durationUnit, ["days", "months"]);
  const plan=await MembershipPlan.create({
    gymId: user.gymId,
    name: str(b.name),
    pricePaise: num(b.pricePaise, 1, 1e12),
    durationUnit,
    duration: num(b.duration, 1, durationUnit === "months" ? 120 : 3650),
    description: optional(b.description),
    benefits: optional(b.benefits).split(",").filter(Boolean),
  });
  if(process.env.REDIS_URL)await redis().then(db=>db.incr(planKey(user.gymId)+":revision")).catch(()=>{});
  return plan;
}
export function settings({ gym, body: b }) {
  const timezone = str(b.timezone);
  try {
    localDate(timezone);
  } catch {
    check(false, "Invalid time zone");
  }
  return Gym.findByIdAndUpdate(
    gym._id,
    { $set: { name: str(b.name), address: optional(b.address), contact: optional(b.contact), timezone } },
    { new: true },
  );
}
export async function business({ user, gym, today, query }) {
  const { gymId } = user,
    scope = { gymId },
    month = query.month || today.slice(0, 7);
  check(typeof month === "string");
  date(month + "-01");
  const day = (d) => localDate(gym.timezone, d);
  const [people, assignments, plans, terms, bills, payments, attendance, monthly] = await Promise.all([
    User.find({ gymId, role: { $in: ["customer", "trainer"] }, isDemo: { $ne: true } })
      .select("name email role accountStatus joinedAt +mobile")
      .sort({ name: 1 })
      .lean(),
    TrainerAssignment.find({ ...scope, status: "active" }).lean(),
    definitions(scope),
    Membership.find(scope).sort({ startDate: -1 }).lean(),
    Invoice.find(scope).sort({ dueDate: 1 }).lean(),
    Payment.find(scope).select("-idempotencyKey").sort({ paidAt: -1, _id: 1 }).lean(),
    Attendance.find(scope).sort({ checkInAt: -1 }).lean(),
    Payment.aggregate([
      { $match: scope },
      {
        $group: {
          _id: { $dateToString: { date: "$paidAt", timezone: gym.timezone, format: "%Y-%m" } },
          amount: {
            $sum: {
              $cond: [{ $eq: ["$status", "reversal"] }, { $multiply: ["$amountPaise", -1] }, "$amountPaise"],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  for(const person of people){if(person.mobile)person.masked="******"+person.mobile.slice(-4);delete person.mobile}
  const customers = people.filter((p) => p.role === "customer"),
    trainers = people.filter((p) => p.role === "trainer");
  const memberships = terms.map((m) => term(m, today)),
    invoices = balances(bills, payments, today);
  const allocated = new Set(assignments.map((a) => String(a.customerId)));
  const active = customers.filter((c) => c.accountStatus === "active");
  const metrics = {
    registered: customers.filter((c) => c.joinedAt).length,
    active: active.length,
    memberships: memberships.filter((m) => m.status === "active").length,
    joinings: customers.filter((c) => c.joinedAt && day(c.joinedAt).startsWith(month)).length,
    trainers: trainers.filter((t) => t.accountStatus === "active").length,
    unassigned: active.filter((c) => !allocated.has(String(c._id))).length,
    expiring: memberships.filter((m) => m.status === "active" && m.endDate <= add(today, 7)).length,
    overdue: new Set(invoices.filter((i) => i.status === "overdue").map((i) => String(i.customerId))).size,
    collections: monthly.find((m) => m._id === month)?.amount || 0,
    outstanding: invoices.reduce((n, i) => n + i.outstanding, 0),
    visits: attendance.filter((a) => day(a.checkInAt) === today).length,
  };
  return {
    gym,
    today,
    month,
    metrics,
    monthly,
    customers,
    trainers,
    assignments,
    plans,
    memberships,
    invoices,
    payments,
    attendance,
    generatedAt: new Date(),
  };
}
