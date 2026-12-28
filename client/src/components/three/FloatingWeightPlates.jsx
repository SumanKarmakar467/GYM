import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Disc, Ring, useFinish } from "./Equipment";
import Dumbbell from "./FloatingTitaniumDumbbell";
function Iron({ face, grain }) {
  return (
    <>
      <Disc r={1} z={0} width={0.215} hole={0.187} tint="#1a1b1e" grain={grain} rough={0.46} bevel={0.047} />
      <Disc r={0.886} z={0.093} width={0.04} hole={0.175} tint="#0e1014" grain={grain} />
      <Ring r={0.957} z={0.1} w={0.013} color="#d4af37" />
      <Ring r={0.884} z={0.111} color="#ab854b" />
      <Disc r={0.37} z={0.103} width={0.051} hole={0.152} tint="#515156" grain={grain} />
      <Ring r={0.34} z={0.131} color="#bb8e49" />
      <Disc r={0.215} z={0} width={0.268} hole={0.14} metal={0.94} rough={0.23} tint="#bfc5cc" />
      <mesh position-z={0.117}>
        <planeGeometry args={[1.78, 1.78]} />
        <meshBasicMaterial map={face} transparent depthWrite={false} color="#cfac69" />
      </mesh>
    </>
  );
}
export default function FloatingWeightPlates({ time }) {
  const stack = useRef([]),
    grain = useFinish("metal"),
    face = useFinish("plate");
  useFrame(() =>
    stack.current.forEach((o, i) => {
      if (o) {
        o.position.y = 0.17 + i * 0.72 + 0.09 * Math.sin(time.current * 1.09 + i);
        o.rotation.z = 0.18 * Math.sin(time.current * 0.52 + i);
      }
    }),
  );
  const plate = <Iron {...{ grain, face }} />;
  return (
    <group>
      <group position={[-0.81, 0, -0.16]}>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation-x={-Math.PI / 2} position-y={-1.32 + i * 0.25}>
            {plate}
          </group>
        ))}
        {[0, 1].map((i) => (
          <group
            key={i}
            ref={(el) => (stack.current[i] = el)}
            rotation-x={-1.31 + i * 0.16}
            rotation-y={-0.14}
          >
            {plate}
          </group>
        ))}
      </group>
      <group position={[0.94, -0.32, -0.64]} rotation={[-0.14, -0.51, 0.14]} scale={1.1}>
        {plate}
      </group>
      <group position={[1.58, -0.6, 0.02]} rotation={[-0.16, -0.45, -0.21]} scale={0.82}>
        {plate}
      </group>
      <group position={[0.23, -0.99, 1.11]} scale={0.38} rotation-y={1.03}>
        <Dumbbell gold />
      </group>
      <group position={[-1.28, -1.1, 1.09]} scale={0.28} rotation-y={1.92}>
        <Dumbbell gold />
      </group>
    </group>
  );
}
