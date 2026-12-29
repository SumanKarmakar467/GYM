/* Canvas adaptation of user-supplied React Bits DitherVeil.
   Floyd-Steinberg, serpentine diffusion, duotone, wandering reveal, soft rim,
   pointer trail and four click bursts. */
export default function mount(scope) {
  const { root, listen, observe, loop, cleanup } = scope;
  const canvas = root.querySelector("#heroCanvas"),
    host = root.querySelector("#heroArt"),
    ctx = canvas.getContext("2d", { alpha: true }),
    img = new Image();
  if (!ctx) return;
  const layer = () => document.createElement("canvas"),
    photo = layer(),
    dither = layer(),
    mask = layer(),
    reveal = layer(),
    scratch = layer();
  const pctx = photo.getContext("2d", { willReadFrequently: true }),
    dctx = dither.getContext("2d"),
    mctx = mask.getContext("2d"),
    rctx = reveal.getContext("2d"),
    sctx = scratch.getContext("2d", { willReadFrequently: true });
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    smooth = (a, b, x) => {
      const t = clamp((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
  let w = 0,
    h = 0,
    cols = 0,
    rows = 0,
    shape = null,
    trail = null,
    threshold = null,
    maskData = null,
    visible = true,
    loaded = false,
    t = 0,
    last = 0,
    inside = false,
    pointer = { x: 0, y: 0 },
    oldPointer = null,
    bursts = [],
    lastFrame = 0,
    dpr = 1;
  const cell = 2.2,
    paper = [229, 226, 224],
    ink = [11, 12, 14],
    rim = [239, 74, 67];
  const wake = loop(
    render,
    () =>
      loaded &&
      visible &&
      (root.classList.contains("compact-chapters") || scope.progress > 0),
  );
  listen(root, "gym:reveal", wake);
  function fit() {
    wake();
    if (!loaded) return;
    const r = host.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    w = r.width;
    h = r.height;
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.max(2, Math.round(w / cell));
    rows = Math.max(2, Math.round(h / cell));
    for (const c of [photo, reveal]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    for (const c of [dither, mask, scratch]) {
      c.width = cols;
      c.height = rows;
    }
    const scale = Math.min(
      (w * 0.91) / img.naturalWidth,
      (h * 0.97) / img.naturalHeight,
    );
    const iw = img.naturalWidth * scale,
      ih = img.naturalHeight * scale,
      x = w * (w < 500 ? 0.5 : 0.55) - iw / 2,
      y = (h - ih) * 0.5;
    pctx.drawImage(img, x * dpr, y * dpr, iw * dpr, ih * dpr);
    // Matte key (same purpose as supplied DitherVeil measureEdge): no visible image frame.
    const pixels = pctx.getImageData(0, 0, photo.width, photo.height),
      data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum =
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const vivid = Math.max(data[i], data[i + 1], data[i + 2]);
      const a = smooth(5, 21, Math.max(lum, vivid * 0.82));
      data[i + 3] = Math.round(data[i + 3] * a);
    }
    pctx.putImageData(pixels, 0, 0);
    sctx.clearRect(0, 0, cols, rows);
    sctx.drawImage(photo, 0, 0, cols, rows);
    const raw = sctx.getImageData(0, 0, cols, rows).data,
      n = cols * rows,
      values = new Float32Array(n),
      out = dctx.createImageData(cols, rows);
    lastFrame = 0;
    shape = new Float32Array(n);
    trail = new Float32Array(n);
    threshold = new Float32Array(n);
    maskData = mctx.createImageData(cols, rows);
    for (let i = 0; i < n; i++) {
      const j = i * 4,
        l = (0.2126 * raw[j] + 0.7152 * raw[j + 1] + 0.0722 * raw[j + 2]) / 255,
        alpha = raw[j + 3] / 255;
      shape[i] = alpha;
      values[i] = clamp((Math.pow(l, 0.65) - 0.5) * 1.15 + 0.5) * alpha;
      threshold[i] =
        0.16 +
        ((((Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1) + 1) % 1) * 0.74;
    }
    const kernel = [
      [1, 0, 7 / 16],
      [-1, 1, 3 / 16],
      [0, 1, 5 / 16],
      [1, 1, 1 / 16],
    ];
    for (let y = 0; y < rows; y++) {
      const dir = y & 1 ? -1 : 1;
      for (let k = 0; k < cols; k++) {
        const x = dir === 1 ? k : cols - 1 - k,
          i = y * cols + x,
          old = values[i],
          q = old >= 0.5 ? 1 : 0,
          err = old - q;
        const j = i * 4;
        out.data[j] = q ? paper[0] : ink[0];
        out.data[j + 1] = q ? paper[1] : ink[1];
        out.data[j + 2] = q ? paper[2] : ink[2];
        out.data[j + 3] = Math.round(shape[i] * (q ? 255 : 45));
        for (const [dx, dy, weight] of kernel) {
          const nx = x + dx * dir,
            ny = y + dy;
          if (nx >= 0 && nx < cols && ny < rows && shape[ny * cols + nx] > 0.03)
            values[ny * cols + nx] += err * weight;
        }
      }
    }
    dctx.putImageData(out, 0, 0);
    host.classList.add("ready");
    oldPointer = null;
  }
  function locate(e) {
    if (scope.paused) return;
    const r = host.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    inside = true;
  }
  listen(host, "pointermove", locate, { passive: true });
  listen(host, "pointerenter", locate, { passive: true });
  listen(host, "pointerleave", () => {
    inside = false;
    oldPointer = null;
  });
  listen(
    host,
    "pointerdown",
    (e) => {
      if (scope.paused || e.target.closest("button")) return;
      locate(e);
      bursts.push({ x: pointer.x, y: pointer.y, start: t });
      if (bursts.length > 4) bursts.shift();
    },
    { passive: true },
  );
  observe(ResizeObserver, host, fit);
  observe(IntersectionObserver, host, ([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  img.onload = () => {
    loaded = true;
    fit();
  };
  cleanup(() => (img.onload = null));
  img.src = innerWidth <= 640 ? new URL("./assets/athlete-640.webp", import.meta.url).href :
    innerWidth > 1440 ? new URL("./assets/athlete-1920.webp", import.meta.url).href :
    new URL("./assets/athlete-1280.webp", import.meta.url).href;
  function render(now) {
    if (!loaded || !shape || !visible || document.hidden) return;
    if (scope.paused ? lastFrame !== 0 : now - lastFrame < 32) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.065);
    last = now;
    lastFrame = now;
    if (!scope.paused) t += dt;
    const radius = Math.min(195, Math.max(103, h * 0.3)),
      wander = {
        x:
          w *
          (0.54 + 0.13 * Math.sin(t * 0.53) + 0.05 * Math.sin(t * 1.31 + 0.6)),
        y: h * (0.46 + 0.24 * Math.sin(t * 0.71 + 1.1)),
      };
    const pos = inside ? pointer : wander;
    const from = oldPointer || pos;
    const dx = pos.x - from.x,
      dy = pos.y - from.y,
      den = dx * dx + dy * dy || 1;
    if (!scope.paused) bursts = bursts.filter((b) => t - b.start < 1.2);
    // Each dither cell has a stable, grainy dissolve threshold. Max trail + linear decay
    // reproduces the supplied DitherVeil's persistent reveal mask.
    const fade = scope.paused ? 0 : dt / 1.0,
      band = radius * 0.6;
    for (let yi = 0; yi < rows; yi++) {
      const y = ((yi + 0.5) * h) / rows;
      for (let xi = 0; xi < cols; xi++) {
        const i = yi * cols + xi,
          j = i * 4;
        if (shape[i] < 0.02) {
          maskData.data[j + 3] = 0;
          continue;
        }
        const x = ((xi + 0.5) * w) / cols,
          along = clamp(((x - from.x) * dx + (y - from.y) * dy) / den),
          dist = Math.hypot(
            x - (from.x + along * dx),
            y - (from.y + along * dy),
          );
        let a = clamp((radius - dist) / band);
        trail[i] = Math.max(Math.max(0, trail[i] - fade), a);
        for (const b of bursts) {
          const elapsed = t - b.start,
            r = (elapsed / 1.2) * Math.hypot(w, h) * 0.83,
            delta = Math.abs(Math.hypot(x - b.x, y - b.y) - r);
          a = Math.max(
            a,
            clamp(1 - delta / (radius * 0.65)) * (1 - elapsed / 1.2),
          );
        }
        const shown = Math.max(trail[i], a),
          thr = threshold[i],
          alpha = smooth(thr - 0.075, thr + 0.075, shown);
        maskData.data[j] = 255;
        maskData.data[j + 1] = 255;
        maskData.data[j + 2] = 255;
        maskData.data[j + 3] = Math.round(alpha * 255);
      }
    }
    oldPointer = { x: pos.x, y: pos.y };
    mctx.putImageData(maskData, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(dither, 0, 0, w, h);
    rctx.clearRect(0, 0, reveal.width, reveal.height);
    rctx.globalCompositeOperation = "source-over";
    rctx.drawImage(photo, 0, 0);
    rctx.globalCompositeOperation = "destination-in";
    rctx.imageSmoothingEnabled = false;
    rctx.drawImage(mask, 0, 0, reveal.width, reveal.height);
    rctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(reveal, 0, 0, w, h);
  }
}
