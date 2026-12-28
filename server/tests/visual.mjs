import { chromium } from "../../client/node_modules/playwright-core/index.mjs";
import express from "express";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
const app = express();
app.use(express.static(dist));
app.get("*", (req, res) => res.sendFile(dist + "index.html"));
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ channel: "chrome", args: ["--disable-webgl"] });
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: width === 360 ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    for (const path of ["/", "/login", "/register", "/forgot-password", "/reset-password"]) {
      await page.goto(url + path);
      await page.locator("h1").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      if (width === 1440)
        await page.screenshot({ path: ".cache/gold-" + (path.slice(1) || "home") + ".png" });
      if (width === 360 && path === "/login") await page.screenshot({ path: ".cache/mobile-login.png" });
      if (path === "/") {
        assert.equal(await page.locator("main > section").count(), 7);
        await page
          .locator(".forge-poster")
          .first()
          .evaluate((img) => img.decode());
        if (width === 360) await page.screenshot({ path: ".cache/mobile-home.png" });
        await page.locator("#platform").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
        assert.ok(await page.locator(".field-home").evaluate(el => el.getBoundingClientRect().bottom <= 1));
        await page.getByRole("button", { name: "Trainers", exact: true }).click();
        await page.getByText("Coach between sessions.").waitFor();
        await page.getByRole("button", { name: "Curl", exact: true }).click();
        await page.locator(".figure-stage img").waitFor();
        await page.locator(".figure-stage img").evaluate((img) => img.decode());
        await page.getByRole("button", { name: "Anatomy", exact: true }).click();
        await page.locator(".graphite img").evaluate((img) => img.decode());
        await page.getByLabel("Muscle group").selectOption("lats");
        await page.locator('.graphite img[src$="anatomy-back.webp"]').evaluate((img) => img.decode());
        assert.equal(await page.locator(".movement-options button").count(), 8);
        assert.equal(await page.locator("canvas").count(), 0);
      } else if (path === "/login") {
        await page.getByLabel("Show password").click();
        assert.equal(await page.locator('[name="password"]').getAttribute("type"), "text");
      } else if (path === "/register") assert.equal(await page.locator('[name="role"]').count(), 0);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        path + " overflow at " + width,
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, "public routes and static fallback passed");
  }
} finally {
  await browser.close();
  server.close();
}
