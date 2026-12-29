import User from "../models/User.js";
import OnboardingProfile from "../models/OnboardingProfile.js";
import {
  StepLog,
  WeightLog,
  TrainerAssignment,
  TrainerProfile,
  Membership,
  Invoice,
  Payment,
  Notification,
} from "../models/gym.js";
import { fitness } from "./coaching.js";
import { balances, term, tx } from "./ledger.js";
import { check, num, optional, date, add } from "../validators/input.js";
export async function overview({ user, gym, today, query }) {
  const customerId = user._id,
    gymId = user.gymId || null,
    scope = { customerId, gymId };
  const [data, link, terms, invoices, payments] = await Promise.all([
    fitness(user, gymId, null, query?.view==='summary'),
    TrainerAssignment.findOne({ ...scope, status: "active" }),
    Membership.find(scope).sort({ startDate: -1 }).lean(),
    Invoice.find(scope).lean(),
    Payment.find(scope)
      .select("-idempotencyKey -recordedBy -transactionReference")
      .sort({ paidAt: -1 })
      .lean(),
  ]);
  const trainer =
    link &&
    (await User.findOne({ _id: link.trainerId, gymId, accountStatus: "active", role: "trainer" })
      .select("name")
      .lean());
  if (trainer) trainer.profile = await TrainerProfile.findOne({ userId: trainer._id, gymId }).lean();
  const memberships = terms.map((m) => term(m, today)),
    bills = balances(invoices, payments, today);
  const alerts = [];
  for (const m of memberships) {
    const state =
      m.status === "expired"
        ? "expired"
        : m.status === "active" && m.endDate <= add(today, 7)
          ? "expiring"
          : null;
    if (state) alerts.push([state + m._id, m.planName + " " + state + " on " + m.endDate]);
  }
  for (const i of bills)
    if (i.outstanding && i.dueDate <= today) alerts.push(["due" + i._id, "Fee due " + i.dueDate]);
  if (alerts.length)
    await Notification.bulkWrite(
      alerts.map(([event, message]) => ({
        updateOne: {
          filter: { customerId, event },
          update: { $setOnInsert: { message, createdAt: new Date() } },
          upsert: true,
          timestamps: false,
        },
      })),
    );
  return {
    ...data,
    today,
    trainer,
    memberships,
    invoices: bills,
    payments,
    shareFitness: user.shareFitness,
    dailyGoal: user.dailyGoal,
    gym: gym && { name: gym.name, currency: gym.currency, timezone: gym.timezone },
    notifications: await Notification.find({ customerId }).sort({ _id: -1 }).lean(),
  };
}
export function saveSteps({ body: b, user, today }) {
  const customerId = user._id,
    day = date(b.date),
    steps = num(b.steps, 0, 250000),
    dailyGoal = num(b.dailyGoal, 1, 250000);
  check(day <= today, "Cannot log future steps");
  return tx(async (session) => {
    await User.updateOne({ _id: customerId }, { $set: { dailyGoal } }, { session });
    return StepLog.findOneAndUpdate(
      { customerId, date: day },
      {
        $set: {
          steps,
          dailyGoal,
          source: "manual",
          distanceKm: Math.round(steps * 0.075) / 100,
          estimatedCalories: Math.round(steps * 0.04),
          lastSyncedAt: new Date(),
        },
      },
      { upsert: true, new: true, session },
    );
  });
}
export function saveWeight({ user, body: b }) {
  return WeightLog.create({
    customerId: user._id,
    recordedBy: user._id,
    weightKg: num(b.weightKg, 20, 500, false),
    notes: optional(b.notes),
  });
}
export function preferences({ user, body: b }) {
  check(typeof b.shareFitness === "boolean");
  return tx(async (session) => {
    await User.updateOne({ _id: user._id }, { $set: { shareFitness: b.shareFitness } }, { session });
    return OnboardingProfile.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          targetWeightKg: b.targetWeightKg == null ? null : num(b.targetWeightKg, 20, 500, false),
          fitnessObjective: optional(b.fitnessObjective, 40),
          targetPhysiqueDescription: optional(b.targetPhysiqueDescription),
          experienceLevel: optional(b.experienceLevel),
          preferences: optional(b.preferences),
        },
      },
      { session, runValidators: true, new: true },
    );
  });
}
