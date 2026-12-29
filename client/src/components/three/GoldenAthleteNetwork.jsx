import { useState, lazy, Suspense, useRef } from "react";
import { Link } from "react-router-dom";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary } from "./SceneFallback";
import "../../styles/scenes.css";
const WebGL = lazy(() => import("./Holograms"));
export default function GoldenAthleteNetwork({ customers }) {
  const ref = useRef(),
    quality = useAdaptiveQuality(ref);
  const [search, filter] = useState(""),
    [selected, select] = useState(null);
  const matches = customers.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const current = matches.find((c) => c._id === selected) ?? matches[0];
  const list = matches.slice(0, 6);
  if (current && !list.includes(current)) list[5] = current;
  const fallback = (
    <div className="gold-static">
      <img loading="lazy" decoding="async" width="640" height="360" src="/images/fallbacks/coach.webp" alt="Coach" />
      {list.map((c) => (
        <button
          type="button"
          key={c._id}
          aria-label={c.name}
          aria-pressed={c === current}
          onClick={() => select(c._id)}
        >
          <img loading="lazy" decoding="async" width="640" height="360" src="/images/fallbacks/coach.webp" alt="" />
        </button>
      ))}
    </div>
  );
  return (
    <section className="roster-visual">
      <div className="holo-floor" ref={ref}>
        {quality.enabled ? (
          <SceneBoundary fallback={fallback}>
            <Suspense fallback={fallback}>
              <WebGL {...{ list, current, select, quality }} />
            </Suspense>
          </SceneBoundary>
        ) : (
          fallback
        )}
      </div>
      <div>
        <span className="kicker">Coach network</span>
        <h2>Assigned athletes</h2>
        <input
          type="search"
          aria-label="Find an assigned athlete"
          placeholder="Find an athlete"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
        {current ? (
          <>
            <select aria-label="Choose athlete" value={current._id} onChange={(e) => select(e.target.value)}>
              {matches.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <p>
              {current.shareFitness
                ? [current.objective?.replaceAll("_", " "), current.currentKg && current.currentKg + " kg"]
                    .filter(Boolean)
                    .join(" · ") || "No measurements yet"
                : "Fitness sharing is off"}
            </p>
            <Link to={"/trainer/customers/" + current._id}>Profile & training history ↗</Link>
          </>
        ) : (
          <p>No matching athletes</p>
        )}
      </div>
    </section>
  );
}
