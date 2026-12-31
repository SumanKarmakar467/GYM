/* Original procedural 3D exercise demonstrator. Meshes are generated locally;
   the perspective/orthographic projection, depth sorting and surface shading
   work in software-only browsers without external models or WebGL. */

  "use strict";
  const V = (x = 0, y = 0, z = 0) => [x, y, z],
    add = (a, b) => a.map((v, i) => v + b[i]),
    sub = (a, b) => a.map((v, i) => v - b[i]),
    mul = (a, s) => a.map((v) => v * s),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1)),
    mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  function basis(axis) {
    const y = norm(axis),
      x = norm(cross(y, Math.abs(y[0]) > 0.95 ? V(0, 0, 1) : V(1, 0, 0)));
    const z = norm(cross(x, y));
    return [z, y, x];
  }
  function pose(kind, q, gender) {
    let f = gender === "female",
      s = f ? 0.187 : 0.218,
      hh = f ? 0.153 : 0.14;
    let H = V(0, 0.91, 0),
      S = V(0, 1.44, 0),
      N = V(0, 1.53, 0),
      head = V(0, 1.68, 0),
      hip = [V(-hh, 0.91, 0), V(hh, 0.91, 0)],
      knees = [V(-hh, 0.5, 0), V(hh, 0.5, 0)],
      ankles = [V(-hh, 0.105, 0), V(hh, 0.105, 0)],
      shoulders = [V(-s, 1.43, 0), V(s, 1.43, 0)],
      elbows = [V(-s - 0.043, 1.16, 0.008), V(s + 0.043, 1.16, 0.008)],
      hands = [V(-s - 0.052, 0.91, 0.018), V(s + 0.052, 0.91, 0.018)],
      equipment = false;
    const side = (i) => (i ? 1 : -1);
    const upper = () => {
      N = add(S, V(0, 0.09, 0));
      head = add(N, V(0, 0.14, 0));
      hip = hip.map((_, i) => add(H, V(side(i) * hh, 0, 0)));
      shoulders = shoulders.map((_, i) => add(S, V(side(i) * s, 0, 0)));
    };
    if (kind === "squat") {
      H = V(0, 0.91 - 0.36 * q, -0.25 * q);
      S = V(0, 1.44 - 0.37 * q, 0.18 * q);
      upper();
      knees = knees.map((_, i) =>
        V(side(i) * hh * 1.4, 0.5 - 0.095 * q, 0.24 * q),
      );
      ankles = ankles.map((_, i) => V(side(i) * hh * 1.4, 0.105, 0.035));
      elbows = elbows.map((_, i) =>
        add(S, V(side(i) * 0.21, -0.2 + 0.04 * q, 0.21)),
      );
      hands = hands.map((_, i) =>
        add(S, V(side(i) * 0.09, -0.15 + 0.05 * q, 0.43)),
      );
    }
    if (kind === "lunge") {
      H = V(0, 0.91 - 0.28 * q, -0.13);
      S = V(0, 1.44 - 0.28 * q, -0.09);
      upper();
      ankles = [V(-hh, 0.105, 0.38), V(hh, 0.105, -0.49)];
      knees = [
        V(-hh, 0.5 - 0.11 * q, 0.36 + 0.02 * q),
        V(hh, 0.48 - 0.31 * q, -0.22),
      ];
      elbows = elbows.map((_, i) => add(S, V(side(i) * (s + 0.03), -0.28, 0)));
      hands = hands.map((_, i) => add(S, V(side(i) * (s + 0.04), -0.51, 0)));
    }
    if (kind === "calf") {
      let lift = 0.105 * q;
      H[1] += lift;
      S[1] += lift;
      upper();
      knees = knees.map((v) => add(v, V(0, lift, 0)));
      ankles = ankles.map((v) => add(v, V(0, lift, 0)));
      elbows = elbows.map((v) => add(v, V(0, lift, 0)));
      hands = hands.map((v) => add(v, V(0, lift, 0)));
    }
    if (kind === "press") {
      equipment = true;
      elbows = elbows.map((_, i) =>
        V(side(i) * (0.42 - 0.12 * q), 1.44 + 0.23 * q, 0),
      );
      hands = hands.map((_, i) =>
        V(side(i) * (0.4 - 0.17 * q), 1.69 + 0.29 * q, 0.02),
      );
    }
    if (kind === "curl") {
      equipment = true;
      elbows = elbows.map((_, i) => V(side(i) * (s + 0.03), 1.15, 0.02));
      hands = hands.map((_, i) =>
        V(
          side(i) * (s + 0.035),
          0.91 + 0.43 * q,
          0.07 + 0.2 * Math.sin((Math.PI * q) / 1.2),
        ),
      );
    }
    if (kind === "triceps") {
      equipment = true;
      elbows = elbows.map((_, i) => V(side(i) * 0.18, 1.68, 0.025));
      hands = hands.map((_, i) =>
        V(side(i) * 0.13, 1.63 + 0.34 * q, -0.22 * (1 - q) + 0.02),
      );
    }
    if (kind === "row") {
      equipment = true;
      H = V(0, 0.87, -0.13);
      S = V(0, 1.17, 0.37);
      upper();
      N = add(S, V(0, 0.04, 0.09));
      head = add(N, V(0, 0.055, 0.13));
      knees = knees.map((_, i) => V(side(i) * hh, 0.47, 0.105));
      elbows = elbows.map((_, i) =>
        V(side(i) * (s + 0.04), 0.91 + 0.12 * q, 0.36 - 0.31 * q),
      );
      hands = hands.map((_, i) =>
        V(side(i) * (s + 0.045), 0.64 + 0.28 * q, 0.36 - 0.23 * q),
      );
    }
    if (kind === "pushup" || kind === "plank") {
      q = kind === "plank" ? 0.65 : q;
      let sh = 0.24 + 0.37 * q;
      H = V(0, 0.18 + 0.18 * q, -0.17);
      S = V(0, sh, 0.5);
      N = add(S, V(0, 0.015, 0.09));
      head = add(N, V(0, 0.025, 0.135));
      hip = hip.map((_, i) => add(H, V(side(i) * hh * 0.8, 0, 0)));
      shoulders = shoulders.map((_, i) => add(S, V(side(i) * s, 0, 0)));
      knees = knees.map((_, i) =>
        V(side(i) * hh * 0.7, 0.13 + 0.09 * q, -0.51),
      );
      ankles = ankles.map((_, i) => V(side(i) * hh * 0.7, 0.075, -0.82));
      elbows = elbows.map((_, i) =>
        V(
          side(i) * (s + 0.16 * (1 - q)),
          0.16 + 0.16 * q,
          0.47 - 0.15 * (1 - q),
        ),
      );
      hands = hands.map((_, i) => V(side(i) * (s + 0.07), 0.065, 0.48));
      if (kind === "plank") {
        elbows = elbows.map((_, i) => V(side(i) * (s + 0.025), 0.065, 0.47));
        hands = hands.map((_, i) => V(side(i) * (s + 0.025), 0.065, 0.71));
      }
    }
    return {
      H,
      S,
      N,
      head,
      hip,
      knees,
      ankles,
      shoulders,
      elbows,
      hands,
      equipment,
      f,
      s,
      hh,
    };
  }
  function makeMesh() {
    const faces = [];
    function ellipsoid(center, radii, axis, color, bands = 7, segs = 12) {
      const [x, y, z] = basis(axis);
      const grid = [];
      for (let i = 0; i <= bands; i++) {
        const phi = (Math.PI * i) / bands;
        for (let j = 0; j <= segs; j++) {
          let theta = (Math.PI * 2 * j) / segs;
          grid.push(
            add(
              center,
              add(
                mul(x, Math.sin(phi) * Math.cos(theta) * radii[0]),
                add(
                  mul(y, Math.cos(phi) * radii[1]),
                  mul(z, Math.sin(phi) * Math.sin(theta) * radii[2]),
                ),
              ),
            ),
          );
        }
      }
      for (let i = 0; i < bands; i++)
        for (let j = 0; j < segs; j++) {
          const a = grid[i * (segs + 1) + j],
            b = grid[i * (segs + 1) + j + 1],
            c = grid[(i + 1) * (segs + 1) + j + 1],
            d = grid[(i + 1) * (segs + 1) + j];
          faces.push({ p: [a, b, c, d], c: color, center });
        }
    }
    const limb = (a, b, r1, r2, c) =>
      ellipsoid(
        mix(a, b, 0.5),
        [r1, Math.hypot(...sub(a, b)) * 0.58, r2],
        sub(b, a),
        c,
        7,
        12,
      );
    return { faces, ellipsoid, limb };
  }
  function drawModel(ctx, w, h, kind, q, gender, yaw) {
    ctx.clearRect(0, 0, w, h);
    const p = pose(kind, q, gender),
      {
        H,
        S,
        N,
        head,
        hip,
        knees,
        ankles,
        shoulders,
        elbows,
        hands,
        equipment,
        f,
      } = p,
      mesh = makeMesh(),
      E = mesh.ellipsoid,
      L = mesh.limb;
    const skin = [191, 151, 128],
      skin2 = [177, 134, 114],
      cloth = f ? [129, 49, 57] : [62, 65, 74],
      charcoal = [35, 39, 45],
      shoe = [215, 215, 222],
      hair = [44, 34, 34],
      red = [239, 74, 67],
      steel = [117, 121, 132],
      axis = sub(S, H),
      torso = norm(axis);
    const rot = (a) => [
      a[0] * Math.cos(yaw) - a[2] * Math.sin(yaw),
      a[1],
      a[0] * Math.sin(yaw) + a[2] * Math.cos(yaw),
    ];
    const scale = Math.min(
        w * (kind === "pushup" || kind === "plank" ? 0.44 : 0.43),
        h * (kind === "pushup" || kind === "plank" ? 0.58 : 0.37),
      ),
      floor = h * (kind === "pushup" || kind === "plank" ? 0.7 : 0.87),
      cx = w * 0.5;
    const project = (a) => {
      const r = rot(a);
      return [
        cx + r[0] * scale,
        floor - (r[1] + r[2] * 0.18) * scale,
        r[2] - r[1] * 0.17,
      ];
    };
    // 3D floor reference grid plus soft, contact-centered shadow.
    for (let i = -4; i <= 4; i++) {
      const a = project(V(i * 0.25, 0, -1)),
        b = project(V(i * 0.25, 0, 1));
      ctx.strokeStyle = "#ffffff17";
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      const c = project(V(-1, 0, i * 0.25)),
        d = project(V(1, 0, i * 0.25));
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(cx, floor);
    ctx.scale(1, 0.22);
    let sh = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 0.8);
    sh.addColorStop(0, "#0009");
    sh.addColorStop(1, "#0000");
    ctx.fillStyle = sh;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);
    ctx.restore();
    // Shaped torso, pelvis, neck and head; male/female silhouettes use distinct proportions.
    E(
      mix(H, S, 0.47),
      [f ? 0.18 : 0.2, 0.32, f ? 0.107 : 0.145],
      axis,
      kind === "plank" ? red : cloth,
      9,
      16,
    );
    E(
      mix(H, S, 0.77),
      [f ? 0.235 : 0.257, 0.17, f ? 0.135 : 0.151],
      axis,
      kind === "pushup" || kind === "row" ? red : cloth,
      8,
      16,
    );
    E(H, [f ? 0.195 : 0.171, 0.125, 0.12], axis, charcoal, 8, 14);
    E(mix(H, S, 0.18), [f ? 0.167 : 0.174, 0.13, 0.105], axis, charcoal, 7, 14);
    L(S, N, 0.064, 0.062, skin2);
    E(head, [0.099, 0.131, 0.101], sub(head, N), skin, 10, 16);
    // Hair cap and subtle facial geometry on the forward side.
    E(
      add(head, mul(norm(sub(head, N)), 0.075)),
      [0.101, 0.063, 0.104],
      sub(head, N),
      hair,
      7,
      14,
    );
    if (f)
      E(
        add(head, V(0, 0.105, -0.12)),
        [0.085, 0.085, 0.08],
        V(0, 1, 0),
        hair,
        7,
        12,
      );
    E(
      add(head, V(0, -0.003, 0.092)),
      [0.023, 0.032, 0.018],
      V(0, 1, 0),
      skin2,
      5,
      8,
    );
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1;
      E(
        add(head, V(sign * 0.098, -0.012, 0)),
        [0.022, 0.035, 0.022],
        V(0, 1, 0),
        skin2,
        5,
        8,
      );
      E(
        add(head, V(sign * 0.037, 0.026, 0.088)),
        [0.022, 0.009, 0.009],
        V(0, 1, 0),
        charcoal,
        4,
        8,
      );
      const A = hip[i],
        B = knees[i],
        C = ankles[i],
        D = shoulders[i],
        F = elbows[i],
        G = hands[i];
      E(D, [0.083, 0.094, 0.09], sub(F, D), kind === "press" ? red : cloth, 7, 12);
      L(D, F, 0.062, 0.067, kind === "curl" || kind === "triceps" ? red : skin);
      E(F, [0.045, 0.052, 0.05], sub(G, F), skin2, 6, 10);
      L(F, G, 0.047, 0.049, skin);
      E(G, [0.041, 0.067, 0.035], sub(G, F), skin, 6, 10);
      L(A, B, f ? 0.088 : 0.096, 0.092, kind === "squat" || kind === "lunge" ? red : charcoal);
      E(B, [0.068, 0.069, 0.071], sub(C, B), charcoal, 7, 12);
      L(B, C, 0.065, 0.069, kind === "calf" ? red : charcoal);
      const forward =
        kind === "pushup" || kind === "plank"
          ? V(0, -0.02, -0.08)
          : V(0, -0.045, 0.065);
      E(add(C, forward), [0.064, 0.057, 0.116], V(0, 1, 0), shoe, 7, 12);
      E(
        add(C, V(0, -0.074, 0.045)),
        [0.071, 0.023, 0.121],
        V(0, 1, 0),
        steel,
        5,
        10,
      );
      if (equipment) {
        const bar = add(G, V(0, 0.015, 0.032));
        L(
          add(bar, V(-0.12, 0, 0)),
          add(bar, V(0.12, 0, 0)),
          0.027,
          0.027,
          steel,
        );
        for (let j of [-1, 1])
          E(
            add(bar, V(j * 0.102, 0, 0)),
            [0.059, 0.042, 0.059],
            V(1, 0, 0),
            steel,
            6,
            10,
          );
      }
    }
    // Athletic seam/logo in front of the shirt.
    E(
      add(mix(H, S, 0.77), V(0, 0, 0.145)),
      [0.056, 0.012, 0.012],
      V(0, 1, 0),
      red,
      5,
      8,
    );
    const light = norm(V(-0.6, 0.9, 0.95)),
      cam = norm(V(Math.sin(yaw), -0.17, Math.cos(yaw)));
    const tris = mesh.faces
      .map((f) => {
        const center = f.p
            .reduce((s, v) => add(s, v), V())
            .map((v) => v / f.p.length),
          n = norm(sub(center, f.center)),
          z = dot(center, cam),
          lit = Math.max(0, dot(n, light));
        return {
          pts: f.p.map(project),
          depth: z,
          shade: 0.46 + lit * 0.59,
          front: dot(n, cam),
          color: f.c,
        };
      })
      .sort((a, b) => a.depth - b.depth);
    for (let tr of tris) {
      if (tr.front < -0.35) continue;
      ctx.beginPath();
      ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
      for (let i = 1; i < tr.pts.length; i++)
        ctx.lineTo(tr.pts[i][0], tr.pts[i][1]);
      ctx.closePath();
      const col = tr.color.map((v, i) =>
        Math.min(255, Math.round(v * tr.shade + (i === 0 ? 5 : 1))),
      );
      ctx.fillStyle = "rgb(" + col.join(",") + ")";
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
  export function mountAvatar(canvas,kind,gender,initialPaused) {
    const ctx = canvas.getContext("2d");
    if(!ctx) throw Error('Canvas unavailable');
    let zoom=1, visible=true, paused = initialPaused,
      yaw = kind === "pushup" || kind === "plank" ? -1.12 : -0.55,
      time = 0,
      raf = 0,
      last = 0,
      w = 1,
      h = 1,
      dirty = true,
      drag = null,
      repSpeed = 1;
    const resize = () => {
      const r = canvas.getBoundingClientRect(),
        d = Math.min(devicePixelRatio || 1, 1.5);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      dirty = true;
    };
    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting});
    visibility.observe(canvas);
    resize();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden || now - last < 33) return;
      let dt = Math.min(0.05, (now - last) / 1000 || 0.03);
      last = now;
      if (!paused) {
        time += dt * repSpeed;
        dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      let q = (1 - Math.cos(time * 1.65)) / 2;
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.translate(w*(1-zoom)/2,h*(1-zoom)/2);
      ctx.scale(zoom,zoom);
      drawModel(ctx, w, h, kind, q, gender, yaw);
      ctx.restore();
    }
    const down = (e) => {
        drag = e.clientX;
        canvas.setPointerCapture?.(e.pointerId);
      },
      move = (e) => {
        if (drag === null) return;
        yaw += (e.clientX - drag) * 0.008;
        drag = e.clientX;
        dirty = true;
      },
      up = () => (drag = null);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    raf = requestAnimationFrame(frame);
    return {
      toggle() {
        paused = !paused;
        dirty = true;
        return paused;
      },
      rotate() {
        yaw += Math.PI / 4;
        dirty = true;
      },
      speed(n) {
        repSpeed = n;
      },
      zoom(step){zoom=Math.max(.75,Math.min(1.75,zoom+step));dirty=true},
      view(angle){yaw=angle;dirty=true},
      reset() {zoom=1;
        yaw=(kind==="pushup"||kind==="plank")?-1.12:-.55;time = 0;
        dirty = true;
      },
      dispose() {
        cancelAnimationFrame(raf);
        visibility.disconnect();obs.disconnect();
        canvas.removeEventListener("pointerdown", down);
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointercancel", up);
      },
    };
  };
