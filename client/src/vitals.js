import { onCLS, onINP, onLCP, onTTFB, onFCP } from "web-vitals";
import api from "./api/api";
const area = location.pathname.split("/")[1] || "landing";
const route = [
  "landing",
  "login",
  "register",
  "customer",
  "owner",
  "trainer",
  "onboarding",
].includes(area)
  ? area
  : "other";
const values = new Map();
function flush() {
  if (
    !values.size ||
    localStorage.getItem("gymforge:performance-consent") !== "yes"
  )
    return;
  const metrics = Array.from(values.values());
  values.clear();
  fetch(api.getUri({ url: "/vitals" }), {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "Content-Type": "application/json", "X-GymForge": "1" },
    body: JSON.stringify({
      route,
      device: innerWidth < 768 ? "mobile" : "desktop",
      metrics,
    }),
  }).catch(() => {});
}
for (const observe of [onCLS, onINP, onLCP, onTTFB, onFCP])
  observe(({ name, value }) => values.set(name, { name, value }));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) queueMicrotask(flush);
});
addEventListener("pagehide", flush);
