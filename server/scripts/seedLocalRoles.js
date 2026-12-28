import mongoose from "mongoose";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import User from "../models/User.js";
import Profile from "../models/OnboardingProfile.js";
import WorkoutPlan from "../models/WorkoutPlan.js";
import Todo from "../models/TodoItem.js";
import Diet from "../models/DietLog.js";
import {
  Gym,
  TrainerProfile,
  TrainerAssignment,
  StepLog,
  WeightLog,
  WorkoutLog,
  MembershipPlan,
  Membership,
  Invoice,
  Payment,
  Attendance,
  Notification,
  AuditLog,
} from "../models/gym.js";
import { buildWeeks, seed } from "../services/coaching.js";
import { add, localDate } from "../validators/input.js";

// Only the Vite role sandbox, never an environment-provided database.
assert.notEqual(process.env.NODE_ENV, "production");
mongoose.set("autoCreate", false);
mongoose.set("autoIndex", false);
await mongoose.connect("mongodb://127.0.0.1:27954/gymforge_local_roles", {
  serverSelectionTimeoutMS: 3000,
});
try {
  const opts = await mongoose.connection.db
    .admin()
    .command({ getCmdLineOpts: 1 });
  assert.equal(
    realpathSync(opts.parsed.storage.dbPath),
    realpathSync(
      fileURLToPath(new URL("../../.cache/local-roles-db", import.meta.url)),
    ),
  );
  await mongoose.connection.transaction(async (session) => {
    const one = (model, filter) =>
      model.findOne(filter).session(session).orFail();
    const create = (model, fields) => new model(fields).save({ session });
    const owner = await one(User, { role: "owner", accountStatus: "active" });
    const gymId = owner.gymId;
    const gym = await one(Gym, { _id: gymId, ownerId: owner._id });
    if (
      await AuditLog.exists({ gymId, action: "sample.local.v1" }).session(
        session,
      )
    ) {
      console.log("Sample gym already populated. No changes.");
      return;
    }
    assert.equal(
      await User.countDocuments({}).session(session),
      3,
      "Only seed a fresh local gym",
    );
    for (const model of [
      Profile,
      WorkoutPlan,
      Todo,
      Diet,
      TrainerProfile,
      WeightLog,
      StepLog,
      MembershipPlan,
      Membership,
      Invoice,
      Payment,
      Attendance,
      Notification,
      WorkoutLog,
    ])
      assert.equal(
        await model.countDocuments().session(session),
        0,
        "Existing records in " + model.modelName,
      );
    const trainer = await one(User, { gymId, role: "trainer" });
    const client = await one(User, { gymId, role: "customer" });
    const link = await one(TrainerAssignment, {
      gymId,
      trainerId: trainer._id,
      customerId: client._id,
      status: "active",
    });
    const today = localDate(gym.timezone),
      day = (n) => add(today, n);
    const at = (n, minutes = 0) =>
      new Date(Date.parse(day(n) + "T06:00:00+05:30") + minutes * 60000);
    const actor = owner._id;
    const people = [
      "Arjun Sen",
      "Nisha Sharma",
      "Kabir Das",
      "Ananya Roy",
      "Dev Patel",
      "Ishita Singh",
      "Rohan Gupta",
      "Aisha Khan",
      "Neil Bose",
      "Meera Nair",
      "Vihaan Rao",
      "Tara Paul",
      "Zoya Ali",
      "Krish Dutta",
      "Reva Shah",
      "Aryan Jain",
      "Sana Kapoor",
      "Aditya Roy",
    ];
    const coaches = [trainer];
    for (const [i, name] of ["Riya Kapoor", "Vikram Shah"].entries()) {
      coaches.push(
        await create(User, {
          gymId,
          role: "trainer",
          name,
          email: "coach" + i + "@example.invalid",
          isOnboarded: true,
          joinedAt: at(-170),
        }),
      );
    }
    for (const [i, coach] of coaches.entries())
      await create(TrainerProfile, {
        gymId,
        userId: coach._id,
        specialization: [
          "Strength and conditioning",
          "Mobility and Pilates",
          "Endurance training",
        ][i],
        experience: 6 + i,
        biography:
          "I coach small groups and review training logs every Friday.",
        availability: "Monday to Saturday, 6 AM to 11 AM",
        accountStatus: "active",
      });
    for (const [account, name] of [
      [owner, "Aarav Mehta"],
      [trainer, "Karan Roy"],
      [client, people[0]],
    ]) {
      if (
        account.name ===
        account.role[0].toUpperCase() + account.role.slice(1)
      )
        account.name = name;
      account.joinedAt = at(account === client ? -145 : -190);
      if (account === client) account.shareFitness = true;
      await account.save({ session });
    }
    link.assignedAt = at(-145);
    await link.save({ session });
    const tiers = [];
    for (const [name, duration, pricePaise] of [
      ["Essential", 30, 150000],
      ["Strength Plus", 90, 450000],
      ["All Access", 180, 840000],
    ]) {
      tiers.push(
        await create(MembershipPlan, {
          gymId,
          name,
          duration,
          durationUnit: "days",
          pricePaise,
          description: duration + " days of gym access",
          benefits: ["Gym floor", "Group classes"],
        }),
      );
    }
    const days = [
      [
        "Lower body",
        "Goblet Squat",
        "Romanian Deadlift",
        "Reverse Lunge",
        "Calf Raise",
        "Plank",
      ],
      [
        "Back and biceps",
        "Lat Pulldown",
        "Seated Cable Row",
        "Face Pull",
        "Dumbbell Curl",
        "Hammer Curl",
      ],
      [
        "Core and mobility",
        "Bird Dog",
        "Dead Bug",
        "Side Plank",
        "Glute Bridge",
        "Cat Cow",
      ],
      [
        "Upper body",
        "Dumbbell Bench Press",
        "Seated Cable Row",
        "Shoulder Press",
        "Lateral Raise",
        "Triceps Pushdown",
      ],
      [
        "Conditioning",
        "Step Up",
        "Jumping Jacks",
        "Mountain Climber",
        "Air Squat",
        "Farmer Walk",
      ],
      [
        "Full body",
        "Dumbbell Squat",
        "Incline Push Up",
        "Dumbbell Row",
        "Hip Thrust",
        "Plank",
      ],
      ["Rest"],
    ].map(([focus, ...names]) => ({
      focus,
      warmup: "Five minutes of easy movement",
      cooldown: "Gentle stretching",
      exercises: names.map((name, j) => ({
        name,
        sets: j < 2 ? 4 : 3,
        reps: /Plank|Walk/.test(name) ? "30s" : j === 0 ? "8" : "12",
        rest: j < 2 ? "90s" : "60s",
        instructions: "Use a steady tempo and a comfortable range of motion.",
      })),
    }));
    const insert = async (model, rows) => {
      if (rows.length) await model.insertMany(rows, { session });
    };
    const steps = [],
      weights = [],
      visits = [],
      logs = [],
      meals = [];
    const ages = [
      145, 158, 165, 112, 88, 91, 97, 71, 63, 60, 52, 48, 32, 26, 18, 12, 8, 4,
    ];
    for (const [i, name] of people.entries()) {
      const joined = -ages[i],
        coach =
          i < 7 ? trainer : i < 12 ? coaches[1] : i < 16 ? coaches[2] : null;
      const member = i
        ? await create(User, {
            gymId,
            name,
            email: "member" + i + "@example.invalid",
            role: "customer",
            isOnboarded: true,
            shareFitness: i !== 6,
            joinedAt: at(joined),
            accountStatus: i === 12 ? "inactive" : "active",
          })
        : client;
      const customerId = member._id,
        scope = { gymId, customerId };
      if (i && coach && i !== 12)
        await create(TrainerAssignment, {
          ...scope,
          trainerId: coach._id,
          assignedBy: actor,
          assignedAt: at(joined),
        });
      const tier = tiers[i === 0 ? 1 : i === 1 ? 2 : 0];
      let start = i === 0 ? -55 : joined,
        renewalOf,
        termIndex = 0;
      while (start <= 0) {
        const finish = start + tier.duration;
        const last = finish > 0 || ([11, 12].includes(i) && finish <= 0);
        const membership = await create(Membership, {
          ...scope,
          planId: tier._id,
          planName: tier.name,
          pricePaise: tier.pricePaise,
          startDate: day(start),
          endDate: day(finish),
          status: "active",
          createdBy: actor,
          renewalOf,
          createdAt: at(start),
        });
        const ref = String(i + 1).padStart(2, "0") + "-" + ++termIndex;
        const invoice = await create(Invoice, {
          ...scope,
          membershipId: membership._id,
          invoiceNumber: "DEMO-INV-" + ref,
          totalAmountPaise: tier.pricePaise,
          dueDate: last && i === 0 ? day(5) : day(start + 2),
          createdAt: at(start),
        });
        const amount =
          last && [3, 7, 16].includes(i)
            ? 0
            : last && i === 0
              ? 300000
              : last && i === 9
                ? 75000
                : tier.pricePaise;
        if (amount)
          await create(Payment, {
            ...scope,
            invoiceId: invoice._id,
            amountPaise: amount,
            paymentMethod: ["upi", "cash", "bank_transfer"][i % 3],
            transactionReference: "Sample receipt " + ref,
            idempotencyKey: "local-example-payment-" + ref,
            receiptNumber: "DEMO-RCT-" + ref,
            status: "recorded",
            recordedBy: actor,
            paidAt: at(start, 20),
            createdAt: at(start, 20),
          });
        if (last) break;
        renewalOf = membership._id;
        start = finish;
      }
      if (i === 12 || i === 11) continue;
      const baseline = 82 + (i % 5) - i * 0.9;
      const weight = Number(baseline.toFixed(1));
      await create(Profile, {
        userId: customerId,
        age: 26 + i,
        heightCm: 178 - (i % 9),
        gender: i % 2 ? "female" : "male",
        weightKg: weight,
        startingWeightKg: weight,
        targetWeightKg: Math.round(weight - 6),
        fitnessObjective: i % 2 ? "endurance" : "strength",
        targetPhysiqueDescription: "Build strength and improve mobility",
        experienceLevel: "Intermediate",
        preferences: "Morning sessions",
        goal: "athlete",
        environment: "gym",
        durationWeeks: 4,
        createdAt: at(joined),
      });
      for (let n = Math.max(-29, joined); n <= 0; n++) {
        const count =
          i === 0 && n === 0
            ? 6840
            : Math.round(
                8420 + 1810 * Math.sin((n + i) * 1.8) + 900 * Math.cos(n * 0.9),
              );
        steps.push({
          customerId,
          date: day(n),
          steps: count,
          dailyGoal: 8000,
          source: "manual",
          distanceKm: Math.round(count * 0.075) / 100,
          estimatedCalories: Math.round(count * 0.04),
          lastSyncedAt: at(n, 80),
        });
        if (n % 3 === 0)
          weights.push({
            customerId,
            weightKg: Number(
              (weight - 2.9 - n * 0.095 + 0.22 * Math.sin(n + i)).toFixed(1),
            ),
            recordedAt: at(n),
            recordedBy: customerId,
            notes: n === 0 ? "Morning check-in" : "",
          });
        if (i === 0 && n >= -13)
          meals.push({
            userId: customerId,
            date: day(n),
            completedKeys: [
              "oats-bowl",
              "greek-curd",
              "dal-bowl",
              "paneer-cubes",
              "sprout-salad",
              "rajma-bowl",
            ].slice(0, 4 + (n % 3)),
          });
        if (
          i < 7
            ? (n + 17) % 7 !== 6 &&
              !(i === 5 && n >= -7) &&
              !(n === 0 && [2, 4].includes(i))
            : (n + i) % 3 === 0
        )
          visits.push({
            ...scope,
            checkInAt: at(n, 5 + i * 7),
            checkOutAt: at(n, 68 + i * 7),
            recordedBy: actor,
            source: "owner",
          });
      }
      if (i >= 7) continue;
      const plan = await create(WorkoutPlan, {
        gymId,
        userId: customerId,
        createdBy: coach._id,
        assignedTrainerId: coach._id,
        source: "trainer",
        status: "active",
        planName: [
          "Strength Foundations",
          "Power Circuit",
          "Core Control",
          "Athletic Base",
          "Strength Reset",
          "Mobility Builder",
          "Full Body Basics",
        ][i],
        goal: "Strength",
        level: "Intermediate",
        equipment: "Full Gym",
        durationLabel: "4 weeks",
        durationWeeks: 4,
        environment: "gym",
        effectiveFrom: day(-17),
        generatedAt: at(-17),
        endDate: day(11),
        trainerNotes:
          "Keep your reps controlled. Log your working weight after each set.",
        weeks: buildWeeks(days, 4),
      });
      const items = await seed(customerId, plan, session);
      const updates = [];
      for (const item of items) {
        const n = (Date.parse(item.date) - Date.parse(today)) / 86400000;
        const completed =
          n === 0
            ? [3, 5, 0, 5, 0, 0, 4][i]
            : n > 0 || (i === 5 && n >= -7)
              ? 0
              : 5 - (Math.abs(n + i) % 3);
        if (item.exerciseIndex >= completed) continue;
        const completedAt = at(n, 12 + i * 7 + item.exerciseIndex * 10);
        updates.push({
          updateOne: {
            filter: { _id: item._id },
            update: { $set: { completed: true, completedAt } },
          },
        });
        logs.push({
          customerId,
          workoutPlanId: plan._id,
          version: 1,
          exerciseId: item.exerciseId,
          exercise: item.exercise,
          completed: true,
          completedAt,
          setsCompleted: item.exercise.sets,
          repsCompleted: item.exercise.reps,
          weightUsed: /Dumbbell|Row|Press/.test(item.exercise.name)
            ? 12 + i
            : undefined,
        });
      }
      if (updates.length) await Todo.bulkWrite(updates, { session });
    }
    for (const [model, rows] of [
      [StepLog, steps],
      [WeightLog, weights],
      [Diet, meals],
      [Attendance, visits],
      [WorkoutLog, logs],
    ])
      await insert(model, rows);
    for (const [event, message] of [
      ["trainer:sample", "Karan Roy is your assigned trainer."],
      [
        "plan:sample",
        "Strength Foundations is ready. Open Workouts to see your next session.",
      ],
      [
        "feedback:" + trainer.id + ":sample",
        "Your rows looked more controlled this week. Keep that tempo for the next session.",
      ],
      [
        "payment:sample",
        "Your Strength Plus payment is recorded. View the remaining balance under Payments.",
      ],
    ])
      await create(Notification, { customerId: client._id, event, message });
    await create(AuditLog, {
      gymId,
      actorId: actor,
      recordId: gymId,
      action: "sample.local.v1",
      details: { today },
    });
  });
  console.log("Local sample records verified.");
} finally {
  await mongoose.disconnect();
}
