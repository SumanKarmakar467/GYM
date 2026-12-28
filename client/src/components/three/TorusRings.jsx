import { progressGeometry, segments, indicesPerStep } from "./ringGeometry";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useMemo } from "react";
import { MathUtils } from "three";
import FrameBudget from "./FrameBudget";
function Arc({ radius, value, color, select }) {
  const geometry = useMemo(() => progressGeometry(radius), [radius]);
  const mesh = useRef(),
    pulse = useRef(),
    amount = useRef(0);
  useFrame(({ clock, invalidate }, dt) => {
    const a = (amount.current = MathUtils.damp(amount.current, value, 5, Math.min(0.1, dt)));
    mesh.current.geometry.setDrawRange(0, Math.round(a * segments) * indicesPerStep);
    if (Math.abs(a - value) > 0.001) invalidate();
    const angle = a * Math.PI * 2 * ((clock.elapsedTime * 0.21 + radius) % 1);
    pulse.current.visible = a > 0.005;
    pulse.current.position.set(radius * Math.cos(angle), radius * Math.sin(angle), -0.05);
  });
  return (
    <group rotation={[Math.PI, 0, -Math.PI / 2]} onClick={select}>
      <mesh>
        <torusGeometry args={[radius, 0.061, 8, 192]} />
        <meshBasicMaterial color="#32261a" />
      </mesh>
      <mesh ref={mesh} geometry={geometry}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.66}
          roughness={0.29}
          metalness={0.72}
        />
      </mesh>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.036, 10, 8]} />
        <meshBasicMaterial color="#fffadd" />
      </mesh>
    </group>
  );
}
export default function TorusRings({ quality, progress, onSelect }) {
  return (
    <Canvas
      frameloop="demand"
      camera={{ position: [0, 0, 4], fov: 38 }}
      dpr={quality.dpr}
      gl={{ alpha: true, antialias: true }}
    >
      <FrameBudget active={quality.visible} mobile={quality.mobile} />
      <directionalLight position={[2, 4, 4]} intensity={3} />
      <group rotation-y={0.17}>
        {["#e9b668", "#ef8236", "#ffda82"].map((c, i) => (
          <Arc
            key={c}
            radius={1.12 - i * 0.204}
            value={progress?.[i] ?? 1}
            color={c}
            select={() => onSelect?.(i)}
          />
        ))}
      </group>
    </Canvas>
  );
}
