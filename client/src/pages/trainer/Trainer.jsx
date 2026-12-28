import GoldenAthleteNetwork from "../../components/three/GoldenAthleteNetwork";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import trainer from "../../api/trainer";
import useAuth from "../../hooks/useAuth";
import { Body, History, Plans, StepTrackerPage, Visits } from "../customer/Customer";
import {
  Form,
  FormField as Field,
  DataTable,
  Panel,
  Stats,
  ErrorState,
  SkeletonLoader,
} from "../../components/WorkspaceUI";
function Detail({ record, save, data }) {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: [user.id, "detail", record],
    queryFn: () => trainer("customers/" + record),
    retry: false,
    refetchInterval: 30000,
  });
  if (q.isError) return <ErrorState error={q.error} retry={q.refetch} />;
  if (!q.data) return <SkeletonLoader />;
  const d = { ...q.data, today: data.today },
    p = d.profile || {};
  return (
    <>
      <Panel title={d.customer.name}>
        {d.customer.shareFitness ? (
          <Stats
            items={{
              age: p.age,
              heightCm: p.heightCm,
              objective: p.fitnessObjective,
              physique: p.goal,
              description: p.targetPhysiqueDescription,
            }}
          />
        ) : (
          <p>Fitness sharing is off.</p>
        )}
        <Link to={"/trainer/workouts/create?customer=" + record}>Create workout</Link>
      </Panel>
      <Panel title="Coach feedback">
        <Form reset action="Send feedback" submit={(v) => save("customers/" + record + "/feedback", v)}>
          <Field name="message" maxLength={1000} />
        </Form>
        {d.feedback.map((f) => (
          <p key={f._id}>{f.message}</p>
        ))}
      </Panel>
      {d.customer.shareFitness ? (
        <>
          <Body data={d} full />
          <History data={d} />
          <StepTrackerPage data={d} />
          <Visits data={d} />
        </>
      ) : (
        <Plans plans={d.plans} />
      )}
    </>
  );
}
function Builder({ data, save, previous }) {
  const go = useNavigate();
  const [days, setDays] = useState(
    () =>
      previous?.weeks[0].days ||
      Array.from({ length: 7 }, () => ({ focus: "", warmup: "", cooldown: "", exercises: [] })),
  );
  const [index, select] = useState(0),
    d = days[index];
  const change = (patch) => setDays(days.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  function updateExercise(i, patch) {
    change({ exercises: d.exercises.map((e, j) => (i === j ? { ...e, ...patch } : e)) });
  }
  return (
    <Panel title="Weekly template">
      <Form
        action="Save version"
        submit={async (v) => {
          const result = await save("customers/" + v.customerId + "/workouts", {
            ...v,
            days,
            previousId: previous?._id,
          });
          if (result) go("/trainer/workouts");
          return result;
        }}
      >
        <Field
          name="customerId"
          title="Customer"
          options={previous ? data.customers.filter((c) => c._id === previous.userId) : data.customers}
          value={previous?.userId || new URLSearchParams(location.search).get("customer") || ""}
        />
        <Field name="planName" value={previous?.planName} />
        <Field name="goal" title="Fitness objective" value={previous?.goal} />
        <Field name="durationWeeks" type="number" min={1} max={24} value={previous?.durationWeeks || 4} />
        <Field name="effectiveFrom" type="date" min={data.today} value={data.today} />
        <Field name="trainerNotes" optional value={previous?.trainerNotes} />
        <div className="w-full">
          <div className="gf-controls">
            {days.map((v, i) => (
              <button
                type="button"
                className={i === index ? "gf-primary" : ""}
                key={i}
                onClick={() => select(i)}
              >
                Day {i + 1} / {v.exercises.length || "Rest"}
              </button>
            ))}
          </div>
          <div className="gf-controls">
            {["focus", "warmup", "cooldown"].map((k) => (
              <label key={k}>
                {k}
                <input value={d[k]} onChange={(e) => change({ [k]: e.target.value })} />
              </label>
            ))}
          </div>
          {d.exercises.map((ex, i) => (
            <div className="gf-controls" key={i}>
              {["name", "sets", "reps", "weightKg", "rest", "instructions", "notes"].map((k) => (
                <label key={k}>
                  {k}
                  <input
                    value={ex[k] ?? ""}
                    type={["sets", "weightKg"].includes(k) ? "number" : "text"}
                    step={k === "weightKg" ? ".1" : undefined}
                    onChange={(e) =>
                      updateExercise(i, {
                        [k]:
                          e.target.type === "number"
                            ? e.target.value === ""
                              ? null
                              : e.target.valueAsNumber
                            : e.target.value,
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => change({ exercises: d.exercises.filter((_, j) => i !== j) })}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              change({ exercises: [...d.exercises, { name: "", sets: 3, reps: "10", rest: "60s" }] })
            }
          >
            Add exercise
          </button>
          <details>
            <summary>Preview repeating week</summary>
            {days.map((v, i) => (
              <p key={i}>
                Day {i + 1} /{" "}
                {v.exercises.length
                  ? v.focus + " " + v.exercises.map((e) => e.name + " " + e.sets + " x " + e.reps).join(", ")
                  : "Rest"}
              </p>
            ))}
          </details>
        </div>
        <Field
          type="checkbox"
          name="activate"
          title="Assign now and replace future coached sessions from the start date"
          optional
        />
      </Form>
    </Panel>
  );
}
export default function Trainer(props) {
  const { page, record, data: d, save } = props;
  const names = Object.fromEntries(d.customers.map((c) => [c._id, c.name])),
    p = d.profile || {};
  if (page === "customers" && record) return <Detail {...props} />;
  if (page === "workouts" && record) {
    const previous = d.plans.find((p) => p._id === record);
    return record === "create" || previous ? (
      <Builder {...props} previous={previous} />
    ) : (
      <p>Plan unavailable</p>
    );
  }
  if (page === "profile")
    return (
      <Panel title="Coach profile">
        <Form submit={(v) => save("profile", v, "put")}>
          {["specialization", "experience", "biography", "availability"].map((k) => (
            <Field name={k} key={k} type={k === "experience" ? "number" : "text"} value={p[k]} />
          ))}
        </Form>
      </Panel>
    );
  if (page === "workouts")
    return (
      <Panel title="Workout plans">
        <Link to="/trainer/workouts/create">Create workout</Link>
        <DataTable
          rows={d.plans}
          columns={{
            name: "planName",
            customer: (r) => names[r.userId],
            starts: "effectiveFrom",
            expires: "endDate",
            status: "status",
            version: "version",
            action: (r) => <Link to={"/trainer/workouts/" + r._id + "/edit"}>Edit / assign</Link>,
          }}
        />
      </Panel>
    );
  const today = d.schedule.filter((s) => s.date === d.today),
    done = today.filter((s) => s.done === s.total).length;
  const review = (c) => c.shareFitness && !d.recent.includes(c._id);
  return (
    <>
      {page === "dashboard" && (
        <>
          <div className="forge-title">
            <div>
              <span className="kicker">{d.today} / Coaching</span>
              <h2>Training floor</h2>
            </div>
            <Link to="/trainer/workouts/create">+ Build workout</Link>
          </div>
          <GoldenAthleteNetwork customers={d.customers} />
          <Stats
            items={{
              assigned: d.customers.length,
              today: today.length,
              completed: done,
              pending: today.length - done,
              review: d.customers.filter(review).length,
            }}
          />
        </>
      )}
      {page !== "schedule" && (
        <Panel title="Assigned customers">
          <DataTable
            rows={d.customers}
            columns={{
              name: (c) => (
                <Link to={"/trainer/customers/" + c._id}>
                  <span className="forge-avatar">{c.name[0]}</span>
                  {c.name}
                </Link>
              ),
              objective: (c) => c.objective?.replaceAll("_", " ") || "—",
              weightKg: (c) => (c.currentKg ? (c.startKg ?? "—") + " → " + c.currentKg : "—"),
              plan: (c) => d.plans.find((p) => p.userId === c._id)?.planName || "Unassigned",
              progress: (c) => (!c.shareFitness ? "Private" : review(c) ? "Review" : "Recent activity"),
              recentCompletions: (c) =>
                c.shareFitness ? d.activity.filter((a) => a.customerId === c._id && a.completed).length : "-",
            }}
          />
        </Panel>
      )}
      {["schedule", "dashboard"].includes(page) && (
        <Panel title="Upcoming sessions">
          <DataTable
            rows={d.schedule}
            columns={{
              date: "date",
              customer: (r) => names[r.userId],
              completed: "done",
              scheduled: "total",
            }}
          />
        </Panel>
      )}
      {["progress", "dashboard"].includes(page) && (
        <Panel title="Recent activity">
          <DataTable
            rows={d.activity}
            columns={{
              customer: (r) => names[r.customerId],
              when: (r) => new Date(r.completedAt).toLocaleString(),
              exercise: (r) => r.exercise?.name,
              sets: "setsCompleted",
              reps: "repsCompleted",
            }}
          />
        </Panel>
      )}
    </>
  );
}
