import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false, envDir: false,
  optimizeDeps: { entries: ["tests/interactions.jsx"] },
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", port: 0, hmr: false },
});
await vite.listen();
let browser;
try {
  browser = await chromium.launch({channel:"chrome"});
  const page = await browser.newPage({viewport:{width:390,height:844}});
  const origin = vite.resolvedUrls.local[0];
  page.on("pageerror", console.error);
  page.setDefaultTimeout(30000);
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url === origin) return route.fulfill({contentType:"text/html",body:'<div id="root"></div><script type="module" src="/tests/interactions.jsx"></script>'});
    return url.startsWith(origin) ? route.continue() : route.abort();
  });
  await page.goto(origin);
  await page.waitForSelector(".pending-grid[aria-busy=true]");
  await page.evaluate(()=>window.showData());
  await page.waitForSelector(".workspace-ready");
  assert.equal(await page.locator(".pending-grid").count(),0);
  console.log("1 Skeleton replaced by content");
  await page.getByRole("button",{name:"invited",exact:true}).click();
  assert.equal(await page.locator(".status-track [aria-pressed=true]").innerText().then(s=>s.toLowerCase()),"invited");
  assert.match(await page.locator(".status-track > span").getAttribute("style"),/200%/);
  console.log("2 Selected filter and indicator agree");
  const price=page.locator(".plan-price");
  assert.match(await price.innerText(),/300\.00/);
  await page.getByRole("switch").press("Space");
  assert.match(await price.innerText(),/100\.00 \/ month/);
  console.log("3 Keyboard toggle shows the correct rate");
  const menu=page.locator("#mobileMenu");
  await menu.click();
  await page.waitForSelector(".main-nav.open");
  assert(await page.locator(".main-nav").evaluate(el=>parseFloat(el.style.transformOrigin)>300));
  await page.keyboard.press("Escape");
  assert(await menu.evaluate(el=>el===document.activeElement));
  console.log("4 Menu opens at trigger and restores focus");
  const save=page.locator(".gf-primary");
  await save.click();
  assert(await save.isDisabled());
  assert.equal(await save.getAttribute("aria-busy"),"true");
  await page.evaluate(()=>window.finish(true));
  await page.waitForSelector(".gf-primary:enabled");
  console.log("5 Submit stays locked until completion");
  const hold=page.locator(".hold-access");
  await hold.click({delay:350});
  await hold.hover();
  await page.mouse.down();
  await page.mouse.move(1,1);
  await page.mouse.up();
  assert.equal(await page.evaluate(()=>window.changes.length),0);
  await hold.click({delay:1100});
  assert.deepEqual(await page.evaluate(()=>window.changes),[["accounts/fixture",{accountStatus:"inactive"},"patch"]]);
  console.log("6 Early release and drag cancel, full hold submits once");
  await page.setViewportSize({width:320,height:640});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  console.log("Audit 1 No page overflow at 320px");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForSelector(".motion-paused");
  assert.equal(await price.evaluate(el=>getComputedStyle(el).animationName),"none");
  console.log("Audit 2 Reduced motion disables price animation");
  await page.getByRole("switch").press("Enter");
  assert.match(await price.innerText(),/300\.00$/);
  console.log("Audit 3 Original price restored without rounding drift");
  await menu.click();
  await page.mouse.click(15,550);
  assert.equal(await menu.getAttribute("aria-expanded"),"false");
  console.log("Audit 4 Outside click closes navigation");
  const dialog = page.waitForEvent("dialog");
  const key = hold.press("Enter");
  await (await dialog).dismiss();
  await key;
  assert.equal(await page.evaluate(()=>window.changes.length),1);
  console.log("Audit 5 Keyboard confirmation can be declined");
  await hold.hover();
  await page.mouse.down();
  await page.keyboard.press("Escape");
  await page.waitForSelector('.hold-access[data-holding="false"]');
  await page.mouse.up();
  assert.equal(await page.evaluate(()=>window.changes.length),1);
  console.log("Audit 6 Escape cancels an active hold");
} finally {
  await browser?.close();
  await vite.close();
}
