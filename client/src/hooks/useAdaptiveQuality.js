import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

let support;
export function webGLAvailable() {
  if (support === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
      support =
        !!gl &&
        (!/swiftshader|llvmpipe|software rasterizer/i.test(renderer) ||
          (import.meta.env.DEV && location.search.includes("renderPoster")));
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      support = false;
    }
  }
  return support;
}
export function useAdaptiveQuality(ref) {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia("(max-width: 760px)").matches);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const small = matchMedia("(max-width: 760px)");
    const resize = () => setMobile(small.matches);
    let intersecting = false;
    const update = () => setVisible(intersecting && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      intersecting = e.isIntersecting;
      update();
    });
    io.observe(ref.current);
    document.addEventListener("visibilitychange", update);
    small.addEventListener("change", resize);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      small.removeEventListener("change", resize);
    };
  }, [ref]);
  useEffect(() => {
    if (!visible || reduced || navigator.connection?.saveData || navigator.deviceMemory <= 2) return;
    const id = setTimeout(() => setEnabled(webGLAvailable()), 60);
    return () => clearTimeout(id);
  }, [visible, reduced]);
  return {
    mobile,
    visible,
    enabled: enabled && !reduced,
    dpr: Math.min(devicePixelRatio, mobile ? 1 : 1.55),
  };
}
