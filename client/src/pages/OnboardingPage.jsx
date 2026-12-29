import Pending from "../components/Pending";
import IntakePhoto, { ImageOptionCard } from "../components/crimson/IntakePhoto";
import { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import useAuth from "../hooks/useAuth";
import Steel, { Logo, MotionToggle } from "../components/crimson/Steel";
import { titles, options } from "../components/crimson/steps";
const steps = [
  "Body stats",
  "Profile",
  "Physique",
  "Diet",
  "Duration",
  "Workout place",
];
const goals = {
  lean: "lean",
  athletic: "athlete",
  muscular: "bodybuilder",
  calisthenic: "calisthenics",
  powerlifter: "powerlifter",
  crossfit: "crossfit",
};
const round = (n) => Math.round(n * 100) / 100;
export default function Onboarding() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["intake", user.id],
    queryFn: async ({ signal }) =>
      (await api.get("/onboarding/me", { signal })).data,
    retry: false,
  });
  return (
    <Steel role="onboarding">
      {q.isPending ? (
        <Pending label="Loading profile" />
      ) : q.isError ? (
        <button onClick={() => q.refetch()}>Retry loading profile</button>
      ) : (
        <Wizard profile={q.data || {}} />
      )}
    </Steel>
  );
}
function Wizard({ profile: r }) {
  const { user, logout, refreshUser } = useAuth(),
    nav = useNavigate(),
    client = useQueryClient(),
    request = useRef(null),
    lock = useRef(false);
  const [stage, go] = useState(0),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const storage = "plan-job:" + user.id;
  const [job, setJob] = useState(() => sessionStorage.getItem(storage));
  const [status, setStatus] = useState("accepted");
  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer,
      delay = 800,
      failures = 0;
    async function check() {
      try {
        const { data } = await api.get("/workout/jobs/" + job, {
          signal,
          timeout: 8000,
        });
        if (signal.aborted) return;
        setStatus(data.status);
        if (data.status === "completed") {
          await refreshUser();
          if (signal.aborted) return;
          sessionStorage.removeItem(storage);
          client.invalidateQueries();
          nav("/customer/dashboard", { replace: true });
          return;
        }
        if (["failed", "unknown"].includes(data.status))
          throw Error("terminal");
        failures = 0;
      } catch (e) {
        if (signal.aborted) return;
        if (e.message === "terminal" || e.response?.status === 404) {
          sessionStorage.removeItem(storage);
          request.current = null;
          setJob(null);
          fail(
            "Plan generation failed or expired. Review your answers and retry.",
          );
          return;
        }
        if (++failures >= 3) setStatus("reconnecting");
      }
      delay = Math.min(6000, delay * 1.5);
      timer = setTimeout(check, delay);
    }
    check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [job]);
  const [f, set] = useState({
    age: r.age ?? "",
    height: r.heightCm ?? "",
    weight: r.weightKg ?? "",
    unit: "cm",
    gender: r.gender || "",
    avatar: r.guideAvatar || "",
    experience: r.experienceLevel?.toLowerCase() || "",
    physique: Object.keys(goals).find((k) => goals[k] === r.goal) || "",
    diet:
      [r.dietPreference, user.dietPreference].find((value) =>
        ["veg", "non-veg"].includes(value),
      ) || "",
    duration: r.durationMonths
      ? [4, 12, 24].includes(r.durationMonths)
        ? String(r.durationMonths)
        : "custom"
      : "",
    custom: r.durationMonths || "",
    place: r.environment || "",
  });
  function update(patch) {
    request.current = null;
    fail("");
    set({ ...f, ...patch });
  }
  function move(i) {
    fail("");
    go(i);
    window.scrollTo(0, 0);
  }
  function number(k, min, max, step = 1) {
    const change = (sign) =>
      update({
        [k]: round(
          Math.min(max, Math.max(min, f[k] === "" ? min : +f[k] + sign * step)),
        ),
      });
    return (
      <div className="number-stepper">
        <button
          type="button"
          aria-label={"Decrease " + k}
          onClick={() => change(-1)}
        >
          −
        </button>
        <input
          required
          id={"on-" + k}
          type="number"
          inputMode={step === 1 ? "numeric" : "decimal"}
          value={f[k]}
          min={min}
          max={max}
          step={step}
          onChange={(e) => update({ [k]: e.target.value })}
        />
        <button
          type="button"
          aria-label={"Increase " + k}
          onClick={() => change(1)}
        >
          +
        </button>
      </div>
    );
  }
  function choices(k, items = options[k]) {
    return (
      <div className={"onboard-options " + (k === "experience" ? "three" : "")}>
        {items.map(([v, label, desc]) => (
          <ImageOptionCard key={v} name={v} label={label} description={desc}
            selected={f[k]===v} onSelect={()=>update({[k]:v})} />
        ))}
      </div>
    );
  }
  const height =
    f.unit === "cm"
      ? +f.height
      : Math.round((+f.feet * 12 + +f.inches) * 254) / 100;
  function unit(next) {
    if (next === f.unit) return;
    if (next === "cm") {
      update({
        unit: next,
        height: f.feet === "" || f.inches === "" ? "" : height,
      });
      return;
    }
    const inches = Math.round((height / 2.54) * 10000) / 10000,
      feet = Math.floor(inches / 12);
    update({
      unit: next,
      feet: f.height === "" ? "" : feet,
      inches:
        f.height === "" ? "" : Math.round((inches - feet * 12) * 10000) / 10000,
    });
  }
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    if (!stage && (height < 120 || height > 260))
      return fail("Height must be between 120 and 260 cm.");
    if (
      ![
        true,
        f.gender && f.avatar && f.experience,
        f.physique,
        f.diet,
        f.duration,
        f.place,
      ][stage]
    )
      return fail("Please complete all choices.");
    if (stage < 5) return move(stage + 1);
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      request.current ??= crypto.randomUUID();
      await api.post("/onboarding", {
        age: +f.age,
        heightCm: height,
        weightKg: +f.weight,
        gender: f.gender,
        guideAvatar: f.avatar,
        experienceLevel: f.experience[0].toUpperCase() + f.experience.slice(1),
        goal: goals[f.physique],
        dietPreference: f.diet,
        durationMonths: +(f.duration === "custom" ? f.custom : f.duration),
        environment: f.place,
      });
      const response = await api.post(
        "/workout/jobs",
        { useProfile: true, requestId: request.current },
        { timeout: 120000 },
      );
      if (response.status === 202) {
        sessionStorage.setItem(storage, response.data.jobId);
        setStatus("accepted");
        setJob(response.data.jobId);
        return;
      }
      await refreshUser();
      client.invalidateQueries();
      nav("/customer/dashboard", { replace: true });
    } catch (ex) {
      fail(
        ex.response?.data?.errors?.[0] ||
          ex.response?.data?.message ||
          "Could not build your plan. Check your connection and retry.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="onboard-view" id="onboardingPage">
      <div className="onboard-top">
        <Logo />
        <div className="onboard-top-actions">
          <button className="plain" onClick={logout}>
            Sign out
          </button>
          <MotionToggle />
        </div>
      </div>
      {job && <p role="status">Workout plan &middot; {status}</p>}
      <div className="onboard-shell" inert={busy || job ? "" : undefined}>
        <aside className="onboard-story">
          <div className="eyebrow">
            <span className="mini-line" /> PERSONAL TRAINING
          </div>
          <h1>
            Build your
            <br />
            <em>plan.</em>
          </h1>
          <p>
            Make training personal. Tell us about your body, goals and training
            setup.
          </p>
          <div className="onboard-steps">
            {steps.map((s, i) => (
              <button
                key={s}
                disabled={i > stage}
                className={
                  "onboard-step " +
                  (i === stage ? "active" : i < stage ? "complete" : "")
                }
                onClick={() => move(i)}
              >
                <span className="n">
                  {i < stage ? "✓" : String(i + 1).padStart(2, "0")}
                </span>
                <span>{s}</span>
              </button>
            ))}
          </div>
          <div className="onboard-aside-foot">
            <span className="live-dot" /> Your plan preview
          </div>
        </aside>
        <section className="onboard-form-panel">
          <div className="onboard-progress">
            <span>{steps[stage].toUpperCase()}</span>
            <span>{stage + 1} / 6</span>
          </div>
          <div className="onboard-meter">
            <span style={{ width: ((stage + 1) * 100) / 6 + "%" }} />
          </div>
          <form onSubmit={submit}>
            <div id="onboardFields" key={stage}>
              <h2>{titles[stage][0]}</h2>
              <p className="onboard-intro">{titles[stage][1]}</p>
              {stage === 0 && <IntakePhoto name="stats" />}
              {stage === 0 && (
                <div className="onboard-field-grid">
                  <div>
                    <label htmlFor="on-age">Age (years)</label>
                    {number("age", 13, 100)}
                  </div>
                  <div>
                    <div className="unit-row">
                      <label htmlFor="on-height">Height</label>
                      <div className="unit-toggle">
                        {["cm", "ft"].map((u) => (
                          <button
                            key={u}
                            type="button"
                            className={f.unit === u ? "selected" : ""}
                            onClick={() => unit(u)}
                          >
                            {u === "cm" ? u : "feet"}
                          </button>
                        ))}
                      </div>
                    </div>
                    {f.unit === "cm" ? (
                      number("height", 120, 260, 0.01)
                    ) : (
                      <>
                        <div className="feet-fields">
                          {["feet", "inches"].map((k) => (
                            <input
                              type="number"
                              required
                              key={k}
                              aria-label={k}
                              min="0"
                              step={k === "feet" ? 1 : 0.0001}
                              max={k === "feet" ? 8 : 11.9999}
                              value={f[k]}
                              onChange={(e) => update({ [k]: e.target.value })}
                            />
                          ))}
                        </div>
                        <div className="field-note">Feet / inches</div>
                      </>
                    )}
                  </div>
                  <div>
                    <label htmlFor="on-weight">Weight (kg)</label>
                    {number("weight", 20, 500, 0.1)}
                  </div>
                </div>
              )}
              {stage === 1 && (
                <>
                  <label>
                    Gender
                    <select
                      required
                      value={f.gender}
                      onChange={(e) => update({ gender: e.target.value })}
                    >
                      <option value="">Choose</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </label>
                  <div className="choice-label">Workout guide avatar</div>
                  {choices("avatar", options.gender)}
                  <div className="choice-label">Training experience</div>
                  {choices("experience")}
                </>
              )}
              {stage === 2 &&
                choices("physique", [
                  ...options.physique,
                  ["powerlifter", "Power and Strength", "Strength training"],
                  [
                    "crossfit",
                    "Functional Endurance",
                    "Work capacity and stamina",
                  ],
                ])}
              {stage === 3 && choices("diet")}
              {stage === 4 && (
                <>
                  {choices("duration")}
                  {f.duration === "custom" && (
                    <div className="custom-duration">
                      <label htmlFor="on-custom">Duration (months)</label>
                      {number("custom", 1, 120)}
                    </div>
                  )}
                </>
              )}
              {stage === 5 && choices("place")}
            </div>
            <p className="form-status" role="status">
              {error}
            </p>
            <div className="onboard-actions2">
              <button
                type="button"
                className="btn secondary"
                disabled={!stage || busy}
                onClick={() => move(stage - 1)}
              >
                Back
              </button>
              <button
                type="submit"
                className="btn primary large"
                disabled={busy}
              >
                {busy
                  ? "Building…"
                  : stage === 5
                    ? "Build my plan"
                    : "Continue"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
