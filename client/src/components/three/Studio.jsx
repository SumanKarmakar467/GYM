import FrameBudget from "./FrameBudget";
import { useEffect, useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MathUtils } from "three";
import FloatingTitaniumDumbbell from "./FloatingTitaniumDumbbell";
import FloatingWeightPlates from "./FloatingWeightPlates";
import StudioFloor from "./StudioFloor";
import { SceneLighting } from "./Equipment";
function ParticleField() {
  const positions = useMemo(
    () => Float32Array.from({ length: 330 }, (_, i) => Math.sin(i * 74.21 + i * i * 0.034) * 3.4),
    [],
  );
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.012} color="#ff9758" opacity={0.6} transparent depthWrite={false} />
    </points>
  );
}
function Rig({ plates, paused, onReady, onError, mobile }) {
  const object = useRef(),
    pointer = useRef([0, 0]),
    time = useRef(0),
    count = useRef(0);
  const { gl, size } = useThree();
  useEffect(() => {
    const move = (e) => {
      pointer.current = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5];
    };
    const lost = (e) => {
      e.preventDefault();
      onError();
    };
    window.addEventListener("pointermove", move);
    gl.domElement.addEventListener("webglcontextlost", lost);
    return () => {
      window.removeEventListener("pointermove", move);
      gl.domElement.removeEventListener("webglcontextlost", lost);
    };
  }, [gl, onError]);
  useFrame((_, delta) => {
    if (count.current++ === 2) onReady();
    if (paused) return;
    time.current += Math.min(0.05, delta);
    const t = time.current,
      [x, y] = pointer.current;
    const a = object.current;
    const f = size.width / size.height;
    const k = Math.min(1, f * 1.025);
    a.scale.setScalar(k * (plates ? 1.01 : 1.04));
    a.rotation.order = "ZXY";
    a.rotation.z = plates ? 0 : -0.37 + 0.035 * Math.sin(t * 0.6);
    a.rotation.x = MathUtils.lerp(
      a.rotation.x,
      (plates ? 0.23 : 0.13) + y * 0.09 + 0.024 * Math.sin(t * 0.56),
      0.09,
    );
    a.rotation.y = MathUtils.lerp(
      a.rotation.y,
      (plates ? 0.03 : 1.18) + (plates ? 0.052 : 0.205) * Math.sin(t * 0.47) + x * 0.16,
      0.085,
    );
    a.position.y = plates ? 0 : 0.12 * Math.sin(t * 1.04);

  });
  return (
    <>
      <SceneLighting plates={plates} />
      {plates && <StudioFloor time={time} plates />}
      <group ref={object} rotation-y={plates ? 0 : Math.PI / 2}>
        {plates ? <FloatingWeightPlates time={time} /> : <FloatingTitaniumDumbbell gold />}
        {!plates && <ParticleField />}
      </group>
    </>
  );
}
export default function Studio({ quality, paused, ...props }) {
  const { visible, mobile, dpr } = quality;
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      gl={{
        alpha: true,
        antialias: !mobile,
        powerPreference: "low-power",
        preserveDrawingBuffer: import.meta.env.DEV && location.search.includes("renderPoster"),
      }}
      camera={{ fov: 35, position: [0, 0, 7.8] }}
    >
      <FrameBudget active={visible && !paused} mobile={mobile} />
      <Rig {...props} paused={paused} mobile={mobile} />
    </Canvas>
  );
}
