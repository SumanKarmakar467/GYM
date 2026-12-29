import mongoose from "mongoose";
import User from "../models/User.js";
import WorkoutPlan from "../models/WorkoutPlan.js";
import OnboardingProfile from "../models/OnboardingProfile.js";
import TodoItem from "../models/TodoItem.js";
import {
  TrainerAssignment,
  TrainerProfile,
  WeightLog,
  StepLog,
  WorkoutLog,
  Attendance,
  Notification,
  Gym,
} from "../models/gym.js";
import { tx, notify } from "./ledger.js";
import { check, id, str, num, optional, date, add, localDate } from "../validators/input.js";

export async function currentPlan(user,projection=null) {
  const userId = user._id;
  if (mongoose.connection.readyState !== 1) return WorkoutPlan.findOne({ userId }).sort({ createdAt: -1 });
  const gym = user.gymId && (await Gym.findById(user.gymId));
  const day = localDate(gym?.timezone);
  return (
    (await WorkoutPlan.findOne({
      userId,
      source: "trainer",
      gymId: user.gymId,
      status: "active",
      effectiveFrom: { $lte: day },
      endDate: { $gt: day },
    }).select(projection).sort({ effectiveFrom: -1 })) ||
    WorkoutPlan.findOne({ userId, source: { $ne: "trainer" }, status: { $nin: ["archived", "draft"] } }).select(projection).sort(
      { createdAt: -1 },
    )
  );
}
export function buildWeeks(days, duration) {
  check(Array.isArray(days) && days.length === 7, "Provide seven days");
  const week = days.map((day, i) => {
    check(day && Array.isArray(day.exercises) && day.exercises.length <= 20);
    const exercises = day.exercises.map((e) => {
      check(e && typeof e === "object");
      return {
        name: str(e.name),
        sets: num(e.sets, 1, 100),
        reps: str(e.reps, 40),
        rest: str(e.rest, 40),
        notes: optional(e.notes),
        instructions: optional(e.instructions),
        weightKg: e.weightKg == null ? undefined : num(e.weightKg, 0, 2000, false),
      };
    });
    return {
      dayName: "Day " + (i + 1),
      isRestDay: !exercises.length,
      focus: exercises.length ? str(day.focus) : "Rest",
      exercises,
      warmup: optional(day.warmup),
      cooldown: optional(day.cooldown),
    };
  });
  check(
    week.some((d) => !d.isRestDay),
    "Add at least one exercise",
  );
  return Array.from({ length: num(duration, 1, 24) }, (_, i) => ({ weekNumber: i + 1, days: week }));
}
export function seed(userId, plan, session, after = "") {
  const todos = [];
  plan.weeks.forEach((week, w) =>
    week.days.forEach((day, d) => {
      const date = add(plan.effectiveFrom, w * 7 + d);
      if (day.isRestDay || date < after) return;
      day.exercises.forEach((exercise, i) =>
        todos.push({
          userId,
          date,
          weekNum: w + 1,
          dayNum: d + 1,
          exerciseId: "w" + (w + 1) + "-d" + (d + 1) + "-e" + (i + 1),
          exerciseIndex: i,
          exerciseName: exercise.name,
          workoutPlanId: plan._id,
          version: plan.version || 1,
          exercise: exercise.toObject?.() || exercise,
        }),
      );
    }),
  );
  if (todos.length) return TodoItem.insertMany(todos, { session });
}
export function savePlan({ body: b, user, customer, today }) {
  const { gymId, _id: trainerId } = user,
    customerId = customer._id;
  const weeks = buildWeeks(b.days, b.durationWeeks),
    effectiveFrom = date(b.effectiveFrom);
  check(effectiveFrom >= today, "Choose today or a future date");
  return tx(async (session) => {
    const link = await TrainerAssignment.findOneAndUpdate(
      { gymId, trainerId, customerId, status: "active" },
      { $inc: { revision: 1 } },
      { session, new: true },
    );
    check(link, "Assignment ended", 403);
    const scope = { gymId, userId: customerId, source: "trainer" };
    if (b.previousId) {
      const previous = await WorkoutPlan.findOneAndUpdate(
        {
          ...scope,
          assignedTrainerId: trainerId,
          _id: id(b.previousId),
          status: { $in: ["draft", "active"] },
        },
        { $set: { updatedAt: new Date() } },
        { session },
      );
      check(previous, "Plan unavailable", 404);
      if (previous.status === "draft")
        await WorkoutPlan.updateOne({ _id: previous._id }, { status: "archived" }, { session });
    }
    const active = b.activate === true;
    if (active) {
      const old = await WorkoutPlan.find({
        ...scope,
        status: "active",
        endDate: { $gt: effectiveFrom },
      }).session(session);
      await TodoItem.deleteMany(
        {
          userId: customerId,
          workoutPlanId: { $in: old.map((x) => x._id) },
          completed: false,
          date: { $gte: effectiveFrom },
        },
        { session },
      );
      await WorkoutPlan.updateMany(
        { ...scope, status: "active", effectiveFrom: { $gte: effectiveFrom } },
        { status: "archived" },
        { session },
      );
      await WorkoutPlan.updateMany(
        {
          ...scope,
          status: "active",
          effectiveFrom: { $lt: effectiveFrom },
          endDate: { $gt: effectiveFrom },
        },
        { endDate: effectiveFrom },
        { session },
      );
    }
    const version = 1 + (await WorkoutPlan.countDocuments(scope).session(session));
    const plan = await new WorkoutPlan({
      ...scope,
      createdBy: trainerId,
      assignedTrainerId: trainerId,
      version,
      status: active ? "active" : "draft",
      planName: str(b.planName),
      goal: str(b.goal),
      environment: "gym",
      durationWeeks: weeks.length,
      effectiveFrom,
      endDate: add(effectiveFrom, weeks.length * 7),
      trainerNotes: optional(b.trainerNotes),
      weeks,
    }).save({ session });
    if (active) {
      await seed(customerId, plan, session);
      await notify(
        customerId,
        "plan:" + plan.id,
        (b.previousId ? "Workout updated: " : "Workout assigned: ") + plan.planName,
        session,
      );
    }
    return plan;
  });
}
export async function planLibrary({user, query}){
  const page=num(Number(query.page??1),1,100000);
  const limit=num(Number(query.limit??10),1,25);
  const filter={userId:user._id,status:{$ne:"draft"},$or:[{gymId:user.gymId||null},{gymId:null,source:{$ne:"trainer"}}]};
  const [items,total]=await Promise.all([
    WorkoutPlan.find(filter).select("planName source version status goal effectiveFrom trainerNotes").sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).maxTimeMS(3000).lean(),
    WorkoutPlan.countDocuments(filter).maxTimeMS(3000)
  ]);
  return {items,page,limit,total,hasMore:page*limit<total};
}
export async function planWeeks({user,params,query}){
  const page=num(Number(query.page??1),1,1000);
  const plan=await WorkoutPlan.findOne({_id:id(params.id),userId:user._id,status:{$ne:"draft"},$or:[{gymId:user.gymId||null},{gymId:null,source:{$ne:"trainer"}}]})
    .select({_id:1,planName:1,weeks:{$slice:[(page-1)*8,9]}}).lean();
  check(plan,"Plan unavailable",404);
  return {items:plan.weeks.slice(0,8),page,hasMore:plan.weeks.length>8};
}
export async function fitness(customer, gymId, trainer, summary=false) {
  const customerId = customer._id,
    userId = customerId;
  const [plans,feedback] = await Promise.all([summary ? currentPlan(customer).then(plan=>plan?[plan]:[]) : WorkoutPlan.find({
    userId,
    ...(trainer ? { gymId, assignedTrainerId: trainer._id } : { status: { $ne: "draft" } }),
  })
    .sort({ createdAt: -1 })
    .lean(),
    Notification.find({
    customerId,
    event: { $regex: "^feedback:" + (trainer ? trainer._id + ":" : "") },
  })
    .sort({ _id: -1 })
    .lean()]);
  if (trainer && !customer.shareFitness)
    return { customer: { _id: customer._id, name: customer.name, shareFitness: false }, plans, feedback };
  const [profile, steps, weights, logs, attendance, personal] = await Promise.all([
    OnboardingProfile.findOne({ userId }).lean(),
    StepLog.find({ customerId }).sort({ date: -1 }).lean(),
    WeightLog.find({ customerId }).sort({ recordedAt: -1 }).lean(),
    WorkoutLog.find({ customerId }).sort({ completedAt: -1 }).lean(),
    Attendance.find({ gymId: gymId || null, customerId })
      .sort({ checkInAt: -1 })
      .lean(),
    trainer
      ? WorkoutPlan.findOne({ userId, source: { $ne: "trainer" }, status: { $ne: "archived" } })
          .sort({ createdAt: -1 })
          .lean()
      : null,
  ]);
  return {
    dailyGoal: customer.dailyGoal,
    customer: trainer ? customer : undefined,
    plans,
    profile,
    steps,
    weights,
    logs,
    attendance,
    personal,
    feedback,
  };
}
export async function roster({ user, today }) {
  const { gymId, _id: trainerId } = user;
  const ids = await TrainerAssignment.distinct("customerId", { gymId, trainerId, status: "active" });
  const customers = await User.find({ _id: { $in: ids }, gymId, accountStatus: "active", role: "customer" })
    .select("name shareFitness")
    .lean();
  const shared = customers.filter((c) => c.shareFitness).map((c) => c._id);
  const [plans, schedule, activity, profile, recent, goals, weights] = await Promise.all([
    WorkoutPlan.find({
      gymId,
      assignedTrainerId: trainerId,
      userId: { $in: customers.map((c) => c._id) },
      status: { $ne: "archived" },
    })
      .sort({ _id: -1 })
      .lean(),
    TodoItem.aggregate([
      { $match: { userId: { $in: shared }, date: { $gte: today }, workoutPlanId: { $exists: true } } },
      {
        $group: {
          _id: { userId: "$userId", date: "$date", plan: "$workoutPlanId" },
          total: { $sum: 1 },
          done: { $sum: { $cond: ["$completed", 1, 0] } },
        },
      },
      { $sort: { "_id.date": 1 } },
    ]),
    WorkoutLog.find({ customerId: { $in: shared } })
      .sort({ _id: -1 })
      .limit(100)
      .lean(),
    TrainerProfile.findOne({ gymId, userId: trainerId }),
    WorkoutLog.distinct("customerId", {
      customerId: { $in: shared },
      completed: true,
      completedAt: { $gte: new Date(Date.now() - 604800000) },
    }),
    OnboardingProfile.find({ userId: { $in: shared } })
      .select("userId fitnessObjective goal weightKg startingWeightKg")
      .lean(),
    WeightLog.aggregate([
      { $match: { customerId: { $in: shared } } },
      { $sort: { recordedAt: -1 } },
      { $group: { _id: "$customerId", kg: { $first: "$weightKg" } } },
    ]),
  ]);
  const latest = new Map(weights.map((w) => [String(w._id), w.kg]));
  const byUser = new Map(goals.map((g) => [String(g.userId), g]));
  for (const c of customers) {
    if (!c.shareFitness) continue;
    const p = byUser.get(String(c._id));
    c.objective = p?.fitnessObjective || p?.goal;
    c.startKg = p?.startingWeightKg ?? p?.weightKg;
    c.currentKg = latest.get(String(c._id)) ?? p?.weightKg;
  }
  return {
    customers,
    profile,
    plans,
    activity,
    recent,
    schedule: schedule
      .filter((x) => plans.some((p) => String(p._id) === String(x._id.plan)))
      .map((x) => ({ ...x._id, total: x.total, done: x.done })),
    today,
  };
}
export async function saveTrainer({ user, body: b }) {
  return TrainerProfile.findOneAndUpdate(
    { userId: user._id, gymId: user.gymId },
    {
      $set: {
        specialization: optional(b.specialization),
        experience: num(b.experience, 0, 90),
        availability: optional(b.availability),
        biography: optional(b.biography),
        accountStatus: "active",
      },
    },
    { upsert: true, new: true },
  );
}
export async function toggleExercise(todo, completed, b) {
  return tx(async (session) => {
    const changed = await TodoItem.findOneAndUpdate(
      { _id: todo._id, userId: todo.userId, completed: !completed },
      { $set: { completed, completedAt: completed ? new Date() : null } },
      { session, new: true },
    );
    if (!changed) return TodoItem.findById(todo._id).session(session);
    await new WorkoutLog({
      customerId: todo.userId,
      workoutPlanId: todo.workoutPlanId,
      version: todo.version,
      exerciseId: todo.exerciseId,
      exercise: todo.exercise,
      completed,
      completedAt: new Date(),
      setsCompleted: completed ? num(b.setsCompleted ?? todo.exercise.sets, 0, 100) : 0,
      repsCompleted: completed ? str(b.repsCompleted ?? todo.exercise.reps, 80) : "0",
      weightUsed: completed && b.weightUsed != null ? num(b.weightUsed, 0, 2000, false) : undefined,
    }).save({ session });
    return changed;
  });
}
