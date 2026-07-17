import DietLog from "../models/DietLog.js";
import OnboardingProfile from "../models/OnboardingProfile.js";
import TodoItem from "../models/TodoItem.js";
import UserActivity from "../models/UserActivity.js";
import WorkoutPlan from "../models/WorkoutPlan.js";

const SHOWCASE_EMAIL = "imsumankarmakar@gmail.com";

const toYmd = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDays = (date, days) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

const startOfWeek = (date) => {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const buildShowcasePlan = (userId) => ({
  userId,
  planName: "Suman's 12-Week Forge Split",
  goal: "Build Muscle",
  level: "Advanced",
  daysPerWeek: "",
  durationLabel: "3 months",
  equipment: "Full Gym",
  environment: "gym",
  durationWeeks: 12,
  generatedAt: addDays(new Date(), -86),
  weeks: Array.from({ length: 12 }).map((_, weekIndex) => ({
    weekNumber: weekIndex + 1,
    theme: weekIndex < 4 ? "Foundation Volume" : weekIndex < 8 ? "Progressive Overload" : "Peak Conditioning",
    days: [
      {
        dayName: "Monday",
        focus: "Chest and Triceps",
        isRestDay: false,
        warmup: "Incline walk, band pull-aparts, push-up primer",
        exercises: [
          { name: "Barbell Bench Press", sets: 4, reps: "6-8", rest: "90s", notes: "Pause each first rep." },
          { name: "Incline Dumbbell Press", sets: 3, reps: "8-10", rest: "75s", notes: "Controlled negative." },
          { name: "Cable Fly", sets: 3, reps: "12-15", rest: "60s", notes: "Full stretch and squeeze." }
        ],
        cooldown: "Chest and triceps stretch"
      },
      {
        dayName: "Tuesday",
        focus: "Back and Biceps",
        isRestDay: false,
        warmup: "Scapular pulls and light rows",
        exercises: [
          { name: "Pull-up", sets: 4, reps: "AMRAP", rest: "90s", notes: "Strict reps." },
          { name: "Cable Row", sets: 4, reps: "8-12", rest: "75s", notes: "Pause at torso." },
          { name: "Incline Curl", sets: 3, reps: "10-12", rest: "60s", notes: "Slow eccentric." }
        ],
        cooldown: "Lat and biceps stretch"
      },
      {
        dayName: "Wednesday",
        focus: "Leg Strength",
        isRestDay: false,
        warmup: "Bike, hip mobility, bodyweight squats",
        exercises: [
          { name: "Back Squat", sets: 5, reps: "5", rest: "120s", notes: "Brace hard." },
          { name: "Romanian Deadlift", sets: 4, reps: "8", rest: "90s", notes: "Hinge cleanly." },
          { name: "Standing Calf Raise", sets: 4, reps: "12-15", rest: "45s", notes: "Peak contraction." }
        ],
        cooldown: "Quad, hamstring, and calf stretch"
      },
      {
        dayName: "Thursday",
        focus: "Recovery and Core",
        isRestDay: false,
        warmup: "Easy treadmill walk",
        exercises: [
          { name: "Plank", sets: 3, reps: "60s", rest: "45s", notes: "Ribs down." },
          { name: "Hanging Knee Raise", sets: 3, reps: "12-15", rest: "45s", notes: "No swing." },
          { name: "Mobility Flow", sets: 2, reps: "10 min", rest: "30s", notes: "Move slowly." }
        ],
        cooldown: "Breathing reset"
      },
      {
        dayName: "Friday",
        focus: "Shoulders and Arms",
        isRestDay: false,
        warmup: "Rotator cuff series",
        exercises: [
          { name: "Dumbbell Shoulder Press", sets: 4, reps: "8-10", rest: "75s", notes: "No back arch." },
          { name: "Cable Lateral Raise", sets: 4, reps: "12-15", rest: "45s", notes: "Lead with elbows." },
          { name: "Rope Triceps Pressdown", sets: 3, reps: "12-15", rest: "45s", notes: "Lockout cleanly." }
        ],
        cooldown: "Shoulder capsule stretch"
      },
      {
        dayName: "Saturday",
        focus: "Athletic Conditioning",
        isRestDay: false,
        warmup: "Dynamic full-body prep",
        exercises: [
          { name: "Sled Push", sets: 6, reps: "20m", rest: "60s", notes: "Fast drive." },
          { name: "Kettlebell Swing", sets: 4, reps: "15", rest: "45s", notes: "Hip snap." },
          { name: "Farmer Carry", sets: 4, reps: "40m", rest: "60s", notes: "Tall posture." }
        ],
        cooldown: "Full-body stretch"
      },
      {
        dayName: "Sunday",
        focus: "Rest",
        isRestDay: true,
        warmup: "Walk if desired",
        exercises: [],
        cooldown: "Light mobility"
      }
    ]
  }))
});

const seedShowcaseTodos = async (userId) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = startOfWeek(today);
  const exerciseNames = [
    ["Barbell Bench Press", "Incline Dumbbell Press", "Cable Fly"],
    ["Pull-up", "Cable Row", "Incline Curl"],
    ["Back Squat", "Romanian Deadlift", "Standing Calf Raise"],
    ["Plank", "Hanging Knee Raise", "Mobility Flow"],
    ["Dumbbell Shoulder Press", "Cable Lateral Raise", "Rope Triceps Pressdown"],
    ["Sled Push", "Kettlebell Swing", "Farmer Carry"]
  ];

  const todos = [];
  for (let offset = -90; offset <= 21; offset += 1) {
    const date = addDays(today, offset);
    const day = date.getDay();
    if (day === 0) continue;

    const dayIndex = day - 1;
    const workoutNames = exerciseNames[dayIndex] || exerciseNames[0];
    const dateKey = toYmd(date);
    const weekNum = Math.max(1, Math.ceil((offset + 91) / 7));
    const isPast = offset < 0;
    const isToday = offset === 0;
    const shouldComplete = isPast || (isToday && dayIndex <= 4);
    const missedLightDay = isPast && Math.abs(offset) % 17 === 0;

    workoutNames.forEach((exerciseName, exerciseIndex) => {
      const completed = shouldComplete && !(missedLightDay && exerciseIndex === 2);
      todos.push({
        userId,
        date: dateKey,
        weekNum,
        dayNum: dayIndex + 1,
        exerciseId: `showcase-${dateKey}-${exerciseIndex + 1}`,
        exerciseName,
        exerciseIndex,
        completed,
        completedAt: completed ? addDays(date, 0) : null,
        createdAt: addDays(date, -1),
        updatedAt: completed ? date : addDays(date, -1)
      });
    });
  }

  await TodoItem.deleteMany({ userId });
  if (todos.length > 0) {
    await TodoItem.insertMany(todos);
  }
};

