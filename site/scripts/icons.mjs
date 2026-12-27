// Renders the app icons from icons/icon.svg into public/icons (run by hand
// after changing the drawing; sharp comes with Astro).
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const site = new URL("..", import.meta.url);
const rounded = readFileSync(new URL("icons/icon.svg", site), "utf8");
// Android masks the maskable icon and iOS rounds its own: both get a full square.
const square = rounded.replace(' rx="96"', "");
mkdirSync(new URL("public/icons/", site), { recursive: true });

for (const [name, svg, size] of [
  ["icon-192", rounded, 192],
  ["icon-512", rounded, 512],
  ["maskable-512", square, 512],
  ["apple-touch-icon", square, 180],
]) {
  await sharp(Buffer.from(svg), { density: 144 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true })
    .toFile(fileURLToPath(new URL(`public/icons/${name}.png`, site)));
}
