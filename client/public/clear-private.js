self.addEventListener("activate", (event) =>
  event.waitUntil(
    Promise.all(["auth-cache", "workout-cache", "todos-cache"].map((key) => caches.delete(key))),
  ),
);
