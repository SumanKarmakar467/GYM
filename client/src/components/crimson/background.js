/* Role-specific Canvas fallback mirrors the supplied WebGL effects on devices without WebGL. */
import { effects } from "./effects";
export function background(host, mode, paused) {
  const fallback = host.querySelector("canvas"),
    ctx = fallback.getContext("2d"),
    ctrl = new AbortController();
  let frame,
    dispose = () => {},
    webgl = null,
    last = 0,
    t = 0,
    mx = 0.7,
    my = 0.3,
    dirty = true;
  const cfg = {
    SideRays: {
      rayColor1: "#ef4a43",
      rayColor2: "#ffc18c",
      blend: 0.25,
      origin: "top-right",
      speed: 1.6,
      intensity: 1.65,
      spread: 2.4,
      density: 7,
      glow: 1,
      falloff: 1.2,
      dust: 0.08,
      followMouse: true,
      maxDevicePixelRatio: 1,
    },
    LaserFlow: {
      color: "#ef4a43",
      beamPosition: 0.8,
      beamWidth: 1.5,
      intensity: 1.35,
      flare: 1.3,
      spread: 1.6,
      spill: 0.8,
      fog: 0.3,
      dust: 1.1,
      speed: 1,
      dpr: 1,
    },
    Plasma: {
      color: "#c74760",
      speed: 0.55,
      direction: "forward",
      twist: 1.2,
      softness: 0.65,
      shine: 0.8,
      brightness: 0.68,
      quality: 0.5,
      fade: 0.2,
      dpr: 1,
    },
    DarkVeil: {
      color: "#a13742",
      speed: 0.4,
      scale: 1.2,
      warp: 0.4,
      sheen: 0.7,
      glow: 0.4,
      brightness: 0.82,
      quality: 0.5,
      fade: 0.12,
      dpr: 1,
    },
  };
  function mount() {
    dispose();
    if (webgl) {
      webgl.remove();
      webgl = null;
    }
    if (!mode) return;
    webgl = document.createElement("canvas");
    webgl.className = "workspace-webgl";
    webgl.setAttribute("aria-hidden", "true");
    host.append(webgl);
    const thisCanvas = webgl;
    webgl.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();if(ctrl.signal.aborted||webgl!==thisCanvas)return;
      dispose();dispose=()=>{};thisCanvas.dataset.drawn = "false";
      host.dataset.renderer = "canvas";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
      dirty = true;
    });
    webgl.addEventListener("webglcontextrestored", () => {
      if (thisCanvas === webgl){mount();dirty=true;cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
    });
    dispose =
      effects?.[mode]?.(host, webgl, {
        ...cfg[mode],
        paused: !!paused,
      }) || (() => {});
  }
  host.dataset.renderer="canvas";host.dataset.effect = mode;
  mount();
  window.addEventListener(
    "pointermove",
    (e) => {
      mx = e.clientX / innerWidth;
      my = e.clientY / innerHeight;
    },
    { passive: true, signal: ctrl.signal },
  );
  function resize() {
    let d = Math.min(devicePixelRatio || 1, 1.25);
    fallback.width = Math.round(innerWidth * d);
    fallback.height = Math.round(innerHeight * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    dirty = true;
    if(paused){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
  }
  window.addEventListener("resize", resize, { signal: ctrl.signal });
  resize();
  function grad(x, y, r, c, a = 0.6) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + c + "," + a + ")");
    g.addColorStop(1, "rgba(" + c + ",0)");
    return g;
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!mode || document.hidden || now - last < 38) return;
    if (webgl?.dataset.drawn === "true") {
      host.dataset.renderer = "webgl";
      cancelAnimationFrame(frame);
      return;
    }
    host.dataset.renderer = "canvas";
    if (paused && !dirty) {cancelAnimationFrame(frame);return;}
    const dt = Math.min(0.05, (now - last) / 1000 || 0.03);
    last = now;
    dirty = false;
    if (!paused) t += dt;
    const w = innerWidth,
      h = innerHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b0c0e";
    ctx.fillRect(0, 0, w, h);
    if (mode === "SideRays") {
      const ox = w * 0.99 + (mx - 0.5) * 60,
        oy = -h * 0.1 + (my - 0.5) * 40;
      ctx.fillStyle = grad(ox, oy, w * 0.95, "239,74,67", 0.37);
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        const a = 2.1 + i * 0.06 + Math.sin(t * 0.25 + i * 0.8) * 0.035,
          spread = 0.012 + Math.sin(i * 3.2) * 0.006;
        let g = ctx.createLinearGradient(
          ox,
          oy,
          ox + Math.cos(a) * w * 1.4,
          oy + Math.sin(a) * w * 1.4,
        );
        g.addColorStop(
          0,
          i % 3 ? "rgba(239,74,67,.33)" : "rgba(255,183,136,.27)",
        );
        g.addColorStop(1, "#0000");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(
          ox + Math.cos(a - spread) * w * 1.8,
          oy + Math.sin(a - spread) * w * 1.8,
        );
        ctx.lineTo(
          ox + Math.cos(a + spread) * w * 1.8,
          oy + Math.sin(a + spread) * w * 1.8,
        );
        ctx.closePath();
        ctx.fill();
      }
    } else if (mode === "LaserFlow") {
      const x = w * 0.81 + (mx - 0.5) * 30,
        y = h * 0.29;
      ctx.fillStyle = grad(x, y, w * 0.55, "239,74,67", 0.22);
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(x - 35, 0, x + 35, 0);
      g.addColorStop(0, "#ef4a4300");
      g.addColorStop(0.47, "#ef4a4322");
      g.addColorStop(0.5, "#ffd2b599");
      g.addColorStop(0.53, "#ef4a4322");
      g.addColorStop(1, "#ef4a4300");
      ctx.fillStyle = g;
      ctx.fillRect(x - 35, 0, 70, h * 0.48);
      for (let i = 0; i < 60; i++) {
        const k = i / 60,
          yy = y + (k - 0.5) * h * 0.9 + Math.sin(t * 0.35 + i) * 15;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.bezierCurveTo(
          w * 0.92,
          yy - 75,
          w * 0.96,
          yy + 80,
          w * 1.08,
          yy + Math.cos(i * 0.4) * 45,
        );
        ctx.strokeStyle =
          "rgba(239,74,67," + (0.04 + 0.14 * Math.sin(i * 0.34) ** 2) + ")";
        ctx.lineWidth = i % 8 === 0 ? 2 : 0.8;
        ctx.stroke();
      }
      for (let i = 0; i < 75; i++) {
        let xx = (Math.sin(i * 12.7) * 0.5 + 0.5) * w * 0.4 + w * 0.6,
          yy = (i * 73 + t * 28) % h;
        ctx.fillStyle = "rgba(255,126,99,.25)";
        ctx.fillRect(xx, yy, 1, 2);
      }
    } else {
      const dark = mode === "DarkVeil",
        color = dark ? "150,43,57" : "205,62,95";
      ctx.fillStyle = grad(
        w * 0.78 + (mx - 0.5) * 120,
        h * 0.4 + (my - 0.5) * 100,
        w * 0.58,
        color,
        dark ? 0.26 : 0.32,
      );
      ctx.fillRect(0, 0, w, h);
      const bands = dark ? 28 : 45;
      for (let i = 0; i < bands; i++) {
        const f = i / bands,
          base = h * 0.1 + f * h * 0.95,
          phase = t * (dark ? 0.16 : 0.35) + f * 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.12, base + h * 0.15);
        ctx.bezierCurveTo(
          w * 0.42,
          base - h * 0.4 * Math.sin(f * 4 + phase),
          w * 0.66,
          base + h * 0.33 * Math.cos(f * 4 - phase),
          w * 1.12,
          base - h * 0.25 * Math.sin(f * 8 + phase),
        );
        ctx.lineWidth = dark ? 20 : 13;
        ctx.strokeStyle = "rgba(" + color + "," + (dark ? 0.019 : 0.025) + ")";
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = "rgba(240,106,117," + (dark ? 0.08 : 0.11) + ")";
          ctx.stroke();
        }
      }
    }
  }
  cancelAnimationFrame(frame);frame = requestAnimationFrame(draw);
  return () => {
    ctrl.abort();
    cancelAnimationFrame(frame);
    const removed=webgl;
    webgl=null;
    removed?.remove();
    dispose();
    webgl = null;
  };
}
