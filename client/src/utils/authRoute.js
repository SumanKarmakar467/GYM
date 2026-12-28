export function getPostAuthRoute(user, from) {
  if (!["customer", "trainer", "owner"].includes(user?.role)) return "/login";
  if (user.role === "customer" && !user.isOnboarded) return "/onboarding";
  const root = "/" + user.role + "/";
  return typeof from === "string" && from.startsWith(root) && /^\/[a-z0-9/-]+$/.test(from)
    ? from
    : root + "dashboard";
}
