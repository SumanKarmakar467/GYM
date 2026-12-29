import mongoose from "mongoose";
import { createHybridModel } from "../utils/localModel.js";

const onboardingProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    startingWeightKg: { type: Number, min: 20,max:500 },
    targetWeightKg: { type: Number, min: 20, max: 500 },
    fitnessObjective: {
      type: String,
      enum: ["fat_loss", "muscle_gain", "weight_gain", "strength", "endurance", "general_fitness"],
    },
    targetPhysiqueDescription: String,
    experienceLevel: String,
    preferences: String,
    durationMonths:Number,guideAvatar:{type:String,enum:["male","female"]},
    age: { type: Number, required: true, min: 13, max: 100 },
    weightKg: { type: Number, required: true, min: 20, max: 500 },
    heightCm: { type: Number, required: true, min: 120, max: 260 },
    gender: { type: String, enum: ["male", "female", "other"], required: true },
    goal: {
      type: String,
      enum: ["bodybuilder", "calisthenics", "powerlifter", "crossfit", "athlete","lean"],
      required: true,
    },
    environment: { type: String, enum: ["gym", "home","mixed"], required: true },
    durationWeeks: { type: Number, min:1,max:522, required: true },
    planRevision: Number,
    dietPreference: { type: String, enum: ["veg", "non-veg"] },
  },
  { timestamps: true, versionKey: false },
);

const OnboardingProfile = createHybridModel(
  mongoose.model("OnboardingProfile", onboardingProfileSchema),
  "onboarding-profiles",
);

export default OnboardingProfile;
