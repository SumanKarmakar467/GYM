import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";
import { fileURLToPath } from "node:url";
const server = await preview({root:fileURLToPath(new URL("../", import.meta.url)),configFile:false,preview:{port:0,host:"127.0.0.1"}});
const url=server.resolvedUrls.local[0];
const browser=await chromium.launch({channel:"chrome",args:["--disable-webgl"]});
try {
  for(const [width,role] of [[360,"customer"],[320,"owner"],[390,"trainer"],[768,"owner"]]){
    const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:"block",reducedMotion:"reduce"});
    page.setDefaultTimeout(10000);
    page.on("pageerror",console.error);
    await page.route("**/*",r=>{
      const u=new URL(r.request().url());
      if(u.pathname.endsWith("/auth/me"))return r.fulfill({json:{user:{id:"test",name:"Sample Member",role,isOnboarded:true}}});
      if(u.pathname.startsWith("/api/"))return r.fulfill({json:{notifications:[],incoming:[],log:[],memberships:[],plans:[],invoices:[],payments:[],today:"2026-12-31"}});
      return u.href.startsWith(url)?r.continue():r.abort();
    });
    await page.goto(url+"register");
    await page.waitForSelector("#root #signupForm");
    await page.click("#root #mobileMenu");
    await page.waitForSelector(".mobile-actions .download-app");
    await page.keyboard.press("Escape");
    await page.goto(url+role+"/notifications");
    const dock=page.locator(".workspace-dock");
    await page.getByText("Message activity",{exact:true}).waitFor(); await dock.waitFor();
    assert.equal(await dock.locator("a").count(),5);
    assert(await dock.evaluate(el=>[...el.children].every(c=>c.clientWidth>=44&&c.clientHeight>=44&&c.scrollWidth<=c.clientWidth+1)));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator(".workspace-topbar [aria-label='Open GymForge assistant']").click();
    await page.waitForSelector(".chat-dialog[open]");
    await page.keyboard.press("Escape");
    await page.getByLabel("Toggle workspace menu").click();
    await page.getByLabel("Close navigation").click();
    await page.waitForSelector(".workspace-main:not([inert])");
    console.log(role,width,"passed");
    await page.close();
  }
}finally{await browser.close(); server.httpServer.close()}



