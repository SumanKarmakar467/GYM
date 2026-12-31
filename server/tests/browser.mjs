import nodemailer from "nodemailer";
import { closeShared } from "../services/shared.js";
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
  REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:16387",
  OTP_HMAC_SECRET: randomUUID(),
  SMTP_FROM: "test@example.org",
  SMTP_URL: "smtp://localhost",
  JWT_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  ANTHROPIC_API_KEY: "",
});
const inbox = new Map();
nodemailer.createTransport = () => ({
  sendMail: async ({ to, text }) => {
    inbox.set(to.address, text.match(/\d{6}/)[0]);
    return { accepted: [to.address] };
  },
});
const {startWorker,closeQueue}=await import("../services/planQueue.js");
let worker;
process.env.REDIS_QUEUE_URL=process.env.TEST_QUEUE_URL||"";
const { app } = await import("../index.js");
const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
app.use(express.static(dist));
app.get("*", (req, res) => res.sendFile(dist + (["/login","/register"].includes(req.path)?req.path.slice(1):"spa")+".html"));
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
  if(process.env.MOBILE_AUDIT)page.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,280))});
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(url + "/api/") && r.status() >= 400)
      errors.push(r.status() + " " + r.url());
  });
  await page.route("**/*", (route) =>
    route.request().url().startsWith(url) ? route.continue() : route.abort(),
  );
  page.setDefaultTimeout(10000);
  if(!process.env.ONLY_SIGNUP) for (const [role, paths] of Object.entries({
    owner:
      "dashboard more customers trainers trainer-assignments membership-plans memberships payments due-fees attendance reports settings",
    trainer:
      "dashboard customers customers/" +
      users.customer.id +
      " workouts workouts/create progress schedule profile",
    customer:
      "dashboard schedule steps progress workouts workout-history membership trainer payments notifications goals diet todos attendance profile wallpaper",
  })) {
    const audit=process.env.MOBILE_AUDIT==="1";
    const capture=name=>page.screenshot({path:"../docs/mobile/"+name+".png"});
    await page.goto(url + "/login");
    if(audit && role==="owner"){
      await page.setViewportSize({width:390,height:844});
      await page.locator("[data-role=customer]").waitFor();
      await page.waitForTimeout(450);
      await capture("login");
      await page.setViewportSize({width:1280,height:800});
    }
    await page.locator(`[data-role="${role}"]`).click();

    await page.locator("input[type=email]").fill(users[role].email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("button[type=submit]").click();
    const slot = page.getByLabel("Six-digit email verification code");
    await slot.waitFor();
    for (const [width, height] of [
      [320, 568],
      [360, 800],
      [390, 844],
      [768, 1024],
      [820, 1180],
      [1024, 768],
      [1366, 926],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      assert.ok(
        await page.evaluate(() => {
          const r = document
            .querySelector(".code-slots")
            .getBoundingClientRect();
          return (
            r.width > 170 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            document.documentElement.scrollWidth <= innerWidth + 1
          );
        }),
        "OTP overflow " + width,
      );
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await slot.focus();
    await page.keyboard.type(inbox.get(users[role].email));
    await page.waitForURL(url + "/" + role + "/dashboard");
    await page.locator(".gf-head").waitFor();
    for (const path of paths.split(" ")) {
      await page.goto(url + "/" + role + "/" + path, {
        waitUntil: "domcontentloaded",
      });
      await page.locator(".gf-head").waitFor();
      await page.waitForTimeout(400);
      if (process.env.CAPTURE_GOLD === "1") {
        const label = path
          .replace(users.customer.id, "profile")
          .replaceAll("/", "-");
        await page.screenshot({
          path: ".cache/route-" + role + "-" + label + ".png",
          fullPage: true,
        });
      }
      if (path === "dashboard")
        await page.screenshot({ path: ".cache/" + role + ".png" });
      for (const [width,height] of audit ? [[320,568],[360,800],[375,812],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1440,900]] : [[390,850],[1366,850]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(100);
        if(audit && width===390 && ["dashboard","customers","payments","workouts/create","progress","workouts","schedule","more"].includes(path)){
          await page.waitForTimeout(250);
          if(path==="dashboard"){
            await page.locator(".m-welcome").waitFor();
            console.log(role,await page.evaluate(async()=>{
              const start=performance.now();
              for(let i=0;i<30;i++)await new Promise(requestAnimationFrame);
              return {fps:Math.round(30000/(performance.now()-start)),domMs:performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd};
            }));
          }
          await capture(role+"-"+path.replaceAll("/","-"));
          if(role==="customer"&&path==="workouts"){
            await page.locator(".exercise-name").first().evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
            await page.locator(".exercise-name").first().click();
            await page.locator("dialog[open]").waitFor();
            await page.waitForTimeout(400);
            await capture("exercise");
            await page.getByLabel("Close guide").click();
            await page.locator("#library").scrollIntoViewIfNeeded();
            await page.waitForTimeout(300);await capture("library");
          }
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow > 1)
          errors.push(
            role + "/" + path + " overflow " + width + " " + overflow,
          );
      }
      if (role === "owner" && path === "membership-plans") {
        await page.locator("[name=name]").fill("Basic");
        await page.locator("[name=duration]").fill("1");
        await page.locator("[name=durationUnit]").selectOption("months");
        await page.locator("[name=pricePaise]").fill("25000");
        await page.getByText("Create plan", { exact: true }).click();
        await page.getByText("Basic", { exact: true }).waitFor();
      }
      if (role === "owner" && path === "memberships") {
        await page.locator("[name=customerId]").selectOption(users.customer.id);
        await page.locator("[name=planId]").selectOption({ label: "Basic" });
        await page.getByText("Create term and invoice").click();
        await page.locator("td").filter({ hasText: "Basic" }).waitFor();
      }
      if (role === "owner" && path === "payments") {
        await page.locator("[name=invoiceId]").selectOption({ index: 1 });
        await page.locator("[name=amountPaise]").fill("15000");
        await page.locator("[name=paymentMethod]").selectOption("cash");
        await page.getByText("Record payment", { exact: true }).click();
        await page.getByText("Print receipt").waitFor();
        if(audit){await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await capture("owner-payments");await page.setViewportSize({width:1440,height:900})}
      }
      if (role === "customer" && path === "payments")
        await page.getByText("partially paid", { exact: true }).waitFor();
      if (role === "trainer" && path === "workouts/create") {
        if(audit) await page.setViewportSize({width:390,height:844});
        await page
          .locator("select[name=customerId]")
          .selectOption(users.customer.id);
        await page.locator("[name=planName]").fill("Strength");
        await page.locator("[name=goal]").fill("Strength");
        const next=()=>page.getByRole("button",{name:"Continue",exact:true}).click();
        if(audit){await next();await next();}
        await page.getByText("Add exercise",{exact:true}).click();
        await page.getByLabel("focus", { exact: true }).fill("Lower body");
        await page.getByLabel("name", { exact: true }).fill("Squat");
        if(audit){await next();await capture("trainer-review")}
        await page.locator("[name=activate]").check();
        await page.getByText("Save version").click();
        await page.waitForURL(url + "/trainer/workouts");
        if(audit)await page.setViewportSize({width:1440,height:900});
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
  await page.goto(url + "/register");
  await page.waitForSelector("#root input[type=email]");
  assert.equal(await page.locator("#dietPreference").count(),0);
  const email = "registration@example.org";
  for (const [name, value] of Object.entries({
    name: "New customer",
    email,
    mobile: "9000000008",
    confirmMobile: "9000000008",
    password,
    confirmPassword: password,
  })) {
    await page.locator('[name="' + name + '"]').fill(value);
  }
  await page.locator("button[type=submit]").click();
  const input = page.getByLabel("Six-digit email verification code");
  await input.waitFor();
  assert.equal((await User.findOne({email})).dietPreference,undefined);
  await input.evaluate((el, code) => {
    const data = new DataTransfer();
    data.setData("text", code);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, inbox.get(email));
  await page.waitForURL(url + "/onboarding");
  for (const [id, value] of [
    ["age", "24"],
    ["height", "175"],
    ["weight", "74.5"],
  ])
    await page.fill("#on-" + id, value);
  const choose = (text) => page.getByText(text, { exact: true }).last().click();
  async function checkPictures(count){
    const photos=page.locator(".intake-photo img");
    await photos.first().waitFor();
    assert.equal(await photos.count(),count);
    for(const img of await photos.all()){
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el=>el.decode());
      assert.ok(await img.evaluate(el=>el.naturalWidth>0&&/\.(avif|webp)$/.test(el.currentSrc)));
    }
  }
  await checkPictures(1);
  await choose("feet");
  await choose("cm");
  assert.equal(await page.inputValue("#on-height"), "175");
  await choose("Continue");
  await checkPictures(5);
  await page.selectOption("select", "other");
  for (const text of [
    "Female",
    "Beginner",
    "Continue",
    "Calisthenic",
    "Continue",
    "Vegetarian",
    "Continue",
    "Custom duration",
  ]) {
    if(text==="Calisthenic")await checkPictures(6);
    if(text==="Custom duration")await checkPictures(4);
    if(text==="Vegetarian"){
      await checkPictures(2);
      assert.equal(await page.locator(".onboard-option.selected").count(),0);
      await choose("Continue");
      await page.getByText("Please complete all choices.").waitFor();
    }
    await choose(text);
  }
  await page.fill("#on-custom", "5");
  await choose("Continue");
  await checkPictures(3);
  await choose("Home");
  const posted=page.waitForResponse(r=>r.url().endsWith("/workout/jobs") && r.request().method()==="POST");
  await choose("Build my plan");
  const response=await posted;
  console.log("generation",response.status());
  if(response.status()>=400)console.log((await response.json()).message);
  if(process.env.TEST_QUEUE_URL){
    await page.getByText(/Workout plan .*accepted|Workout plan .*waiting/).first().waitFor();
    await page.reload();
    await page.getByText(/Workout plan .*waiting/).first().waitFor();
    worker=await startWorker();
  }
  await page.waitForURL(url + "/customer/dashboard");
  await page.goto(url+"/customer/workout-history");
  await page.locator("details summary").first().click();
  await page.getByText("Week 1",{exact:true}).first().waitFor();
  await page.getByText("Next weeks",{exact:true}).click();
  await page.getByText("Week 9",{exact:true}).first().waitFor();
  await page.goto(url + "/customer/workouts");
  await page.locator(".exercise-name").first().click();
  await page.locator("#exerciseAvatar").waitFor();
  await page.locator(".avatar-controls button").first().click();
  await page.keyboard.press("Escape");
  await page.locator(".exercise-name").first().click();
  await choose("Mark exercise complete");
  await page.getByLabel("Undo completion Push-up").waitFor();
  await page.reload();
  await page.getByLabel("Undo completion Push-up").waitFor();
  console.log(
    "Signup, OTP paste, six steps, guide, completion and reload checked",
  );
  // Drive the real SDK parser and browser stream with an isolated, gated SSE fixture.
  const originalFetch=globalThis.fetch;
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  try {
    process.env.ANTHROPIC_API_KEY="fixture-only";
    globalThis.fetch=async () => new Response(new ReadableStream({
      async start(controller){
        const event=data=>controller.enqueue(new TextEncoder().encode("event: "+data.type+"\ndata: "+JSON.stringify(data)+"\n\n"));
        event({type:"content_block_delta",index:0,delta:{type:"text_delta",text:"Fixture first"}});
        await gate;
        event({type:"content_block_delta",index:0,delta:{type:"text_delta",text:" second"}});
        event({type:"message_stop"});
        controller.close();
      }
    }),{headers:{"content-type":"text/event-stream"}});
    await page.reload();
    await page.getByLabel("Open GymForge assistant").click();
    const chat=page.getByLabel("Ask Forge Assistant");
    await chat.fill("Suggest a warm up routine");
    await chat.press("Enter");
    await page.getByText("Fixture first",{exact:false}).waitFor();
    release();
    await page.getByText("Fixture first second",{exact:true}).waitFor();
    console.log("Gated model stream reached Chrome before completion");
  }finally{release();globalThis.fetch=originalFetch;process.env.ANTHROPIC_API_KEY=""}
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await worker?.close();
  await closeQueue();
  await browser?.close();
  closeShared();
  server.close();
  await mongoose.disconnect();
  await repl.stop();
}
