// Patterns match the original English names stored in the GLB extras.
export const muscles = {
  chest: ["Pectoralis major", /pectoralis major/i, "Bench press · Push-up", 1.28],
  delts: ["Deltoids", /deltoid/i, "Shoulder press · Lateral raise", 1.32],
  biceps: ["Biceps brachii", /biceps brachii/i, "Dumbbell curl · Pull-up", 1.2],
  triceps: ["Triceps brachii", /triceps brachii/i, "Bench press · Push-up", 1.2, true],
  lats: ["Latissimus dorsi", /latissimus dorsi/i, "Pull-up · Bent-over row", 1.19, true],
  traps: ["Trapezius", /trapezius/i, "Row · Shrug", 1.31, true],
  abs: ["Rectus abdominis", /rectus abdominis/i, "Plank · Curl-up", 1.06],
  obliques: ["Obliques", /oblique.*abdom|external oblique/i, "Side plank", 1.01],
  quads: ["Quadriceps", /vastus|rectus femoris/i, "Squat · Lunge", 0.65],
  glutes: ["Gluteus maximus", /gluteus maximus/i, "Squat · Deadlift", 0.82, true],
  hams: ["Hamstrings", /biceps femoris|semitendinosus|semimembranosus/i, "Romanian deadlift", 0.65, true],
  calves: ["Gastrocnemius", /gastrocnemius/i, "Calf raise · Jumping jack", 0.28, true],
};
export const targets = {
  lower: ["quads", "glutes"],
  hinge: ["hams", "glutes"],
  push: ["chest", "triceps", "delts"],
  pull: ["lats", "biceps", "traps"],
  arms: ["biceps"],
  shoulder: ["delts", "triceps"],
  raise: ["delts", "traps"],
  core: ["abs", "obliques"],
  cardio: ["calves", "quads"],
  general: ["chest"],
};
