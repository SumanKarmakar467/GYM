import { useSyncExternalStore } from "react";

const listeners = new Set();
let promptEvent;
let state = "manual";
function update(next) {
  state = next;
  listeners.forEach(listener => listener());
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
if (typeof window !== "undefined") {
  const standalone = window.matchMedia("(display-mode: standalone)");
  if (standalone.matches || navigator.standalone) state = "installed";
  window.addEventListener("beforeinstallprompt", event => {
    if (state === "installed") return;
    event.preventDefault();
    promptEvent = event;
    update("ready");
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    update("installed");
  });
}
async function install() {
  if (!promptEvent) return false;
  const event = promptEvent;
  promptEvent = null;
  update("prompting");
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") update("installed");
    return true;
  } catch {
    return false;
  } finally {
    if (state === "prompting") update("manual");
  }
}
export function usePWAInstall() {
  const status = useSyncExternalStore(subscribe, () => state, () => "manual");
  return { status, install };
}
