import {submitPlan,planStatus} from "../services/planQueue.js";
import { authorizeRoles } from "../middleware/access.js";
import express from "express";
import { deleteMyPlan, generatePlan, getMyPlan } from "../controllers/workoutController.js";
import protect from "../middleware/protect.js";

const router = express.Router();

router.use(protect, authorizeRoles("customer"));
router.post("/jobs",submitPlan);
router.get("/jobs/:id",planStatus);
router.post("/generate", generatePlan);
router.get("/me", getMyPlan);
router.delete("/me", deleteMyPlan);

export default router;
