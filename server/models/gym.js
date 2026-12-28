import mongoose from "mongoose";
const { Schema } = mongoose;
const id = { type: Schema.Types.ObjectId, required: true },
  ref = Schema.Types.ObjectId;
const money = { type: Number, min: 1, required: true, validate: Number.isSafeInteger };
const scope = { gymId: id, customerId: id };
function model(name, fields, indexes = []) {
  const schema = new Schema(fields, { timestamps: true, versionKey: false });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
}
const unique = { unique: true };
export const Gym = model(
  "Gym",
  {
    ownerId: id,
    name: String,
    address: String,
    contact: String,
    currency: { type: String, default: () => process.env.GYM_CURRENCY || "INR" },
    timezone: { type: String, default: () => process.env.GYM_TIMEZONE || "Asia/Kolkata" },
    settings: Object,
  },
  [[{ ownerId: 1 }, unique]],
);
export const TrainerProfile = model(
  "TrainerProfile",
  {
    gymId: id,
    userId: id,
    specialization: String,
    experience: Number,
    biography: String,
    availability: String,
    accountStatus: String,
  },
  [[{ userId: 1 }, unique]],
);
export const TrainerAssignment = model(
  "TrainerAssignment",
  {
    ...scope,
    trainerId: id,
    revision: Number,
    assignedBy: id,
    assignedAt: { type: Date, default: Date.now },
    endedAt: Date,
    status: { type: String, enum: ["active", "ended"], default: "active" },
  },
  [
    [{ customerId: 1 }, { unique: true, partialFilterExpression: { status: "active" } }],
    [{ gymId: 1, trainerId: 1, status: 1 }],
  ],
);
export const WeightLog = model(
  "WeightLog",
  {
    customerId: id,
    weightKg: { type: Number, min: 20, max: 500, required: true },
    recordedAt: { type: Date, default: Date.now },
    recordedBy: id,
    notes: String,
  },
  [[{ customerId: 1, recordedAt: -1 }]],
);
export const StepLog = model(
  "StepLog",
  {
    customerId: id,
    date: String,
    steps: { type: Number, min: 0, validate: Number.isInteger },
    dailyGoal: Number,
    source: { type: String, default: "manual" },
    distanceKm: Number,
    estimatedCalories: Number,
    lastSyncedAt: Date,
  },
  [[{ customerId: 1, date: 1 }, unique]],
);
export const WorkoutLog = model(
  "WorkoutLog",
  {
    customerId: id,
    workoutPlanId: id,
    version: Number,
    exerciseId: String,
    exercise: Object,
    setsCompleted: Number,
    repsCompleted: String,
    weightUsed: Number,
    completed: Boolean,
    completedAt: Date,
  },
  [[{ customerId: 1, completedAt: -1 }]],
);
export const MembershipPlan = model(
  "MembershipPlan",
  {
    gymId: id,
    name: String,
    duration: Number,
    durationUnit: { type: String, enum: ["days", "months"] },
    pricePaise: money,
    description: String,
    benefits: [String],
    isActive: { type: Boolean, default: true },
  },
  [[{ gymId: 1 }]],
);
export const Membership = model(
  "Membership",
  {
    ...scope,
    planId: id,
    planName: String,
    pricePaise: money,
    startDate: String,
    endDate: String,
    status: { type: String, enum: ["pending", "active", "expired", "cancelled", "suspended"] },
    createdBy: id,
    renewalOf: ref,
  },
  [[{ gymId: 1, status: 1, endDate: 1 }], [{ gymId: 1, customerId: 1, startDate: 1 }, unique]],
);
export const Invoice = model(
  "Invoice",
  {
    ...scope,
    membershipId: id,
    kind:{type:String,enum:["membership","fine"]},
    invoiceNumber: { type: String, unique: true },
    totalAmountPaise: money,
    dueDate: String,
    revision: { type: Number, default: 0 },
  },
  [[{ gymId: 1, dueDate: 1 }], [{ membershipId: 1 }, unique]],
);
export const Payment = model(
  "Payment",
  {
    ...scope,
    invoiceId: id,
    amountPaise: money,
    paymentMethod: { type: String, enum: ["cash", "upi", "bank_transfer"] },
    transactionReference: String,
    idempotencyKey: { type: String, required: true },
    receiptNumber: { type: String, unique: true },
    status: { type: String, enum: ["recorded", "reversal"] },
    reversalOf: ref,
    recordedBy: id,
    paidAt: Date,
  },
  [
    [{ gymId: 1, idempotencyKey: 1 }, unique],
    [{ gymId: 1, paidAt: 1 }],
    [{ invoiceId: 1 }],
    [{ reversalOf: 1 }, { unique: true, sparse: true }],
  ],
);
export const Attendance = model(
  "Attendance",
  { ...scope, checkInAt: Date, checkOutAt: { type: Date, default: null }, recordedBy: id, source: String },
  [
    [{ gymId: 1, checkInAt: -1 }],
    [
      { gymId: 1, customerId: 1 },
      { unique: true, partialFilterExpression: { checkOutAt: null } },
    ],
  ],
);
export const Notification = model(
  "Notification",
  { customerId: id, event: String, message: String, readAt: Date },
  [[{ customerId: 1, event: 1 }, unique]],
);
export const AuditLog = model("AuditLog", {
  gymId: ref,
  actorId: id,
  action: String,
  recordId: id,
  details: Object,
});

export const Dispatch=model("Dispatch",{actor:id,gymId:id,actorRole:String,recipient:id,action:String,key:String,status:String,task:{type:String,default:null},message:String,destination:String,providerId:String},[[{actor:1,key:1,recipient:1},unique]])
