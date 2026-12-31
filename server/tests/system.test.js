import { closeShared } from "../services/shared.js";
import { dispatch, recipients, draft, ask } from "../services/forge.js";
import nodemailer from "nodemailer";
import { execFileSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomUUID } from "node:crypto";
import { add, localDate } from "../validators/input.js";
import { term, balances } from "../services/ledger.js";
import { migrate } from "../migrations/roles.js";
import { isLocalDataFallbackActive } from "../utils/localModel.js";
import User from "../models/User.js";
import {
  Membership,
  Gym,
  Payment,
  Invoice,
  MembershipPlan,
  Attendance,
  WorkoutLog,
  AuditLog,
} from "../models/gym.js";
import WorkoutPlan from "../models/WorkoutPlan.js";
import TodoItem from "../models/TodoItem.js";
import Profile from "../models/OnboardingProfile.js";
Object.assign(process.env, {
  NODE_ENV: "test",
  REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:16387",
  OTP_HMAC_SECRET: randomUUID(),
  SMTP_FROM: "test@example.org",
  SMTP_URL: "smtp://localhost",
  JWT_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  FRONTEND_URL: "http://localhost:5173",
  ANTHROPIC_API_KEY: "",
  DB_READY_WAIT_MS: "5",
});
const inbox = new Map();
nodemailer.createTransport = () => ({
  sendMail: async ({ to, text }) => {
    inbox.set(to.address, text.match(/\d{6}/)[0]);
    return { accepted: [to.address] };
  },
});
const { app } = await import("../index.js");
test("calendar clamp, exclusive expiry and overdue", () => {
  assert.equal(add("2024-01-31", 1, "months"), "2024-02-29");
  assert.equal(add("2025-01-31", 1, "months"), "2025-02-28");
  assert.equal(term({ endDate: "2025-02-28" }, "2025-02-28").status, "expired");
  assert.equal(
    balances(
      [{ totalAmountPaise: 200, dueDate: "2024-01-01" }],
      [],
      "2024-01-02",
    )[0].status,
    "overdue",
  );
});
test("production cannot use local files", () => {
  process.env.NODE_ENV = "production";
  process.env.ALLOW_PRODUCTION_LOCAL_DB_FALLBACK = "true";
  assert.equal(isLocalDataFallbackActive(), false);
  process.env.NODE_ENV = "test";
});
test("isolated replica set API", async (t) => {
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    closeShared();
    server.close();
    await mongoose.disconnect();
    await repl.stop();
  });
  await mongoose.connect(repl.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const password = randomUUID(),
    passwordHash = await bcrypt.hash(password, 4),
    today = localDate();
  const account = (role, gymId) =>
    User.create({
      role,
      gymId,
      name: role,
      email: randomUUID() + "@example.com",
      passwordHash,
      joinedAt: new Date(),
    });
  const owner = await account("owner"),
    gym = await Gym.create({ ownerId: owner._id, name: "Test" });
  owner.gymId = gym._id;
  await owner.save();
  const customer = await account("customer", gym._id),
    coach = await account("trainer", gym._id),
    other = await account("trainer", gym._id),
    stranger = await account("customer", new mongoose.Types.ObjectId());
  function agent() {
    let cookie = "";
    return async (path, body, status = 200, method = body ? "POST" : "GET") => {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method,
          headers: {
            connection: "close",
            origin: process.env.FRONTEND_URL,
            cookie,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      if (r.headers.has("set-cookie"))
        cookie = r.headers
          .getSetCookie()
          .map((c) => c.split(";")[0])
          .join("; ");
      const result = await r.text();
      if (!status) return r.status;
      assert.equal(r.status, status, path + " " + result.slice(0, 180));
      return result ? JSON.parse(result) : null;
    };
  }
  await t.test(
    "Every protected endpoint rejects anonymous access",
    async () => {
      const groups = {};
      for (const name of [
        "auth",
        "admin",
        "diet",
        "profile",
        "todos",
        "workout",
        "onboarding",
        "wallpaper",
      ]) {
        const file = name === "todos" ? "todo" : name;
        groups[name] = (
          await import("../routes/" + file + "Routes.js")
        ).default;
      }
      const workspace = (await import("../routes/workspace.js")).default;
      for (const role of ["owner", "customer", "trainer"])
        groups[role] = workspace.stack.find(
          (x) => x.handle.stack && x.regexp.test("/" + role),
        ).handle;
      let checks = 0;
      for (const [group, router] of Object.entries(groups)) {
        for (const { route } of router.stack) {
          if (
            !route ||
            (group === "auth" && !["/me", "/password"].includes(route.path))
          )
            continue;
          for (const method of Object.keys(route.methods)) {
            const path = group + route.path.replace(/:[a-zA-Z]+/g, customer.id);
            await agent()(path, undefined, 401, method.toUpperCase());
            checks++;
          }
        }
      }
      console.log(checks, "protected method/route guards checked");
      await agent()("missing", undefined, 404);
    },
  );
  const o = agent(),
    c = agent(),
    a = agent(),
    b = agent();
  await t.test(
    "Recovery sends a single-use link and preserves the role",
    async (t) => {
      const u = await account("customer", null);
      const request = agent();
      const env = {
        SMTP_URL: process.env.SMTP_URL,
        SMTP_FROM: process.env.SMTP_FROM,
      };
      let message;
      t.mock.method(nodemailer, "createTransport", () => ({
        sendMail: async (m) => {
          message = m;
        },
      }));
      try {
        process.env.SMTP_URL = "smtp://localhost";
        process.env.SMTP_FROM = "gym@example.org";
        assert.equal(
          await request("auth/forgot-password", { email: u.email }, 0),
          202,
        );
        const token = message.text.split("#")[1];
        const payload = { token, password: randomUUID() };
        assert.equal(await request("auth/reset-password", payload, 0), 204);
        assert.equal(await request("auth/reset-password", payload, 0), 400);
        const updated = await User.findById(u.id).select("+passwordHash");
        assert.equal(updated.role, "customer");
        assert.ok(await bcrypt.compare(payload.password, updated.passwordHash));
      } finally {
        for (const [key, value] of Object.entries(env)) {
          if (value == null) delete process.env[key];
          else process.env[key] = value;
        }
      }
    },
  );
  await t.test(
    "bootstrap creates one gym and rotates a pending setup link",
    async () => {
      const email = "bootstrap@example.org";
      const run = () =>
        execFileSync(process.execPath, ["scripts/manage.js", "owner"], {
          encoding: "utf8",
          env: {
            ...process.env,
            MONGO_URI: repl.getUri(),
            MONGO_DB_NAME: mongoose.connection.name,
            OWNER_BOOTSTRAP_EMAIL: email,
          },
        })
          .trim()
          .split("#")
          .at(-1);
      const first = run(),
        second = run();
      assert.equal(first === second, false);
      await agent()("auth/setup", { token: first, password }, 400);
      await agent()("auth/setup", { token: second, password });
      const boot = await User.findOne({ email });
      assert.equal(await Gym.countDocuments({ ownerId: boot._id }), 1);
      assert.ok(run().includes("already exists"));
    },
  );
  await t.test(
    "staff bootstrap dry run, create, unchanged replay and role conflict",
    async () => {
      const env = {
        ...process.env,
        MONGO_URI: repl.getUri(),
        MONGO_DB_NAME: mongoose.connection.name,
        STAFF_GYM_ID: "",
        BACKUP_CONFIRMED: "true",
        GYM_OWNER_EMAIL: "staff1@example.org",
        GYM_TRAINER_EMAIL: "staff2@example.org",
        OWNER_BOOTSTRAP_PASSWORD: randomUUID(),
        TRAINER_BOOTSTRAP_PASSWORD: randomUUID(),
      };
      const run = (args = []) =>
        execFileSync(
          process.execPath,
          ["scripts/manage.js", "staff", ...args],
          { env, stdio: "pipe" },
        );
      run();
      assert.equal(
        await User.countDocuments({ email: env.GYM_OWNER_EMAIL }),
        0,
      );
      run(["--apply"]);
      const u = await User.findOne({ email: env.GYM_OWNER_EMAIL }).select(
        "+passwordHash",
      );
      assert.ok(
        await bcrypt.compare(env.OWNER_BOOTSTRAP_PASSWORD, u.passwordHash),
      );
      assert.ok(
        await User.exists({
          role: "trainer",
          gymId: u.gymId,
          email: env.GYM_TRAINER_EMAIL,
        }),
      );
      env.OWNER_BOOTSTRAP_PASSWORD = randomUUID();
      run(["--apply"]);
      assert.equal(
        (await User.findById(u.id).select("+passwordHash")).passwordHash,
        u.passwordHash,
      );
      env.GYM_TRAINER_EMAIL = customer.email;
      assert.throws(() => run(["--apply"]));
    },
  );
  await t.test("login, public registration and account checks", async () => {
    await agent()("owner/dashboard", undefined, 401);
    const signup = {
      name: "Test",
      email: "self@example.org",
      password,
      role: "owner",
    };
    await agent()("auth/register", signup, 400);
    await agent()("auth/register", { ...signup, mobile: "abc123" }, 400);
    assert.equal(
      (
        await agent()(
          "auth/register",
          { ...signup, mobile: "+919000000001" },
          202,
        )
      ).role,
      "customer",
    );
    const account = await User.findOne({ email: signup.email }).select(
      "+mobile",
    );
    assert.equal(account.mobile, "+919000000001");
    const retry = { ...signup, mobile: "9000000001" };
    await agent()("auth/register", { ...retry, password: randomUUID() }, 409);
    await agent()("auth/register", retry, 429);
    assert.equal(await User.countDocuments({ email: signup.email }), 1);
    const sender = process.env.SMTP_FROM;
    try {
      process.env.SMTP_FROM = "GymForge <onboarding@resend.dev>";
      const blocked = { ...retry, email: "unreachable@example.org" };
      await agent()("auth/register", blocked, 503);
      assert.equal(await User.countDocuments({ email: blocked.email }), 0);
    } finally {
      process.env.SMTP_FROM = sender;
    }
    const interrupted = { ...retry, email: "interrupted@example.org" };
    const transport = nodemailer.createTransport;
    try {
      process.env.OTP_RESEND_COOLDOWN_SECONDS = "1";
      nodemailer.createTransport = () => ({ sendMail: async () => { throw Error("offline"); } });
      await agent()("auth/register", interrupted, 503);
    } finally {
      nodemailer.createTransport = transport;
      delete process.env.OTP_RESEND_COOLDOWN_SECONDS;
    }
    await new Promise(resolve => setTimeout(resolve, 1100));
    const resume = agent();
    await resume("auth/register", interrupted, 202);
    await resume("auth/otp/verify", { code: inbox.get(interrupted.email) }, 200);
    assert.equal(await User.countDocuments({ email: interrupted.email }), 1);
    await c("auth/login", { email: customer.email, password: "wrong" }, 401);
    await agent()(
      "auth/login",
      { email: customer.email, password, requestedRole: "owner" },
      401,
    );
    for (const [fn, u] of [
      [o, owner],
      [c, customer],
      [a, coach],
      [b, other],
    ]) {
      const pending = await fn("auth/login", { email: u.email, password }, 202);
      assert.ok(!pending.user);
      await fn("auth/me", undefined, 401);
      const res = await fn("auth/otp/verify", { code: inbox.get(u.email) });
      assert.ok(
        Math.abs(Date.parse(res.expiresAt) - Date.now() - 86400000) < 5000,
      );
      await fn("auth/otp/verify", { code: inbox.get(u.email) }, 410);
      assert.equal(res.user.role, u.role);
      assert.ok(!res.user.passwordHash);
    }
    await c("auth/refresh", {});
    await c("admin/users", undefined, 403);
    assert.equal((await o("owner/accounts?search=customer&limit=1")).total, 1);
    await o("owner/accounts?limit=-1", undefined, 400);
    await o("admin/overview");
    await o("owner/accounts?status[$ne]=inactive", undefined, 400);
    await c("owner/dashboard", undefined, 403);
    await c("trainer/dashboard", undefined, 403);
    await a("todos", undefined, 403);
    await User.updateOne({ _id: stranger._id }, { accountStatus: "suspended" });
    await agent()("auth/login", { email: stranger.email, password }, 401);
    await o("owner/accounts/" + stranger.id, { name: "bad" }, 404, "PATCH");
    const invite = await o("owner/invitations", {
      name: "Coach",
      email: "new@example.org",
      role: "trainer",
    });
    const setup = { token: invite.setupUrl.split("#")[1], password };
    await agent()("auth/setup", setup);
    await agent()("auth/setup", setup, 400);
  });
  await t.test("manual steps, weight and onboarding", async () => {
    const row = { date: today, steps: 5000, dailyGoal: 8000 };
    await c("customer/steps", { ...row, steps: -1 }, 400, "PUT");
    await c("customer/steps", { ...row, steps: 1.3 }, 400, "PUT");
    await c("customer/steps", row, 200, "PUT");
    await c("customer/steps", row, 200, "PUT");
    await c("customer/weights", { weightKg: 70 });
    const data = await c("customer/dashboard");
    assert.equal(data.steps.length, 1);
    assert.equal(data.steps[0].steps, 5000);
    await c("onboarding", {
      age: 22,
      heightCm: 175,
      weightKg: 72,
      gender: "male",
      goal: "athlete",
      environment: "gym",
      durationWeeks: 4,
      dietPreference: 'veg',
    });
  });
  const path = "trainer/customers/" + customer.id;
  await t.test(
    "assignment, consent, plan edits, logs and revocation",
    async () => {
      await a(path, undefined, 404);
      await o("owner/assignments", {
        customerId: customer.id,
        trainerId: coach.id,
      });
      await a("trainer/customers/" + stranger.id, undefined, 404);
      assert.equal((await a(path)).weights, undefined);
      await c(
        "customer/preferences",
        { shareFitness: true, fitnessObjective: "strength" },
        200,
        "PUT",
      );
      assert.equal((await a(path)).weights[0].weightKg, 70);
      const plan = {
        days: Array.from({ length: 7 }, (_, i) => ({
          focus: "Strength",
          exercises: i
            ? []
            : [{ name: "Squat", sets: 3, reps: "8", rest: "60s" }],
        })),
        durationWeeks: 2,
        planName: "Coached",
        goal: "Strength",
        effectiveFrom: today,
        activate: true,
      };
      const saved = await a(path + "/workouts", plan);
      await c("workout/generate", {}, 201);
      assert.equal((await c("workout/me"))._id, saved._id);
      assert.equal((await c("todos?date=" + today)).length, 1);
      const todo = await TodoItem.findOne({
        workoutPlanId: saved._id,
        date: today,
      });
      const unrelated = await TodoItem.create({
        userId: stranger._id,
        date: today,
        weekNum: 1,
        dayNum: 1,
        exerciseId: "private",
        exerciseName: "Curl",
        exerciseIndex: 0,
      });
      await c("todos/" + unrelated.id, { completed: true }, 404, "PATCH");
      await c("todos/" + todo.id, { completed: true }, 200, "PATCH");
      await a(path + "/workouts", { ...plan, previousId: saved._id });
      assert.equal(
        await WorkoutLog.countDocuments({ workoutPlanId: saved._id }),
        1,
      );
      assert.equal(
        await TodoItem.countDocuments({
          workoutPlanId: saved._id,
          completed: false,
        }),
        0,
      );
      await o("owner/assignments", {
        customerId: customer.id,
        trainerId: other.id,
      });
      await a(path, undefined, 404);
      await b(path);
    },
  );
  await t.test(
    "renewal, snapshot, payment concurrency, reversals, attendance",
    async () => {
      const plan = await o("owner/membership-plans", {
        name: "Monthly",
        duration: 1,
        durationUnit: "months",
        pricePaise: 10000,
      });
      const body = {
        customerId: customer.id,
        planId: plan._id,
        startDate: today,
      };
      const { membership, invoice } = await o("owner/memberships", body);
      await MembershipPlan.updateOne({ _id: plan._id }, { pricePaise: 20000 });
      const renewal = await o("owner/memberships", {
        ...body,
        startDate: membership.endDate,
      });
      assert.equal(renewal.membership.pricePaise, 20000);
      const pay = {
        invoiceId: invoice._id,
        paymentMethod: "cash",
        amountPaise: 4000,
        idempotencyKey: randomUUID(),
      };
      const original = Payment.prototype.save;
      try {
        Payment.prototype.save = async function () {
          throw Object.assign(Error("database offline"), {
            name: "MongoNetworkError",
          });
        };
        await o("owner/payments", pay, 503);
        assert.equal((await Invoice.findById(invoice._id)).revision, 0);
        assert.equal(await Payment.countDocuments(), 0);
      } finally {
        Payment.prototype.save = original;
      }
      const first = await o("owner/payments", pay);
      assert.equal((await o("owner/payments", pay))._id, first._id);
      const results = await Promise.all(
        [1, 2].map(() =>
          o(
            "owner/payments",
            { ...pay, idempotencyKey: randomUUID(), amountPaise: 6000 },
            0,
          ),
        ),
      );
      assert.deepEqual(results.sort(), [200, 409]);
      assert.equal((await o("owner/dashboard")).metrics.collections, 10000);
      await o("owner/payments", {
        invoiceId: invoice._id,
        reversalOf: first._id,
        transactionReference: "error",
        idempotencyKey: randomUUID(),
      });
      const report = await o("owner/dashboard");
      assert.equal(report.metrics.collections, 6000);
      assert.equal(report.metrics.outstanding, 24000);
      assert.equal(
        report.memberships.find((m) => m._id === membership._id).pricePaise,
        10000,
      );
      const revision = (await Invoice.findById(invoice._id)).revision;
      await o(
        "owner/payments",
        { ...pay, idempotencyKey: randomUUID(), amountPaise: 5000 },
        409,
      );
      assert.equal((await Invoice.findById(invoice._id)).revision, revision);
      await o("owner/attendance", body);
      await o("owner/attendance", body, 409);
      await o("owner/attendance", { ...body, out: true });
      assert.equal(await Attendance.countDocuments(), 1);
    },
  );
  await t.test("Crimson profile and idempotent generation", async () => {
    const profile = {
      age: 23,
      heightCm: 178.5,
      weightKg: 76.3,
      gender: "other",
      guideAvatar: "female",
      experienceLevel: "Beginner",
      goal: "calisthenics",
      environment: "mixed",
      durationMonths: 5,
      dietPreference: "non-veg",
    };
    await c("onboarding", { ...profile, dietPreference: undefined }, 400);
    await c("onboarding", { ...profile, durationMonths: 121 }, 400);
    assert.equal((await c("onboarding", profile)).durationWeeks, 22);
    const request = { useProfile: true, requestId: randomUUID() };
    const plan = await c("workout/generate", request, 201);
    assert.equal(plan.weeks.length, 22);
    const library=await c("customer/plans?limit=1");
    assert.equal(library.items.length,1);
    assert.equal(library.items[0].weeks,undefined);
    const weeks=await c("customer/plans/"+plan._id+"/weeks?page=2");
    assert.equal(weeks.items.length,8);
    assert.equal(weeks.hasMore,true);
    await c("customer/plans?limit=50",undefined,400);
    await a("customer/plans/"+plan._id+"/weeks",undefined,403);
    await c("customer/plans/"+new mongoose.Types.ObjectId()+"/weeks",undefined,404);
    assert.equal(plan.weeks[0].days[0].exercises[0].guideId, "pushup");
    assert.equal((await c("workout/generate", request))._id, plan._id);
    assert.equal((await c("onboarding/me")).guideAvatar, "female");
  });
  await t.test(
    "Real plan lookup and read-only assistant cache with a stubbed model",
    async (t) => {
      const original = process.env.ANTHROPIC_API_KEY;
      const q = {
        user: customer,
        body: { question: "What is a plank?" },
        today,
      };
      let calls = 0;
      t.mock.method(globalThis, "fetch", async () => {
        calls++;
        return new Response(
          JSON.stringify({
            content: [{ type: "text", text: "Illustrative answer" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });
      try {
        process.env.ANTHROPIC_API_KEY = randomUUID();
        assert.equal((await ask(q)).answer, "Illustrative answer");
        await ask(q);
        assert.equal(calls, 1);
        await ask({ ...q, user: coach });
        assert.equal(calls, 2);
        await ask({ ...q, body: { question: "What is my schedule?" } });
        assert.equal(calls, 3);
      } finally {
        process.env.ANTHROPIC_API_KEY = original;
      }
    },
  );
  await t.test(
    "Consent, permissions, eligibility, failure and deduplicated delivery",
    async () => {
      await c("customer/forge/draft", { action: "fees" }, 403);
      await a("trainer/forge/draft", { action: "fees" }, 403);
      await c(
        "customer/forge/contact",
        { mobile: "not-phone", consent: true },
        400,
      );
      assert.equal(
        (await a("trainer/forge/draft", { action: "task" })).recipients.length,
        0,
      );
      const req = { user: owner, gym, today };
      assert.equal((await recipients(req, "fees"))[0].eligible, false);
      await User.updateOne(
        { _id: customer._id },
        {
          mobile: "+919000000002",
          smsConsent: true,
          mobileVerifiedAt: new Date(),
        },
      );
      const due = await o("owner/forge/draft", { action: "due" });
      assert.equal(due.recipients[0].eligible, true);
      assert.ok(!JSON.stringify(due).includes("9000000002"));
      const body = {
        ...(await draft({ ...req, body: { action: "fees" } })),
        message: "Please review your account.",
        confirm: true,
        ids: [customer.id],
      };
      await o("owner/forge/confirm", body, 503);
      await o("owner/forge/confirm", { ...body, ids: [stranger.id] }, 403);
      await o("owner/forge/confirm", { ...body, confirm: false }, 400);
      await assert.rejects(
        dispatch(
          { ...req, body: { ...body, proof: due.proof } },
          async () => {},
        ),
        /new draft/,
      );
      let calls = 0;
      const send = async () => ({
        id: "mock",
        status: ++calls === 1 ? "failed" : "queued",
      });
      assert.deepEqual((await dispatch({ ...req, body }, send)).results, [
        "failed",
      ]);
      await dispatch({ ...req, body }, send);
      assert.equal(calls, 1);
      assert.deepEqual(
        (await dispatch({ ...req, body: { ...body, retry: true } }, send))
          .results,
        ["queued"],
      );
      await dispatch({ ...req, body: { ...body, retry: true } }, send);
      assert.equal(calls, 2);
      const originalGym = process.env.STAFF_GYM_ID,
        original = process.env.GYM_OWNER_PHONE,
        consent = process.env.STAFF_SMS_CONSENT;
      try {
        process.env.STAFF_GYM_ID = gym.id;
        process.env.GYM_OWNER_PHONE = "+919000000003";
        process.env.STAFF_SMS_CONSENT = "true";
        for (const action of ["salary", "increment", "attendance", "task"]) {
          const id = ["salary", "increment"].includes(action)
            ? owner.id
            : customer.id;
          await dispatch(
            {
              ...req,
              user: other,
              body: {
                ...body,
                ...(await draft({ ...req, user: other, body: { action } })),
                task: "Practice squats",
                ids: [id],
              },
            },
            send,
          );
        }
      } finally {
        if (originalGym) process.env.STAFF_GYM_ID = originalGym;
        else delete process.env.STAFF_GYM_ID;
        if (original) process.env.GYM_OWNER_PHONE = original;
        else delete process.env.GYM_OWNER_PHONE;
        if (consent) process.env.STAFF_SMS_CONSENT = consent;
        else delete process.env.STAFF_SMS_CONSENT;
      }
      assert.equal(
        await TodoItem.countDocuments({ exerciseName: "Practice squats" }),
        1,
      );
      assert.equal((await recipients(req, "fine")).length, 0);
      const invoice = await Invoice.findOne({ customerId: customer._id });
      await Invoice.updateOne({ _id: invoice._id }, { kind: "fine" });
      await dispatch(
        {
          ...req,
          body: {
            ...body,
            ...(await draft({ ...req, body: { action: "fine" } })),
          },
        },
        send,
      );
      await Membership.updateOne(
        { _id: invoice.membershipId },
        { startDate: today, endDate: add(today, 4) },
      );
      await dispatch(
        {
          ...req,
          body: {
            ...body,
            ...(await draft({ ...req, body: { action: "renewal" } })),
          },
        },
        send,
      );
      await c("customer/forge/contact", { optOut: true });
      await assert.rejects(dispatch({ ...req, body }, send), /consent/);
    },
  );
  await t.test("migration is explicit and repeatable", async () => {
    const users = mongoose.connection.collection("users");
    await users.updateOne({ _id: customer._id }, { $set: { role: "user" } });
    const admin = (
      await users.insertOne({ role: "admin", email: "old@example.org" })
    ).insertedId;
    assert.equal((await migrate()).unmapped.length, 1);
    assert.equal((await users.findOne({ _id: customer._id })).role, "user");
    const map = {
      [admin]: { verified: true, email: "old@example.org", gymName: "Old" },
    };
    await migrate(map, true);
    assert.equal((await migrate(map, true)).customers, 0);
    assert.equal((await User.findById(admin)).role, "owner");
    assert.ok(await Profile.exists({ userId: customer._id }));
    assert.ok(await WorkoutPlan.exists({ userId: customer._id }));
  });
  await t.test("deactivation revokes session", async () => {
    await o(
      "owner/accounts/" + customer.id,
      { accountStatus: "inactive" },
      200,
      "PATCH",
    );
    await c("customer/dashboard", undefined, 401);
    assert.ok(
      await AuditLog.exists({
        recordId: customer._id,
        action: "account.inactive",
      }),
    );
  });
  await mongoose.disconnect();
  await o("owner/dashboard", undefined, 503);
});
