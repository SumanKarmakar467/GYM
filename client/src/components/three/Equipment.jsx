import { useEffect, useMemo } from "react";
import { CanvasTexture, Vector2, SRGBColorSpace, RepeatWrapping } from "three";
import { Environment, Lightformer } from "@react-three/drei";
const half = Math.PI / 2;
function finish(kind) {
  const c = document.createElement("canvas");
  const face = kind === "face" || kind === "plate";
  const n = (c.width = c.height = face ? 1024 : 256);
  const g = c.getContext("2d");
  if (face) {
    g.translate(512, 512);
    g.fillStyle = "#e6e0d6";
    g.textAlign = "center";
    g.textBaseline = "middle";
    function arc(word, r, space, flip) {
      for (let i = 0; i < word.length; i++) {
        g.save();
        g.rotate((i - (word.length - 1) / 2) * space * (flip ? -1 : 1));
        g.fillText(word[i], 0, flip ? r : -r);
        g.restore();
      }
    }
    g.font = "900 76px Arial";
    arc("GYMFORGE", 369, 0.191, false);
    g.fillStyle = "#ff965d";
    g.font = "bold 49px Arial";
    arc("TITANIUM", 373, 0.146, true);
    g.fillStyle = "#eee9df";
    g.font = "900 124px Arial";
    g.fillText(kind === "plate" ? "20" : "25", -344, 0);
    g.fillText("KG", 343, 0);
    for (const side of [-1, 1])
      for (const v of [-1, 1]) {
        g.save();
        g.rotate(side * (v === 1 ? 1.065 : 2.09));
        g.fillStyle = "#db7844";
        g.fillRect(-35, -375, 70, 12);
        g.restore();
      }
  } else {
    const pix = g.createImageData(n, n);
    let seed = 101;
    for (let i = 0; i < n * n; i++) {
      seed = (seed * 16807) % 2147483647;
      const x = i % n,
        y = i >> 8;
      const value =
        kind === "grip"
          ? 100 + 65 * Math.cos(((x + y) * Math.PI) / 8) * Math.cos(((x - y) * Math.PI) / 8)
          : 80 + (seed % 115);
      for (let j = 0; j < 3; j++) pix.data[4 * i + j] = value;
      pix.data[4 * i + 3] = 255;
    }
    g.putImageData(pix, 0, 0);
  }
  const map = new CanvasTexture(c);
  if (face) map.colorSpace = SRGBColorSpace;
  else {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(kind === "grip" ? 2 : 7, kind === "grip" ? 5 : 2);
  }
  map.anisotropy = 4;
  return map;
}
export function useFinish(kind) {
  const texture = useMemo(() => finish(kind), [kind]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
export function Disc({
  r,
  width,
  z,
  tint = "#383b41",
  rough = 0.33,
  metal = 0.84,
  bevel = 0.034,
  grain,
  hole = 0.01,
  segments = 96,
}) {
  const profile = useMemo(() => {
    const b = Math.min(bevel, width * 0.44),
      h = width / 2;
    return [
      [hole, -h],
      [r - b, -h],
      [r - b * 0.28, -h + b * 0.28],
      [r, -h + b],
      [r, h - b],
      [r - b * 0.28, h - b * 0.28],
      [r - b, h],
      [hole, h],
      [hole, -h],
    ].map((p) => new Vector2(...p));
  }, [r, width, bevel, hole]);
  return (
    <mesh position-z={z} rotation-x={half}>
      <latheGeometry args={[profile, segments]} />
      <meshStandardMaterial
        color={tint}
        metalness={metal}
        roughness={rough}
        bumpMap={grain}
        bumpScale={0.0025}
      />
    </mesh>
  );
}
export function Ring({ r, z, w = 0.012, color = "#a8a5a2" }) {
  return (
    <mesh position-z={z}>
      <torusGeometry args={[r, w, 8, 96]} />
      <meshStandardMaterial color={color} metalness={0.84} roughness={0.23} />
    </mesh>
  );
}
export function SceneLighting({ plates }) {
  return (
    <>
      <ambientLight intensity={0.48} />
      <directionalLight position={[0, 5, 4]} intensity={2.1} color="#e1edff" />
      <pointLight position={[-3, -1, 2]} intensity={26} color={plates ? "#edb54e" : "#bc925e"} />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={5} position={[0, 4, 0]} rotation-x={half} scale={[10, 3, 1]} />
        <Lightformer intensity={3} position={[4, 1, 1]} rotation-y={-half} scale={[3, 8, 1]} />
        <Lightformer
          intensity={7}
          color={plates ? "#efb75c" : "#ebc98c"}
          position={[-4, 0, 0]}
          rotation-y={half}
          scale={[2, 8, 1]}
        />
        <Lightformer
          intensity={8}
          color={plates ? "#ffdd95" : "#fff1d8"}
          position={[0, -2, -4]}
          scale={[9, 1.2, 1]}
        />
        <Lightformer intensity={1.6} position={[-1, 1, 5]} rotation-y={Math.PI} scale={[1, 5, 1]} />
      </Environment>
    </>
  );
}
