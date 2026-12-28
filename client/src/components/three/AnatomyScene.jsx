import { buildAthlete, pose } from "./athlete";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils } from "three";
import FrameBudget, { WatchContext } from "./FrameBudget";
function Athlete({ type, variant, time, paused, speed, progress }) {
  const rig = useMemo(() => buildAthlete(type, variant), [type, variant]);
  useEffect(
    () => () => {
      rig.root.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    },
    [rig],
  );
  useFrame((_, dt) => {
    if (!paused)
      time.current = (time.current + (Math.min(0.06, dt) * speed) / (type === "cardio" ? 1.8 : 3.8)) % 1;
    if (progress.current && !paused) progress.current.value = Math.round(time.current * 1000);
    pose(rig, type, 0.5 - 0.5 * Math.cos(2 * Math.PI * time.current));
  });
  return <primitive object={rig.root} />;
}
function Stage({ type, view, zoom, variant, time, paused, speed, progress, seek }) {
  const rig = useRef(),
    floor = ["core", "push"].includes(type),
    press = ["shoulder", "cardio"].includes(type);
  const { camera, size } = useThree();
  const horizontal = ["lower", "raise", "cardio"].includes(type) || floor;
  const framing = Math.max(
    press ? 2.63 : floor ? 1.55 : 2.2,
    ((horizontal ? 2.24 : 1.44) * size.height) / size.width,
  );
  const center = floor ? 0.46 : press ? 1.11 : 0.88;
  const yaw = { angle: floor ? 1.04 : 0.54, front: 0, side: Math.PI / 2, back: Math.PI }[view];
  const initial = useRef(true);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [seek, paused, zoom, view, type, variant, invalidate]);
  useEffect(() => {
    camera.position.set(0, 1.05, 6);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [view, camera, invalidate]);
  useFrame((_, dt) => {
    const ease = (a, b) => (initial.current || paused ? b : MathUtils.damp(a, b, 10, dt));
    rig.current.rotation.y = ease(rig.current.rotation.y, yaw);
    rig.current.position.y = ease(rig.current.position.y, -center);
    camera.zoom = ease(camera.zoom, (size.height / framing) * zoom);
    camera.updateProjectionMatrix();
    initial.current = false;
  });
  const fallback = <Athlete {...{ type, variant, time, paused, speed, progress }} />;
  return (
    <>
      <hemisphereLight args={["#fff4ec", "#735948", 1.48]} />
      <directionalLight position={[2, 4, 3]} intensity={2.2} color="#fff2dc" />
      <directionalLight position={[-3, 2, -2]} intensity={3.9} color="#ff773b" />
      <directionalLight position={[2, 2, -3]} intensity={3.6} color="#b4d3ff" />
      <group ref={rig}>
        {fallback}
        <group rotation-x={-Math.PI / 2} position-y={-0.006}>
          <mesh>
            <circleGeometry args={[1.08, 96]} />
            <meshBasicMaterial color="#171a20" />
          </mesh>
          {[0.8, 1.06].map((r) => (
            <mesh key={r} position-z={0.001}>
              <ringGeometry args={[r, r + 0.005, 96]} />
              <meshBasicMaterial color={r === 0.8 ? "#393a3d" : "#bc6032"} />
            </mesh>
          ))}
          <mesh position-z={0.002}>
            <ringGeometry args={[1.048, 1.067, 96, 1, 4.3, 0.83]} />
            <meshBasicMaterial color="#ff7139" />
          </mesh>
          <mesh position-z={0.003} scale={[floor ? 0.46 : 0.59, floor ? 1 : 0.33, 1]}>
            <circleGeometry args={[1, 42]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader={
                "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
              }
              fragmentShader={
                "varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,.84*(1.-smoothstep(.0,1.,length(v))));}"
              }
            />
          </mesh>
        </group>
      </group>
      <OrbitControls
        key={view}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.76}
        maxPolarAngle={1.56}
        enableDamping={false}
      />
    </>
  );
}
export default function AnatomyScene({ quality, onError, ...props }) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={quality.dpr}
      camera={{ position: [0, 1.05, 6], zoom: 190, near: 0.01, far: 30 }}
      gl={{
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: import.meta.env.DEV && location.search.includes("renderPoster"),
      }}
    >
      <WatchContext onError={onError} />
      <FrameBudget active={quality.visible && !props.paused} mobile={quality.mobile} />
      <Stage {...props} />
    </Canvas>
  );
}
