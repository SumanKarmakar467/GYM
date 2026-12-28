import { useMemo, useRef, useEffect } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MathUtils, Color } from "three";
import { muscles, targets } from "./muscleGroups";
import FrameBudget, { WatchContext } from "./FrameBudget";

function Atlas({ type, selected, pick, view, zoom, paused, reset }) {
  const { scene } = useLoader(GLTFLoader, "/models/human-anatomy.glb", (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const { invalidate } = useThree(),
    root = useRef(),
    orbit = useRef(),
    idle = useRef(0);
  const groups = useMemo(() => {
    const byName = {};
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.userData.name || o.name;
      const group = Object.keys(muscles).find((key) => muscles[key][1].test(name)) || "base";
      (byName[group] ??= []).push(o.geometry);
    });
    return Object.entries(byName).map(([key, gs]) => [key, mergeGeometries(gs)]);
  }, [scene]);
  useEffect(() => () => groups.forEach(([, g]) => g.dispose()), [groups]);
  const palette = useMemo(() => ["#343941", "#e9b668", "#b2552b"].map((c) => new Color(c)), []);
  const active = targets[type] || targets.general;
  useEffect(() => {
    orbit.current?.reset();
    idle.current = 0;
    invalidate();
  }, [view, reset, selected, invalidate]);
  const target = muscles[selected];
  useFrame((state, dt) => {
    const t = Math.min(dt, 0.075);
    const yaw = view === "back" ? Math.PI : view === "side" ? Math.PI / 2 : view === "angle" ? -0.32 : 0;
    if (!paused && orbit.current?.enabled) idle.current += t;
    const a = root.current;
    if (
      Math.abs(a.rotation.y - yaw - 0.115 * Math.sin(idle.current * 0.37)) > 0.003 ||
      Math.abs(a.position.y + (zoom <= 0.6 ? 0.83 : target[3])) > 0.001
    )
      invalidate();
    a.rotation.y = MathUtils.damp(a.rotation.y, yaw + 0.115 * Math.sin(idle.current * 0.37), 10, t);
    a.position.y = MathUtils.damp(a.position.y, -(zoom <= 0.6 ? 0.83 : target[3]), 10, t);
    for (const obj of a.children) {
      const id = obj.name === selected ? 1 : active[0] === selected && active.includes(obj.name) ? 2 : 0;
      if (Math.abs(obj.material.emissiveIntensity - [0, 0.35, 0.09][id]) > 0.003) invalidate();
      obj.material.color.lerp(palette[id], 1 - Math.exp(-12 * t));
      obj.material.emissiveIntensity = MathUtils.damp(
        obj.material.emissiveIntensity,
        [0, 0.35, 0.09][id],
        12,
        t,
      );
    }
  });
  return (
    <>
      <group ref={root} position-y={-target[3]} scale={0.0001} rotation-y={target[4] ? Math.PI : 0}>
        {groups.map(([key, geometry]) => (
          <mesh
            name={key}
            key={key}
            geometry={geometry}
            onClick={(e) => {
              e.stopPropagation();
              if (key !== "base" && e.delta < 5) pick(key);
            }}
          >
            <meshStandardMaterial
              color="#343941"
              metalness={0.1}
              roughness={0.65}
              emissive="#e58224"
              emissiveIntensity={0}
            />
          </mesh>
        ))}
      </group>
      <OrbitControls
        ref={orbit}
        enablePan={false}
        minDistance={1.15}
        maxDistance={5}
        enableDamping={false}
        minPolarAngle={0.72}
        maxPolarAngle={2.13}
        onStart={() => (idle.current = 0)}
      />
      <hemisphereLight intensity={1.1} />
      <directionalLight position={[1, 3, 3]} intensity={2.55} />
      <directionalLight position={[-3, 2, -2]} intensity={5.5} />
      <directionalLight position={[2, 1, -2]} intensity={2.7} />
    </>
  );
}
export default function InteractiveAnatomy({ quality, paused, zoom, onError, ...props }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={quality.dpr}
      camera={{ position: [0, 0.03, 2.05], fov: 26, zoom }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: import.meta.env.DEV && location.search.includes("renderPoster"),
      }}
    >
      <WatchContext onError={onError} />
      <FrameBudget active={quality.visible && !paused} mobile={quality.mobile} />
      <Atlas {...props} paused={paused} zoom={zoom} />
    </Canvas>
  );
}
