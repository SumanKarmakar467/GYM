import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const pi = Math.PI,
  vec = (...p) => new T.Vector3(...p);
const down = vec(0, -1, 0);
const blob = (x, y) => Math.exp(-x * x - y * y);

// Horizontal sections: height, half width, half depth, forward offset.
// Cubic interpolation keeps the silhouettes continuous around the joints.
function surface(rows, sculpt) {
  const points = [],
    indices = [],
    segments = 32,
    n = (rows.length - 1) * 4;
  for (let j = 0; j <= n; j++) {
    const i = Math.min(rows.length - 2, Math.floor(j / 4)),
      u = j / 4 - i;
    const [y, w, d, z] = [0, 1, 2, 3].map((k) => {
      const at = (l) => rows[Math.max(0, Math.min(rows.length - 1, l))][k] || 0;
      const a = at(i - 1),
        b = at(i),
        c = at(i + 1),
        e = at(i + 2);
      return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)));
    });
    for (let s = 0; s < segments; s++) {
      const angle = (2 * pi * s) / segments,
        x = w * Math.sin(angle),
        f = Math.cos(angle);
      points.push(x, y, z + d * f + (sculpt?.(x, y, f) || 0));
      if (j < n) {
        const a = j * segments + s,
          b = j * segments + ((s + 1) % segments);
        indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function buildAthlete(type, variant) {
  const root = new T.Group(),
    parts = [],
    thin = variant === 1;
  const mat = (color, metalness = 0.05, roughness = 0.57, glow = 0) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, emissive: color, emissiveIntensity: glow });
  const skin = mat(thin ? "#be805c" : "#985a3e", 0, 0.56),
    hair = mat("#191519"),
    brow = mat("#251c1a"),
    shoe = mat("#eeebe4"),
    fabric = mat("#222733"),
    edge = mat("#454c57"),
    black = mat("#0c1017"),
    steel = mat("#aebccc", 0.66, 0.3),
    iron = mat("#252a32", 0.46, 0.38),
    accent = mat("#ff6a29", 0.15, 0.42, 0.18);
  const focus = (key, normal) => (type === key ? accent : normal);
  function group(parent = root, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    parts.push(g);
    return g;
  }
  function mesh(p, g, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  const oval = (p, m, x, y, z, a, b, c) => {
    const o = mesh(p, new T.SphereGeometry(1, 18, 14), m, x, y, z);
    o.scale.set(a, b, c);
    return o;
  };
  const loft = (p, m, rows, fn) => mesh(p, surface(rows, fn), m);
  const cylinder = (p, m, x, y, z, r, h, axis = "y", sides = 32) => {
    const o = mesh(p, new T.CylinderGeometry(r, r, h, sides), m, x, y, z);
    if (axis === "x") o.rotation.z = pi / 2;
    if (axis === "z") o.rotation.x = pi / 2;
    return o;
  };
  function weight(p, bar) {
    const length = bar ? 2.02 : 0.355;
    cylinder(p, steel, 0, 0, 0, 0.014, length, "x");
    for (const s of [-1, 1]) {
      const x = bar ? 0.77 : 0.115,
        r = bar ? 0.21 : 0.092;
      for (let i = 0; i < 2; i++) {
        const center = s * (x + i * (bar ? 0.078 : 0.038));
        cylinder(p, iron, center, 0, 0, r, bar ? 0.074 : 0.036, "x", bar ? 48 : 12);
        cylinder(p, accent, center + s * (bar ? 0.031 : 0.014), 0, 0, r + 0.0006, 0.004, "x", bar ? 48 : 12);
      }
      cylinder(p, black, s * (bar ? 0.89 : 0.174), 0, 0, r * 0.58, 0.012, "x");
      cylinder(p, steel, s * (bar ? 0.91 : 0.182), 0, 0, 0.028, 0.022, "x");
      cylinder(p, black, s * (bar ? 0.924 : 0.195), 0, 0, 0.016, 0.008, "x");
    }
  }
  const spine = group(),
    head = group(spine, 0, 0.623, 0.014);
  const sculpt = (x, y, f) => {
    const a = Math.abs(x);
    if (f < 0)
      return (
        (-0.014 * blob((a - 0.085) / 0.065, (y - 0.43) / 0.13) + 0.017 * blob(a / 0.018, (y - 0.38) / 0.22)) *
        -f
      );
    return (
      f *
      (0.032 * blob((a - 0.091) / 0.08, (y - 0.448) / 0.067) -
        0.012 * blob(a / 0.013, (y - 0.43) / 0.09) +
        0.006 * Math.cos(y * 93) * blob(a / 0.09, (y - 0.267) / 0.095))
    );
  };
  loft(
    spine,
    focus("pull", fabric),
    [
      [-0.04, 0.131, 0.099],
      [0.08, 0.158, 0.11],
      [0.18, 0.144, 0.103],
      [0.285, 0.159, 0.109],
      [0.39, 0.209, 0.124],
      [0.46, 0.235, 0.132],
      [0.53, 0.231, 0.114],
      [0.563, 0.184, 0.096],
      [0.61, 0.084, 0.076],
      [0.615, 0.064, 0.066],
    ],
    sculpt,
  );
  loft(spine, skin, [
    [0.563, 0.084, 0.07],
    [0.63, 0.066, 0.067],
    [0.7, 0.073, 0.068, 0.012],
  ]);
  loft(spine, black, [
    [0.586, 0.129, 0.091],
    [0.605, 0.098, 0.083],
    [0.615, 0.079, 0.077],
  ]);
  if (type === "core")
    loft(
      spine,
      accent,
      [
        [0.15, 0.151, 0.107],
        [0.215, 0.15, 0.11],
        [0.304, 0.17, 0.114],
      ],
      sculpt,
    );
  if (type === "push")
    loft(
      spine,
      accent,
      [
        [0.375, 0.206, 0.127],
        [0.46, 0.239, 0.135],
        [0.53, 0.235, 0.118],
      ],
      sculpt,
    );
  // Tapered jaw, cheekbones, brow ridge and nose bridge.
  loft(
    head,
    skin,
    [
      [0.018, 0.018, 0.025, 0.067],
      [0.027, 0.043, 0.05, 0.052],
      [0.061, 0.071, 0.081, 0.027],
      [0.104, 0.084, 0.097, 0.015],
      [0.147, 0.088, 0.102, 0.005],
      [0.201, 0.082, 0.088],
      [0.237, 0.052, 0.063],
      [0.25, 0.004, 0.007],
    ],
    (x, y, f) =>
      f > 0
        ? f *
          (0.009 * blob((Math.abs(x) - 0.04) / 0.025, (y - 0.098) / 0.02) -
            0.007 * blob((Math.abs(x) - 0.038) / 0.023, (y - 0.126) / 0.012))
        : 0,
  );
  loft(head, skin, [
    [0.083, 0.009, 0.008, 0.1],
    [0.093, 0.016, 0.017, 0.11],
    [0.104, 0.012, 0.016, 0.111],
    [0.152, 0.007, 0.005, 0.103],
  ]);
  loft(head, hair, [
    [0.153, 0.088, 0.1, -0.004],
    [0.184, 0.093, 0.106],
    [0.218, 0.089, 0.103, 0.008],
    [0.249, 0.062, 0.076, 0.013],
    [0.263, 0.005, 0.005, 0.02],
  ]);
  oval(head, hair, 0, 0.153, -0.061, 0.085, 0.087, 0.057);
  if (thin) {
    oval(head, hair, 0, 0.224, -0.098, 0.066, 0.069, 0.069);
    oval(head, hair, 0, 0.158, -0.084, 0.065, 0.14, 0.056);
  } else
    loft(head, brow, [
      [0.014, 0.028, 0.036, 0.061],
      [0.026, 0.052, 0.065, 0.04],
      [0.048, 0.071, 0.083, 0.025],
      [0.057, 0.07, 0.083, 0.026],
    ]);
  oval(head, brow, 0, 0.069, 0.109, 0.023, 0.0025, 0.003);
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.086, 0.106, 0.004, 0.014, 0.029, 0.018);
    oval(head, brow, s * 0.035, 0.138, 0.101, 0.025, 0.005, 0.004).rotation.z = s * 0.13;
    oval(head, hair, s * 0.035, 0.124, 0.101, 0.016, 0.0035, 0.003);
    oval(head, hair, s * 0.082, 0.154, -0.018, 0.009, 0.041, 0.052);
    // Contrast side seams and chest insignia.
    oval(spine, edge, s * 0.154, 0.268, 0, 0.008, 0.11, 0.025).rotation.z = -s * 0.18;
    oval(spine, accent, 0.1 + s * 0.012, 0.484, 0.149, 0.006, 0.023, 0.005).rotation.z = -0.5;
  }
  const pelvis = group();
  loft(pelvis, black, [
    [-0.124, 0.084, 0.062],
    [-0.081, 0.171, 0.119, -0.015],
    [0.006, 0.188, 0.135, -0.014],
    [0.105, 0.163, 0.114],
    [0.118, 0.153, 0.109],
  ]);
  loft(pelvis, edge, [
    [0.081, 0.17, 0.12],
    [0.113, 0.162, 0.115],
  ]);
  const limbs = [-1, 1].map((s) => {
    const leg = group(),
      shin = group(),
      shoeGroup = group(),
      arm = group(),
      fore = group(),
      hand = group();
    loft(leg, focus("lower", skin), [
      [-0.49, 0.018, 0.025],
      [-0.454, 0.055, 0.064, 0.007],
      [-0.408, 0.063, 0.07, 0.009],
      [-0.326, 0.081, 0.098, 0.015],
      [-0.202, 0.095, 0.114, 0.006],
      [-0.08, 0.097, 0.116],
      [0.035, 0.064, 0.083],
    ]);
    loft(leg, focus("hinge", black), [
      [-0.253, 0.098, 0.121],
      [-0.192, 0.102, 0.125],
      [-0.06, 0.11, 0.131, -0.006],
      [0.045, 0.094, 0.11],
    ]);
    loft(leg, edge, [
      [-0.252, 0.099, 0.122],
      [-0.239, 0.1, 0.123],
    ]);
    oval(leg, accent, s * 0.099, -0.143, 0.018, 0.009, 0.102, 0.019).rotation.z = -s * 0.065;
    loft(shin, skin, [
      [-0.453, 0.029, 0.038],
      [-0.395, 0.038, 0.046],
      [-0.298, 0.039, 0.053, -0.006],
      [-0.176, 0.063, 0.079, -0.018],
      [-0.117, 0.064, 0.078, -0.015],
      [-0.053, 0.054, 0.058],
      [0, 0.055, 0.061],
      [0.039, 0.035, 0.04],
    ]);
    loft(shin, shoe, [
      [-0.447, 0.043, 0.05],
      [-0.342, 0.044, 0.054, -0.003],
      [-0.297, 0.045, 0.058, -0.006],
    ]);
    loft(shin, black, [
      [-0.33, 0.046, 0.056, -0.004],
      [-0.319, 0.046, 0.057, -0.005],
    ]);
    loft(shoeGroup, shoe, [
      [-0.089, 0.045, 0.117, 0.052],
      [-0.079, 0.061, 0.142, 0.055],
      [-0.05, 0.06, 0.139, 0.055],
      [-0.024, 0.057, 0.119, 0.036],
      [0.011, 0.049, 0.076, -0.009],
      [0.022, 0.044, 0.061, -0.015],
    ]);
    loft(shoeGroup, black, [
      [-0.095, 0.052, 0.134, 0.053],
      [-0.089, 0.063, 0.144, 0.056],
      [-0.074, 0.063, 0.144, 0.056],
    ]);
    oval(shoeGroup, accent, s * 0.055, -0.045, 0.024, 0.008, 0.012, 0.067).rotation.x = -0.26;
    for (let i = 0; i < 4; i++)
      oval(shoeGroup, edge, 0, 0.004 - i * 0.009, 0.055 + i * 0.016, 0.041, 0.004, 0.006);
    loft(arm, skin, [
      [-0.361, 0.031, 0.039],
      [-0.32, 0.046, 0.049],
      [-0.269, 0.05, 0.059],
      [-0.186, 0.066, 0.077, 0.004],
      [-0.116, 0.069, 0.075],
      [-0.05, 0.079, 0.088],
      [0.008, 0.083, 0.084],
      [0.057, 0.06, 0.062],
      [0.078, 0.012, 0.014],
    ]);
    loft(arm, focus("shoulder", fabric), [
      [-0.105, 0.079, 0.085],
      [-0.043, 0.09, 0.094],
      [0.015, 0.089, 0.093],
      [0.063, 0.065, 0.069],
      [0.083, 0.012, 0.012],
    ]);
    loft(arm, focus("shoulder", edge), [
      [-0.11, 0.078, 0.083],
      [-0.095, 0.083, 0.089],
    ]);
    if (type === "raise")
      loft(arm, accent, [
        [-0.107, 0.08, 0.085],
        [-0.043, 0.092, 0.095],
        [0.015, 0.09, 0.094],
        [0.063, 0.067, 0.07],
        [0.085, 0.012, 0.012],
      ]);
    if (type === "arms") oval(arm, accent, 0, -0.184, 0.037, 0.063, 0.095, 0.051);
    loft(fore, skin, [
      [-0.295, 0.032, 0.031],
      [-0.228, 0.036, 0.04],
      [-0.138, 0.047, 0.056],
      [-0.084, 0.056, 0.063],
      [-0.033, 0.055, 0.057],
      [0.022, 0.04, 0.04],
    ]);
    cylinder(fore, black, 0, -0.257, 0, 0.043, 0.056);
    cylinder(fore, accent, 0, -0.242, 0, 0.044, 0.007);
    oval(hand, black, 0, 0, 0, 0.05, 0.066, 0.048);
    for (let i = 0; i < 4; i++) oval(hand, skin, (i - 1.5) * 0.021, -0.018, 0.031, 0.012, 0.032, 0.015);
    oval(hand, skin, s * -0.039, 0.003, 0.021, 0.02, 0.045, 0.021).rotation.z = -s * 0.42;
    if (["arms", "shoulder", "hinge", "pull", "raise"].includes(type)) weight(hand, false);
    return { s, leg, shin, shoeGroup, arm, fore, hand };
  });
  const bar = group();
  if (type === "lower") weight(bar, true);
  // Batch the fixed surfaces of each independently moving bone.
  for (const p of parts) {
    const sets = new Map();
    for (const obj of [...p.children]) {
      if (!obj.isMesh) continue;
      obj.updateMatrix();
      const g = obj.geometry.applyMatrix4(obj.matrix);
      g.deleteAttribute("uv");
      if (!sets.has(obj.material)) sets.set(obj.material, []);
      sets.get(obj.material).push(g);
      p.remove(obj);
    }
    for (const [m, gs] of sets) {
      mesh(p, mergeGeometries(gs), m);
      gs.forEach((g) => g.dispose());
    }
  }
  return { root, spine, head, pelvis, limbs, bar, thin };
}

