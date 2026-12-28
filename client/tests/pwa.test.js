import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("upgrade removes legacy private data while keeping public assets",async()=>{
  const removed=[];
  let activate;
  vm.runInNewContext(readFileSync(new URL("../public/clear-private.js",import.meta.url),"utf8"),{
    self:{addEventListener(event,callback){assert.equal(event,"activate");activate=callback}},
    caches:{delete:async key=>removed.push(key)}
  });
  let done;
  activate({waitUntil:promise=>done=promise});
  await done;
  assert.deepEqual(removed.sort(),["auth-cache","todos-cache","workout-cache"]);
});
test("Workbox configuration isolates API requests and retains install metadata",()=>{
  const config=readFileSync(new URL("../vite.config.js",import.meta.url),"utf8");
  assert.match(config,/NetworkOnly/);
  assert.match(config,/pathname\.startsWith\("\/api\/"\)/);
  assert.doesNotMatch(config,/NetworkFirst|CacheFirst/);
  assert.match(config,/display: "standalone"/);
  assert.match(config,/clear-private\.js/);
});