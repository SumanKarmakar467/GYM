import { SkeletonLoader } from "../WorkspaceUI";
import useAuth from "../../hooks/useAuth";
import { useState, useRef, useEffect, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Dumbbell } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api/api";
import { Heading, Card } from "./Dashboard";
import { useForge } from "./Forge";
import { Motion } from "./Steel";
import { exercises } from "./catalog";
const byName = new Map(
  Object.values(exercises).map((x) => [x.name.toLowerCase(), x]),
);
for (const [name, key] of Object.entries({
  "push-ups": "pushup",
  pushups: "pushup",
  "push up": "pushup",
  "push ups": "pushup",
  "bodyweight squats": "squat",
  "reverse lunges": "lunge",
  "standing calf raises": "calf",
  "standing dumbbell curls": "curl",
  "dumbbell curls": "curl",
  "dumbbell curl": "curl",
  "dumbbell overhead triceps extension": "triceps",
}))
  byName.set(name, exercises[key]);
function guide(x) {
  return Object.hasOwn(exercises, x.guideId)
    ? exercises[x.guideId]
    : byName.get(x.name.trim().toLowerCase());
}
function Muscles({ items }) {
  return (
    <div className="body-chip-grid">
      {items.map((v) => (
        <span className="body-chip" key={v}>
          {v}
        </span>
      ))}
    </div>
  );
}
function Detail({ x, gender, close, complete, done, busy }) {
  const dialog = useRef(),
    canvas = useRef(),
    control = useRef(),
    g = guide(x),
    motion = useContext(Motion),
    [paused, set] = useState(motion.paused);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    let active = true;
    if (g)
      import("./avatar").then(({ mountAvatar }) => {
        if (active)
          control.current = mountAvatar(
            canvas.current,
            g.kind,
            gender,
            motion.paused,
          );
      });
    return () => {
      active = false;
      control.current?.dispose();
      el.close();
    };
  }, []);
  return (
    <dialog
      className="exercise-dialog"
      ref={dialog}
      aria-labelledby="exerciseTitle"
      onCancel={close}
    >
      <div className="exercise-dialog-top">
        <div>
          <small>
            {g
              ? "3D EXERCISE GUIDE · " + gender.toUpperCase() + " AVATAR"
              : "EXERCISE DETAILS"}
          </small>
          <h2 id="exerciseTitle">{x.name}</h2>
        </div>
        <button className="icon-btn" aria-label="Close guide" onClick={close}>
          ×
        </button>
      </div>
      <div className="exercise-dialog-body">
        <div className="avatar-stage">
          {g ? (
            <>

              <canvas
                id="exerciseAvatar"
                ref={canvas}
                aria-label={x.name + " animated guide"}
              />
              <div className="avatar-controls">
                <button
                  className="guide-btn"
                  onClick={() =>
                    control.current && set(control.current.toggle())
                  }
                >
                  {paused ? "Play" : "Pause"}
                </button>
                <button
                  className="guide-btn"
                  onClick={() => control.current?.rotate()}
                >
                  Rotate view
                </button>
                <button
                  className="guide-btn"
                  onClick={() => control.current?.reset()}
                >
                  Reset
                </button>
              </div>
            </>
          ) : (
            <p>3D guide unavailable for this exercise.</p>
          )}
        </div>
        <div className="exercise-detail">
          {g && (
            <>
              <h3>Muscles worked</h3>
              <Muscles items={g.muscles} />
            </>
          )}
          <div className="exercise-meta">
            {[
              g?.equipment,
              x.sets + " sets",
              x.reps,
              x.rest + " rest",
              x.weightKg != null && x.weightKg + " kg",
            ]
              .filter(Boolean)
              .map((v, i) => (
                <span key={i} className="status-chip">
                  {v}
                </span>
              ))}
          </div>
          <h3>How to perform</h3>
          <ol>
            {(
              g?.how || [
                x.instructions ||
                  "Ask your trainer for a demonstration before trying this movement.",
              ]
            ).map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ol>
          <h3>Technique tip</h3>
          <p>
            {g?.tip} {g && x.instructions} {x.notes}
          </p>
          <p>
            Illustrative avatar only. Stop if movement causes pain and ask a
            qualified trainer for guidance.
          </p>
        </div>
      </div>
      <div className="exercise-dialog-foot">
        <button className="btn secondary" onClick={close}>
          Close
        </button>
        <button disabled={busy} className="btn primary" onClick={complete}>
          {done ? "Undo completion" : "Mark exercise complete"}
        </button>
      </div>
    </dialog>
  );
}
export default function Workouts({ overview }) {
  const { user } = useAuth();
  const plan = useQuery({
    queryKey: ["current-plan", user.id],
    queryFn: async ({ signal }) => (await api.get("/workout/me",{ signal })).data,
  });
  if (plan.isError)
    return (
      <button className="btn secondary" onClick={() => plan.refetch()}>
        Retry loading workout
      </button>
    );
  if (plan.isPending || !overview) return <SkeletonLoader />;
  if (!plan.data?.weeks?.length)
    return (
      <Link to="/onboarding" className="btn primary">
        Build your plan
      </Link>
    );
  return <Schedule key={plan.data._id} plan={plan.data} data={overview} />;
}
function Schedule({ plan, data }) {
  const { open } = useForge(),
    client = useQueryClient(),
    start = plan.effectiveFrom || plan.generatedAt.slice(0, 10),
    offset = Math.floor(
      (Date.parse(data.today) - Date.parse(start)) / 86400000,
    ),
    current = offset >= 0 && offset < plan.weeks.length * 7 ? offset : 0;
  const [w, week] = useState(Math.floor(current / 7)),
    [i, day] = useState(current % 7),
    [j, select] = useState(0),
    [modal, show] = useState(false),
    [busy, wait] = useState(false),
    [timer, time] = useState(0);
  useEffect(() => {
    if (timer) {
      const t = setTimeout(() => time(timer - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [timer]);
  const date = (k) => new Date(Date.parse(start) + (w * 7 + k) * 86400000),
    ymd = (k) => date(k).toISOString().slice(0, 10),
    fmt = (k, opts) =>
      date(k).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts }),
    weekday = (k) => fmt(k, { weekday: "long" }),
    days = plan.weeks[w].days,
    d = days[i],
    list = d.exercises,
    avatar =
      data.profile?.guideAvatar ||
      (data.profile?.gender === "female" ? "female" : "male");
  const key = ["training", plan._id, ymd(i)],
    todos = useQuery({
      queryKey: key,
      queryFn: async ({signal}) =>
        (await api.get("/todos", { signal, params: { date: ymd(i) } })).data,
    });
  const item = (k) =>
    todos.data?.find(
      (t) =>
        (t.workoutPlanId === plan._id ||
          (!plan.effectiveFrom &&
            !t.workoutPlanId &&
            !t.exerciseId.startsWith("custom-"))) &&
        t.weekNum === w + 1 &&
        t.dayNum === i + 1 &&
        t.exerciseIndex === k,
    );
  const n = list.filter((_, k) => item(k)?.completed).length,
    pct = list.length ? Math.round((n / list.length) * 100) : 0;
  const total = plan.weeks.reduce(
    (sum, v) => sum + v.days.reduce((n, d) => n + d.exercises.length, 0),
    0,
  );
  const state = new Map();
  for (const l of data.logs || [])
    if (l.workoutPlanId === plan._id && !state.has(l.exerciseId))
      state.set(l.exerciseId, l.completed);
  const overall = [...state.values()].filter(Boolean).length;
  const muscles = [...new Set(list.flatMap((x) => guide(x)?.muscles || []))];
  function choose(k) {
    day(k);
    select(0);
    time(0);
  }
  async function toggle(k, actual = {}) {
    const t = item(k);
    if (busy || !t)
      return toast.error("Workout task unavailable. Refresh and try again.");
    wait(true);
    await client.cancelQueries({queryKey:key, exact:true});
    const previous = client.getQueryData(key);
    client.setQueryData(key, rows => rows?.map(r => r._id===t._id ? {...r,completed:!t.completed} : r));
    try {
      const { data: saved } = await api.patch("/todos/" + t._id, {
        completed: !t.completed,
        ...actual,
      });
      client.setQueryData(key, (rows) =>
        rows?.map((r) => (r._id === t._id ? saved : r)),
      );
      client.invalidateQueries();
      show(false);
      time(saved.completed ? parseInt(list[k].rest) || 0 : 0);
      toast.success(
        saved.completed
          ? "Workout reflected in todo."
          : "Workout reopened in todo.",
      );
    } catch (e) {
      if (client.getQueryState(key)) client.setQueryData(key, previous);
      client.invalidateQueries({queryKey:key});
      toast.error(e.response?.data?.message || "Unable to update workout.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Heading
        tag="YOUR TRAINING PLAN"
        title="Workouts"
        copy="Your weekly plan, exercise technique and training progress."
      >
        <Link to="/onboarding" className="btn secondary workspace-button">
          Edit plan
        </Link>
        <button className="btn primary workspace-button" onClick={() => open()}>
          Ask Forge
        </button>
      </Heading>
      <div className="workout-banner">
        <div>
          <div className="eyebrow">
            <span className="mini-line" /> WEEK {w + 1} / {plan.goal}
          </div>
          <h2>
            {weekday(i)} — {d.focus}
          </h2>
          <p>
            {fmt(i, { day: "numeric", month: "long", year: "numeric" })} ·{" "}
            {list.length} exercises ·{" "}
            {d.warmup ||
              (list.length
                ? "Start with a comfortable warm-up"
                : "Recovery session")}
          </p>
        </div>
        <div className="progress-orbit" style={{ "--progress": pct + "%" }}>
          <span>{pct}%</span>
        </div>
      </div>
      <div className="week-bar">
        <label className="week-select">
          Training week{" "}
          <select
            value={w}
            onChange={(e) => {
              week(+e.target.value);
              choose(0);
            }}
          >
            {plan.weeks.map((v, k) => (
              <option key={k} value={k}>
                Week {v.weekNumber}
              </option>
            ))}
          </select>
        </label>
        <small>
          Plan: {overall}/{total} complete &middot; Avatar: {avatar}
        </small>
      </div>
      <div className="day-grid">
        {days.map((v, k) => (
          <button
            key={k}
            className={"day-card " + (i === k ? "active" : "")}
            aria-current={ymd(k) === data.today ? "date" : undefined}
            aria-pressed={i === k}
            onClick={() => choose(k)}
          >
            <small>
              {fmt(k, { day: "numeric", month: "short" }).toUpperCase()}
            </small>
            <strong>{weekday(k)}</strong>
            <span>{v.focus}</span>
            <small>{v.exercises.length} exercises</small>
          </button>
        ))}
      </div>
      {todos.isError && (
        <button onClick={() => todos.refetch()}>
          Could not load progress. Retry
        </button>
      )}
      <div className="workout-layout">
        <aside className="workout-summary workspace-stack">
          <Card title="Muscles worked">
            <Muscles items={muscles} />
            {!list.length ? (
              <p>
                Today is a recovery day. Rest and gentle movement are part of
                training.
              </p>
            ) : (
              <>
                <div className="workspace-divider" />
                <h3>Workout stats</h3>
                <div className="workout-stats">
                  {[
                    [list.reduce((n, x) => n + x.sets, 0), "Sets"],
                    [list.length, "Moves"],
                    [list[j]?.rest, "Rest"],
                  ].map(([v, k]) => (
                    <div key={k}>
                      <strong>{v}</strong>
                      <span>{k}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
          {!!list.length && (
            <Card title="Log your workout">
              <form
                key={[w, i, j].join("-")}
                className="log-fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = Object.fromEntries(new FormData(e.target));
                  toggle(j, {
                    setsCompleted: +values.sets,
                    repsCompleted: values.reps,
                    ...(values.weight ? { weightUsed: +values.weight } : {}),
                  });
                }}
              >
                <label>
                  Exercise
                  <select value={j} onChange={(e) => select(+e.target.value)}>
                    {list.map((x, k) => (
                      <option value={k} key={k}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Completed sets
                  <input name="sets" type="number" min="1" max="100" required />
                </label>
                <label>
                  Completed reps
                  <input name="reps" type="number" min="1" max="999" required />
                </label>
                <label>
                  Weight used (kg, optional)
                  <input
                    name="weight"
                    type="number"
                    min="0"
                    max="500"
                    step="0.5"
                  />
                </label>
                <button
                  className="btn secondary"
                  disabled={busy || item(j)?.completed}
                >
                  Save log
                </button>
                {item(j)?.completed && (
                  <small>Undo completion before correcting this log.</small>
                )}
              </form>
            </Card>
          )}
        </aside>
        <section className="workspace-card">
          <div className="exercise-list-header">
            <div>
              <div className="eyebrow">WORKOUT LIST</div>
              <h2>Complete today exercise by exercise</h2>
            </div>
            <small>
              {n}/{list.length} done
            </small>
          </div>
          <p>
            {plan.trainerNotes} {timer > 0 ? "Rest: " + timer + "s" : ""}
          </p>
          <div className="exercise-rows">
            {list.map((x, k) => {
              const done = item(k)?.completed;
              return (
                <div
                  key={k}
                  className={"exercise-row " + (done ? "done" : "")}
                  onClick={() => {
                    select(k);
                    show(true);
                  }}
                >
                  <button
                    className="exercise-check"
                    aria-busy={busy} disabled={busy || todos.isPending}
                    aria-label={
                      (done ? "Undo completion " : "Mark complete ") + x.name
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(k);
                    }}
                  >
                    {done ? "✓" : ""}
                  </button>
                  <span className="exercise-icon">
                    <Dumbbell />
                  </span>
                  <button className="exercise-name">
                    <strong>{x.name}</strong>
                    <small>
                      {x.sets} sets · {x.reps} reps · {x.rest} rest
                    </small>
                  </button>
                  <button className="guide-btn">
                    {guide(x) ? "3D guide" : "Details"}
                  </button>
                </div>
              );
            })}
          </div>
          <p>{d.cooldown}</p>
        </section>
      </div>
      {modal && (
        <Detail
          x={list[j]}
          gender={avatar}
          close={() => show(false)}
          complete={() => toggle(j)}
          busy={busy}
          done={item(j)?.completed}
        />
      )}
    </>
  );
}
