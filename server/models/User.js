import mongoose from "mongoose";
import { createHybridModel } from "../utils/localModel.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobileVerifiedAt:Date,smsConsent:{type:Boolean,default:false},
    mobile: { type: String, select: false, match: /^\+?\d{7,15}$/ },
    role: { type: String, enum: ["customer", "trainer", "owner"], default: "customer", index: true },
    gymId: mongoose.Schema.Types.ObjectId,
    assignmentRevision: Number,
    membershipRevision: Number,
    joinedAt: Date,
    shareFitness: { type: Boolean, default: false },
    dailyGoal: { type: Number, default: 8000 },
    firebaseUid: { type: String, unique: true, sparse: true },
    accountStatus: { type: String, enum: ["active", "invited", "inactive", "suspended"], default: "active" },
    pendingLogin: {type:mongoose.Schema.Types.Mixed,select:false},
    sessionUntil: {type:Date,select:false},
    sessionRole: {type:String,select:false},
    sessionId: { type: String, select: false },
    setupHash: { type: String, select: false, sparse: true, unique: true },
    setupExpires: Date,
    isDemo: Boolean,
    resetHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    passwordHash: { type: String, select: false },
    googleId: { type: String, default: null, index: true },
    avatar: { type: String, default: "" },
    dietPreference: { type: String, enum: ["veg", "non-veg"] },
    isOnboarded: { type: Boolean, default: false },
    refreshToken: { type: String, default: null, select: false },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false, timestamps: true },
);

userSchema.index({"pendingLogin.id":1},{unique:true,sparse:true});
userSchema.index({ gymId: 1, role: 1 });
userSchema.index({gymId:1,role:1,name:1,_id:1},{name:"directory_name_v4"});
const User = createHybridModel(mongoose.model("User", userSchema), "users", {
  role: "customer",
  accountStatus: "active",
  googleId: null,
  avatar: "",
  isOnboarded: false,
  refreshToken: null,
});

export default User;
