import { useEffect, useState } from "react";
import "./setTimer.css";

function seconds(value) {
  const text = String(value ?? "").trim().toLowerCase();
  const clock = text.match(/^(\d+):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const duration = text.match(/^(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|m|mins?|minutes?)$/);
  return duration ? Math.round(Number(duration[1]) * (duration[2][0] === "m" ? 60 : 1)) : 0;
}
const format = s => [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, "0")).join(":");
const initial = { phase: "ready", set: 1, end: null, left: 0 };

export default function SetTimer({ exercise, onActive }) {
  const sets = Math.max(1, Number(exercise.sets) || 3);
  const target = String(exercise.reps || "").trim();
  const range = target.match(/^(\d+)(?:\s*[-\u2013\u2014]\s*(\d+))?\s*(?:reps?)?$/i);
  const low = Number(range?.[1]) || 0;
  const high = Math.max(low, Number(range?.[2]) || low);
  const [reps, setReps] = useState(low);
  const [pace, setPace] = useState(3);
  const [timer, update] = useState(initial);
  const work = reps ? reps * pace : seconds(target.replace(/^\d+\s*[-\u2013]\s*(\d+s)$/i,"$1"));
  const rest = seconds(exercise.rest) || (/^\d+$/.test(exercise.rest) ? Number(exercise.rest) : 0);
  const { phase, set, left, end } = timer;
  const ready = phase === "ready", resting = phase === "rest", done = phase === "done";
  useEffect(()=>{onActive?.(!done && (!ready || set>1))},[done,ready,set,onActive]);
  const duration = resting ? rest : work;
  const remaining = ready ? work : Math.ceil(left / 1000);
  const rep = Math.min(reps, 1 + Math.floor((work - remaining) / pace));

  useEffect(() => {
    if (end === null) return;
    function tick() {
      const now = Date.now();
      update(current => {
        if (current.end !== end) return current;
        const ms = end - now;
        if (ms > 0) return { ...current, left: ms };
        if (current.phase === "work") {
          if (current.set === sets) return { ...initial, phase: "done", set: sets };
          // Include time spent in a background tab when calculating rest.
          if (ms + rest * 1000 > 0)
            return { phase: "rest", set: current.set, end: end + rest * 1000, left: ms + rest * 1000 };
        }
        return { ...initial, set: current.set + 1 };
      });
    }
    const id = setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [end, rest, sets]);

  function toggle() {
    if (done) return update(initial);
    const now = Date.now();
    if (end !== null) {
      if (end > now) update({ ...timer, end: null, left: end - now });
      return;
    }
    const ms = ready ? work * 1000 : left;
    update({ ...timer, phase: ready ? "work" : phase, left: ms, end: now + ms });
  }
  function finish() {
    if (resting) return update({ ...initial, set: set + 1 });
    if (set === sets) return update({ ...initial, phase: "done", set });
    if (!rest) return update({ ...initial, set: set + 1 });
    update({ phase: "rest", set, left: rest * 1000, end: Date.now() + rest * 1000 });
  }
  return (
    <section className="set-clock" aria-label="Exercise timer">
      <div className="set-clock-head">
        <strong>{sets} {sets === 1 ? "set" : "sets"} &times; {reps ? reps + " reps" : target}</strong>
        <span>{rest ? format(rest) + " rest" : "No timed rest"}</span>
      </div>
      {ready && reps > 0 && (
        <div className="set-clock-options">
          {high > low && <label>Reps
            <select value={reps} onChange={e => setReps(Number(e.target.value))}>
              {Array.from({length: Math.min(100, high-low+1)}, (_, i) => <option key={i}>{low+i}</option>)}
            </select>
          </label>}
          <label>Pace
            <select value={pace} onChange={e => setPace(Number(e.target.value))}>
              {[2,3,4,5].map(n=><option key={n} value={n}>{n}s per rep</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="set-clock-face">
        <div>
          <strong role="status">{done ? "All sets finished" : resting ? "Rest before set " + (set+1) : "Set " + set + " of " + sets}</strong>
          <span>{done ? "Mark complete when ready" : !ready && end === null ? "Paused" : phase === "work" && reps ? "Rep " + rep + " of " + reps : resting ? "Recover" : work ? "Target time" : "Finish at your own pace"}</span>
        </div>
        <strong role="timer">{work || resting || done ? format(remaining) : "--:--"}</strong>
      </div>
      <progress aria-label="Set progress" max={duration || 1} value={done ? duration || 1 : duration - remaining} />
      <div className="set-clock-actions">
        {(work > 0 || resting || done) && <button type="button" onClick={toggle}>
          {done ? "Start over" : ready ? "Start set " + set : end !== null ? "Pause timer" : "Resume"}
        </button>}
        {!done && (!ready || !work) && <button type="button" onClick={finish}>{resting ? "Skip rest" : "Finish set"}</button>}
        {!done && (!ready || set > 1) && <button type="button" onClick={()=>update(initial)}>Reset</button>}
      </div>
    </section>
  );
}
