import { useQuery } from "@tanstack/react-query";
import customerApi from "../../api/customer";
import {
  Pagination,
  SkeletonLoader,
  ErrorState,
} from "../../components/WorkspaceUI";
import GoldenActivityRings from "../../components/three/GoldenActivityRings";
import DashboardPage from "../DashboardPage";
import ActivityRings from "../../components/three/ActivityRings";
import useAuth from "../../hooks/useAuth";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Form,
  FormField as Field,
  DataTable,
  Panel,
  Stats,
  Chart,
  day,
  money,
  EmptyState,
  StatusIndicator,
} from "../../components/WorkspaceUI";
const shift = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
const objectives = [
  "general_fitness",
  "fat_loss",
  "muscle_gain",
  "weight_gain",
  "strength",
  "endurance",
];
function useLibrary(path) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [user.id, user.gymId, "library", path],
    queryFn: ({ signal }) => customerApi(path, "get", undefined, signal),
  });
}
function Library() {
  const [page, setPage] = useState(0);
  const q = useLibrary("plans?page=" + (page + 1));
  if (q.isError) return <ErrorState error={q.error} retry={q.refetch} />;
  if (!q.data) return <SkeletonLoader compact />;
  return (
    <>
      <Plans key={page} plans={q.data.items} />
      <Pagination
        page={page}
        setPage={setPage}
        count={Math.ceil(q.data.total / q.data.limit)}
      />
    </>
  );
}
function LibraryWeeks({ id }) {
  const [page, setPage] = useState(0);
  const q = useLibrary("plans/" + id + "/weeks?page=" + (page + 1));
  if (q.isError) return <ErrorState error={q.error} retry={q.refetch} />;
  if (!q.data) return <SkeletonLoader compact />;
  return (
    <>
      <WeekList weeks={q.data.items} />
      {(page > 0 || q.data.hasMore) && (
        <div>
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous weeks
          </button>{" "}
          <button disabled={!q.data.hasMore} onClick={() => setPage(page + 1)}>
            Next weeks
          </button>
        </div>
      )}
    </>
  );
}
function WeekList({ weeks }) {
  return (
    <>
      {weeks.map((w) => (
        <details key={w.weekNumber}>
          <summary>Week {w.weekNumber}</summary>
          {w.days.map((d, i) => (
            <div key={i}>
              <b>
                {d.dayName} / {d.focus}
              </b>
              <p>{d.warmup}</p>
              {d.exercises.map((e, j) => (
                <p key={j}>
                  {e.name} / {e.sets} x {e.reps} / {e.rest}{" "}
                  {e.weightKg != null && e.weightKg + " kg"} {e.instructions}{" "}
                  {e.notes}
                </p>
              ))}
              <p>{d.cooldown}</p>
            </div>
          ))}
        </details>
      ))}
    </>
  );
}
export function Plans({ plans }) {
  const [expanded, setExpanded] = useState({});
  return (
    <Panel title="Workout library">
      {!plans.length && <EmptyState />}
      {plans.map((p) => (
        <details
          key={p._id}
          onToggle={(e) => {
            const open = e.currentTarget.open;
            setExpanded((old) => ({ ...old, [p._id]: open }));
          }}
        >
          <summary>
            {p.planName} / {p.source || "Personal"} / v{p.version || 1} /{" "}
            {p.status || "active"}
          </summary>
          <p>
            {p.goal} {p.effectiveFrom} {p.trainerNotes}
          </p>
          {expanded[p._id] &&
            (p.weeks ? (
              <WeekList weeks={p.weeks} />
            ) : (
              <LibraryWeeks id={p._id} />
            ))}
        </details>
      ))}
    </Panel>
  );
}
export function History({ data: d }) {
  return (
    <>
      {d.customer ? (
        <Plans plans={d.personal ? [d.personal, ...d.plans] : d.plans} />
      ) : (
        <Library />
      )}
      <Panel title="Exercise history">
        <DataTable
          rows={d.logs}
          columns={{
            when: (r) => new Date(r.completedAt).toLocaleString(),
            exercise: (r) => r.exercise?.name,
            version: "version",
            sets: "setsCompleted",
            reps: "repsCompleted",
            kg: "weightUsed",
            state: (r) => (r.completed ? "Completed" : "Reopened"),
          }}
        />
      </Panel>
    </>
  );
}
export function Body({ data: d, full = false }) {
  const p = d.profile || {},
    [range, setRange] = useState(30);
  const rows = d.weights
    .map((w) => ({
      date: day(w.recordedAt, d.gym?.timezone),
      value: w.weightKg,
    }))
    .reverse();
  if (p.createdAt && p.weightKg)
    rows.unshift({
      date: day(p.createdAt, d.gym?.timezone),
      value: p.startingWeightKg ?? p.weightKg,
    });
  return (
    <>
      <Stats
        items={{
          startingKg: p.startingWeightKg ?? p.weightKg,
          currentKg: d.weights[0]?.weightKg ?? p.weightKg,
          targetKg: p.targetWeightKg,
        }}
      />
      <Panel title="Body weight / kg">
        <button onClick={() => setRange(range === 7 ? 30 : 7)}>
          Last {range} days / switch range
        </button>
        <Chart
          line
          rows={rows.filter((w) => w.date >= shift(d.today, 1 - range))}
        />
        {full && (
          <DataTable
            rows={d.weights}
            columns={{
              recorded: (r) => new Date(r.recordedAt).toLocaleString(),
              weightKg: "weightKg",
              notes: "notes",
            }}
          />
        )}
      </Panel>
    </>
  );
}
export function Visits({ data: d }) {
  const month = d.today.slice(0, 7),
    visits = d.attendance.filter((a) =>
      day(a.checkInAt, d.gym?.timezone).startsWith(month),
    );
  return (
    <Panel title="Attendance">
      <Stats
        items={{
          monthVisits: visits.length,
          daysAttended: new Set(
            visits.map((a) => day(a.checkInAt, d.gym?.timezone)),
          ).size,
        }}
      />
      <DataTable
        rows={d.attendance}
        columns={{
          checkIn: (r) => new Date(r.checkInAt).toLocaleString(),
          checkOut: (r) =>
            r.checkOutAt ? new Date(r.checkOutAt).toLocaleString() : "In gym",
        }}
      />
    </Panel>
  );
}
export function StepTrackerPage({ data: d, save, compact }) {
  const [range, setRange] = useState(7);
  const [logDate, setLogDate] = useState(d.today);
  const byDate = new Map(d.steps.map((s) => [s.date, s]));
  const current = byDate.get(d.today)?.steps || 0,
    goal = d.dailyGoal || 8000;
  const rows = Array.from({ length: range }, (_, i) => {
    const date = shift(d.today, 1 - range + i);
    return { date: date.slice(5), value: byDate.get(date)?.steps || 0 };
  });
  let streak = 0,
    cursor = current >= goal ? d.today : shift(d.today, -1);
  while (
    byDate.has(cursor) &&
    byDate.get(cursor).steps >= byDate.get(cursor).dailyGoal
  ) {
    streak++;
    cursor = shift(cursor, -1);
  }
  return (
    <Panel title="Daily steps">
      <div className="gf-controls">
        <ActivityRings value={current} total={goal} />
        <p>
          {Math.max(0, goal - current)} remaining
          <br />
          {streak} day goal streak
        </p>
      </div>
      {!compact && save && (
        <Form action="Log daily total" submit={(v) => save("steps", v, "put")}>
          <p>Manual entry · Log the total steps for your chosen date.</p>
          <Field
            name="date"
            type="date"
            max={d.today}
            value={d.today}
            onChange={(e) => setLogDate(e.target.value)}
          />
          <Field
            key={logDate}
            name="steps"
            type="number"
            min={0}
            max={250000}
            value={byDate.get(logDate)?.steps || 0}
          />
          <Field
            name="dailyGoal"
            type="number"
            min={1}
            max={250000}
            value={goal}
          />
        </Form>
      )}
      <button onClick={() => setRange(range === 7 ? 30 : 7)}>
        Last {range} days / switch range
      </button>
      <Chart rows={rows} />
      <p>
        Average {Math.round(rows.reduce((n, r) => n + r.value, 0) / range)}{" "}
        steps per day, including unlogged days.
      </p>
      {!compact && (
        <>
          <p>Distance and calories are rough estimates.</p>
          <DataTable
            rows={d.steps}
            columns={{
              date: "date",
              steps: "steps",
              goal: "dailyGoal",
              estimatedKm: "distanceKm",
              estimatedKcal: "estimatedCalories",
            }}
          />
        </>
      )}
    </Panel>
  );
}
export default function Customer({ page, data: d, save }) {
  const p = d.profile || {},
    bill = (n) => money(n, d.gym?.currency),
    m = d.memberships.find((m) => m.status === "active") || d.memberships[0];
  const { user } = useAuth();
  const todayPlan =
    d.plans.find(
      (p) =>
        p.source === "trainer" &&
        p.status === "active" &&
        p.effectiveFrom <= d.today &&
        p.endDate > d.today,
    ) || d.plans.find((p) => p.source !== "trainer" && p.status !== "archived");
  const offset = todayPlan
    ? Math.floor(
        (Date.parse(d.today) -
          Date.parse(
            todayPlan.effectiveFrom ||
              day(todayPlan.generatedAt, d.gym?.timezone),
          )) /
          86400000,
      )
    : 0;
  const session = todayPlan?.weeks[Math.floor(offset / 7)]?.days[offset % 7];
  const unread = d.notifications.filter((n) => !n.readAt).length;
  const notices = (
    <Panel title={"Notifications / " + unread + " unread"}>
      {!!unread && (
        <button onClick={() => save("notifications", {}, "patch")}>
          Mark all read
        </button>
      )}
      {!d.notifications.length && <EmptyState />}
      {d.notifications.map((n) => (
        <p className="py-2" key={n._id}>
          {!n.readAt && <b>New / </b>}
          {n.message}
        </p>
      ))}
    </Panel>
  );
  const privacy = (
    <Panel title="Fitness goals and trainer access">
      <Form submit={(v) => save("preferences", v, "put")}>
        <Field
          name="targetWeightKg"
          type="number"
          min={20}
          max={500}
          step=".1"
          optional
          value={p.targetWeightKg}
        />
        <Field
          name="fitnessObjective"
          options={objectives}
          value={p.fitnessObjective || objectives[0]}
        />
        {["targetPhysiqueDescription", "experienceLevel", "preferences"].map(
          (k) => (
            <Field key={k} name={k} optional value={p[k]} />
          ),
        )}
        <Field
          name="shareFitness"
          title="Share profile, plans, steps, weights, activity and attendance with my assigned trainer"
          type="checkbox"
          defaultChecked={d.shareFitness}
          optional
        />
      </Form>
    </Panel>
  );
  const invoices = (
    <Panel title="Invoices">
      <DataTable
        rows={d.invoices}
        columns={{
          invoice: "invoiceNumber",
          due: "dueDate",
          status: (r) => <StatusIndicator value={r.status} />,
          total: (r) => bill(r.totalAmountPaise),
          balance: (r) => bill(r.outstanding),
        }}
      />
    </Panel>
  );
  switch (page) {
    case "steps":
      return <StepTrackerPage {...{ data: d, save }} />;
    case "workout-history":
      return <History data={d} />;
    case "progress":
      return (
        <>
          <Panel title="Record weight">
            <Form
              action="Add measurement"
              submit={(v) => save("weights", v)}
              reset
            >
              <Field
                name="weightKg"
                type="number"
                min={20}
                max={500}
                step=".1"
              />
              <Field name="notes" optional />
            </Form>
          </Panel>
          <Body data={d} full />
          {privacy}
        </>
      );
    case "trainer":
      return (
        <>
          <Panel title={d.trainer?.name || "No trainer assigned"}>
            <p>
              {d.trainer?.profile?.specialization}{" "}
              {d.trainer?.profile?.biography}
            </p>
            <p>{d.trainer?.profile?.availability}</p>
            {d.feedback.map((f) => (
              <p key={f._id}>{f.message}</p>
            ))}
          </Panel>
          {privacy}
        </>
      );
    case "profile":
      return privacy;
    case "notifications":
      return notices;
    case "membership":
      return (
        <>
          <Panel title={d.gym?.name || "No gym membership"}>
            <DataTable
              rows={d.memberships}
              columns={{
                plan: "planName",
                start: "startDate",
                expires: "endDate",
                price: (r) => bill(r.pricePaise),
                status: (r) => <StatusIndicator value={r.status} />,
              }}
            />
          </Panel>
          {invoices}
        </>
      );
    case "payments":
      return (
        <>
          {invoices}
          <Panel title="Receipts">
            <DataTable
              rows={d.payments}
              columns={{
                receipt: "receiptNumber",
                method: "paymentMethod",
                status: "status",
                amount: (r) => bill(r.amountPaise),
                date: (r) => day(r.paidAt, d.gym?.timezone),
              }}
            />
            <button onClick={() => window.print()}>Print history</button>
          </Panel>
        </>
      );
    case "attendance":
      return <Visits data={d} />;
    default:
      return (
        <>
          <div className="forge-title">
            <div>
              <span className="kicker">{d.today} / Training journal</span>
              <h2>Welcome back, {user.name.split(" ")[0]}.</h2>
            </div>
            <Link to="/customer/steps">Log steps ↗</Link>
          </div>
          <Stats
            items={{
              trainer: d.trainer?.name || "Unassigned",
              membership: m?.status || "None",
              expires: m?.endDate,
              outstanding: bill(
                d.invoices.reduce((n, i) => n + i.outstanding, 0),
              ),
            }}
          />

          <div className="gf-pair">
            <Panel title="Today’s workout">
              <p>
                {session
                  ? session.focus +
                    " / " +
                    session.exercises.length +
                    " exercises"
                  : "No session scheduled"}
              </p>
              {session?.exercises.slice(0, 4).map((e, i) => (
                <div className="forge-row" key={i}>
                  <b>{e.name}</b>
                  <span>
                    {e.sets} × {e.reps}
                  </span>
                </div>
              ))}
              <div className="gf-controls">
                <Link to="/customer/workouts">Open workout plan ↗</Link>
                <Link to="/customer/workout-history">History</Link>
              </div>
            </Panel>
            <StepTrackerPage data={d} compact />
          </div>
          <Body data={d} />
          <DashboardPage />
          <div className="gf-pair">
            <Panel title="Recent workouts">
              {d.logs.slice(0, 5).map((l) => (
                <div key={l._id} className="forge-row">
                  <b>{l.exercise?.name}</b>
                  <span>{day(l.completedAt, d.gym?.timezone)}</span>
                </div>
              ))}
              <Link to="/customer/workout-history">View history ↗</Link>
            </Panel>
            {notices}
          </div>
          <Visits data={d} />
        </>
      );
  }
}
