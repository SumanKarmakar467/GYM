import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
export function WatchContext({ onError }) {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    if (!onError) return;
    canvas.addEventListener("webglcontextlost", onError);
    return () => canvas.removeEventListener("webglcontextlost", onError);
  }, [canvas, onError]);
  return null;
}
export default function FrameBudget({ active, mobile }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    let slow = 0,
      last = 0,
      id;
    function tick(now) {
      if (now - last >= (mobile ? 32 : 15)) {
        if (last && now - last > 110) slow++;
        else slow = Math.max(0, slow - 1);
        if (slow >= 18) return;
        invalidate();
        last = now;
      }
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [active, mobile, invalidate]);
  return null;
}
