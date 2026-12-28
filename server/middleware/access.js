import mongoose from "mongoose";
import { Gym, TrainerAssignment } from "../models/gym.js";
import User from "../models/User.js";
export const authorizeRoles =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ message: "Forbidden" });
export async function requireGymAccess(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: "MongoDB unavailable" });
    const { gymId, role, _id } = req.user;
    if (gymId) req.gym = await Gym.findOne({ _id: gymId, ...(role === "owner" ? { ownerId: _id } : {}) });
    if (!req.gym && (gymId || role !== "customer"))
      return res.status(403).json({ message: "Gym access denied" });
    next();
  } catch (e) {
    next(e);
  }
}
export async function requireTrainerAssignment(req, res, next) {
  try {
    const { gymId, _id: trainerId } = req.user;
    const customerId = req.params.customerId;
    if (
      mongoose.isObjectIdOrHexString(customerId) &&
      (await TrainerAssignment.exists({ gymId, trainerId, customerId, status: "active" }))
    )
      req.customer = await User.findOne({
        _id: customerId,
        gymId,
        role: "customer",
        accountStatus: "active",
      }).select("name shareFitness dailyGoal");
    if (!req.customer) return res.status(404).json({ message: "Customer unavailable" });
    next();
  } catch (e) {
    next(e);
  }
}
