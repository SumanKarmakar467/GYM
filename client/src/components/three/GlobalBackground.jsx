import { lazy, Suspense, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary } from "./SceneFallback";
const EnergyField = lazy(() => import("./EnergyField"));
export default function GlobalBackground() {
  const role = useLocation().pathname.split("/")[1];
  return role && !["login","verify","register","forgot-password","reset-password","onboarding","customer","owner","trainer"].includes(role) ? <PageBackground role={role} /> : null;
}
function PageBackground({ role }) {
  const ref = useRef(null),
    { visible, enabled, mobile } = useAdaptiveQuality(ref);
  return (
    <div ref={ref} aria-hidden className={"forge-field field-" + role}>
      {enabled && !mobile && ["owner", "customer", "trainer"].includes(role) && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <EnergyField mobile={mobile} visible={visible} role={role} />
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}
