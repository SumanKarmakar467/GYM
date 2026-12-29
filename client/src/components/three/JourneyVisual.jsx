import { lazy, Suspense, useRef } from "react";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary } from "./SceneFallback";
const Cast = lazy(() => import("./Holograms")),
  Rings = lazy(() => import("./TorusRings"));
const group = Array.from({ length: 6 }, (_, i) => ({ _id: i }));
export default function JourneyVisual({ kind }) {
  const ref = useRef(),
    quality = useAdaptiveQuality(ref);
  const fallback =
    kind === "rings" ? (
      <div className="orbit-still" />
    ) : (
      <img loading="lazy" decoding="async" width="640" height="360" src={"/images/" + kind + ".webp"} alt="" />
    );
  return (
    <div ref={ref} className={"exhibit " + kind} aria-hidden>
      {quality.enabled && quality.visible && kind !== "facets" ? (
        <SceneBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            {kind === "rings" ? (
              <Rings quality={quality} />
            ) : (
              <Cast quality={quality} list={group} select={() => {}} />
            )}
          </Suspense>
        </SceneBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}
