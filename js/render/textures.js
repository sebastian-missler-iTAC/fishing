// Canvas-drawn textures: the in-world collection board (real fish portraits) and painted signs.
import * as THREE from "three";
import { FISH, COLLECTION } from "../game/content.js";
import { fishSvg } from "../ui/fishArt.js";

const FONT = `"Segoe UI Rounded", "Nunito", "Segoe UI", system-ui, sans-serif`;

function loadSvg(svg) {
  const img = new Image();
  // Inline SVG may omit the namespace; as a standalone image it is required, or the image never decodes.
  const src = svg.includes("xmlns=") ? svg : svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  return img.decode().then(() => img, () => null);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function createBoardTexture() {
  const W = 2048, H = 1120;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  let version = 0, discoveryKey;

  async function draw(discovered) {
    const key = discovered.join();
    if (key === discoveryKey) return;
    discoveryKey = key;
    const v = ++version;
    const images = await Promise.all(COLLECTION.map(f => loadSvg(fishSvg(f, { silhouette: !discovered.includes(f.id), size: 170 }))));
    if (v !== version) return;
    // Dark backing and brass pins for the field guide.
    g.fillStyle = "#324e48"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3600; i++) { g.fillStyle = i % 2 ? "rgba(90,60,30,0.12)" : "rgba(255,240,210,0.1)"; g.fillRect((i * 97) % W, (i * 53) % H, 5, 5); }
    g.fillStyle = "#233e38"; roundRect(g, W / 2 - 490, 18, 980, 104, 22); g.fill();
    g.fillStyle = "#f7efdf"; g.font = `800 66px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(`Fishing  ${discovered.length} / ${FISH.length}`, W / 2, 72);
    // Grid sized for the species count (keeps cells roughly as wide as tall), in collection order.
    const n = COLLECTION.length, cols = n <= 20 ? 5 : Math.ceil(Math.sqrt(n * 1.9)), rows = Math.ceil(n / cols);
    const gx = 36, gy = 144, gap = 12, cw = (W - gx * 2 - gap * (cols - 1)) / cols, ch = (H - gy - 26 - gap * (rows - 1)) / rows;
    const iw = Math.min(cw - 24, (ch - 50) * 1.87), ih = iw / 1.87;
    COLLECTION.forEach((f, i) => {
      const x = gx + (i % cols) * (cw + gap), y = gy + Math.floor(i / cols) * (ch + gap);
      const found = discovered.includes(f.id);
      g.fillStyle = found ? (f.legendary ? "#fff1c8" : "#fbf4e4") : "#d9ccb4"; roundRect(g, x, y, cw, ch, 16); g.fill();
      g.fillStyle = found ? "#d2a952" : "#9e9278"; g.beginPath(); g.arc(x + cw / 2, y + 11, 9, 0, Math.PI * 2); g.fill(); // pin
      if (images[i]) g.drawImage(images[i], x + (cw - iw) / 2, y + 16 + (ch - 50 - ih) / 2, iw, ih);
      const name = found ? f.name : "???";
      let size = 26;
      g.font = `700 ${size}px ${FONT}`;
      while (size > 14 && g.measureText(name).width > cw - 12) g.font = `700 ${--size}px ${FONT}`;
      g.fillStyle = found ? "#3b3129" : "#8a7f70";
      g.fillText(name, x + cw / 2, y + ch - 20, cw - 12);
    });
    texture.needsUpdate = true;
  }
  return { texture, draw };
}

export function createSignTexture(lines, { width = 512, height = 256, bg = "#f4d35e", fg = "#3b3129", border = "#3b3129" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext("2d");
  g.fillStyle = bg; roundRect(g, 0, 0, width, height, 24); g.fill();
  g.lineWidth = 14; g.strokeStyle = border; roundRect(g, 10, 10, width - 20, height - 20, 18); g.stroke();
  // hazard corners
  g.fillStyle = "#d4463a";
  for (const [x, y] of [[26, 26], [width - 26, 26], [26, height - 26], [width - 26, height - 26]]) { g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const step = (height - 60) / lines.length;
  lines.forEach(([text, size], i) => { g.font = `800 ${size}px ${FONT}`; g.fillText(text, width / 2, 30 + step * (i + 0.5)); });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A tile of worn, hand-set flagstones with irregular joints and chipped rims. */
export function createCobbleTexture() {
  const size = 512, count = 8, cell = size / count;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  let seed = 12345;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const corners = Array.from({ length: count * count }, () => [(random() - 0.5) * 22, (random() - 0.5) * 22]);
  const wrap = i => (i + count) % count;
  const corner = (x, y) => {
    const [dx, dy] = corners[wrap(y) * count + wrap(x)];
    return [x * cell + (y % 2 ? cell * 0.28 : 0) + dx, y * cell + dy];
  };
  const path = points => {
    g.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  };
  g.fillStyle = "#938574";
  g.fillRect(0, 0, size, size);
  const tones = ["#b6aa94", "#bbad93", "#b3a68e", "#c1b39b", "#aca48e", "#b6aa97", "#c4b8a0"];
  for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) {
    const outer = [corner(col, row), corner(col + 1, row), corner(col + 1, row + 1), corner(col, row + 1)];
    const mx = outer.reduce((sum, p) => sum + p[0], 0) / 4;
    const my = outer.reduce((sum, p) => sum + p[1], 0) / 4;
    const radius = 0.87 + random() * 0.06;
    const rim = outer.map(([x, y]) => [mx + (x - mx) * radius, my + (y - my) * radius]);
    const clipped = rim.flatMap(([x, y], i) => {
      const prev = rim[(i + 3) % 4], next = rim[(i + 1) % 4];
      const chip = 0.05 + random() * 0.1;
      return [[x + (prev[0] - x) * chip, y + (prev[1] - y) * chip],
        [x + (next[0] - x) * chip, y + (next[1] - y) * chip]];
    });
    const color = tones[Math.floor(random() * tones.length)];
    const stain = random() < 0.24;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      g.save();
      g.translate(dx, dy);
      path(clipped.map(([x, y]) => [x + 1, y + 1.8]));
      g.fillStyle = "rgba(77, 62, 47, 0.25)";
      g.fill();
      path(clipped);
      g.fillStyle = color;
      g.fill();
      g.clip();
      const gradient = g.createLinearGradient(mx - 29, my - 26, mx + 26, my + 28);
      gradient.addColorStop(0, "rgba(255, 242, 206, 0.18)");
      gradient.addColorStop(0.6, "rgba(255, 242, 206, 0)");
      gradient.addColorStop(1, stain ? "rgba(107, 112, 62, 0.20)" : "rgba(78, 64, 49, 0.10)");
      g.fillStyle = gradient;
      g.fillRect(mx - 55, my - 55, 110, 110);
      g.restore();
    }
  }
  for (let i = 0; i < 7600; i++) {
    g.fillStyle = i % 2 ? "rgba(62, 51, 45, 0.09)" : "rgba(248, 229, 200, 0.13)";
    g.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
/**
 * Tileable ground textures for roads, trails and paths, sampled in world space by the terrain shader so every
 * junction shares one seamless surface. `dirt` is packed warm earth with fine grain and a few pebbles; `gravel` is a
 * lighter pebbly surface for the village paths. Soft and low contrast, in keeping with the flat-shaded look.
 */
export function createPathTextures() {
  const S = 512;
  const make = (seedStart, draw) => {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    let seed = seedStart;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    // Draws a shape at every wrapped offset so the texture tiles without a seam.
    const wrapped = (x, y, r, fn) => {
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
        if (x + dx + r < 0 || x + dx - r > S || y + dy + r < 0 || y + dy - r > S) continue;
        fn(x + dx, y + dy);
      }
    };
    const blob = (x, y, rx, ry, rot, fill) => wrapped(x, y, Math.max(rx, ry), (px, py) => {
      g.fillStyle = fill; g.beginPath(); g.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2); g.fill();
    });
    draw(g, rnd, blob);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  const pebbles = (rnd, blob, count, rMin, rMax, tones, shadow) => {
    for (let i = 0; i < count; i++) {
      const x = rnd() * S, y = rnd() * S, r = rMin + rnd() * (rMax - rMin), rot = rnd() * 3, sq = 0.65 + rnd() * 0.25;
      blob(x + r * 0.35, y + r * 0.45, r, r * sq, rot, shadow);
      blob(x, y, r, r * sq, rot, tones[Math.floor(rnd() * tones.length)]);
    }
  };
  const dirt = make(4242, (g, rnd, blob) => {
    g.fillStyle = "#c4a574"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) blob(rnd() * S, rnd() * S, 24 + rnd() * 50, 18 + rnd() * 36, rnd() * 3, rnd() < 0.5 ? "rgba(150,112,70,0.10)" : "rgba(236,208,160,0.12)"); // soft patches
    for (let i = 0; i < 5200; i++) blob(rnd() * S, rnd() * S, 0.8 + rnd() * 1.4, 0.8 + rnd() * 1.2, rnd() * 3, rnd() < 0.55 ? "rgba(120,86,52,0.16)" : "rgba(240,218,176,0.18)"); // grain
    pebbles(rnd, blob, 70, 2.2, 5, ["#d8c7a2", "#cdb990", "#b9a98c", "#dccfb0"], "rgba(110,82,52,0.30)");
    pebbles(rnd, blob, 7, 6, 9, ["#b4a58b", "#a99b83"], "rgba(100,76,50,0.32)"); // the odd stone
  });
  const gravel = make(777, (g, rnd, blob) => {
    g.fillStyle = "#b9a888"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) blob(rnd() * S, rnd() * S, 26 + rnd() * 46, 18 + rnd() * 30, rnd() * 3, rnd() < 0.5 ? "rgba(140,120,92,0.10)" : "rgba(235,222,190,0.12)");
    pebbles(rnd, blob, 520, 2.4, 4.8, ["#d6c9aa", "#cbbd9c", "#c3b392", "#dcd1b6", "#bcae92"], "rgba(96,80,58,0.26)");
    for (let i = 0; i < 2600; i++) blob(rnd() * S, rnd() * S, 0.8 + rnd(), 0.8 + rnd(), rnd() * 3, "rgba(255,246,222,0.14)");
    pebbles(rnd, blob, 10, 6.5, 9.5, ["#aa9d85", "#b3a78e"], "rgba(90,72,52,0.30)");
  });
  return { dirt, gravel };
}
