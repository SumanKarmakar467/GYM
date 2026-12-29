import { chromium } from "../../client/node_modules/playwright-core/index.mjs";
import express from "express";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
const app = express();
app.use(express.static(dist));
app.get("*", (req, res) => res.sendFile(dist + (["/login","/register"].includes(req.path)?req.path.slice(1):"spa")+".html"));
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-webgl"],
});
try {
  for (const [width,height] of [[320,568],[360,800],[390,844],[768,1024],[820,1180],[1024,768],[1366,926],[1440,850],[1920,1080]]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: width === 360 ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) =>
      r.request().url().startsWith(url) ? r.continue() : r.abort(),
    );
    for (const path of [
      "/",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
    ]) {
      await page.goto(url + path);
      await page.locator("h1").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      if (width === 1440)
        await page.screenshot({
          path: ".cache/gold-" + (path.slice(1) || "home") + ".png",
        });
      if (width === 360 && path === "/login")
        await page.screenshot({ path: ".cache/mobile-login.png" });
      if (path === "/") {
        await page.locator(".silk-loaded").waitFor();
        assert.equal(await page.locator(".silk-bottom,.dither-hint").count(),0);
        assert.equal(await page.locator(".role-card").count(), 3);
        if (width === 360)
          await page.screenshot({ path: ".cache/mobile-home.png" });
        await page.evaluate(() =>
          document
            .querySelector("#roles")
            .scrollIntoView({ behavior: "instant" }),
        );
        await page.locator(".topography-active #topographyFallback").waitFor();
        assert.equal(
          await page.locator("#topographyLayer").getAttribute("data-renderer"),
          "fallback",
        );
        await page.locator("#terrainMotion").click();
        await page.locator("#terrainMotion").click();
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await page.locator("#topographyLayer").waitFor({ state: "hidden" });
      } else if (path === "/login") {
        assert.equal(await page.locator(".login-card").count(), 3);
        await page.locator('[data-role="customer"]').click();
        await page.getByLabel("Show password").click();
        assert.equal(
          await page.locator('[name="password"]').getAttribute("type"),
          "text",
        );
      } else if (path === "/register")
        assert.equal(await page.locator('[name="role"]').count(), 0);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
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