const seedShowcaseDiet = async (userId) => {
  const fullDay = [
    "egg-plate",
    "grilled-chicken",
    "fish-fillet",
    "prawn-bowl",
    "tuna-bowl",
    "turkey-slices",
    "lean-meat",
    "salmon-steak",
    "oats-bowl",
    "greek-curd",
    "quinoa-bowl",
    "rice-bowl",
    "sweet-potato"
  ];
  const lighterDay = fullDay.slice(0, 10);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const logs = Array.from({ length: 30 }).map((_, index) => {
    const date = addDays(today, index - 29);
    const perfect = index % 6 !== 2;
    return {
      userId,
      date: toYmd(date),
      completedKeys: perfect ? fullDay : lighterDay,
      createdAt: date,
      updatedAt: date
    };
  });

  await DietLog.deleteMany({ userId });
  await DietLog.insertMany(logs);
};

const seedShowcaseActivity = async (userId) => {
  const today = new Date();
  const activities = [
    [-210, "register", "Joined GymForge and created the first training profile."],
    [-209, "onboarding_saved", "Saved onboarding profile for muscle building."],
    [-208, "plan_generated", "Generated 3 months Build Muscle plan."],
    [-190, "todo_completed", "Completed todo: Barbell Bench Press."],
    [-176, "diet_completed", "Completed high-protein diet targets."],
    [-150, "todo_completed", "Completed todo: Back Squat."],
    [-120, "plan_generated", "Refreshed workout plan after a strength checkpoint."],
    [-90, "todo_completed", "Completed todo: Pull-up."],
    [-60, "diet_completed", "Completed diet item: Grilled Chicken."],
    [-30, "todo_completed", "Completed todo: Dumbbell Shoulder Press."],
    [-14, "login", "Logged in to review weekly training progress."],
    [-7, "todo_completed", "Completed todo: Cable Row."],
    [-3, "diet_completed", "Completed diet item: Fish Fillet."],
    [-1, "todo_completed", "Completed todo: Sled Push."],
    [0, "login", "Logged in for today's training dashboard."]
  ].map(([daysAgo, type, message]) => ({
    userId,
    type,
    message,
    metadata: { showcase: true },
    createdAt: addDays(today, daysAgo)
  }));

  await UserActivity.deleteMany({ userId });
  await UserActivity.insertMany(activities);
};

export const ensureShowcaseUserData = async (user) => {
  if (String(user?.email || "").trim().toLowerCase() !== SHOWCASE_EMAIL) {
    return false;
  }

  user.name = "Suman Karmakar";
  user.dietPreference = "non-veg";
  user.isOnboarded = true;
  user.createdAt = addDays(new Date(), -210);
  await user.save();

  await OnboardingProfile.findOneAndUpdate(
    { userId: user._id },
    {
      userId: user._id,
      age: 24,
      weightKg: 74,
      heightCm: 176,
      gender: "male",
      goal: "bodybuilder",
      environment: "gym",
      durationWeeks: 12,
      dietPreference: "non-veg"
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await WorkoutPlan.deleteMany({ userId: user._id });
  await WorkoutPlan.create(buildShowcasePlan(user._id));
  await seedShowcaseTodos(user._id);
  await seedShowcaseDiet(user._id);
  await seedShowcaseActivity(user._id);

  return true;
};
