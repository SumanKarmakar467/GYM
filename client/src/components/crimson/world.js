/* Perspective-projected flowing 3D field. All graphics are generated locally. */
export default function mount(scope) {
  const { root, listen, observe, loop, cleanup } = scope;
  const c = root.querySelector("#worldCanvas"),
    ctx = c.getContext("2d");
  if (!ctx) return;
  let w = 0,
    h = 0,
    px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    t = 0,
    last = 0,
    lastFrame = 0,
    visible = true,
    scroll = 0;
  const points = Array.from({ length: 66 }, (_, i) => ({
    x: (Math.sin(i * 129.13) * 0.5 + 0.5) * 18 - 9,
    y: Math.cos(i * 113.7) * 3,
    z: (Math.sin(i * 73.2) * 0.5 + 0.5) * 17 + 2,
    size: 1 + ((i * 13) % 7) / 7,
  }));
  function resize() {
    w = innerWidth;
    h = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 1.3);
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  resize();
  listen(window, "resize", resize);
  listen(
    window,
    "pointermove",
    (e) => {
      tx = (e.clientX / w - 0.5) * 2;
      ty = (e.clientY / h - 0.5) * 2;
    },
    { passive: true },
  );
  listen(
    window,
    "scroll",
    () => {
      scroll = scrollY;
    },
    { passive: true },
  );
  const color = (a) => "rgba(239,74,67," + a + ")",
    silver = (a) => "rgba(169,178,191," + a + ")";
  function render(now) {
    if (
      document.hidden ||
      root.classList.contains("home-route") ||
      (!scope.paused && now - lastFrame < 33)
    )
      return;
    const dt = Math.min((now - (last || now)) / 1000, 0.06);
    last = now;
    lastFrame = now;
    if (!scope.paused) {
      t += dt;
      px += (tx - px) * 0.025;
      py += (ty - py) * 0.025;
    }
    ctx.clearRect(0, 0, w, h);
    const f = Math.min(w, h) * 0.72,
      cx = w * 0.61,
      cy = h * 0.49;
    function project(x, y, z) {
      const yaw = 0.14 + px * 0.06,
        xx = x * Math.cos(yaw) - z * Math.sin(yaw),
        zz = x * Math.sin(yaw) + z * Math.cos(yaw);
      const depth = Math.max(1.2, zz + 5);
      return [cx + (xx * f) / depth, cy - ((y + py * 0.35) * f) / depth, depth];
    }
    // A horizon of three-dimensional flowing contours with animated elevation.
    const zlines = 16,
      xpoints = 38;
    for (let j = 0; j < zlines; j++) {
      const z = j * 1.2 + 1;
      ctx.beginPath();
      for (let i = 0; i <= xpoints; i++) {
        const x = (i / xpoints - 0.5) * 39;
        const y =
          -3.6 +
          Math.sin(x * 0.39 + z * 0.39 - t * 0.56 + scroll * 0.0014) *
            (0.54 + 0.35 * Math.cos(z * 0.19)) +
          Math.cos(x * 0.27 - z * 0.41 + t * 0.39) * 0.35;
        const p = project(x, y, z);
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      }
      ctx.lineWidth = j % 4 === 0 ? 1.25 : 0.6;
      ctx.strokeStyle = j % 4 === 0 ? color(0.23) : silver(0.11);
      ctx.stroke();
    }
    for (let i = 0; i < 19; i++) {
      const x = (i / 18 - 0.5) * 36;
      ctx.beginPath();
      for (let j = 0; j < zlines; j++) {
        const z = j * 1.2 + 1,
          y =
            -3.6 +
            Math.sin(x * 0.39 + z * 0.39 - t * 0.56 + scroll * 0.0014) *
              (0.54 + 0.35 * Math.cos(z * 0.19)) +
            Math.cos(x * 0.27 - z * 0.41 + t * 0.39) * 0.35,
          p = project(x, y, z);
        j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      }
      ctx.strokeStyle = color(0.085);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // Flying filament ribbons in the distance, sparse so they never obscure copy.
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const z = 1 + i * 0.28,
          x =
            5.7 +
            Math.sin(z * 0.55 + t * 0.29 + k * 0.38) * 2.5 +
            (k - 1.5) * 0.55,
          y = 1.3 + Math.cos(z * 0.33 + t * 0.36 + k * 0.47) * 2.1,
          p = project(x, y, z);
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      }
      ctx.strokeStyle = color(0.12 + k * 0.02);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    points.forEach((v, i) => {
      let z = ((v.z - ((t * 0.36) % 20) + 20) % 20) + 1;
      const p = project(
          v.x + Math.sin(t * 0.32 + i) * 0.25,
          v.y + Math.sin(t * 0.48 + i) * 0.22,
          z,
        ),
        radius = Math.min(2.1, (v.size * 4) / p[2]);
      if (p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) return;
      ctx.beginPath();
      ctx.arc(p[0], p[1], radius, 0, Math.PI * 2);
      ctx.fillStyle = i % 6 === 0 ? color(0.36) : silver(0.19);
      ctx.fill();
    });
  }
  loop(render);
}
