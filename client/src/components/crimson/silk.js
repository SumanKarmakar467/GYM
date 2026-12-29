/* A projected cloth mesh carrying the full-resolution photo. Scroll reveals the
   second scene using the same moving cloth edge; no wheel interception. */
export default function mount(scope) {
  const { root, listen, observe, loop, cleanup } = scope;

  const track = root.querySelector("#home"),
    stage = root.querySelector("#silkStage"),
    front = root.querySelector("#silkFront"),
    next = root.querySelector("#about"),
    canvas = root.querySelector("#silkCanvas"),
    edge = root.querySelector("#silkEdge"),
    copy = front.querySelector(".silk-copy"),
    nextCopy = next.querySelector(".next-copy"),
    label = front.querySelector(".silk-image-label");
  const ctx = canvas.getContext("2d", { alpha: false }),
    edgeCtx = edge.getContext("2d"),
    texture = document.createElement("canvas"),
    tex = texture.getContext("2d");
  if (!ctx || !edgeCtx || !tex) return;
  const image = new Image(),
    clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    smooth = (a, b, x) => {
      const t = clamp((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
  let w = 0,
    h = 0,
    dpr = 1,
    pad = 65,
    cols = 20,
    rows = 15,
    du = 0,
    dv = 0,
    loaded = false,
    visible = true,
    compact = false,
    position = 0,
    p = 0,
    elapsed = 0,
    last = 0,
    lastFrame = 0,
    ready = false,
    inside = false,
    px = 0.64,
    py = 0.49,
    tx = 0.64,
    ty = 0.49,
    vel = 0,
    dirty = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const compactQuery = matchMedia("(max-width: 740px), (max-height: 650px)");
  const wake = loop(frame, () => visible);
  function setLayout() {
    compact = compactQuery.matches || reduced.matches;
    root.classList.toggle("compact-chapters", compact);
    dirty = true;
    resize();
  }
  function resize() {
    wake();
    const bounds = front.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1) return;
    w = bounds.width;
    h = bounds.height;
    dpr = Math.min(devicePixelRatio || 1, 1.3, 1500 / w);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const sb = stage.getBoundingClientRect();
    edge.width = Math.round(sb.width * dpr);
    edge.height = Math.round(sb.height * dpr);
    if (!loaded) return;
    const sw = Math.round(w + pad * 2),
      sh = Math.round(h + pad * 2);
    texture.width = sw;
    texture.height = sh;
    const scale = Math.max(sw / image.naturalWidth, sh / image.naturalHeight),
      iw = image.naturalWidth * scale,
      ih = image.naturalHeight * scale;
    tex.drawImage(
      image,
      (sw - iw) * (compact ? 0.79 : 0.5),
      (sh - ih) * 0.51,
      iw,
      ih,
    );
    cols = compact ? 15 : 24;
    rows = compact ? 14 : 17;
    du = sw / cols;
    dv = sh / rows;
    dirty = true;
  }
  observe(ResizeObserver, front, resize);
  observe(IntersectionObserver, track, ([e]) => {
    visible = e.isIntersecting;
    dirty = true;
    wake();
  });
  listen(compactQuery, "change", setLayout);
  listen(reduced, "change", setLayout);
  listen(window, "resize", setLayout);
  listen(
    stage,
    "pointermove",
    (e) => {
      const r = front.getBoundingClientRect();
      if (!r.width || !r.height) return;
      inside = true;
      tx = clamp((e.clientX - r.left) / r.width);
      ty = clamp((e.clientY - r.top) / r.height);
    },
    { passive: true },
  );
  listen(
    stage,
    "pointerleave",
    () => {
      inside = false;
    },
    { passive: true },
  );
  listen(
    stage,
    "pointerdown",
    (e) => {
      if (e.target.closest("a,button")) return;
      vel = Math.max(vel, 2.1);
    },
    { passive: true },
  );
  image.onload = () => {
    loaded = true;
    resize();
    dirty = true;
  };
  cleanup(() => (image.onload = null));
  image.src = innerWidth <= 640 ? new URL("./assets/gym-640.webp", import.meta.url).href :
    innerWidth > 1440 ? new URL("./assets/gym-1920.webp", import.meta.url).href :
    new URL("./assets/gym-1280.webp", import.meta.url).href;
  setLayout();
  function rawProgress() {
    if (compact)
      return smooth(0, h, Math.max(0, -front.getBoundingClientRect().top));
    const r = track.getBoundingClientRect(),
      nav = root.querySelector(".site-header").getBoundingClientRect().height,
      distance = track.offsetHeight - stage.offsetHeight;
    return distance > 1 ? clamp((nav - r.top) / distance) : 0;
  }
  function clothY(u, progress, t) {
    const curve = Math.sin(Math.PI * progress);
    return (
      h * (1 - progress) +
      curve *
        h *
        (0.055 * Math.sin(u * Math.PI * 2.35 + t * 0.68) +
          0.024 * Math.sin(u * Math.PI * 4.3 - t * 0.55)) +
      curve * h * 0.037 * (u - 0.5)
    );
  }
  function chapterStep() {
    if (compact) {
      front.style.clipPath = "none";
      front.style.opacity = "1";
      front.inert = false;
      next.inert = false;
      copy.style.opacity = "1";
      copy.style.transform = "none";
      nextCopy.style.opacity = "1";
      nextCopy.style.transform = "none";
      label.style.opacity = "1";
      edge.style.opacity = "0";
      scope.progress = position;
      return;
    }
    // The scroll position drives a real wavy cloth edge, with content fading
    // independently so readable text is never skewed or distorted.
    const reveal = smooth(0.015, 0.96, p);
    if (reveal < 0.001) {
      front.style.clipPath = "none";
      edge.style.opacity = "0";
    } else if (reveal > 0.998) {
      front.style.clipPath = "polygon(0 0,100% 0,100% 0,0 0)";
      edge.style.opacity = "0";
    } else {
      const points = ["0% 0%", "100% 0%"];
      for (let i = 40; i >= 0; i--) {
        const u = i / 40;
        points.push(
          (u * 100).toFixed(2) +
            "% " +
            ((clothY(u, reveal, elapsed) / h) * 100).toFixed(2) +
            "%",
        );
      }
      front.style.clipPath = "polygon(" + points.join(",") + ")";
      edgeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      edgeCtx.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
      edgeCtx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const u = i / 90,
          x = u * w,
          y = clothY(u, reveal, elapsed);
        i ? edgeCtx.lineTo(x, y) : edgeCtx.moveTo(x, y);
      }
      const grad = edgeCtx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "rgba(239,74,67,.05)");
      grad.addColorStop(0.27, "rgba(239,74,67,.75)");
      grad.addColorStop(0.64, "rgba(255,200,180,.85)");
      grad.addColorStop(1, "rgba(239,74,67,.07)");
      edgeCtx.strokeStyle = grad;
      edgeCtx.lineWidth = 1.4;
      edgeCtx.shadowBlur = 16;
      edgeCtx.shadowColor = "#ef4a43";
      edgeCtx.stroke();
      edgeCtx.shadowBlur = 0;
      edge.style.opacity = String(Math.sin(reveal * Math.PI) * 0.95);
    }
    front.style.opacity = reveal > 0.998 ? "0" : "1";
    front.inert = reveal > 0.65;
    next.inert = reveal < 0.62;
    const fade = 1 - smooth(0.035, 0.49, p);
    copy.style.opacity = String(fade);
    copy.style.transform =
      "translate3d(0," + (-50 * smooth(0, 0.63, p)).toFixed(2) + "px,0)";
    label.style.opacity = String(1 - smooth(0.1, 0.53, p));
    const show = smooth(0.27, 0.88, p);
    nextCopy.style.opacity = String(show);
    nextCopy.style.transform =
      "translate3d(0," + ((1 - show) * 58).toFixed(2) + "px,0)";
    const started = !scope.progress && p > 0;
    scope.progress = p;
    if (started) root.dispatchEvent(new Event("gym:reveal"));
  }
  const nodes = [];
  function node(sx, sy, progress) {
    const x = sx - pad,
      y = sy - pad,
      u = x / w,
      v = y / h;
    if (scope.paused) return { x, y };
    const X = px * w,
      Y = py * h,
      dx = x - X,
      dy = y - Y,
      r = Math.hypot(dx, dy),
      range = Math.max(160, Math.min(w, h) * 0.63),
      weight = Math.exp(-(r * r) / (range * range));
    // Spatially coherent heightfield: gently moving folds and a local pressure
    // wave tracking the cursor. Perspective expansion makes the cloth feel 3D.
    const strength = (inside ? 1 : 0.42) * (14 + Math.min(1.7, vel) * 19);
    const ripple =
      Math.sin(r * 0.024 - elapsed * 3.2) * Math.exp(-r / range) * strength;
    const surface =
      Math.sin(u * 6.9 + v * 4.4 + elapsed * 1.0) * 6 +
      Math.sin(v * 10.6 - u * 2.1 - elapsed * 0.85) * 3.5;
    const local = weight * strength;
    const depth =
      surface + local * Math.sin((v - py) * 8 + elapsed * 1.6) + ripple * 0.6;
    const perspective = 1 + depth * 0.00175;
    const bend =
      Math.sin(progress * Math.PI) *
      30 *
      Math.exp(-Math.pow((v - (1 - progress)) / 0.24, 2));
    return {
      x:
        (x - w * 0.5) * perspective +
        w * 0.5 +
        weight * (px - 0.5) * 32 +
        Math.sin(v * 7.1 + elapsed * 0.83) * 3.8 +
        Math.sin(u * 6 + elapsed) * bend * 0.48,
      y:
        (y - h * 0.48) * perspective +
        h * 0.48 +
        weight * (py - 0.5) * 25 +
        Math.sin(u * 7.7 + v * 2.5 - elapsed * 0.94) * 5.5 +
        Math.cos(u * 7.1 + elapsed * 0.75) * bend,
    };
  }
  function tri(sx, sy, du, dv, a, b, c) {
    // Clip to an expanded destination triangle to eliminate sub-pixel cracks.
    const cx = (a.x + b.x + c.x) / 3,
      cy = (a.y + b.y + c.y) / 3,
      expand = (v) => {
        const dx = v.x - cx,
          dy = v.y - cy,
          k = 0.65 / (Math.hypot(dx, dy) || 1);
        return { x: v.x + dx * k, y: v.y + dy * k };
      };
    const A = expand(a),
      B = expand(b),
      C = expand(c);
    const m11 = (b.x - a.x) / du,
      m12 = (b.y - a.y) / du,
      m21 = (c.x - a.x) / dv,
      m22 = (c.y - a.y) / dv,
      ex = a.x - m11 * sx - m21 * sy,
      ey = a.y - m12 * sx - m22 * sy;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(
      dpr * m11,
      dpr * m12,
      dpr * m21,
      dpr * m22,
      dpr * ex,
      dpr * ey,
    );
    const left = Math.max(0, Math.min(sx, sx + du) - 2),
      top = Math.max(0, Math.min(sy, sy + dv) - 2),
      right = Math.min(texture.width, Math.max(sx, sx + du) + 2),
      btm = Math.min(texture.height, Math.max(sy, sy + dv) + 2);
    if (right > left && btm > top)
      ctx.drawImage(
        texture,
        left,
        top,
        right - left,
        btm - top,
        left,
        top,
        right - left,
        btm - top,
      );
    ctx.restore();
  }
  function draw() {
    if (!loaded || !du || !dv || !w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0c0c0e";
    ctx.fillRect(0, 0, w, h);
    // Base image is also a safe fill at the outside edges of the mesh.
    ctx.drawImage(texture, pad, pad, w, h, 0, 0, w, h);
    if (!scope.paused) {
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++)
          nodes[j * (cols + 1) + i] = node(
            i * du,
            j * dv,
            compact ? 0 : smooth(0.015, 0.96, p),
          );
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const idx = j * (cols + 1) + i,
            a = nodes[idx],
            b = nodes[idx + 1],
            c = nodes[idx + cols + 1],
            d = nodes[idx + cols + 2];
          tri(i * du, j * dv, du, dv, a, b, c);
          tri((i + 1) * du, (j + 1) * dv, -du, -dv, d, c, b);
        }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const light = ctx.createRadialGradient(
        px * w,
        py * h,
        0,
        px * w,
        py * h,
        Math.min(w, h) * 0.55,
      );
      light.addColorStop(0, "rgba(255,164,115,.08)");
      light.addColorStop(0.45, "rgba(255,96,78,.025)");
      light.addColorStop(1, "rgba(255,96,78,0)");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
    }
    if (!ready) {
      front.classList.add("silk-loaded");
      ready = true;
    }
  }
  function frame(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.065);
    last = now;
    if (document.hidden || !visible || root.querySelector("#homePage").hidden)
      return;
    if (!w || !h) return;
    position = rawProgress();
    const old = p;
    p += (position - p) * (scope.paused ? 1 : Math.min(1, dt * 12));
    if (Math.abs(position - p) < 0.001) p = position;
    if (!scope.paused) {
      elapsed += dt;
      const ox = px,
        oy = py;
      if (!inside) {
        tx = 0.63 + 0.08 * Math.sin(elapsed * 0.35);
        ty = 0.46 + 0.07 * Math.cos(elapsed * 0.41);
      }
      px += (tx - px) * Math.min(1, dt * 5.4);
      py += (ty - py) * Math.min(1, dt * 5.4);
      vel = vel * 0.91 + Math.min(3, Math.hypot(px - ox, py - oy) * 30) * 0.09;
    }
    chapterStep();
    if ((compact || p < 0.995) && (now - lastFrame > 32 || dirty)) {
      if (!scope.paused || dirty || Math.abs(old - p) > 0.002 || !ready) {
        draw();
        dirty = false;
      }
      lastFrame = now;
    }
  }
  listen(root, "gym:motion", () => (dirty = true));
  listen(
    window,
    "scroll",
    () => {
      if (scope.paused) wake();
    },
    { passive: true },
  );
}
