import { Disc, Ring, useFinish } from "./Equipment";
import { AdditiveBlending } from "three";
const half = Math.PI / 2;
function Rail({ z, r, span }) {
  return (
    <group position={[0, r, z]}>
      <mesh>
        <boxGeometry args={[0.039, 0.012, span + 0.036]} />
        <meshStandardMaterial color="#090a0e" metalness={0.7} />
      </mesh>
      <mesh position-y={0.009}>
        <boxGeometry args={[0.021, 0.009, span]} />
        <meshStandardMaterial color="#ff9954" emissive="#ff4500" emissiveIntensity={3.2} toneMapped={false} />
      </mesh>
      <mesh position-y={0.016} rotation-x={-half}>
        <planeGeometry args={[0.16, span + 0.06]} />
        <shaderMaterial
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          vertexShader={
            "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          }
          fragmentShader={
            "varying vec2 v;void main(){gl_FragColor=vec4(1.,.22,.035,exp(-abs(v.x-.5)*8.)*.67*smoothstep(.0,.05,min(v.y,1.-v.y)));}"
          }
        />
      </mesh>
    </group>
  );
}
export default function FloatingTitaniumDumbbell({ gold = false }) {
  const grain = useFinish("metal"),
    grip = useFinish("grip");
  return (
    <group>
      <mesh rotation-x={half}>
        <cylinderGeometry args={[0.194, 0.194, 1.67, 64]} />
        <meshPhysicalMaterial
          color={gold ? "#b5b2ab" : "#b85a30"}
          metalness={0.85}
          roughness={0.25}
          bumpMap={grip}
          bumpScale={0.008}
          clearcoat={0.25}
        />
      </mesh>
      {!gold &&
        Array.from({ length: 8 }, (_, i) => (
          <group rotation-z={(i * Math.PI) / 4 + 0.39} key={i}>
            <Rail z={0} r={0.194} span={1.27} />
          </group>
        ))}
      {[-1, 1].map((s) => (
        <group key={s} rotation-y={s === 1 ? 0 : Math.PI}>
          <Disc r={0.207} width={0.036} z={0.736} tint="#bfc5cc" metal={1} rough={0.2} />
          <Disc r={0.31} width={0.183} z={0.839} tint="#444853" bevel={0.052} />
          <Disc r={0.329} width={0.068} z={0.937} tint={gold ? "#d4af37" : "#bfc5cc"} />
          {[
            [1.125, 1.09, 0.3],
            [0.921, 1.387, 0.266],
            [0.725, 1.659, 0.238],
          ].map(([r, z, width], j) => (
            <group key={j}>
              <Disc
                r={r}
                z={z}
                width={width}
                grain={grain}
                tint="#191b1d"
                metal={0.98}
                rough={0.22}
                bevel={0.052}
                segments={gold ? 12 : 24}
              />
              <Disc r={r * 0.87} width={0.066} z={z + width / 2} tint="#101115" />
              <Ring r={r - 0.044} z={z - width / 2 + 0.006} w={0.009} color={gold ? "#d4af37" : "#bfc5cc"} />
              <Ring r={r - 0.046} z={z + width / 2 - 0.005} w={0.008} color={gold ? "#d4af37" : "#bfc5cc"} />
              {!gold &&
                Array.from({ length: 8 }, (_, i) => (
                  <group key={i} rotation-z={Math.PI / 8 + (i * Math.PI) / 4}>
                    <Rail r={r * 0.992} z={z} span={width * 0.51} />
                  </group>
                ))}
            </group>
          ))}
          <mesh position-z={0.934}>
            <torusGeometry args={[0.86, 0.018, 10, 96]} />
            <meshStandardMaterial
              color="#ffb64d"
              emissive={gold ? "#d4af37" : "#ff4500"}
              emissiveIntensity={gold ? 0.25 : 1.38}
            />
          </mesh>
          <Disc r={0.275} width={0.18} z={1.88} tint="#454c56" />
          <Disc r={0.184} width={0.02} z={1.974} tint="#111318" />
        </group>
      ))}
    </group>
  );
}
