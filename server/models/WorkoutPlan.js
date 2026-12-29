import mongoose from "mongoose";
import { createHybridModel } from "../utils/localModel.js";

const exerciseSchema = new mongoose.Schema(
  {
    guideId:String,
    name: { type: String, required: true },
    weightKg: Number,
    instructions: String,
    sets: { type: Number, default: 3 },
    reps: { type: String, required: true },
    rest: { type: String, default: "60s" },
    notes: { type: String, default: "" },
  },
  { _id: false },
);

const daySchema = new mongoose.Schema(
  {
    dayName: { type: String, required: true },
    focus: { type: String, required: true },
    isRestDay: { type: Boolean, default: false },
    warmup: { type: String, default: "" },
    exercises: { type: [exerciseSchema], default: [] },
    cooldown: { type: String, default: "" },
  },
  { _id: false },
);

const weekSchema = new mongoose.Schema(
  {
    weekNumber: { type: Number, required: true },
    theme: { type: String, default: "" },
    days: { type: [daySchema], default: [] },
  },
  { _id: false },
);

const workoutPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    source: { type: String, enum: ["ai", "trainer", "self"], default: "ai" },
    createdBy: mongoose.Schema.Types.ObjectId,
    assignedTrainerId: mongoose.Schema.Types.ObjectId,
    gymId: mongoose.Schema.Types.ObjectId,
    version: { type: Number, default: 1 },
    status: { type: String, enum: ["active", "draft", "completed", "archived"], default: "active" },
    effectiveFrom: String,
    endDate: String,
    trainerNotes: String,
    requestId:String,
    planName: { type: String, required: true },
    goal: { type: String, required: true },
    level: { type: String, default: "" },
    daysPerWeek: { type: String, default: "" },
    durationLabel: { type: String, default: "" },
    equipment: { type: String, default: "" },
    environment: { type: String, required: true },
    durationWeeks: { type: Number, required: true },
    generatedAt: { type: Date, default: Date.now },
    weeks: { type: [weekSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

workoutPlanSchema.index({ userId: 1, status: 1, source: 1 });
workoutPlanSchema.index({userId:1,requestId:1},{unique:true,partialFilterExpression:{requestId:{$type:"string"}}});
workoutPlanSchema.index({userId:1,createdAt:-1,_id:-1},{name:"plan_library_v4"});
const WorkoutPlan = createHybridModel(mongoose.model("WorkoutPlan", workoutPlanSchema), "workout-plans", {
  weeks: [],
});

export default WorkoutPlan;
