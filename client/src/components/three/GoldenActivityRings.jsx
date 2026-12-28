import { lazy, Suspense } from "react";
import { useAdaptiveQuality } from "../../hooks/useAdaptiveQuality";
import { SceneBoundary } from "./SceneFallback";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import api from "../../api/api";
import { activityMetrics, ratio } from "./activityMetrics";
import "../../styles/scenes.css";

const Rings = lazy(() => import("./TorusRings"));
// Draw the projected filaments into a single high-DPI layer. Only the transition needs frames.
function Trails({ values }) {
  const ref = useRef(),
    previous = useRef([0, 0, 0]),
    reduced = useReducedMotion();
  const [a, b, c] = values.map(([, n, total]) => ratio(n, total));
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d"),
      size = (canvas.width = canvas.height = Math.round(300 * Math.min(devicePixelRatio, 2)));
    ctx.scale(size / 300, size / 300);
    ctx.translate(150, 150);
    const start = previous.current.slice(),
      end = [a, b, c],
      tau = Math.PI * 2;
    let frame,
      epoch = performance.now(),
      visible = false;
    function paint(now) {
      const t = reduced ? 1 : Math.min(1, Math.max(0, now - epoch) / 980);
      ctx.clearRect(-150, -150, 300, 300);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const amt = (previous.current[i] = start[i] + (end[i] - start[i]) * (1 - (1 - t) ** 3));
        const radius = 121 - i * 20,
          color = values[i][3],
          angle = amt * tau - Math.PI / 2;
        const stroke = (r, from, to, w, col, alpha, blur = 0) => {
          ctx.beginPath();
          ctx.arc(0, 0, r, from, to);
          ctx.strokeStyle = col;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = w;
          ctx.shadowColor = color;
          ctx.shadowBlur = (blur * size) / 300;
          ctx.stroke();
        };
        for (let j = -2; j <= 2; j++) stroke(radius + j * 2.9, 0, tau, 0.96, color, 0.22, 1.2);
        if (amt <= 0) continue;
        const pulse = end[i] === 1 && start[i] < 1 ? Math.sin(Math.PI * t) : 0;
        stroke(radius, -Math.PI / 2, angle, 12, color, 0.14 + pulse * 0.18, 17);
        for (let j = -2; j <= 2; j++)
          stroke(
            radius + j * 2.9,
            -Math.PI / 2,
            angle,
            j === 2 ? 1.7 : 0.72,
            color,
            j === 2 ? 0.98 : 0.67,
            5,
          );
        stroke(radius + 5.8, -Math.PI / 2, angle, 0.72, "#fff1bb", 0.93, 9);
        for (let k = 0; k < 12; k++) {
          const at = angle - 0.017 * k;
          if (at < -Math.PI / 2) break;
          stroke(radius + 3 * Math.sin(k * 13), at - 0.008, at + 0.008, 2.1, "#fff2bd", 1 - k / 12, 5);
        }
      }
      if (t < 1 && visible && !document.hidden) frame = requestAnimationFrame(paint);
    }
    function run() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(paint);
    }
    paint(epoch);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", run);
    };
  }, [a, b, c, reduced]);
  return <canvas ref={ref} aria-hidden />;
}
export default function GoldenActivityRings({ data, user }) {
  const dial = useRef(),
    quality = useAdaptiveQuality(dial);
  const [day, setDay] = useState("");
  const date = day || data.today;
  const { data: todos, isError } = useQuery({
    queryKey: ["daily-activity", user.id, date],
    queryFn: async () => (await api.get("/todos", { params: { date } })).data,
    refetchInterval: 60000,
  });
  const values = activityMetrics({ ...data, today: date }, todos),
    [index, select] = useState(0);
  const [name, count, , , path] = values[index];
  return (
    <section className="energy-summary">
      <div className="golden-dial" ref={dial}>
        {quality.enabled ? (
          <div className="solid-rings">
            <SceneBoundary fallback={<Trails values={values} />}>
              <Suspense fallback={<Trails values={values} />}>
                <Rings
                  quality={quality}
                  progress={values.map(([, n, total]) => ratio(n, total))}
                  onSelect={select}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        ) : (
          <Trails values={values} />
        )}
        <div>
          <strong>{count?.toLocaleString() ?? "—"}</strong>
          <small>{name}</small>
        </div>
      </div>
      <div>
        <h2>Daily activity</h2>
        <input
          aria-label="Activity date"
          type="date"
          max={data.today}
          value={date}
          onChange={(e) => setDay(e.target.value)}
        />
        {values.map(([label, value, goal, tint], i) => (
          <button key={label} type="button" aria-pressed={i === index} onClick={() => select(i)}>
            <i style={{ background: tint }} />
            {label}
            <b>{value == null ? "—" : value.toLocaleString() + " / " + (goal || "—").toLocaleString()}</b>
          </button>
        ))}
        <Link to={"/customer/" + path}>View {name.toLowerCase()} ↗</Link>
        {isError && <p>Checklist unavailable</p>}
      </div>
    </section>
  );
}
