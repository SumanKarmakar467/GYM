import {streamChat} from "../services/chatStream.js";
import {activity,ask,draft,dispatch,preferences as contact} from "../services/forge.js";
import { directory } from "../services/directory.js";
import { Router } from "express";
import protect from "../middleware/protect.js";
import { authorizeRoles, requireGymAccess, requireTrainerAssignment } from "../middleware/access.js";
import { handle } from "../controllers/workspace.js";
import { overview, saveSteps, saveWeight, preferences } from "../services/customer.js";
import { planLibrary, planWeeks, roster, fitness, saveTrainer, savePlan } from "../services/coaching.js";
import {
  invite,
  editAccount,
  createPlan,
  settings,
  business,
  assign,
  attendance,
} from "../services/owner.js";
import { recordPayment, enroll, notify } from "../services/ledger.js";
import { Notification } from "../models/gym.js";
import { str, id } from "../validators/input.js";
import { nonce } from "../services/session.js";
const router = Router();
function group(role) {
  const r = Router();
  router.use("/" + role, protect, authorizeRoles(role), requireGymAccess, r);
  return r;
}
const customer = group("customer");
customer.get("/dashboard", handle(overview));
customer.get("/plans",handle(planLibrary));
customer.get("/plans/:id/weeks",handle(planWeeks));
customer.put("/steps", handle(saveSteps));
customer.post("/weights", handle(saveWeight));
customer.put("/preferences", handle(preferences));
customer.patch(
  "/notifications",
  handle(({ user, body }) =>
    Notification.updateMany(
      { customerId: user._id, readAt: null, ...(body.id ? { _id: id(body.id) } : {}) },
      { readAt: new Date() },
    ),
  ),
);
const trainer = group("trainer");
trainer.get("/customers", handle(directory));
trainer.get("/dashboard", handle(roster));
trainer.put("/profile", handle(saveTrainer));
trainer.use("/customers/:customerId", requireTrainerAssignment);
trainer.get(
  "/customers/:customerId",
  handle(async (req) => ({
    ...(await fitness(req.customer, req.user.gymId, req.user)),
    gym: { timezone: req.gym.timezone },
  })),
);
trainer.post("/customers/:customerId/workouts", handle(savePlan));
trainer.post(
  "/customers/:customerId/feedback",
  handle((req) =>
    notify(req.customer._id, "feedback:" + req.user._id + ":" + nonce(), str(req.body.message, 1000)),
  ),
);
const owner = group("owner");
owner.get("/accounts", handle(directory));
owner.get("/dashboard", handle(business));
owner.post("/invitations", handle(invite));
owner.patch("/accounts/:id", handle(editAccount));
owner.post("/assignments", handle(assign));
owner.post("/membership-plans", handle(createPlan));
owner.post("/memberships", handle(enroll));
owner.post("/payments", handle(recordPayment));
owner.post("/attendance", handle(attendance));
owner.put("/settings", handle(settings));
for(const r of [customer,trainer,owner]){
r.get("/forge",handle(activity));r.post("/forge/chat",(req,res,next)=>req.get("accept")?.includes("application/x-ndjson")?streamChat(req,res,next):handle(ask)(req,res,next));r.post("/forge/contact",handle(contact))
r.post("/forge/draft",handle(draft));r.post("/forge/confirm",handle(req=>dispatch(req)))
r.patch("/forge/read",handle(({user})=>Notification.updateMany({customerId:user._id,readAt:null},{readAt:new Date()})))
}
export default router;
