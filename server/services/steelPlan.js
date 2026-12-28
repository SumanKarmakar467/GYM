// A training month follows the preview's 4.35-week convention.
const moves = {
  pushup: ["Push-up", "8–12"],
  squat: ["Bodyweight squat", "10–12"],
  plank: ["Forearm plank", "20–30s"],
  lunge: ["Reverse lunge", "8 each"],
  calf: ["Standing calf raise", "12–15"],
  press: ["Dumbbell shoulder press", "8–12"],
  curl: ["Standing dumbbell curl", "10–12"],
  row: ["Bent-over dumbbell row", "8–12"],
  triceps: ["Overhead triceps extension", "10–12"],
};
export function steelPlan(profile) {
  const { environment, goal, experienceLevel: level, durationWeeks } = profile;
  const base =
    { Beginner: 2, Intermediate: 3, Advanced: 4 }[level || profile.level] || 2;
  const weeks = Array.from({ length: durationWeeks }, (_, w) => ({
    weekNumber: w + 1,
    days: Array.from({ length: 7 }, (_, i) => {
      const gym =
        goal !== "calisthenics" &&
        (environment === "gym" || (environment === "mixed" && i !== 2));
      const ids =
        {
          0: gym
            ? ["press", "row", "curl", "plank"]
            : ["pushup", "squat", "plank"],
          2: ["lunge", "calf", "squat", "plank"],
          4: gym
            ? ["row", "press", "triceps", "squat"]
            : ["squat", "pushup", "lunge", "calf"],
        }[i] || [];
      if (ids.length) {
        if (goal === "lean" || goal === "crossfit")
          ids.push(i === 2 ? "pushup" : "lunge");
        if (goal === "powerlifter" && gym && i === 0) ids.splice(2, 1, "squat");
        if (goal === "calisthenics" && i === 4) ids.push("plank");
      }
      return {
        dayName: "Day " + (i + 1),
        focus: ids.length
          ? ["Upper body & core", "", "Lower body", "", "Full body"][i]
          : "Recovery",
        isRestDay: !ids.length,
        warmup: ids.length
          ? "Start with easy movement and practice each pattern without load."
          : "",
        exercises: [...new Set(ids)].map((guideId) => ({
          guideId,
          name: moves[guideId][0],
          sets: w % 4 === 3 ? base - 1 : base + (w % 4 === 2 ? 1 : 0),
          reps: moves[guideId][1],
          rest:
            goal === "powerlifter" ? "120s" : goal === "lean" ? "60s" : "75s",
          notes:
            level === "Beginner"
              ? "Use a comfortable range. Elevate your hands for easier push-ups."
              : "Progress only while maintaining control.",
        })),
      };
    }),
  }));
  return {
    weeks,
    planName:
      goal === "calisthenics"
        ? "Calisthenic strength & skill"
        : "Strength & mobility",
  };
}
