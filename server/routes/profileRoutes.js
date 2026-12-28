import { authorizeRoles } from "../middleware/access.js";
import express from "express";
import { getMeProfile, updateMeProfile } from "../controllers/profileController.js";
import protect from "../middleware/protect.js";

const router = express.Router();

router.use(protect, authorizeRoles("customer"));
router.get("/me", getMeProfile);
router.patch("/me", updateMeProfile);

export default router;
