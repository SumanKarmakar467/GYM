import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function architecture() {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 4.6, -4.6, 0.01, 50);
  camera.position.z = 14;
  const data = [],
    seams = [];
  for (let i = -3; i < 3; i++)
    for (let j = -2; j < 2; j++) {
      const x = (i + 0.5) * 3.08,
        y = (j + 0.5) * 2.65,
        z = 0.45 + 0.095 * Math.cos(x * 2 + y);
      data.push([x, y, z, 3.06, 2.63]);
      const angle = Math.sign(x * y) * Math.atan2(2.65, 3.08);
      seams.push([x, y, z, 4.03, 0.035, angle]);
    }
  const blocks = new T.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 2, 0.015),
    new T.MeshStandardMaterial({ roughness: 0.55, metalness: 0.38 }),
    data.length,
  );
  blocks.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nfloat grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.233)))*43758.54);diffuseColor.rgb*=.88+.24*grain;",
    );
  };
  const trim = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ emissive: "#edac64", emissiveIntensity: 1.15, metalness: 0.65 }),
    seams.length,
  );
  const light = new T.DirectionalLight(0xe5edff, 3.3);
  light.position.set(-3, 8, 4);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9 });
  light.shadow.bias = -0.0005;
  blocks.castShadow = blocks.receiveShadow = true;
  scene.add(blocks, trim, new T.AmbientLight(0xfff1db, 1.5), light);
  const dummy = new T.Object3D(),
    color = new T.Color();
  data.forEach((d, i) =>
    blocks.setColorAt(i, color.set(["#14171b", "#30343d", "#21252a", "#111318"][i % 4])),
  );
  function place(mesh, i, x, y, z, w, h, d, angle = 0) {
    dummy.rotation.z = angle;
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return {
    scene,
    camera,
    step(t, p) {
      camera.position.x += ((p.x - 0.3) * 0.88 - camera.position.x) * 0.065;
      camera.position.y += ((p.y + 0.6) * 0.67 - camera.position.y) * 0.065;
      camera.lookAt(0, 0, 0);
      data.forEach(([x, y, z, w, h], i) =>
        place(blocks, i, x, y, z + 0.06 * Math.sin(0.4 * t + i), w, h, 0.33),
      );
      seams.forEach(([x, y, z, w, h, angle], i) => {
        place(trim, i, x, y, z + 0.167 + 0.06 * Math.sin(0.4 * t + i), w, h, 0.014, angle);
        trim.setColorAt(
          i,
          color.set("#d4af37").multiplyScalar(0.6 + 1.6 * Math.pow(0.5 + 0.5 * Math.sin(x - 0.5 * t), 4)),
        );
      });
      blocks.instanceMatrix.needsUpdate =
        trim.instanceMatrix.needsUpdate =
        trim.instanceColor.needsUpdate =
          true;
    },
  };
}
