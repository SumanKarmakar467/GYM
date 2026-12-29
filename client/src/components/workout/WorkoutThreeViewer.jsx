import { muscles as regions, targets } from "../three/muscleGroups";
import { lazy, Suspense, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Pause, Play } from "lucide-react";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary } from "../three/SceneFallback";
import "../../styles/anatomy.css";
const Scene = lazy(() => import("../three/AnatomyScene"));
const Atlas = lazy(() => import("../three/InteractiveAnatomy"));
function Diagram({ type }) {
  const tone = (...targets) => (targets.includes(type) ? "var(--brand-primary)" : "var(--text-secondary)");
  return (
    <svg viewBox="0 0 200 260" height="100%" aria-hidden style={{ margin: "auto" }}>
      <circle cx="100" cy="26" r="16" fill="var(--text-secondary)" />
      <path d="M66 52Q100 36 134 52L119 99H81Z" fill={tone("pull", "push", "shoulder")} />
      <path d="M82 103H118L123 139H77Z" fill={tone("core", "hinge")} />
      {[-1, 1].map((n) => (
        <g key={n} transform={"translate(100 0) scale(" + n + " 1)"} strokeWidth="17" strokeLinecap="round">
          <path d="M38 60l12 39 4 37" stroke={tone("arms", "shoulder")} fill="none" />
          <path d="M15 150l4 41 4 52" stroke={tone("lower", "cardio", "hinge")} fill="none" />
        </g>
      ))}
    </svg>
  );
}
export default function WorkoutThreeViewer({
  type = "general",
  exerciseName,
  muscles = [],
  initialAtlas = false,
}) {
  const [atlas, showAtlas] = useState(initialAtlas),
    [region, setRegion] = useState(null),
    [reset, recenter] = useState(0);
  const choose = (id) => setRegion(id ? { id, type } : null);
  const selected = region?.type === type ? region.id : targets[type]?.[0] || "chest";
  const ref = useRef(),
    quality = useAdaptiveQuality(ref);
  const [view, set] = useState(initialAtlas && regions[selected][4] ? "back" : "angle"),
    [zoom, scale] = useState(1),
    [paused, pause] = useState(false),
    [failed, fail] = useState(false);
  const progress = useRef(),
    [seek, scrub] = useState(0),
    time = useRef(0.21),
    [speed, setSpeed] = useState(1),
    [variant, setVariant] = useState(0);
  const rear = !!regions[selected][4];
  const fallback = atlas ? (
      rear ? (
        <img loading="lazy" decoding="async" width="640" height="360" src="/images/fallbacks/anatomy-back.webp" alt="Latissimus dorsi on the anatomy model" />
      ) : (
        <img loading="lazy" decoding="async" width="640" height="360" src="/images/fallbacks/anatomy.webp" alt="Pectoralis major on the anatomy model" />
      )
    ) : ["lower", "arms", "hinge", "pull", "push", "shoulder", "cardio", "raise"].includes(type) ? (
      <img loading="lazy" decoding="async" width="640" height="360" src={"/images/fallbacks/lift-" + type + ".webp"} alt={exerciseName + " demonstration"} />
    ) : (
      <Diagram type={type} />
    ),
    live = quality.enabled && !failed;
  return (
    <figure className="form-guide" ref={ref}>
      <div className="figure-tools mode-switch">
        <button
          type="button"
          aria-pressed={!atlas}
          onClick={() => {
            showAtlas(false);
            scale(1);
            set("angle");
          }}
        >
          Movement
        </button>
        <button
          type="button"
          aria-pressed={atlas}
          onClick={() => {
            showAtlas(true);
            choose(null);
            scale(1);
            set(regions[targets[type]?.[0] || "chest"][4] ? "back" : "angle");
          }}
        >
          Anatomy
        </button>
      </div>
      {!atlas && (
        <figcaption>
          {exerciseName} · {muscles[0]?.[0] || "Full body"}
        </figcaption>
      )}
      <div className={atlas ? "figure-stage graphite" : "figure-stage"}>
        {live ? (
          <SceneBoundary fallback={fallback}>
            <Suspense fallback={fallback}>
              {atlas ? (
                <Atlas
                  {...{ quality, type, selected, view, zoom, paused, reset }}
                  onError={() => fail(true)}
                  pick={choose}
                />
              ) : (
                <Scene
                  {...{ type, quality, view, zoom, paused, time, speed, variant, progress, seek }}
                  onError={() => fail(true)}
                />
              )}
            </Suspense>
          </SceneBoundary>
        ) : (
          fallback
        )}
      </div>
      {atlas && (
        <div className="atlas-info">
          <select
            aria-label="Muscle group"
            value={selected}
            onChange={(e) => {
              const id = e.target.value;
              choose(id);
              set(regions[id][4] ? "back" : "front");
              scale(1);
            }}
          >
            {Object.entries(regions).map(([id, m]) => (
              <option key={id} value={id}>
                {m[0]}
              </option>
            ))}
          </select>
          <span>{regions[selected][2]}</span>
        </div>
      )}
      {live && (
        <>
          {!atlas && (
            <input
              ref={progress}
              className="rep-position"
              type="range"
              aria-label="Position in repetition"
              min={0}
              max={1000}
              defaultValue={210}
              onChange={(e) => {
                time.current = Number(e.target.value) / 1000;
                pause(true);
                scrub((v) => v + 1);
              }}
            />
          )}
          <div className="figure-tools">
            <button
              type="button"
              onClick={() => {
                time.current = 0;
                if (progress.current) progress.current.value = 0;
                pause(false);
                set("front");
                scale(1);
                recenter((v) => v + 1);
              }}
            >
              {atlas ? "Reset" : "Replay"}
            </button>
            {!atlas && (
              <>
                <button type="button" aria-label="Change athlete" onClick={() => setVariant(1 - variant)}>
                  Athlete {variant + 1}
                </button>
                <button
                  type="button"
                  aria-label="Change speed"
                  onClick={() => setSpeed(speed === 1 ? 0.5 : 1)}
                >
                  {speed}×
                </button>
              </>
            )}
            {["angle", "front", "side", "back"].map((v) => (
              <button type="button" key={v} aria-pressed={view === v} onClick={() => set(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
            <button type="button" aria-label="Zoom in" onClick={() => scale(Math.min(1.8, zoom + 0.1))}>
              <ZoomIn size={17} />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => scale(Math.max(atlas ? 0.5 : 0.7, zoom - 0.1))}
            >
              <ZoomOut size={17} />
            </button>
            <button
              type="button"
              aria-label={paused ? "Play movement" : "Pause movement"}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
          </div>
        </>
      )}
      <small>
        {atlas ? (
          <>
            <a href="/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">
              Écorché · CC BY-SA 4.0
            </a>{" "}
            {live ? " · Select a muscle" : rear ? " · Static back view" : " · Static chest view"}
          </>
        ) : live ? (
          null
        ) : (
          "Static movement guide"
        )}
      </small>
    </figure>
  );
}
