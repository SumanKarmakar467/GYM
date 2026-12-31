import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";
import { fileURLToPath } from "node:url";

const server = await preview({root:fileURLToPath(new URL("../", import.meta.url)),configFile:false,preview:{port:0,host:"127.0.0.1"}});
const url=server.resolvedUrls.local[0];
let browser;
try {
  browser=await chromium.launch({channel:"chrome"});
  for(const width of [320,390,768,900,1366]){
    const page=await browser.newPage({viewport:{width,height:844}});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    let attempts=0;
    await page.route("**/*", async route=>{
      const request=route.request(), target=new URL(request.url());
      if (target.pathname==="/api/auth/register") {
        assert.equal(request.postDataJSON().mobile,"9000000001");
        attempts++;
        return route.fulfill(attempts===1?{status:409,json:{message:"Email already registered."}}:{status:202,json:{}});
      }
      if(target.pathname==="/api/auth/otp/status")
        return route.fulfill({json:{role:"customer",destination:"t***@example.org",serverTime:Date.now(),expiresAt:Date.now()+300000,resendAt:Date.now()+60000}});
      if(target.pathname.startsWith("/api/")) return route.fulfill({status:401,json:{}});
      return request.url().startsWith(url)?route.continue():route.abort();
    });
    await page.goto(url+"register");
    await page.waitForSelector("#root #signupForm");
    const menu=page.locator("#root #mobileMenu");
    if(width<=820) await menu.click();
    const button=page.locator("#root .download-app:visible").first();
    await button.click();
    await page.waitForSelector("dialog[open]");
    await page.keyboard.press("Escape");
    await page.evaluate(()=>{
      const event=new Event("beforeinstallprompt",{cancelable:true});
      event.prompt=()=>{window.promptCount=(window.promptCount||0)+1;};
      event.userChoice=Promise.resolve({outcome:"dismissed"});
      window.dispatchEvent(event);
    });
    await button.click();
    assert.equal(await page.evaluate(()=>window.promptCount),1);
    await button.click();
    await page.waitForSelector("dialog[open]");
    await page.keyboard.press("Escape");
    if(width<=820) await page.keyboard.press("Escape");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert(await page.evaluate(()=>[...document.querySelectorAll(".nav-wrap .brand,.nav-actions button,.nav-actions a,#signupForm input")].every(el=>el.getBoundingClientRect().right<=innerWidth+1)));
    if(width===390){
      for(const [id,value] of Object.entries({fullName:"Test customer",email:"test@example.org",mobile:"+91 90000 00001",confirmMobile:"9000000001",signupPassword:"Example-test-123",confirmPassword:"Example-test-123"}))
        await page.fill("#"+id,value);
      await page.click("#signupForm button[type=submit]");
      await page.waitForSelector(".signup-error a");
      await page.click("#signupForm button[type=submit]");
      await page.waitForURL("**/verify");
      await page.waitForSelector(".code-slots");
      await page.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
      await page.waitForSelector(".download-app",{state:"detached"});
      const check=await page.evaluate(async()=>{
        const sw=await navigator.serviceWorker.ready;
        const res=await fetch(document.querySelector("link[rel=manifest]").href);
        const manifest=await res.json();
        return [sw.active.state,manifest.display,await Promise.all(manifest.icons.map(async i=>(await fetch(i.src)).ok))];
      });
      assert.equal(check[0],"activated");
      assert.equal(check[1],"standalone");
      assert(check[2].every(Boolean));
      const privateCache=await page.evaluate(async()=>{
        const urls=await Promise.all((await caches.keys()).map(async k=>
          (await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)));
        return urls.flat().filter(path=>/^\/(api|owner|trainer|customer|verify|register)(\/|$)/.test(path));
      });
      assert.deepEqual(privateCache,[]);
      await page.context().setOffline(true);
      await page.goto(url+"login");
      await page.getByText("You're offline").waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(width,"passed");
    await page.close();
  }
} finally {await browser?.close();server.httpServer.close();}
