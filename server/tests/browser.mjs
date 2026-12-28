import { chromium } from "../../client/node_modules/playwright-core/index.mjs";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import express from "express";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import { Gym, TrainerAssignment } from "../models/gym.js";
Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  ANTHROPIC_API_KEY: "",
});
const { app } = await import("../index.js");
const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
app.use(express.static(dist));
app.get("*", (req, res) => res.sendFile(dist + "index.html"));
const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const server = app.listen(0, "127.0.0.1");
let browser;
try {
  await mongoose.connect(repl.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const password = randomUUID(),
    passwordHash = await bcrypt.hash(password, 4);
  const users = {};
  const gym = new Gym({ name: "Local gym" });
  for (const role of ["owner", "trainer", "customer"])
    users[role] = await User.create({
      name: "Test " + role,
      role,
      email: role + "@example.org",
      passwordHash,
      gymId: gym._id,
      isOnboarded: true,
      joinedAt: new Date(),
    });
  gym.ownerId = users.owner._id;
  await gym.save();
  await TrainerAssignment.create({
    gymId: gym._id,
    customerId: users.customer._id,
    trainerId: users.trainer._id,
    assignedBy: users.owner._id,
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const url = "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(url + "/api/") && r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page.route("**/*", (route) =>
    route.request().url().startsWith(url) ? route.continue() : route.abort(),
  );
  page.setDefaultTimeout(10000);
  for (const [role, paths] of Object.entries({
    owner:
      "dashboard customers trainers trainer-assignments membership-plans memberships payments due-fees attendance reports settings",
    trainer:
      "dashboard customers customers/" +
      users.customer.id +
      " workouts workouts/create progress schedule profile",
    customer:
      "dashboard steps progress workouts workout-history membership trainer payments notifications goals diet todos attendance profile wallpaper",
  })) {
    await page.goto(url + "/login");
    await page.locator(`[data-role="${role}"]`).click();

    await page.locator("input[type=email]").fill(users[role].email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("button[type=submit]").click();
    await page.waitForURL(url + "/" + role + "/dashboard");
    await page.locator(".gf-head").waitFor();
    for (const path of paths.split(" ")) {
      await page.goto(url + "/" + role + "/" + path, { waitUntil: "domcontentloaded" });
      await page.locator(".gf-head").waitFor();
      await page.waitForTimeout(400);
      if (process.env.CAPTURE_GOLD === "1") {
        const label = path.replace(users.customer.id, "profile").replaceAll("/", "-");
        await page.screenshot({path: ".cache/route-" + role + "-" + label + ".png",fullPage:true});
      }
      if (path === "dashboard") await page.screenshot({ path: ".cache/" + role + ".png" });
      for (const width of [390, 1366]) {
        await page.setViewportSize({ width, height: 850 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 1) errors.push(role + "/" + path + " overflow " + width + " " + overflow);
      }
      if(role==="owner"&&path==="membership-plans"){
        await page.locator('[name=name]').fill('Basic')
        await page.locator('[name=duration]').fill('1')
        await page.locator('[name=durationUnit]').selectOption('months')
        await page.locator('[name=pricePaise]').fill('25000')
        await page.getByText('Create plan',{exact:true}).click()
        await page.getByText('Basic',{exact:true}).waitFor()
      }
      if(role==="owner"&&path==="memberships"){
        await page.locator('[name=customerId]').selectOption(users.customer.id)
        await page.locator('[name=planId]').selectOption({label:'Basic'})
        await page.getByText('Create term and invoice').click()
        await page.locator('td').filter({hasText:'Basic'}).waitFor()
      }
      if(role==="owner"&&path==="payments"){
        await page.locator('[name=invoiceId]').selectOption({index:1})
        await page.locator('[name=amountPaise]').fill('15000')
        await page.locator('[name=paymentMethod]').selectOption('cash')
        await page.getByText('Record payment',{exact:true}).click()
        await page.getByText('Print receipt').waitFor()
      }
      if(role==="customer"&&path==="payments")await page.getByText('partially paid',{exact:true}).waitFor()
      if (role === "trainer" && path === "workouts/create") {
        await page.locator("select[name=customerId]").selectOption(users.customer.id);
        await page.locator("[name=planName]").fill("Strength");
        await page.locator("[name=goal]").fill("Strength");
        await page.getByText("Add exercise").click();
        await page.getByLabel("focus", { exact: true }).fill("Lower body");
        await page.getByLabel("name", { exact: true }).fill("Squat");
        await page.locator("[name=activate]").check();
        await page.getByText("Save version").click();
        await page.waitForURL(url + "/trainer/workouts");
      }
      if (role === "customer" && path === "workouts") {
        await page.getByRole("button", { name: "Mark complete Squat" }).click();
        await page.getByText("Workout reflected in todo.").waitFor();
      }
      if (path === "steps") {
        await page.locator("[name=steps]").fill("4500");
        await page.getByText("Log daily total").click();
        await page.getByText("4500", { exact: true }).first().waitFor();
      }
    }
    await page.evaluate(async () => {
      await caches.open("workout-cache");
    });
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(url + "/login");
    assert.equal(await page.evaluate(() => caches.has("workout-cache")), false);
    console.log(role, "checked");
  }
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
  await mongoose.disconnect();
  await repl.stop();
}
