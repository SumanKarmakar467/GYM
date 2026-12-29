import { useEffect, useRef, useState, createContext, useContext } from "react";
import { Link } from "react-router-dom";
import { background } from "./background";
import "./style.css";
import "./internal.css";
const modes = {
  customer: "LaserFlow",
  trainer: "Plasma",
  owner: "DarkVeil",
  onboarding: "SideRays",
};
export const Motion = createContext(null);
export function MotionToggle() {
  const { paused, set } = useContext(Motion);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={
        paused ? "Play background animation" : "Pause background animation"
      }
      onClick={() => set(!paused)}
    >
      {paused ? "▶" : "Ⅱ"}
    </button>
  );
}
export function Logo() {
  return (
    <Link className="brand workspace-brand" to="/">
      <span className="brand-icon">GF</span>
      <span>
        GYM<span className="brand-accent">FORGE</span>
        <small>GYM PLATFORM</small>
      </span>
    </Link>
  );
}
export default function Steel({ role, children }) {
  const ref = useRef(),
    [paused, set] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"),
      sync = () => set(q.matches);
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  useEffect(() => background(ref.current, modes[role], paused), [role, paused]);
  return (
    <Motion.Provider value={{ paused, set }}>
      <div
        className={
          "crimson steel workspace-route" + (paused ? " motion-paused" : "")
        }
      >
        <div id="workspaceBg" ref={ref} aria-hidden="true">
          <canvas id="workspaceFallback" />
        </div>
        <main>{children}</main>
      </div>
    </Motion.Provider>
  );
}
