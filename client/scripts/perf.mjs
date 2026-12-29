import { chromium } from "playwright-core";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import express from "../../server/node_modules/express/index.js";
import path from "node:path";
const base = path.resolve(process.argv[2] || "dist"),
  app = express();
if (process.env.GZIP === "1")
  app.use((req, res, next) => {
    if (!/^\/assets\/[A-Za-z0-9_.-]+\.(js|css)$/.test(req.path)) return next();
    res
      .type(path.extname(req.path))
      .set({
        "Cache-Control": "public,max-age=31536000,immutable",
        "Content-Encoding": "gzip",
        Vary: "Accept-Encoding",
      })
      .send(gzipSync(readFileSync(path.join(base, req.path))));
  });
app.use(
  express.static(base, {
    maxAge: 31536000000,
    setHeaders(res, file) {
      if (file.endsWith(".html")) res.setHeader("Cache-Control", "no-store");
    },
  }),
);
app.get("*", (req, res) => res.sendFile(path.join(base, "index.html")));
const server = app.listen(0, "127.0.0.1");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-webgl"],
});
try {
  for (let n = 0; n < 3; n++) {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      reducedMotion: "reduce",
    });
    const dev = await page.context().newCDPSession(page);
    await dev.send("Network.enable");
    await dev.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await dev.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 180,
      downloadThroughput: 187500,
      uploadThroughput: 93750,
    });
    await page.addInitScript(() => {
      window.metrics = { cls: 0, long: 0 };
      for (const type of [
        "largest-contentful-paint",
        "layout-shift",
        "longtask",
      ])
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (type === "largest-contentful-paint")
              window.metrics.lcp = Math.round(e.startTime);
            if (type === "layout-shift" && !e.hadRecentInput)
              window.metrics.cls += e.value;
            if (type === "longtask") window.metrics.long++;
          }
        }).observe({ type, buffered: true });
    });
    for (const cache of ["cold", "warm"]) {
      await page.goto("http://127.0.0.1:" + server.address().port + "/", {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector("#heroArt", { timeout: 60000 });
      await page.waitForLoadState("networkidle", { timeout: 65000 });
      console.log(
        cache,
        JSON.stringify(
          await page.evaluate(() => ({
            ...window.metrics,
            ttfb: Math.round(
              performance.getEntriesByType("navigation")[0].responseStart,
            ),
            requests: performance.getEntriesByType("resource").length,
            bytes: performance
              .getEntriesByType("resource")
              .reduce((n, e) => n + e.transferSize, 0),
          })),
        ),
      );
    }
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}
