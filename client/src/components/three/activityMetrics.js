export const ratio = (n, total) =>
  Number.isFinite(n) && Number.isFinite(total) && total > 0 ? Math.max(0, Math.min(n / total, 1)) : 0;
export function activityMetrics(data, todos) {
  const steps = data.steps.find((s) => s.date === data.today);
  const sessions = new Map();
  for (const t of todos || []) {
    if (t.workoutPlanId)
      sessions.set(t.workoutPlanId, (sessions.get(t.workoutPlanId) ?? true) && !!t.completed);
  }
  return [
    ["Steps", steps?.steps ?? 0, steps?.dailyGoal ?? data.dailyGoal ?? 0, "#ffb800", "steps"],
    [
      "Workouts",
      todos ? [...sessions.values()].filter(Boolean).length : null,
      todos ? sessions.size : null,
      "#ff7139",
      "workouts",
    ],
    [
      "Activity goals",
      todos ? todos.filter((t) => t.completed).length : null,
      todos?.length ?? null,
      "#d4af37",
      "goals",
    ],
  ];
}
