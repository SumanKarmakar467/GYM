import { userLimits } from "../services/shared.js";
import { active } from "../services/session.js";
import User from "../models/User.js";
import {
  getAccessTokenFromRequest,
  verifyAccessToken,
} from "../services/tokenService.js";

const protect = async (req, res, next) => {
  try {
    const token = getAccessTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.id).select(
      "+passwordHash +sessionId +sessionUntil +sessionRole",
    );

    if (
      !user ||
      !(user.sessionUntil > Date.now()) ||
      user.sessionRole !== user.role ||
      decoded.type !== "access" ||
      !decoded.sid ||
      decoded.sid !== user.sessionId
    ) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (
      req.headers["x-gymforge-user"] &&
      req.headers["x-gymforge-user"] !== String(user._id)
    )
      return res
        .status(403)
        .json({ message: "Account changed. Sign in again." });
    if (!active(user))
      return res.status(403).json({ message: "Account unavailable" });
    req.user = user;
    await userLimits(req);
    return next();
  } catch (e) {
    if (e.statusCode) return next(e);
    if (/Mongo/.test(e.name)) return next(e);
    return res.status(401).json({ message: "Unauthorized" });
  }
};

export default protect;
