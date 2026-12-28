import { useEffect, useRef } from "react";
import { WebGLRenderer, Vector2 } from "three";
import { valley } from "./Valley";
import { architecture } from "./ArchitecturalGrid";
export default function EnergyField({ role, visible, mobile }) {
  const ref = useRef();
  useEffect(() => {
    if (!visible) return;
    const canvas = ref.current,
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        powerPreference: "low-power",
        preserveDrawingBuffer: import.meta.env.DEV && location.search.includes("renderPoster"),
      });
    const pointer = new Vector2(),
      models = {};
    let frame,
      last = 0,
      slow = 0,
      lost = false,
      dirty = true,
      scale = mobile ? 0.65 : 1;
    const resize = () => {
      const k = Math.min(scale, 1440 / innerWidth);
      renderer.setSize(innerWidth * k, innerHeight * k, false);
      dirty = true;
    };
    const move = (e) => pointer.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
    const scroll = () => {
      dirty = true;
      if (!lost && !frame) frame = requestAnimationFrame(draw);
    };
    const stop = (e) => {
      e.preventDefault();
      lost = true;
      canvas.style.opacity = 0;
      cancelAnimationFrame(frame);
    };
    const restore = () => {
      lost = false;
      dirty = true;
      frame = requestAnimationFrame(draw);
    };
    function draw(now) {
      frame = 0;
      if (lost) return;
      const grid = canvas.dataset.role === "owner";
      const dt = (now - last) / 1000;
      if ((dirty || slow < 15) && dt > (grid ? 0.08 : 0.075)) {
        slow = last && dt > 0.15 ? slow + 1 : 0;
        if (slow === 6 && scale > 0.51) {
          scale = 0.5;
          resize();
        }
        const model = grid ? (models.wall ??= architecture()) : (models.valley ??= valley(mobile));
        renderer.shadowMap.enabled = grid;
        model.step(
          now / 1000,
          pointer,
          0,
          innerWidth / innerHeight,
          slow >= 15 ? 1 : Math.min(0.1, dt),
        );
        renderer.render(model.scene, model.camera);
        canvas.style.opacity = grid ? 1 : 0.55;
        last = now;
        dirty = false;
      }
      if (slow < 15 || dirty) frame = requestAnimationFrame(draw);
    }
    resize();
    frame = requestAnimationFrame(draw);
    const events = [
      [window, "pointermove", move],
      [window, "resize", resize],
      [window, "resize", scroll],
      [window, "scroll", scroll],
      [canvas, "webglcontextlost", stop],
      [canvas, "webglcontextrestored", restore],
    ];
    events.forEach(([o, k, f]) => o.addEventListener(k, f));
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(([o, k, f]) => o.removeEventListener(k, f));
      Object.values(models).forEach((m) => {
        m.dispose?.();
        m.scene.traverse((o) => {
          o.geometry?.dispose();
          o.material?.dispose();
          o.shadow?.dispose();
          if (o.isInstancedMesh) o.dispose();
        });
      });
      renderer.dispose();
    };
  }, [mobile, visible]);
  useEffect(() => {
    window.dispatchEvent(new Event("scroll"));
  }, [role]);
  return <canvas ref={ref} data-role={role} />;
}
