import { useState } from "react";
const photos = import.meta.glob("./assets/intake/*", {
  eager: true,
  import: "default",
});
export default function IntakePhoto({ name }) {
  const [failed, fail] = useState(false);
  const src = (width, format) =>
    photos["./assets/intake/" + name + "-" + width + "." + format];
  const set = (format) =>
    src(160, format) + " 160w, " + src(352, format) + " 352w";
  const sizes = name === "stats" ? "240px" : "(max-width: 600px) 120px, 180px";
  return (
    <picture className={"intake-photo " + name} aria-hidden="true">
      {!failed && (
        <>
          <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
          <img
            alt=""
            width="352"
            height="198"
            loading="lazy"
            decoding="async"
            src={src(352, "webp")}
            srcSet={set("webp")}
            sizes={sizes}
            onError={() => fail(true)}
          />
        </>
      )}
    </picture>
  );
}

export function ImageOptionCard({name,label,description,selected,onSelect}){
  return (
    <button type="button" className={"onboard-option " + (selected ? "selected" : "")}
      aria-pressed={selected} onClick={onSelect}>
      <IntakePhoto name={name}/>
      <strong>{label}</strong>
      <small>{description}</small>
    </button>
  );
}
