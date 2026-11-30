// Builds the app icons from the source art in art/ (needs the Playwright devDependency).
//   node tools/make-icons.mjs
// Writes icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
// icons/apple-touch-icon.png and desktop/icon.ico (PNG-compressed entries, 16-256 px).
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataUrl = f => `data:image/webp;base64,${readFileSync(join(root, f)).toString("base64")}`;

const browser = await chromium.launch();
const page = await browser.newPage();

// Scales by halving steps first, so small sizes stay crisp instead of aliased.
async function render(src, size) {
  const b64 = await page.evaluate(async ({ src, size }) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    let canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    while (canvas.width / 2 >= size) {
      const half = document.createElement("canvas");
      half.width = Math.round(canvas.width / 2); half.height = Math.round(canvas.height / 2);
      const ctx = half.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, 0, 0, half.width, half.height);
      canvas = half;
    }
    const out = document.createElement("canvas");
    out.width = out.height = size;
    const ctx = out.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, size, size);
    return out.toDataURL("image/png").split(",")[1];
  }, { src, size });
  return Buffer.from(b64, "base64");
}

const full = dataUrl("art/icon-source.webp");
const padded = dataUrl("art/icon-source-maskable.webp");

const outputs = [
  ["icons/icon-192.png", full, 192],
  ["icons/icon-512.png", full, 512],
  ["icons/apple-touch-icon.png", full, 180],
  ["icons/icon-maskable-512.png", padded, 512],
];
for (const [file, src, size] of outputs) {
  writeFileSync(join(root, file), await render(src, size));
  console.log("wrote", file);
}

// ICO container holding PNG images (supported since Windows Vista).
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = [];
for (const s of sizes) pngs.push(await render(full, s));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s >= 256 ? 0 : s, e); header.writeUInt8(s >= 256 ? 0 : s, e + 1);
  header.writeUInt8(0, e + 2); header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
writeFileSync(join(root, "desktop/icon.ico"), Buffer.concat([header, ...pngs]));
console.log("wrote desktop/icon.ico");

await browser.close();
