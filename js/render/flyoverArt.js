// The pictures of the ambient fly-overs: one entry per event id with `init(e, W, H)` (sets the path when it starts) and
// `draw(c, e, W, H)` (2D canvas, no allocation per frame). `e` is a pooled slot: t (seconds alive), dur, dir (+1 left to right,
// -1 right to left), x0 y0 vx vy (px and px/s), ox oy (parallax shift), x y (current position, set by the runtime), sc (size of
// the layer), al (alpha of the layer), tone (silhouette colour of the time of day), wind (+1 / -1 screen direction of the wind).
// Palette: warm and low-poly, silhouettes tinted by the time of day, glowing things drawn additively.

const TAU = Math.PI * 2, { sin, cos, abs, min, max, PI } = Math;
const rnd = (a, b) => a + Math.random() * (b - a);
/** Stable 0..1 number for (index, salt): the particles of an event keep their own look without storing arrays. */
const hf = (i, k = 0) => { const s = sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Starts a crossing: from outside one side to outside the other in the event's duration. */
function cross(e, W, y, margin = 90, vy = 0) {
  const span = W + margin * 2;
  e.x0 = e.dir > 0 ? -margin : W + margin; e.vx = e.dir * span / e.dur; e.y0 = y; e.vy = vy;
}

/** A bird seen from the front: two wing curves that flap (w = -1..1 up/down). */
function bird(c, x, y, s, w) {
  c.beginPath();
  c.moveTo(x - s, y + w * s * 0.55);
  c.quadraticCurveTo(x - s * 0.45, y - abs(w) * s * 0.35 - s * 0.35 + w * s * 0.3, x, y);
  c.quadraticCurveTo(x + s * 0.45, y - abs(w) * s * 0.35 - s * 0.35 + w * s * 0.3, x + s, y + w * s * 0.55);
  c.stroke();
}
/** A V formation: bird i sits behind the leader on alternating sides. */
function vee(c, e, n, s, gap, hz, amp = 0.6, body = false) {
  c.lineWidth = max(1.3, s * 0.26); c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = c.fillStyle = e.tone;
  for (let i = 0; i < n; i++) {
    const row = (i + 1) >> 1, side = i & 1 ? 1 : -1, d = i ? 1 : 0;
    const x = e.x - e.dir * row * gap * d, y = e.y + side * row * gap * 0.55 * d + sin(e.t * 1.3 + i) * 2;
    bird(c, x, y, s, sin(e.t * hz * TAU + i * 1.7) * amp);
    if (body) { c.beginPath(); c.ellipse(x, y + s * 0.12, s * 0.2, s * 0.14, 0, 0, TAU); c.fill(); }
  }
}
const glow = (c, x, y, r, rgb, a) => {
  c.fillStyle = `rgba(${rgb},${a * 0.12})`; c.beginPath(); c.arc(x, y, r * 3, 0, TAU); c.fill();
  c.fillStyle = `rgba(${rgb},${a * 0.3})`; c.beginPath(); c.arc(x, y, r * 1.7, 0, TAU); c.fill();
  c.fillStyle = `rgba(${rgb},${a})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
};
/** A leaf (pointed oval) rotated by `rot`. */
function leaf(c, x, y, s, rot, fill) {
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = fill;
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.7, s, 0); c.quadraticCurveTo(0, s * 0.7, -s, 0); c.fill(); c.restore();
}
const LEAF_COLORS = ["#d2552f", "#e2ad3c", "#7fae55", "#b9822a", "#f0a8b4"];

export const ART = {
  // --- Day ---------------------------------------------------------------------------------------------------------
  birdFlock: {
    init(e, W, H) { cross(e, W, rnd(0.08, 0.3) * H, 80, rnd(-3, 3)); e.n = 5 + ((Math.random() * 4) | 0); },
    draw(c, e) { vee(c, e, e.n, 9 * e.sc, 21 * e.sc, 3.2); },
  },
  birdGlide: {
    init(e, W, H) { cross(e, W, rnd(0.08, 0.28) * H, 80, rnd(-20, 20)); },
    draw(c, e) {
      c.strokeStyle = e.tone; c.lineWidth = 4.5; c.lineCap = "round";
      bird(c, e.x, e.y + sin(e.t * 1.6) * 6, 26 * e.sc, 0.2 + sin(e.t * 2.1) * 0.22);
    },
  },
  balloon: {
    init(e, W, H) { cross(e, W, rnd(0.14, 0.34) * H, 70, rnd(-2.5, 0.5)); e.pal = (Math.random() * 3) | 0; },
    draw(c, e) {
      const r = 22 * e.sc, x = e.x, y = e.y + sin(e.t * 0.6) * 3, cols = [["#d2552f", "#f2d49b"], ["#4f93a8", "#f2d49b"], ["#e2ad3c", "#a63f2c"]][e.pal];
      c.save(); c.translate(x, y); c.rotate(sin(e.t * 0.5) * 0.04);
      c.fillStyle = cols[0]; c.beginPath(); c.ellipse(0, 0, r, r * 1.12, 0, 0, TAU); c.fill();
      c.fillStyle = cols[1]; c.beginPath(); c.ellipse(0, 0, r * 0.55, r * 1.12, 0, 0, TAU); c.fill();
      c.fillStyle = cols[0]; c.beginPath(); c.ellipse(0, 0, r * 0.2, r * 1.12, 0, 0, TAU); c.fill();
      c.strokeStyle = "#5b4630"; c.lineWidth = 1; c.beginPath();
      c.moveTo(-r * 0.5, r * 0.95); c.lineTo(-r * 0.2, r * 1.75); c.moveTo(r * 0.5, r * 0.95); c.lineTo(r * 0.2, r * 1.75); c.stroke();
      c.fillStyle = "#8a6a43"; c.fillRect(-r * 0.22, r * 1.75, r * 0.44, r * 0.3);
      c.restore();
    },
  },
  cloudShadow: {
    init(e, W, H) { e.x0 = e.dir > 0 ? -W * 0.4 : W * 1.4; e.vx = e.dir * W * 1.8 / e.dur; e.y0 = rnd(0.2, 0.8) * H; e.vy = rnd(-4, 4); e.pf = 0.95; e.s = rnd(0.9, 1.3) * W / 1280; },
    draw(c, e) {
      c.fillStyle = "#1c2a2a"; c.globalAlpha *= 0.07;
      for (let i = 0; i < 4; i++) { // stacked ellipses: a soft blob with a darker heart
        const k = 1 - i * 0.2;
        c.beginPath(); c.ellipse(e.x, e.y, 380 * e.s * k, 190 * e.s * k, -0.12, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(e.x + 170 * e.s * k, e.y - 40 * e.s, 220 * e.s * k, 120 * e.s * k, 0.1, 0, TAU); c.fill();
      }
    },
  },
  seeds: {
    init(e, W, H) { cross(e, W, rnd(0.45, 0.8) * H, 60, rnd(-14, -4)); e.n = 16; },
    draw(c, e, W, H) {
      c.strokeStyle = "#fff6dc"; c.fillStyle = "#fff6dc"; c.lineWidth = 0.9; c.lineCap = "round";
      for (let i = 0; i < e.n; i++) {
        const x = e.x - e.dir * (hf(i) * 330 - 60) + sin(e.t * 0.9 + i * 2.3) * 16, y = e.y + (hf(i, 1) - 0.5) * 220 + sin(e.t * 1.3 + i) * 14;
        const s = (3 + hf(i, 2) * 3) * e.sc, a = 0.55 + 0.4 * sin(e.t * 1.7 + i);
        c.globalAlpha = e.al * a * 0.9;
        c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill();
        c.beginPath();
        for (let k = -2; k <= 2; k++) { c.moveTo(x, y); c.lineTo(x + k * s * 0.7, y - s * 1.8 + abs(k) * s * 0.3); }
        c.stroke();
      }
    },
  },
  butterflies: {
    init(e, W, H) { cross(e, W, rnd(0.68, 0.88) * H, 60, rnd(-6, 6)); },
    draw(c, e) {
      for (let i = 0; i < 2; i++) {
        const x = e.x - e.dir * i * 38 + sin(e.t * 2.1 + i) * 8, y = e.y + i * 16 + sin(e.t * 2.4 + i * 2) * 26;
        const flap = abs(cos(e.t * 13 + i * 2)) * 0.8 + 0.2, s = 9 * e.sc;
        c.fillStyle = i ? "#6aa6d8" : "#e8913a";
        for (const side of [-1, 1]) {
          c.beginPath(); c.ellipse(x + side * s * 0.5 * flap, y - s * 0.3, s * 0.55 * flap, s * 0.8, side * 0.5, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(x + side * s * 0.4 * flap, y + s * 0.45, s * 0.38 * flap, s * 0.5, -side * 0.4, 0, TAU); c.fill();
        }
        c.fillStyle = "#3d2b22"; c.fillRect(x - 1, y - s * 0.7, 2, s * 1.5);
      }
    },
  },
  dragonflies: {
    init(e, W, H) { cross(e, W, rnd(0.55, 0.85) * H, 60, rnd(-5, 5)); },
    draw(c, e) {
      for (let i = 0; i < 2; i++) {
        const surge = e.t + sin(e.t * 2.6 + i) * 0.5; // darting: stops and bursts
        const x = e.x - e.dir * (i * 70 + sin(e.t * 2.6 + i) * 22), y = e.y + i * 26 + sin(surge * 1.9 + i) * 18, s = 10 * e.sc;
        c.fillStyle = "rgba(220,240,245,.55)";
        for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
          c.beginPath(); c.ellipse(x - k * s * 0.4, y + side * s * (0.6 + sin(e.t * 55 + i) * 0.12), s * 0.8, s * 0.2, side * 0.25, 0, TAU); c.fill();
        }
        c.strokeStyle = i ? "#d2552f" : "#2f8f9d"; c.lineWidth = 2.2 * e.sc; c.lineCap = "round";
        c.beginPath(); c.moveTo(x + e.dir * s * 0.7, y); c.lineTo(x - e.dir * s * 1.9, y); c.stroke();
      }
    },
  },
  // --- Dawn and dusk -------------------------------------------------------------------------------------------------
  geese: {
    init(e, W, H) { cross(e, W, rnd(0.1, 0.34) * H, 120, rnd(-4, 0)); e.n = 7 + ((Math.random() * 3) | 0); },
    draw(c, e) { vee(c, e, e.n, 10 * e.sc, 24 * e.sc, 1.7, 0.45, true); },
  },
  swallows: {
    init(e, W, H) { cross(e, W, rnd(0.12, 0.3) * H, 80); e.n = 6; },
    draw(c, e) {
      c.strokeStyle = e.tone; c.lineCap = "round"; c.lineWidth = 2;
      for (let i = 0; i < e.n; i++) {
        const x = e.x - e.dir * (hf(i) * 180) + sin(e.t * 3 + i * 2) * 36, y = e.y + (hf(i, 1) - 0.5) * 160 + sin(e.t * 4.3 + i * 5) * 46;
        bird(c, x, y, 9 * e.sc, sin(e.t * 22 + i * 3) * 0.7);
      }
    },
  },
  bats: {
    init(e, W, H) { cross(e, W, rnd(0.14, 0.32) * H, 70); e.n = 9; },
    draw(c, e) {
      c.fillStyle = e.tone;
      for (let i = 0; i < e.n; i++) {
        const x = e.x - e.dir * hf(i) * 240 + sin(e.t * 3.7 + i * 2.2) * 40, y = e.y + (hf(i, 1) - 0.5) * 200 + sin(e.t * 5.1 + i * 4) * 52;
        const s = (6 + hf(i, 2) * 3) * e.sc, w = sin(e.t * 17 + i * 2.5);
        c.beginPath();
        c.moveTo(x, y); c.lineTo(x - s * 1.2, y - s * 0.3 + w * s * 0.8); c.lineTo(x - s * 0.7, y + s * 0.15); c.lineTo(x - s * 0.3, y + s * 0.1);
        c.lineTo(x + s * 0.3, y + s * 0.1); c.lineTo(x + s * 0.7, y + s * 0.15); c.lineTo(x + s * 1.2, y - s * 0.3 + w * s * 0.8); c.closePath(); c.fill();
      }
    },
  },
  lightShafts: {
    init(e, W, H) { e.x0 = rnd(0.1, 0.5) * W; e.vx = e.dir * W * 0.03; e.y0 = 0; e.vy = 0; e.pf = 0.2; e.fade = 0.3; },
    draw(c, e, W, H) {
      c.fillStyle = "#ffd9a0";
      for (let i = 0; i < 4; i++) {
        const x = e.x + i * W * 0.17 + sin(e.t * 0.2 + i) * 20, wid = (50 + hf(i, 3) * 70) * (W / 1280), lean = H * 0.55;
        for (let k = 0; k < 3; k++) { // three widths stacked: soft edges without a gradient
          const w = wid * (1 - k * 0.28);
          c.globalAlpha *= 0.55;
          c.beginPath(); c.moveTo(x, -10); c.lineTo(x + w, -10); c.lineTo(x + w - lean, H); c.lineTo(x - lean, H); c.closePath(); c.fill();
        }
        c.globalAlpha = e.alpha;
      }
    },
  },
  // --- Night ---------------------------------------------------------------------------------------------------------
  fireflies: {
    init(e, W, H) { e.cx = (Math.random() < 0.5 ? rnd(0.1, 0.32) : rnd(0.68, 0.9)) * W; e.pf = 0.9; e.n = 14; e.x0 = 0; e.y0 = 0; e.vx = 0; e.vy = 0; },
    draw(c, e, W, H) {
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < e.n; i++) {
        const y = H * (0.5 + hf(i, 1) * 0.6) - e.t * (7 + hf(i, 2) * 12) + e.oy, x = e.cx + (hf(i) - 0.5) * W * 0.26 + sin(e.t * 0.8 + i * 1.9) * 22 + e.ox;
        const blink = max(0, sin(e.t * (1.1 + hf(i, 4)) + i * 2.4)) ** 2;
        if (y < -20 || blink < 0.03) continue;
        glow(c, x, y, 2.2 * e.sc, "220,255,120", 0.35 + blink * 0.65);
      }
      c.globalCompositeOperation = "source-over";
    },
  },
  shootingStar: {
    init(e, W, H) { e.x0 = rnd(0.2, 0.75) * W; e.y0 = rnd(0.04, 0.28) * H; e.vx = e.dir * W * 0.5 / e.dur; e.vy = H * 0.22 / e.dur; e.pf = 0.05; },
    draw(c, e) {
      const k = e.t / e.dur, a = sin(k * PI), dx = e.vx * 0.05, dy = e.vy * 0.05;
      c.lineCap = "round"; c.strokeStyle = "#fff4d0";
      for (let j = 0; j < 7; j++) {
        c.globalAlpha = e.al * a * (1 - j / 7) * 0.9; c.lineWidth = 2.4 - j * 0.28;
        c.beginPath(); c.moveTo(e.x - dx * j, e.y - dy * j); c.lineTo(e.x - dx * (j + 1), e.y - dy * (j + 1)); c.stroke();
      }
    },
  },
  owl: {
    init(e, W, H) { cross(e, W, rnd(0.1, 0.26) * H, 120, rnd(-4, 4)); },
    draw(c, e) {
      const s = 20 * e.sc, x = e.x, y = e.y + sin(e.t * 1.4) * 5, w = sin(e.t * 2.2) * 0.2;
      c.fillStyle = e.tone;
      for (const side of [-1, 1]) { // broad wings, slow beats
        c.beginPath(); c.moveTo(x, y - s * 0.1);
        c.quadraticCurveTo(x + side * s * 1.1, y - s * (0.55 + w), x + side * s * 2, y + s * (0.15 - w * 1.4));
        c.quadraticCurveTo(x + side * s * 1.3, y + s * 0.3, x + side * s * 0.3, y + s * 0.5); c.closePath(); c.fill();
      }
      c.beginPath(); c.ellipse(x, y + s * 0.2, s * 0.38, s * 0.62, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(x, y - s * 0.5, s * 0.34, 0, TAU); c.fill();
      c.fillStyle = "#f6dfa0";
      c.beginPath(); c.arc(x - s * 0.13, y - s * 0.52, s * 0.07, 0, TAU); c.arc(x + s * 0.13, y - s * 0.52, s * 0.07, 0, TAU); c.fill();
    },
  },
  // --- Weather and places --------------------------------------------------------------------------------------------
  fogWisps: {
    init(e, W, H) { e.x0 = e.dir > 0 ? -W * 0.3 : W * 1.3; e.vx = e.dir * W * 1.6 / e.dur; e.y0 = rnd(0.25, 0.7) * H; e.vy = 0; e.pf = 0.5; e.fade = 0.25; },
    draw(c, e, W, H) {
      c.fillStyle = "#dfe6e8";
      for (let i = 0; i < 4; i++) {
        const x = e.x - e.dir * i * W * 0.2, y = e.y + (hf(i, 5) - 0.5) * H * 0.4 + sin(e.t * 0.3 + i) * 10;
        for (let k = 0; k < 3; k++) {
          c.globalAlpha = e.alpha * 0.09;
          c.beginPath(); c.ellipse(x, y, (260 - k * 60) * (W / 1280), (46 - k * 10) * (W / 1280), 0, 0, TAU); c.fill();
        }
      }
    },
  },
  windLeaves: {
    init(e, W, H) { e.dir = e.wind; cross(e, W, rnd(0.2, 0.6) * H, 60, rnd(-20, 30)); e.vx *= 2.2; e.cr = e.dur / 2.2; e.dur = e.cr + 3; e.n = 8; },
    draw(c, e, W) {
      for (let i = 0; i < e.n; i++) {
        const lag = i * 0.35, tt = e.t - lag;
        if (tt < 0 || tt > e.cr) continue;
        const x = e.x0 + e.vx * tt + e.ox, y = e.y0 + e.vy * tt * (0.6 + hf(i)) + sin(tt * 3 + i) * 34 + (hf(i, 1) - 0.5) * 140 + e.oy;
        leaf(c, x, y, (9 + hf(i, 2) * 6) * e.sc, tt * (3 + i) * e.dir, LEAF_COLORS[i % 4]);
      }
    },
  },
  gulls: {
    init(e, W, H) {
      if (e.wind) e.dir = e.wind; // in a storm they ride the wind
      cross(e, W, rnd(0.12, 0.4) * H, 90, rnd(-5, 5)); e.n = 3 + ((Math.random() * 2) | 0);
      if (e.wind) { e.vx *= 1.8; }
    },
    draw(c, e) {
      c.lineCap = "round";
      for (let i = 0; i < e.n; i++) {
        const x = e.x - e.dir * i * 44 + sin(e.t + i) * 8, y = e.y + sin(e.t * 0.9 + i * 2) * 20 + i * 14, s = 12 * e.sc, w = sin(e.t * 3 + i * 1.3) * 0.55;
        c.strokeStyle = "rgba(60,60,70,.7)"; c.lineWidth = 4; bird(c, x, y, s, w);
        c.strokeStyle = "#f1eee6"; c.lineWidth = 2.6; bird(c, x, y, s, w);
      }
    },
  },
  sailboat: {
    init(e, W, H) { cross(e, W, rnd(0.05, 0.16) * H, 60); },
    draw(c, e) {
      const s = 20 * e.sc, x = e.x, y = e.y + sin(e.t * 0.9) * 1.5;
      c.save(); c.translate(x, y); c.rotate(sin(e.t * 0.7) * 0.04); c.scale(e.dir, 1);
      c.fillStyle = "#6e4a35"; c.beginPath(); c.moveTo(-s * 1.4, 0); c.lineTo(s * 1.6, 0); c.lineTo(s * 1.1, s * 0.6); c.lineTo(-s * 1.0, s * 0.6); c.closePath(); c.fill();
      c.fillStyle = "#f2e6c9"; c.beginPath(); c.moveTo(0, -s * 2.4); c.lineTo(0, -s * 0.1); c.lineTo(s * 1.2, -s * 0.1); c.closePath(); c.fill();
      c.fillStyle = "#e2b98a"; c.beginPath(); c.moveTo(-s * 0.2, -s * 1.7); c.lineTo(-s * 0.2, -s * 0.1); c.lineTo(-s * 1.1, -s * 0.1); c.closePath(); c.fill();
      c.restore();
    },
  },
  fallingLeaves: {
    init(e, W, H) { e.x0 = rnd(0.1, 0.9) * W; e.vx = e.dir * 14; e.y0 = 0; e.vy = 0; e.n = 14; e.pf = 0.6; e.fade = 0.15; },
    draw(c, e, W, H) {
      for (let i = 0; i < e.n; i++) {
        const fall = 38 + hf(i, 3) * 40, y = ((e.t * fall + hf(i, 1) * (H + 80) + e.oy) % (H + 80)) - 40;
        const x = ((e.x0 + (hf(i) - 0.5) * W * 0.9 + e.t * e.vx * (0.5 + hf(i, 5)) + sin(e.t * 1.1 + i * 2) * 34 + e.ox) % W + W) % W;
        const petal = i % 5 === 4;
        leaf(c, x, y, (petal ? 6 : 10) * e.sc, sin(e.t * 1.6 + i) * 1.1 + i, petal ? "#f6c4cc" : LEAF_COLORS[i % 4]);
      }
    },
  },
  eagle: {
    init(e, W, H) { cross(e, W, rnd(0.1, 0.34) * H, 120, rnd(-3, 3)); e.sc = 1; },
    draw(c, e) {
      const s = 30, x = e.x, y = e.y + sin(e.t * 0.5) * 7, w = 0.1 + sin(e.t * 0.7) * 0.07;
      c.fillStyle = e.tone;
      for (const side of [-1, 1]) {
        c.beginPath(); c.moveTo(x, y - 2);
        c.quadraticCurveTo(x + side * s * 0.6, y - s * (0.34 + w), x + side * s * 1.6, y - s * (0.05 - w * 0.5));
        for (let k = 0; k < 4; k++) c.lineTo(x + side * (s * 1.55 - k * s * 0.22), y + s * (0.22 + (k & 1 ? -0.02 : 0.1))); // spread finger feathers
        c.lineTo(x + side * s * 0.2, y + s * 0.3); c.closePath(); c.fill();
      }
      c.beginPath(); c.ellipse(x, y + 2, s * 0.18, s * 0.3, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - s * 0.14, y + s * 0.3); c.lineTo(x + s * 0.14, y + s * 0.3); c.lineTo(x, y + s * 0.62); c.fill();
    },
  },
  ducks: {
    init(e, W, H) { cross(e, W, rnd(0.5, 0.78) * H, 70, rnd(-3, 3)); e.n = 4 + ((Math.random() * 2) | 0); },
    draw(c, e) { vee(c, e, e.n, 13 * e.sc, 28 * e.sc, 6.5, 0.7, true); },
  },
  // --- Rare surprises ------------------------------------------------------------------------------------------------
  scatterFlock: {
    init(e, W, H) { cross(e, W, rnd(0.45, 0.75) * H, 60, 0); e.vx *= 1.6; e.ts = (W * 0.5 + rnd(-0.15, 0.15) * W - e.x0) / e.vx; e.n = 10; e.dur = max(e.dur * 0.7, e.ts + 4.5); },
    draw(c, e) {
      c.strokeStyle = e.tone; c.lineCap = "round"; c.lineWidth = 2;
      const after = max(0, e.t - e.ts);
      for (let i = 0; i < e.n; i++) {
        const cx = e.x0 + e.vx * min(e.t, e.ts) + e.ox, a = -PI * (0.1 + hf(i) * 0.8) - (hf(i, 1) < 0.5 ? 0 : 0.15), sp = 120 + hf(i, 2) * 160;
        const x = cx + (hf(i, 3) - 0.5) * 70 + cos(a) * sp * after * (hf(i, 4) < 0.5 ? 1 : -1) * 0.8;
        const y = e.y0 + e.oy + (hf(i, 5) - 0.5) * 36 + sin(a) * sp * after - after * after * 14;
        bird(c, x, y, (6 + hf(i, 6) * 2) * e.sc, sin(e.t * (after ? 20 : 9) + i * 2) * 0.7);
      }
    },
  },
  lantern: {
    init(e, W, H) { e.x0 = (Math.random() < 0.5 ? rnd(0.12, 0.32) : rnd(0.68, 0.88)) * W; e.vx = rnd(-5, 5); e.y0 = H * 1.05; e.vy = -(H * 1.2) / e.dur; e.n = 1 + ((Math.random() * 3) | 0); e.pf = 0.6; },
    draw(c, e, W, H) {
      for (let i = 0; i < e.n; i++) {
        const tt = e.t - i * 2.2; if (tt < 0) continue;
        const x = e.x0 + i * 46 + e.vx * tt + sin(tt * 0.8 + i) * 12 + e.ox, y = e.y0 + e.vy * tt * (1 - i * 0.07) + e.oy, s = 11 * e.sc;
        c.globalCompositeOperation = "lighter"; glow(c, x, y, s * 1.4, "255,170,70", 0.45); c.globalCompositeOperation = "source-over";
        c.fillStyle = "#f2a64a"; c.beginPath(); c.roundRect(x - s * 0.7, y - s, s * 1.4, s * 1.8, s * 0.4); c.fill();
        c.fillStyle = "#ffe29a"; c.beginPath(); c.roundRect(x - s * 0.4, y - s * 0.7, s * 0.8, s * 1.3, s * 0.3); c.fill();
        c.fillStyle = "#8a4b2c"; c.fillRect(x - s * 0.7, y - s, s * 1.4, 2); c.fillRect(x - s * 0.7, y + s * 0.8 - 2, s * 1.4, 2);
      }
    },
  },
  kite: {
    init(e, W, H) { cross(e, W, rnd(0.18, 0.4) * H, 80, rnd(-3, 3)); },
    draw(c, e, W, H) {
      const s = 22 * e.sc, x = e.x, y = e.y + sin(e.t * 0.9) * 9, tilt = sin(e.t * 1.1) * 0.25;
      c.strokeStyle = "rgba(80,60,40,.55)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + s * 1.5);
      c.quadraticCurveTo(x - e.dir * 40, y + (H - y) * 0.55, x - e.dir * 120, H + 20); c.stroke();
      c.save(); c.translate(x, y); c.rotate(tilt);
      c.fillStyle = "#d2552f"; c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s * 0.85, 0); c.lineTo(0, s * 1.5); c.lineTo(-s * 0.85, 0); c.closePath(); c.fill();
      c.fillStyle = "#f2d49b"; c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s * 0.85, 0); c.lineTo(0, 0); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, s * 0.02); c.lineTo(-s * 0.85, 0); c.lineTo(0, s * 1.5); c.closePath(); c.fill();
      c.strokeStyle = "#8a4b2c"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, s * 1.5);
      for (let k = 1; k <= 5; k++) c.lineTo(sin(e.t * 3 - k * 1.2) * s * 0.5, s * 1.5 + k * s * 0.55);
      c.stroke();
      c.fillStyle = "#e2ad3c"; for (let k = 2; k <= 5; k += 1.5) { c.beginPath(); c.arc(sin(e.t * 3 - k * 1.2) * s * 0.5, s * 1.5 + k * s * 0.55, 2.4, 0, TAU); c.fill(); }
      c.restore();
    },
  },
  flyingFish: {
    init(e, W, H) { cross(e, W, rnd(0.55, 0.8) * H, 50, 0); e.fade = 0.03; },
    draw(c, e) {
      const p = e.t / e.dur, hop = abs(sin(p * PI * 2.5)), x = e.x, y = e.y - hop * 70 * e.sc, s = 13 * e.sc, ang = cos(p * PI * 2.5) * 0.5 * e.dir;
      c.save(); c.translate(x, y); c.rotate(ang); c.scale(e.dir, 1);
      c.fillStyle = "rgba(200,230,240,.5)"; // fins held out like wings
      c.beginPath(); c.moveTo(-s * 0.1, -s * 0.15); c.quadraticCurveTo(-s * 0.4, -s * 1.1, s * 0.5, -s * 0.7); c.lineTo(s * 0.4, -s * 0.1); c.fill();
      c.fillStyle = "#5f8fa8"; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.5, s, 0); c.quadraticCurveTo(0, s * 0.35, -s, 0); c.fill();
      c.fillStyle = "#dbe8e8"; c.beginPath(); c.moveTo(-s * 0.9, 0.5); c.quadraticCurveTo(0, s * 0.35, s * 0.9, 0.5); c.quadraticCurveTo(0, s * 0.1, -s * 0.9, 0.5); c.fill();
      c.fillStyle = "#4a7690"; c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 1.6, -s * 0.5); c.lineTo(-s * 1.5, s * 0.5); c.fill();
      c.restore();
      c.fillStyle = "rgba(235,248,255,.75)"; // drops trailing off the fish
      for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(x - e.dir * (i * 14 * e.sc), y + i * 6 * e.sc + hop * 12, 2.2 - i * 0.4, 0, TAU); c.fill(); }
    },
  },
};
