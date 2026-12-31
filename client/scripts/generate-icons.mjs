import sharp from "sharp";
import { fileURLToPath } from "node:url";

// The header barbell, inset to fit Android's circular maskable safe area.
const mark = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024">
  <rect width="100" height="100" fill="#ef4a43"/>
  <path d="M23 31v38M35 21v58M65 21v58M77 31v38M35 50h30"
    stroke="#0b0c0e" stroke-width="8" stroke-linecap="round"/>
</svg>`);
for (const size of [72, 96, 128, 144, 152, 180, 192, 384, 512]) {
  const name = size === 180 ? "apple-touch-icon.png" : "icons/icon-" + size + ".png";
  await sharp(mark).resize(size).png().toFile(fileURLToPath(new URL("../public/" + name, import.meta.url)));
}
