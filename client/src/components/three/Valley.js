import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const noise = new ImprovedNoise();
const sample = (x, z) => noise.noise(x, z, 13.42);
const center = (d) => 5 * Math.sin(d * 0.155) + 2.8 * Math.sin(d * 0.24 + 1);
const floor = (d) => 0.65 * Math.sin(d * 0.11) + 0.014 * d;
export function elevation(x, d) {
  const u = x + 3 * sample(x * 0.09, d * 0.09),
    v = d + 4 * sample(d * 0.08, x * 0.08);
  let ridge = 0,
    amp = 1;
  for (let f = 0.046; f < 1.6; f *= 2.05) {
    ridge += amp * (1 - Math.abs(sample(u * f, v * f))) ** 3;
    amp *= 0.48;
  }
  const r = Math.abs(x - center(d));
  return floor(d) + T.MathUtils.smoothstep(r, 1.8, 24) * (2 + ridge * 6.8 + 3 * sample(u * 0.027, v * 0.037));
}
function twill() {
  const bytes = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const vertical = ((x >> 4) + (y >> 4)) % 4 < 2;
      const s = (((vertical ? x : y) % 16) - 7.5) / 8;
      bytes.set(
        [
          128 + 80 * s * vertical,
          128 + 80 * s * !vertical,
          196 - 60 * s * s + 12 * Math.cos(s * 21),
          vertical ? 108 : 157,
        ],
        (y * 128 + x) * 4,
      );
    }
  const map = new T.DataTexture(bytes, 128, 128);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
export function valley(mobile) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.12, 160);
  const nx = mobile ? 108 : 230,
    nz = mobile ? 220 : 450;
  const geo = new T.PlaneGeometry(1, 1, nx, nz),
    pos = geo.attributes.position;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const d = 185 * (1 - j / nz) - 10,
        s = (i / nx) * 2 - 1,
        x = s * (24 + 32 * Math.abs(s));
      pos.setXYZ(j * (nx + 1) + i, x, elevation(x, d), -d);
    }
  geo.computeVertexNormals();
  const map = twill();
  const uniforms = { fabric: { value: map }, time: { value: 0 }, rise: { value: 0 } };
  const shader = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p,n;uniform sampler2D fabric;uniform float time,rise;
 void main(){
 vec3 eye=cameraPosition-p;float dist=length(eye);
 vec4 tex=texture2D(fabric,(p.xz+p.y*.23)*1.8);
 vec3 N=normalize(n+vec3(tex.r-.5,0.,tex.g-.5)*.46);
 vec3 L=normalize(vec3(.5,.42,-.75));float light=max(dot(N,L),0.);
 float spec=pow(max(dot(normalize(eye+L*dist),N),0.),mix(16.,90.,tex.a));
 vec3 stone=vec3(.049,.054,.062)+tex.b*(vec3(.16,.17,.19)*light+vec3(.64,.55,.42)*spec);
 float band=p.y*1.36;float width=max(fwidth(band),.0001);
 float line=(1.-smoothstep(.0,width*.86,abs(fract(band+.5)-.5)))*(1.-smoothstep(.09,.58,width));
 stone+=vec3(.75,.45,.16)*line*(.23+.48*pow(.5+.5*cos(p.z*.34+time-p.x*.4),8.))*smoothstep(.3,3.,p.y);
 float x=p.x-5.*sin(-p.z*.155)-2.8*sin(-p.z*.24+1.);
 float a=abs(x);float w=max(.015,fwidth(x));
 float ray=1.-smoothstep(.02,.02+w,abs(fract(x*5.)-.5));
 float pulse=.6+.4*sin(p.z*.52+time*2.+x*2.);
 stone+=vec3(1.35,.77,.32)*(exp(-a*2.6)*.46+(.09+ray*1.46+pulse*.18)*(1.-smoothstep(.46,.49+w,a)));
 float fog=smoothstep(10.,85.,dist);
 vec3 mist=mix(vec3(.38,.37,.36),vec3(.95,.63,.31),rise);
 gl_FragColor=vec4(mix(stone,mist,fog*.83),(1.-smoothstep(48.,100.,dist))*(1.-.66*smoothstep(5.,14.,p.y)));
 }`,
  });
  scene.add(new T.Mesh(geo, shader));
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 420 }, (_, i) =>
        i % 3 === 0 ? Math.sin(i * 48) * 11 : i % 3 === 1 ? 4 + Math.sin(i * 7) * 3 : -i * 0.34,
      ),
      3,
    ),
  );
  const sparks = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.035,
      color: "#f4be79",
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  scene.add(sparks);
  const curve = new T.CatmullRomCurve3(
    Array.from({ length: 81 }, (_, i) => {
      const d = i * 1.5;
      return new T.Vector3(center(d), floor(d) + 5, -d);
    }),
  );
  let progress;
  const target = new T.Vector3();
  return {
    scene,
    camera,
    dispose: () => map.dispose(),
    step(t, p, scroll, aspect, dt) {
      progress = progress == null ? scroll : T.MathUtils.damp(progress, scroll, 5, dt);
      const rise = T.MathUtils.smoothstep(progress, 0.78, 1);
      sparks.position.y = 0.42 * Math.sin(t * 0.48);
      sparks.position.x = 0.5 * Math.sin(t * 0.25);
      uniforms.time.value = t;
      uniforms.rise.value = rise;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      curve.getPoint(progress * 0.84, camera.position);
      curve.getPoint(progress * 0.84 + 0.105, target);
      camera.position.x += p.x * 0.64;
      camera.position.y += p.y * 0.34 + rise * 14;
      target.y -= 3.7;
      target.y += rise * 17;
      target.x = T.MathUtils.lerp(camera.position.x, target.x, 0.46);
      camera.lookAt(target);
    },
  };
}
