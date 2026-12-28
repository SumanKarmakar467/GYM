import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, useEffect } from "react";
import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import model from "./standing.json";
import FrameBudget from "./FrameBudget";
const locations = [
  [0, -0.35, 0.97],
  [-2.77, 0.04, 0.74],
  [2.77, 0.04, 0.74],
  [-1.43, -0.06, 0.82],
  [1.43, -0.06, 0.82],
  [-0.82, 0.39, 0.58],
  [0.82, 0.39, 0.58],
];
function Person({ geometry, index, active, choose }) {
  const [hover, setHover] = useState(false),
    ref = useRef(),
    beam = useRef();
  const [x, y, k] = locations[index];
  const uniforms = useMemo(() => ({ bright: { value: 0 }, time: { value: 0 } }), []);
  const path = useMemo(() => new Float32BufferAttribute([0, -0.35, 0, x, y, 0], 3), [x, y]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    uniforms.time.value = t;
    uniforms.bright.value = MathUtils.damp(
      uniforms.bright.value,
      hover || active ? 1 : 0,
      10,
      Math.min(0.1, dt),
    );
    ref.current.scale.y = k * (1 + 0.006 * Math.sin(1.5 * t + index));
    if (beam.current) {
      const u = (t * 0.22 + index * 0.3) % 1;
      beam.current.position.set(x * u, -0.35 + (y + 0.35) * u, 0.02);
    }
  });
  return (
    <>
      {index > 0 && (
        <>
          <line>
            <bufferGeometry>
              <primitive object={path} attach="attributes-position" />
            </bufferGeometry>
            <lineBasicMaterial color="#b18b34" transparent opacity={0.55} />
          </line>
          <mesh ref={beam}>
            <planeGeometry args={[0.066, 0.016]} />
            <meshBasicMaterial color="#ffdf82" />
          </mesh>
        </>
      )}
      <group position={[x, y, y * -0.7]} scale={k} ref={ref}>
        <mesh geometry={geometry} rotation-y={-x * 0.11}>
          <shaderMaterial
            uniforms={uniforms}
            transparent
            vertexShader={`attribute vec3 bary; varying vec3 bc; varying vec3 N;varying float h;void main(){bc=bary;N=normalMatrix*normal;h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
            fragmentShader={`
 varying vec3 bc;varying vec3 N;varying float h;uniform float bright,time;
 void main(){
 vec3 b=smoothstep(vec3(0.),fwidth(bc)*.77,bc);
 float line=1.-min(b.x,min(b.y,b.z));float rim=pow(1.-abs(normalize(N).z),2.);
 float lum=.11+.52*line+.4*rim+.08*sin(h*87.-time*2.);
 gl_FragColor=vec4(vec3(1.,.76,.28)*lum*(1.+bright*.9),.92);}`}
          />
        </mesh>
        {index > 0 && (
          <mesh
            position-y={0.94}
            onPointerOver={() => setHover(true)}
            onPointerOut={() => setHover(false)}
            onClick={choose}
          >
            <boxGeometry args={[0.74, 1.9, 0.52]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        <mesh scale-y={0.17}>
          <ringGeometry args={[0.34, 0.35, 48]} />
          <meshBasicMaterial color={active ? "#ffdf87" : "#a87928"} />
        </mesh>
        <mesh position={[0, -0.49, 0]}>
          <planeGeometry args={[0.77, 0.98]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            vertexShader={
              "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
            }
            fragmentShader={
              "varying vec2 v;void main(){gl_FragColor=vec4(1.,.59,.08,.25*pow(v.y,2.)*exp(-abs(v.x-.5)*6.));}"
            }
          />
        </mesh>
      </group>
    </>
  );
}
function Network({ list, current, select }) {
  const geo = useMemo(() => {
    const indexed = new BufferGeometry();
    indexed.setAttribute(
      "position",
      new Float32BufferAttribute(
        model.points.map((x) => x / 10000),
        3,
      ),
    );
    indexed.setIndex(model.index);
    indexed.computeVertexNormals();
    const g = indexed.toNonIndexed();
    indexed.dispose();
    g.setAttribute(
      "bary",
      new Float32BufferAttribute(
        model.index.flatMap((_, i) => [+(i % 3 === 0), +(i % 3 === 1), +(i % 3 === 2)]),
        3,
      ),
    );
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ camera, size, clock }) => {
    camera.zoom = Math.min(size.width / 6.65, size.height / 3.25);
    camera.position.x = 0.24 * Math.sin(clock.elapsedTime * 0.23);
    camera.lookAt(new Vector3(0, 0.55, 0));
    camera.updateProjectionMatrix();
  });
  return (
    <>
      <Person index={0} geometry={geo} />
      {list.map((c, i) => (
        <Person
          key={c._id}
          index={i + 1}
          geometry={geo}
          active={current === c}
          choose={() => select(c._id)}
        />
      ))}
    </>
  );
}
export default function Holograms({ quality, ...props }) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      camera={{ position: [0, 0.55, 7], zoom: 60 }}
      dpr={quality.dpr}
      gl={{
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: import.meta.env.DEV && location.search.includes("renderPoster"),
      }}
    >
      <FrameBudget active={quality.visible} mobile={quality.mobile} />
      <Network {...props} />
    </Canvas>
  );
}
