import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const root = "src/components/crimson/assets/";
await mkdir(root + "intake", { recursive: true });
const keys =
  "stats male female beginner intermediate advanced lean athletic muscular calisthenic powerlifter crossfit veg non-veg 4 12 24 custom home mixed gym".split(
    " ",
  );
for (const [i, key] of keys.entries()) {
  const input =
    key === "gym"
      ? sharp(root + "gym.png")
      : sharp("art/intake.png").extract({
          left: (i % 4) * 384 + 4,
          top: Math.round(Math.floor(i / 4) * 204.8) + 3,
          width: 376,
          height: 198,
        });
  for (const width of [160, 352]) {
    const frame = input.clone().resize(width, (width * 9) / 16);
    for (const type of ["webp", "avif"])
      await frame
        .clone()
        [type]({ quality: type === "avif" ? 58 : 83 })
        .toFile(root + "intake/" + key + "-" + width + "." + type);
  }
}
for (const name of ["athlete", "gym"])
  for (const size of [640, 1280, 1920]) {
    const frame = sharp(root + name + ".png").resize({
      width: size,
      withoutEnlargement: true,
    });
    await frame
      .webp({ quality: 88 })
      .toFile(root + name + "-" + size + ".webp");
  }
