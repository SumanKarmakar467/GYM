import { useEffect, lazy, Suspense, useRef, useState } from "react";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary, SceneFallback } from "./SceneFallback";
const Studio = lazy(() => import("./Studio"));
export default function HeroScene({ plates = false, paused = false, onLive }) {
  const ref = useRef(null),
    quality = useAdaptiveQuality(ref);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const live = quality.enabled && !failed;
  useEffect(() => {
    onLive?.(live && ready);
  }, [live, ready, onLive]);
  return (
    <div ref={ref} className={"forge-object " + (live && ready ? "is-live" : "")} aria-hidden>
      <SceneFallback name={plates ? "plates" : "dumbbell"} />
      {live && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <Studio
              plates={plates}
              quality={quality}
              paused={paused}
              onReady={() => setReady(true)}
              onError={() => setFailed(true)}
            />
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}
