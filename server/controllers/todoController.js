import WorkoutPlan from "../models/WorkoutPlan.js";
import { toggleExercise } from "../services/coaching.js";
import TodoItem from "../models/TodoItem.js";
import { recordActivity } from "../services/activityService.js";

const toYmd = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseDate = (value) => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const startOfWeek = (date) => {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const computeStreakFromCompletedDates = (completedDates) => {
  if (completedDates.length === 0) {
    return 0;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayYmd = toYmd(today);
  let cursor = new Date(today);

  if (!completedDates.includes(todayYmd)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;

  while (true) {
    const key = toYmd(cursor);
    if (!completedDates.includes(key)) {
      break;
    }

    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
};

async function scheduled(user, items) {
  if (!user.gymId) return items;
  const coached = await WorkoutPlan.find({
    userId: user._id,
    gymId: user.gymId,
    source: "trainer",
    status: "active",
  })
    .select("effectiveFrom endDate")
    .lean();
  return items.filter((item) => {
    if (item.completed || !item.workoutPlanId) return true;
    const plan = coached.find((p) => p.effectiveFrom <= item.date && p.endDate > item.date);
    return !plan || String(item.workoutPlanId) === String(plan._id);
  });
}
export const getTodos = async (req, res) => {
  try {
    const filter = { userId: req.user._id };

    if (req.query.date) {
      filter.date = String(req.query.date);
    }

    const todos = await TodoItem.find(filter).sort({ date: 1, weekNum: 1, dayNum: 1, exerciseIndex: 1 });
    return res.json(await scheduled(req.user, todos));
  } catch {
    return res.status(500).json({ message: "Failed to fetch todos." });
  }
};

export const createTodo = async (req, res) => {
  try {
    const date = String(req.body?.date || "");
    const exerciseName = String(req.body?.exerciseName || "").trim();

    if (!date || !exerciseName) {
      return res.status(400).json({ message: "date and exerciseName are required." });
    }

    const todo = await TodoItem.create({
      userId: req.user._id,
      date,
      weekNum: Number(req.body?.weekNum) || 1,
      dayNum: Number(req.body?.dayNum) || 1,
      exerciseId: String(req.body?.exerciseId || `custom-${Date.now()}`),
      exerciseName,
      exerciseIndex: Number(req.body?.exerciseIndex) || 0,
      completed: false,
      completedAt: null,
    });

    await recordActivity(req.user._id, "todo_created", `Created todo: ${exerciseName}.`, { date });

    return res.status(201).json(todo);
  } catch {
    return res.status(500).json({ message: "Failed to create todo." });
  }
};

export const toggleTodo = async (req, res, next) => {
  try {
    const todo = await TodoItem.findOne({ _id: req.params.id, userId: req.user._id });

    if (!todo) {
      return res.status(404).json({ message: "Todo not found." });
    }

    const targetCompleted = typeof req.body?.completed === "boolean" ? req.body.completed : !todo.completed;

    if (todo.workoutPlanId) return res.json(await toggleExercise(todo, targetCompleted, req.body));
    todo.completed = targetCompleted;
    todo.completedAt = targetCompleted ? new Date() : null;
    await todo.save();

    await recordActivity(
      req.user._id,
      targetCompleted ? "todo_completed" : "todo_reopened",
      `${targetCompleted ? "Completed" : "Reopened"} todo: ${todo.exerciseName}.`,
      { todoId: todo._id, date: todo.date },
    );

    return res.json(todo);
  } catch (e) {
    return next(e);
  }
};

export const deleteTodo = async (req, res) => {
  try {
    const deleted = await TodoItem.findOneAndDelete({ _id: req.params.id, userId: req.user._id });

    if (!deleted) {
      return res.status(404).json({ message: "Todo not found." });
    }

    await recordActivity(req.user._id, "todo_deleted", `Deleted todo: ${deleted.exerciseName}.`, {
      todoId: deleted._id,
      date: deleted.date,
    });

    return res.json({ message: "Todo deleted." });
  } catch {
    return res.status(500).json({ message: "Failed to delete todo." });
  }
};

export const getTodoStats = async (req, res) => {
  try {
    const now = new Date();
    const weekStart = startOfWeek(now);
    const weekDates = Array.from({ length: 7 }).map((_, idx) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + idx);
      return toYmd(date);
    });

    const todos = await scheduled(
      req.user,
      await TodoItem.find({ userId: req.user._id, date: { $in: weekDates } }),
    );

    const daily = weekDates.map((date) => {
      const items = todos.filter((todo) => todo.date === date);
      const completed = items.filter((todo) => todo.completed).length;
      const percent = items.length > 0 ? Math.round((completed / items.length) * 100) : 0;

      return {
        date,
        total: items.length,
        completed,
        percent,
      };
    });

    const total = todos.length;
    const completedTotal = todos.filter((todo) => todo.completed).length;
    const completedTodos = await TodoItem.find({ userId: req.user._id, completed: true }).sort({ date: -1 });
    const completedDates = Array.from(new Set(completedTodos.map((todo) => todo.date))).sort((a, b) =>
      a > b ? -1 : 1,
    );
    const streak = computeStreakFromCompletedDates(completedDates);

    return res.json({
      total,
      completed: completedTotal,
      percent: total > 0 ? Math.round((completedTotal / total) * 100) : 0,
      daily,
      streak,
    });
  } catch {
    return res.status(500).json({ message: "Failed to fetch todo stats." });
  }
};

export const getTodoStreak = async (req, res) => {
  try {
    const completedTodos = await TodoItem.find({ userId: req.user._id, completed: true }).sort({ date: -1 });
    const completedDates = Array.from(new Set(completedTodos.map((todo) => todo.date))).sort((a, b) =>
      a > b ? -1 : 1,
    );
    const streak = computeStreakFromCompletedDates(completedDates);
    return res.json({ streak });
  } catch {
    return res.status(500).json({ message: "Failed to fetch streak." });
  }
};
