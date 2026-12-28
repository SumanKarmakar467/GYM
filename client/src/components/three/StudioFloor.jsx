import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
export default function StudioFloor({ time, plates }) {
  const ref = useRef();
  useFrame(() => {
    ref.current.uniforms.t.value = time.current;
  });
  return (
    <mesh position={[0, -0.48, -2.2]}>
      <planeGeometry args={[8.6, 5.5]} />
      <shaderMaterial
        ref={ref}
        transparent
        depthWrite={false}
        uniforms={{ t: { value: 0 }, gold: { value: plates ? 1 : 0 } }}
        vertexShader={
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        }
        fragmentShader={`
 varying vec2 v; uniform float gold,t;
 void main(){
 vec2 p=v-.5;float grain=fract(sin(dot(gl_FragCoord.xy,vec2(39.36,12.39)))*8765.);
 float floorLight=exp(-abs(p.y+.30)*6.);
 float foot=length(vec2((abs(p.x)-.18)*6.,(p.y+.30)*18.));
 float fog=sin(p.x*9.+t*.4+sin(p.y*17.+t*.3))*sin(p.y*8.+t*.4);
 vec3 tone=mix(vec3(.98,.24,.045),vec3(.94,.61,.22),gold);
 vec3 base=vec3(.026,.039,.072)+vec3(.12,.13,.16)*floorLight;
 base+=tone*(.46*exp(-abs(p.x)*10.)*floorLight+.095*(1.+fog)*exp(-length(p)*3.));
 base*=1.-.94*exp(-foot*foot*1.7);
 base+=(grain-.5)*.034;
 gl_FragColor=vec4(base,(1.-smoothstep(.28,.5,abs(p.x)))*(1.-smoothstep(.26,.5,abs(p.y)))*.92);
 }`}
      />
    </mesh>
  );
}
