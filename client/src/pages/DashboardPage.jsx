import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Panel, Chart, SkeletonLoader } from "../components/WorkspaceUI";
import ActivityRings from "../components/three/ActivityRings";
import api from "../api/api";
import useAuth from "../hooks/useAuth";
import { addDays, getStartOfWeek, toYmd } from "../utils/date";
import {
  getDemoTodoStats,
  getDemoTodosForDate,
  getDemoWeeklyData,
  isDemoAthlete,
} from "../utils/demoUserData";

const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DashboardPage = () => {
  const { user } = useAuth();
  const demoMode = isDemoAthlete(user);
  const [stats, setStats] = useState(null);
  const [todayTodos, setTodayTodos] = useState([]);
  const [weeklyData, setWeeklyData] = useState([]);
  const [loading, setLoading] = useState(true);

  const weekDates = useMemo(() => {
    const start = getStartOfWeek(new Date());
    return dayLabels.map((label, index) => {
      const date = addDays(start, index);
      return { day: label, date: toYmd(date) };
    });
  }, []);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      setLoading(true);

      try {
        const todayKey = toYmd(new Date());
        if (demoMode) {
          const demoWeekly = getDemoWeeklyData();
          setStats(getDemoTodoStats(demoWeekly));
          setTodayTodos(getDemoTodosForDate(todayKey));
          setWeeklyData(demoWeekly.map(({ day, percent }) => ({ day, percent })));
          return;
        }

        const [statsRes, todayRes] = await Promise.all([
          api.get("/todos/stats"),
          api.get("/todos", { params: { date: todayKey } }),
        ]);

        if (!active) {
          return;
        }

        const statsData = statsRes.data || {};
        setStats(statsData);
        setTodayTodos(Array.isArray(todayRes.data) ? todayRes.data : []);

        if (Array.isArray(statsData.daily) && statsData.daily.length > 0) {
          const percentByDate = new Map(
            statsData.daily.map((entry) => [entry.date, Number(entry.percent) || 0]),
          );
          setWeeklyData(
            weekDates.map((item) => ({
              day: item.day,
              percent: percentByDate.get(item.date) ?? 0,
            })),
          );
        } else {
          const fallbackDaily = await Promise.all(
            weekDates.map(async (item) => {
              const { data } = await api.get("/todos", { params: { date: item.date } });
              const total = data.length;
              const done = data.filter((todo) => todo.completed).length;

              return {
                day: item.day,
                percent: total > 0 ? Math.round((done / total) * 100) : 0,
              };
            }),
          );

          if (active) {
            setWeeklyData(fallbackDaily);
          }
        }
      } catch {
        if (active) {
          setStats(null);
          setTodayTodos([]);
          setWeeklyData(dayLabels.map((day) => ({ day, percent: 0 })));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      active = false;
    };
  }, [demoMode, weekDates]);

  const streak = Number(stats?.streak || 0);
  const todayDone = todayTodos.filter((todo) => todo.completed).length;
  const todayPercent = todayTodos.length > 0 ? Math.round((todayDone / todayTodos.length) * 100) : 0;
  if (loading) return <SkeletonLoader />;
  return (
    <div className="gf-content">
      <div className="gf-pair">
        <Panel title="Today’s checklist">
          {!stats ? (
            <p>Checklist unavailable</p>
          ) : (
            <div className="gf-controls">
              <ActivityRings value={todayDone} total={todayTodos.length} />
              <div>
                <strong>{todayPercent}% complete</strong>
                <p>{streak} day streak</p>
                <Link to="/customer/todos">Add todo →</Link>
              </div>
            </div>
          )}
          <div className="gf-controls">
            <Link to="/customer/workouts">Workout</Link>
            <Link to="/customer/wallpaper">Wallpaper</Link>
          </div>
        </Panel>
        <Panel title="Weekly completion / %">
          <Chart rows={stats ? weeklyData.map((x) => ({ date: x.day, value: x.percent })) : []} />
        </Panel>
      </div>
    </div>
  );
};
export default DashboardPage;
