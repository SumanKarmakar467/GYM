import { limit } from "../services/shared.js";
export default async function rateLimiter(req, res, next) {
  if (
    !req.path.startsWith("/api/") ||
    req.path.startsWith("/api/health") ||
    req.path === "/api/auth/logout"
  )
    return next();
  try {
    await limit("edge", req.ip, 1800);
    next();
  } catch (e) {
    next(e);
  }
}
