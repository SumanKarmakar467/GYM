import { handle } from "../controllers/workspace.js";
import { requireGymAccess } from "../middleware/access.js";
import express from "express";
import { getAdminActivity, getAdminOverview, getAdminUsers } from "../controllers/adminController.js";
import adminOnly from "../middleware/adminOnly.js";
import protect from "../middleware/protect.js";

const router = express.Router();

router.use(protect, adminOnly, requireGymAccess);

router.get("/overview", handle(getAdminOverview));
router.get("/users", handle(getAdminUsers));
router.get("/activity", handle(getAdminActivity));

export default router;