// Two-segment inverse kinematics with an explicit elbow pole.
function joint(start, end, pole, a, b) {
  const v = end.clone().sub(start),
    dist = Math.max(0.0001, v.length());
  v.normalize();
  const along = (a * a - b * b + dist * dist) / (2 * dist);
  const normal = pole.addScaledVector(v, -pole.dot(v)).normalize();
  return start
    .clone()
    .addScaledVector(v, along)
    .addScaledVector(normal, Math.sqrt(Math.max(0, a * a - along * along)));
}
function bone(node, start, end, length, width) {
  const axis = end.clone().sub(start);
  node.position.copy(start);
  node.scale.set(width, axis.length() / length, width);
  node.quaternion.setFromUnitVectors(down, axis.normalize());
}
export function pose(r, type, a) {
  const { spine, head, pelvis, limbs, bar, thin } = r;
  const squat = type === "lower",
    hinge = type === "hinge",
    row = type === "pull",
    jack = type === "cardio",
    floor = type === "push" || type === "core";
  const thigh = squat ? 0.09 + a * 1.26 : hinge ? 0.11 + a * 0.44 : row ? 0.52 : 0.07;
  const calf = squat ? 0.05 + a * 0.5 : hinge ? 0.05 + a * 0.08 : row ? 0.16 : 0.05;
  const lean = squat ? 0.08 + a * 0.47 : hinge ? 0.08 + a * 1.11 : row ? 1.04 : 0.016;
  const spread = jack ? 0.45 * a : squat ? 0.115 : 0;
  const angle = type === "core" ? 0.31 : 0.349 - 0.237 * a;
  const up = vec(0, 1, 0),
    X = vec(1, 0, 0);
  const plane = floor ? pi / 2 - angle : 0;
  const lower = vec(0, -0.43 * Math.cos(calf) * Math.cos(spread), -0.43 * Math.sin(calf)).applyAxisAngle(
    X,
    plane,
  );
  const upper = vec(0, -0.445 * Math.cos(thigh) * Math.cos(spread), 0.445 * Math.sin(thigh)).applyAxisAngle(
    X,
    plane,
  );
  const hip = vec(0, floor ? 0.21 : 0.095, floor ? -0.86 : 0)
    .sub(lower)
    .sub(upper);
  if (jack) hip.y += 0.082 * Math.sin(a * pi);
  pelvis.position.copy(hip);
  pelvis.rotation.x = plane + lean * 0.48;
  spine.position.copy(hip);
  spine.rotation.x = plane + lean;
  spine.scale.set(thin ? 0.89 : 1, 1, thin ? 0.92 : 1);
  head.rotation.x = -lean * 0.61 - 0.045;
  const local = (x, y, z) => vec(x, y, z).applyQuaternion(spine.quaternion).add(hip);
  bar.position.copy(local(0, 0.564, -0.125));
  for (const { s, leg, shin, shoeGroup, arm, fore, hand } of limbs) {
    const w = thin ? 0.83 : 1;
    const top = hip.clone().add(vec(s * 0.097, 0, 0)),
      knee = top.clone().add(upper),
      ankle = knee.clone().add(lower);
    knee.x += s * (Math.sin(spread) * 0.445 + (squat ? 0.04 * a : 0));
    ankle.x += s * Math.sin(spread) * 0.875;
    bone(leg, top, knee, 0.445, thin ? 0.94 : 1);
    bone(shin, knee, ankle, 0.43, thin ? 0.9 : 1);
    shoeGroup.position.copy(ankle);
    shoeGroup.rotation.set(floor ? 1.35 : 0, s * (squat ? 0.22 : 0.06), 0);
    const shoulder = local(s * 0.24 * (thin ? 0.89 : 1), 0.519, 0);
    let wrist,
      elbow,
      pole = vec(s * 0.5, -1, -0.55);
    hand.rotation.set(0, 0, 0);
    if (squat) {
      wrist = bar.position.clone().add(vec(s * 0.442, 0, 0));
      pole = vec(s * 0.18, -1, -0.48);
    } else if (type === "shoulder") {
      wrist = shoulder.clone().add(vec(s * (0.32 - 0.23 * a), 0.272 + 0.39 * a, 0.105 - 0.05 * a));
      pole = vec(s, -0.18, 0.04);
    } else if (floor) {
      wrist = vec(s * 0.345, 0.053, 0.515);
      pole = vec(s * 0.64, 0, -1);
      hand.rotation.x = -1.6;
    } else if (hinge || row) {
      const pull = row ? a : 0;
      elbow = shoulder.clone().add(vec(s * 0.045, -0.326 + 0.25 * pull, -0.028 - 0.285 * pull));
      wrist = elbow.clone().add(vec(0, -0.345, 0.022));
      hand.rotation.y = row ? pi / 2 : 0;
    } else if (type === "arms") {
      elbow = shoulder.clone().add(vec(s * 0.064, -0.319, 0.025));
      const flex = 0.16 + a * 2.19;
      wrist = elbow.clone().add(vec(0, -0.346 * Math.cos(flex), 0.346 * Math.sin(flex)));
      hand.rotation.x = -flex;
    } else if (type === "raise" || jack) {
      const elevation = 0.12 + a * (jack ? 2.92 : 1.4);
      elbow = shoulder.clone().add(vec(s * 0.325 * Math.sin(elevation), -0.325 * Math.cos(elevation), 0.02));
      wrist = elbow.clone().add(vec(s * 0.336 * Math.sin(elevation), -0.336 * Math.cos(elevation), 0.081));
      hand.rotation.y = pi / 2;
    } else {
      elbow = shoulder.clone().add(vec(s * 0.06, -0.32, 0));
      wrist = elbow.clone().add(vec(0, -0.34, 0.06));
    }
    if (!elbow) elbow = joint(shoulder, wrist, pole, 0.326, 0.35);
    bone(arm, shoulder, elbow, 0.326, w);
    bone(fore, elbow, wrist, 0.35, w);
    hand.position.copy(wrist);
  }
}
