// The Island Bridge and Tern Isle as reusable model builders (state-free: the caller picks the stage, js/render/projects.js).
//   buildIslandBridge(k, M, deck, stage) the arched timber bridge in world coordinates, stage by stage:
//     0 survey: stakes, a rope line and buoys on the open water, a timber pile on the beach
//     1 piers: stone piers and timber bents stand in the surf, nothing on top yet
//     2 deck being laid: stringers everywhere, planks, rails and lamps on the shore half, a hoist at the working end
//     3 finished: planked arch, rope rails, lantern posts, an entrance gate with its signboard
//   buildTernIsle(k, M, isle) the standing scenery of the islet: palms, a pine, boulders, driftwood, a fisher's hut, a stone cairn.
// Everything is low-poly, flat shaded and made of shared palette materials (M), like the village buildings. The deck follows
// archHeightAt() (js/game/projects.js), the same curve the walkable ramps use. Planks, posts and rails are small parts that
// bakeMeshes() merges per material, so the whole bridge costs a handful of draw calls.
import { G } from "../kit.js";
import { tree, rock, driftwood, beachGrass } from "../models.js";
import { archHeightAt } from "../../game/projects.js";
import { heightAt } from "../../game/terrain.js";

const { PI, sin, cos, atan2, hypot, max, min, round, ceil } = Math;
const SEA = -0.5; // the sea surface the piers stand in
const hash = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const q2 = v => round(v * 100) / 100; // quantised sizes keep the geometry cache small

/** A thin square rod from a to b ([across, y, along] in the bridge frame), tilted along the slope (yaw about y, then pitch about x). */
function rod(k, mat, a, b, t) {
  const dy = b[1] - a[1], dz = b[2] - a[2], dx = b[0] - a[0], L = hypot(dy, dz, dx), pitch = atan2(dy, hypot(dz, dx)), yaw = atan2(dx, dz);
  k.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, yaw);
  k.part(G.box(t, t, q2(L)), mat, [0, 0, 0], [-pitch, 0, 0]);
  k.pop();
}

/** A hanging lantern: hook, lit glass, a pyramid cap and a base plate. `lampGlass` glows at dusk and night like the village lamps. */
function lantern(k, M, x, y, z, s = 1) {
  k.push(x, y, z, 0, s);
  k.part(G.torus(0.045, 0.012, 4, 8), M.metal, [0, 0.27, 0], [PI / 2, 0, 0]);
  k.part(G.cone(0.17, 0.13, 4), M.woodDark, [0, 0.22, 0], [0, PI / 4, 0]);
  k.part(G.box(0.2, 0.26, 0.2), M.lampGlass, [0, 0.04, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.part(G.box(0.025, 0.28, 0.025), M.woodDark, [sx * 0.1, 0.04, sz * 0.1]);
  k.part(G.box(0.24, 0.04, 0.24), M.woodDark, [0, -0.11, 0]);
  k.pop();
}

/** A post with a cap and a pointed finial. Base at y0, top at y1. */
function post(k, M, o, s, y0, y1, r = 0.065, tone = 0) {
  const h = y1 - y0;
  k.part(G.cyl(r, r * 1.2, q2(h), 6), tone ? M.woodDark : M.wood, [o, y0 + h / 2, s]);
  k.part(G.box(q2(r * 2.6), 0.06, q2(r * 2.6)), M.woodLight, [o, y1 + 0.02, s]);
  k.part(G.cone(q2(r * 1.2), 0.1, 4), M.woodDark, [o, y1 + 0.1, s], [0, PI / 4, 0]);
}

/** A stack of planks lying on the ground, a coil of rope and a barrel: the builders' supplies. */
function supplies(k, M, x, y, z, yaw, count = 5) {
  k.push(x, y, z, yaw);
  for (let i = 0; i < count; i++) k.part(G.box(1.5, 0.09, 0.3), [M.plank, M.woodLight, M.plankDark][i % 3], [(i % 2) * 0.04, 0.06 + i * 0.1, ((i * 7) % 3 - 1) * 0.025], [0, (i % 3 - 1) * 0.03, 0]);
  for (const sx of [-0.55, 0.55]) k.part(G.box(0.12, 0.1, 0.46), M.woodDark, [sx, 0.02, 0]); // bearers
  k.part(G.torus(0.2, 0.065, 5, 10), M.rope, [1.25, 0.1, 0.2], [PI / 2, 0, 0.2]);
  k.part(G.torus(0.12, 0.05, 5, 8), M.rope, [1.25, 0.2, 0.2], [PI / 2, 0, 0.2]);
  k.part(G.cyl(0.27, 0.3, 0.6, 8), M.wood, [-1.2, 0.3, 0.35]);
  for (const hy of [0.12, 0.45]) k.part(G.torus(0.285, 0.016, 4, 10), M.metal, [-1.2, hy, 0.35], [PI / 2, 0, 0]);
  k.part(G.cyl(0.25, 0.25, 0.04, 8), M.woodDark, [-1.2, 0.61, 0.35]);
  k.pop();
}

/** A sawhorse with a striped barrier board and a cone: closes off the unfinished end of the deck. */
function sawhorse(k, M, o, y, s, wide = 1.1) {
  k.push(o, y, s, 0);
  for (const sx of [-1, 1]) {
    k.part(G.box(0.08, 0.95, 0.08), M.wood, [sx * (wide / 2 - 0.1), 0.45, 0.14], [0.28, 0, 0]);
    k.part(G.box(0.08, 0.95, 0.08), M.wood, [sx * (wide / 2 - 0.1), 0.45, -0.14], [-0.28, 0, 0]);
  }
  k.part(G.box(wide + 0.1, 0.12, 0.08), M.wood, [0, 0.88, 0]);
  k.part(G.box(wide, 0.22, 0.05), M.barrier, [0, 0.62, 0]);
  k.pop();
}

// ---------------------------------------------------------------------------------------------------------
// The bridge
// ---------------------------------------------------------------------------------------------------------
export function buildIslandBridge(k, M, deck, stage, { gate = true } = {}) { // gate: false for the lighthouse causeway (no entrance gate, a plain post at the start)
  const [x0, z0] = deck.from, [x1, z1] = deck.to, len = hypot(x1 - x0, z1 - z0), ry = atan2(x1 - x0, z1 - z0);
  const N = deck.spans, span = len / N, W = deck.w, hw = W / 2;
  const deckY = s => archHeightAt(deck, s);
  const groundAt = s => heightAt(x0 + sin(ry) * s, z0 + cos(ry) * s);
  const TONES = [M.plank, M.woodLight, M.plankDark, M.plank, M.wood];
  const entrance = gate, done = stage >= 3, laid = done ? N : stage === 2 ? N / 2 : 0; // spans with planks

  k.push(x0, 0, z0, ry); // local frame: x across the bridge, z along it (from the beach), y world

  // --- Piers: stone in the middle of the sea, timber bents elsewhere -------------------------------------------------
  const stonePier = (s, y, g) => {
    const base = g - 0.2, top = y - 0.36, courses = max(3, ceil((top - base) / 0.46)), h = (top - base) / courses;
    for (let c = 0; c < courses; c++) {
      const f0 = c / courses, f1 = (c + 1) / courses;
      k.part(G.cyl(q2(0.78 - 0.26 * f1), q2(0.78 - 0.26 * f0), q2(h + 0.005), 6), [M.stone, M.stoneDark, M.stoneLight, M.stone][c % 4], [0, base + h * (c + 0.5), s], [0, c * 0.55 + s, 0], [1.45, 1, 0.82]);
    }
    k.part(G.cyl(0.84, 0.82, 0.12, 6), M.moss, [0, SEA + 0.02, s], [0, s, 0], [1.46, 1, 0.84]); // the green waterline band
    k.part(G.box(2.15, 0.17, 0.98), M.stoneLight, [0, top + 0.085, s]); // capstone
    k.part(G.box(2.3, 0.06, 1.08), M.stoneDark, [0, top + 0.02, s]);
    k.part(G.dodeca(0.2), M.moss, [-0.62, top + 0.2, s + 0.1], [0.2, 0.5, 0.1], [1.6, 0.35, 1.1]);
    k.part(G.box(W + 0.34, 0.2, 0.32), M.woodDark, [0, top + 0.27, s]); // the bolster the stringers rest on
  };
  const timberBent = (s, y, g, i) => {
    const base = g - 0.2, top = y - 0.3, h = top - base;
    for (const sx of [-1, 1]) {
      k.part(G.cyl(0.13, 0.2, q2(h), 7), (i + (sx > 0)) % 2 ? M.woodDark : M.wood, [sx * (hw - 0.22), base + h / 2, s], [0, 0, sx * 0.025]);
      k.part(G.torus(0.185, 0.03, 4, 9), M.rope, [sx * (hw - 0.22), SEA + 0.3, s], [PI / 2, 0, 0]); // a lashing at the tide line
      k.part(G.cone(0.15, 0.1, 7), M.woodLight, [sx * (hw - 0.22), top + 0.04, s]);
    }
    k.part(G.box(W + 0.3, 0.2, 0.3), M.wood, [0, top + 0.1, s]);
    const lo = SEA + 0.55, span2 = top - lo, a = atan2(span2, W - 0.64);
    for (const sg of [-1, 1]) k.part(G.box(q2(hypot(W - 0.64, span2)), 0.08, 0.1), M.woodLight, [0, (lo + top) / 2 - 0.02, s + 0.18], [0, 0, sg * a]); // an X of braces
  };
  for (let i = 0; stage >= 1 && i <= N; i++) {
    const s = i * span, y = deckY(s), g = groundAt(s);
    if (g > y - 0.6) { // on dry ground: a footing of two stone blocks and a sill instead of a pier
      for (const sx of [-1, 1]) {
        k.part(G.box(0.9, q2(max(0.3, y - g - 0.22)), 1.1), M.stoneDark, [sx * (hw + 0.25), g + max(0.3, y - g - 0.22) / 2 - 0.05, s]);
        k.part(G.box(1.05, 0.1, 1.25), M.stoneLight, [sx * (hw + 0.25), y - 0.17, s]);
      }
      k.part(G.box(W + 0.5, 0.2, 0.34), M.woodDark, [0, y - 0.38, s]);
      continue;
    }
    if (i % 2 === 0) stonePier(s, y, g); else timberBent(s, y, g, i);
  }

  // --- Deck, spans in order ---------------------------------------------------------------------------------
  for (let i = 0; i < N; i++) {
    const sa = i * span, sb = sa + span, ya = deckY(sa), yb = deckY(sb), th = atan2(yb - ya, span), cl = hypot(span, yb - ya), mid = [0, (ya + yb) / 2, (sa + sb) / 2];
    if (stage < 2) break;
    // Stringers (two long beams) with a lighter cut end, and a fascia board along each outer edge.
    for (const sx of [-1, 1]) {
      k.part(G.box(0.16, 0.22, q2(cl + 0.12)), M.woodDark, [sx * 0.66, mid[1] - 0.2, mid[2]], [-th, 0, 0]);
      k.part(G.box(0.05, 0.26, q2(cl)), i % 2 ? M.plankDark : M.wood, [sx * (hw + 0.015), mid[1] - 0.18, mid[2]], [-th, 0, 0]);
    }
    if (i >= laid) { // bare joists across the beams where the planks are not laid yet
      for (let j = 0; j < 5; j++) { const d = (j + 0.5) * cl / 5; k.part(G.box(W - 0.1, 0.1, 0.13), M.woodDark, [0, ya + d * sin(th) - 0.09, sa + d * cos(th)], [-th, 0, 0]); }
      continue;
    }
    // Planks: slightly different widths and tones, a hair of yaw and height, gaps between them like hand-laid boards.
    const count = round(cl / 0.36), pitch = cl / count;
    for (let j = 0; j < count; j++) {
      const d = (j + 0.5) * pitch, n = i * 40 + j, h1 = hash(n), width = [W - 0.06, W - 0.02, W - 0.12][j % 3];
      k.part(G.box(width, 0.09, q2(pitch - 0.05)), TONES[Math.floor(h1 * 5)], [(hash(n + 9) - 0.5) * 0.05, ya + d * sin(th) - 0.05 + (h1 > 0.85 ? 0.012 : 0), sa + d * cos(th)], [-th, (hash(n + 3) - 0.5) * 0.025, 0]);
    }
  }

  // --- Rails and lamps (finished spans only) ---------------------------------------------------------------------------
  const railTo = done ? len : laid * span;
  if (stage >= 2 && railTo > 0) {
    const step = span / 3, off = hw - 0.08;
    for (const sx of [-1, 1]) {
      let prev = null;
      for (let j = 0; j * step <= railTo + 1e-6; j++) {
        const s = j * step, y = deckY(s), node = j % 3 === 0, lamp = node && (j / 3) % 2 === 0 && j > 0, gate = j === 0 && done && entrance;
        if (!gate) post(k, M, sx * off, s, y - 0.08, y + (lamp ? 2.0 : 1.0), lamp ? 0.085 : 0.06, node);
        if (lamp) {
          rod(k, M.woodDark, [sx * off, y + 1.85, s], [sx * (off - 0.34), y + 1.85, s], 0.05); // an arm over the deck
          lantern(k, M, sx * (off - 0.34), y + 1.58, s);
        }
        const top = [sx * off, y + 0.98, s], low = [sx * off, y + 0.52, s];
        if (prev) {
          rod(k, M.woodLight, prev.top, top, 0.075); // hand rail
          const m1 = [(prev.low[0] + low[0]) / 2, (prev.low[1] + low[1]) / 2 - 0.07, (prev.low[2] + low[2]) / 2];
          rod(k, M.rope, prev.low, m1, 0.035); // a rope with a little sag
          rod(k, M.rope, m1, low, 0.035);
          rod(k, M.woodDark, [prev.top[0], prev.top[1] - 0.2, prev.top[2]], [top[0], top[1] - 0.2, top[2]], 0.045); // a thin mid rail
        }
        prev = { top, low };
      }
    }
  }

  // --- The entrance gate on the beach: two posts, a beam with braces, a signboard on ropes and a lantern each side ------
  if (done && entrance) {
    const y = deckY(0), gz = 0.35;
    for (const sx of [-1, 1]) {
      k.part(G.box(0.3, 2.6, 0.3), M.woodDark, [sx * (hw + 0.1), y + 1.2, gz]);
      k.part(G.box(0.4, 0.16, 0.4), M.stoneDark, [sx * (hw + 0.1), y - 0.02, gz]);
      k.part(G.box(0.38, 0.06, 0.38), M.woodLight, [sx * (hw + 0.1), y + 2.54, gz]);
      k.part(G.box(0.1, 0.8, 0.12), M.wood, [sx * (hw - 0.22), y + 2.1, gz], [0, 0, -sx * 0.78]);
      lantern(k, M, sx * (hw - 0.55), y + 1.9, gz + 0.02);
      rod(k, M.woodDark, [sx * (hw + 0.1), y + 2.05, gz], [sx * (hw - 0.45), y + 2.05, gz], 0.05);
    }
    k.part(G.box(W + 1.1, 0.22, 0.26), M.wood, [0, y + 2.35, gz]);
    k.part(G.box(W + 1.35, 0.1, 0.34), M.woodLight, [0, y + 2.5, gz]);
    k.part(G.box(1.5, 0.4, 0.06), M.plankDark, [0, y + 1.9, gz + 0.04]); // the signboard
    for (let c = 0; c < 4; c++) k.part(G.box(0.22, 0.06, 0.02), M.woodLight, [-0.5 + c * 0.33, y + 1.9 + (c % 2) * 0.04, gz + 0.08]); // carved marks
    for (const sx of [-1, 1]) rod(k, M.rope, [sx * 0.6, y + 2.24, gz + 0.02], [sx * 0.6, y + 2.1, gz + 0.04], 0.025);
  }

  // --- Work in progress ------------------------------------------------------------------------------------------
  if (stage === 2) {
    const sEnd = laid * span, y = deckY(sEnd);
    sawhorse(k, M, -0.55, y, sEnd + 0.3);
    sawhorse(k, M, 0.55, y, sEnd + 0.3);
    k.part(G.cone(0.13, 0.36, 8), M.cone, [0.0, y + 0.18, sEnd + 0.6]);
    // An A-frame hoist over the bare spans with a bundle of planks on its rope.
    const hs = sEnd + span * 1.1, hy = deckY(hs);
    for (const sx of [-1, 1]) { k.part(G.cyl(0.05, 0.07, 2.7, 5), M.wood, [sx * 0.7, hy + 1.2, hs - 0.3], [0.2, 0, -sx * 0.3]); k.part(G.cyl(0.05, 0.07, 2.7, 5), M.wood, [sx * 0.7, hy + 1.2, hs + 0.3], [-0.2, 0, -sx * 0.3]); }
    k.part(G.cyl(0.05, 0.05, W + 0.4, 5), M.woodDark, [0, hy + 2.3, hs], [0, 0, PI / 2]);
    k.part(G.cyl(0.015, 0.015, 1.2, 4), M.rope, [0, hy + 1.7, hs]);
    for (let c = 0; c < 3; c++) k.part(G.box(1.3, 0.07, 0.26), TONES[c], [0, hy + 1.05 + c * 0.08, hs]);
  }
  if (stage <= 2) supplies(k, M, -2.6, max(groundAt(-2.6), 0.3), -1.8, 0.35, stage === 2 ? 3 : 6);

  // --- Surveyor's stakes, a rope line and buoys on the open water (stage 0, and the line stays until the piers are up) ----
  if (stage === 0) {
    for (let i = 0; i <= N; i++) {
      const s = i * span, g = groundAt(s);
      for (const sx of [-1, 1]) {
        const o = sx * (hw + 0.5), top = max(g, SEA) + 1.9;
        k.part(G.cyl(0.05, 0.07, q2(top - g + 0.3), 5), M.wood, [o, g + (top - g) / 2 - 0.15, s], [0, 0, sx * 0.04]);
        k.part(G.box(0.1, 0.22, 0.1), M.red, [o, top - 0.2, s]);
        k.part(G.box(0.105, 0.2, 0.105), M.white, [o, top + 0.02, s]);
        k.part(G.box(0.11, 0.2, 0.11), M.red, [o, top + 0.22, s]);
      }
      if (i) for (const sx of [-1, 1]) {
        const o = sx * (hw + 0.5), pa = (i - 1) * span, ya = max(groundAt(pa), SEA) + 1.45, yb = max(g, SEA) + 1.45, m = [o, (ya + yb) / 2 - 0.12, (pa + s) / 2];
        rod(k, M.rope, [o, ya, pa], m, 0.03);
        rod(k, M.rope, m, [o, yb, s], 0.03);
        if (i > 1 && i < N) { // a buoy floating at the middle of the line, tied with a short cord
          k.part(G.sphere(0.2, 8, 6), (i + sx) % 2 ? M.orange : M.white, [o, SEA + 0.04, m[2]], [0, 0, 0], [1, 0.85, 1]);
          k.part(G.torus(0.2, 0.035, 4, 10), M.red, [o, SEA + 0.06, m[2]], [PI / 2, 0, 0]);
          rod(k, M.rope, [o, SEA + 0.2, m[2]], [o, m[1], m[2]], 0.02);
        }
      }
    }
  }
  k.pop();
}

// ---------------------------------------------------------------------------------------------------------
// Tern Isle
// ---------------------------------------------------------------------------------------------------------
/** A leaning coconut palm: a curved ringed trunk and a crown of drooping, three-part fronds. */
function palm(k, M, s, seed) {
  k.push(0, 0, 0, seed, s);
  let x = 0, y = 0;
  const lean = 0.1 + hash(seed) * 0.06;
  for (let j = 0; j < 6; j++) {
    const a = lean + j * 0.055, h = 0.62, dx = sin(a) * h, dy = cos(a) * h;
    k.part(G.cyl(q2(0.13 - j * 0.012), q2(0.15 - j * 0.012), h + 0.02, 6), j % 2 ? M.wood : M.trunk, [x + dx / 2, y + dy / 2, 0], [0, 0, -a]);
    k.part(G.torus(q2(0.135 - j * 0.012), 0.02, 4, 7), M.woodDark, [x + dx, y + dy, 0], [PI / 2 - a, 0, 0]);
    x += dx; y += dy;
  }
  k.part(G.ico(0.2, 0), M.woodDark, [x, y + 0.04, 0], [0.3, 0.2, 0], [1, 0.8, 1]);
  for (let c = 0; c < 3; c++) k.part(G.sphere(0.1, 6, 5), M.woodDark, [x + cos(c * 2.1) * 0.17, y - 0.08, sin(c * 2.1) * 0.17]);
  for (let f = 0; f < 9; f++) {
    const yaw = f * (PI * 2 / 9) + hash(seed + f) * 0.4;
    k.push(x, y + 0.08, 0, yaw);
    let fy = 0, fz = 0.05;
    [[0.46, 0.7, 0.55], [0.38, 0.62, 0.05], [0.28, 0.56, -0.5], [0.15, 0.4, -0.95]].forEach(([w, l, p], seg) => {
      const pitch = p - (f % 3) * 0.12;
      k.part(G.box(w, 0.03, l), M.leaf[(f + seg) % 3], [0, fy + sin(pitch) * l / 2, fz + cos(pitch) * l / 2], [-pitch, 0, (seg % 2 ? 0.08 : -0.08)]);
      fy += sin(pitch) * l; fz += cos(pitch) * l;
    });
    k.pop();
  }
  k.pop();
}

/** A stack of beach stones with a short post and a faded pennant on top. */
function cairn(k, M, yaw) {
  k.push(0, 0, 0, yaw);
  const tones = [M.stoneDark, M.stone, M.stoneLight, M.stone, M.stoneDark, M.stoneLight];
  let y = 0.1;
  [0.7, 0.56, 0.46, 0.36, 0.27, 0.19].forEach((r, i) => {
    k.part(G.dodeca(r), tones[i], [sin(i * 2.1) * 0.05, y + r * 0.3, cos(i * 2.1) * 0.05], [0.1 * i, i * 1.1, 0.12], [1.12, 0.58, 1]);
    y += r * 0.55;
  });
  k.part(G.dodeca(0.4), M.moss, [0.12, 0.28, 0.4], [0.2, 0.3, 0], [1.3, 0.3, 1]); // moss on the sunny side
  k.part(G.cyl(0.03, 0.04, 1.5, 5), M.driftwood, [0.02, y + 0.65, 0], [0, 0, 0.05]);
  k.part(G.box(0.46, 0.22, 0.02), M.red, [0.27, y + 1.2, 0], [0, 0, -0.06]);
  k.part(G.cone(0.1, 0.12, 4), M.red, [0.52, y + 1.19, 0], [0, 0, -PI / 2]);
  k.pop();
}

/** A fisher's hut: stone footing, vertical boards in mixed tones, a red pitched roof, a blue door and shutters, crab pots and a barrel. */
const HUT_SCALE = 1.45;
function hut(k, M, yaw) {
  k.push(0, 0, 0, yaw);
  const W = 2.5, D = 2.0, H = 1.55;
  k.part(G.box(W + 0.3, 0.22, D + 0.3), M.stoneDark, [0, 0.07, 0]);
  const boards = (n, w, f) => { for (let i = 0; i < n; i++) f(i, -w / 2 + (i + 0.5) * (w / n), w / n); };
  boards(10, W, (i, x, bw) => k.part(G.box(q2(bw - 0.012), H, 0.06), [M.plank, M.woodLight, M.plankDark, M.plank][i % 4], [x, 0.18 + H / 2, D / 2]));
  boards(10, W, (i, x, bw) => k.part(G.box(q2(bw - 0.012), H, 0.06), [M.plankDark, M.plank, M.woodLight][i % 3], [x, 0.18 + H / 2, -D / 2]));
  for (const sx of [-1, 1]) boards(8, D, (i, z, bw) => k.part(G.box(0.06, H, q2(bw - 0.012)), [M.plank, M.plankDark, M.woodLight][(i + 1) % 3], [sx * W / 2, 0.18 + H / 2, z]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.part(G.box(0.12, H + 0.08, 0.12), M.woodDark, [sx * W / 2, 0.18 + H / 2, sz * D / 2]); // corner posts
  // Door (left of centre) and a window with shutters on the front.
  k.part(G.box(0.86, 1.3, 0.04), M.boatTrim, [-0.55, 0.18 + 0.65, D / 2 + 0.05]);
  k.part(G.box(0.94, 0.08, 0.07), M.woodDark, [-0.55, 0.18 + 1.34, D / 2 + 0.04]);
  for (const sx of [-1, 1]) k.part(G.box(0.07, 1.34, 0.07), M.woodDark, [-0.55 + sx * 0.46, 0.18 + 0.67, D / 2 + 0.04]);
  k.part(G.sphere(0.04, 5, 4), M.yellow, [-0.3, 0.18 + 0.65, D / 2 + 0.09]);
  k.part(G.box(0.62, 0.52, 0.04), M.window, [0.6, 0.18 + 0.95, D / 2 + 0.04]);
  k.part(G.box(0.74, 0.07, 0.08), M.woodLight, [0.6, 0.18 + 0.66, D / 2 + 0.07]);
  for (const sx of [-1, 1]) k.part(G.box(0.2, 0.52, 0.03), M.boatTrim, [0.6 + sx * 0.4, 0.18 + 0.95, D / 2 + 0.06], [0, sx * 0.35, 0]);
  // Roof: two planes with an overhang, a ridge cap and a stovepipe.
  const rise = 0.78, run = D / 2 + 0.3, a = atan2(rise, run), rl = hypot(rise, run);
  for (const sz of [-1, 1]) {
    k.push(0, 0.18 + H + rise / 2 + 0.05, sz * run / 2, 0);
    k.part(G.box(W + 0.5, 0.09, q2(rl)), sz > 0 ? M.roofRed : M.roofRedDark, [0, 0, 0], [sz * a, 0, 0]);
    for (let i = 0; i < 4; i++) { // shingle courses: thin darker battens down the slope
      const t = (i + 0.5) / 4 - 0.5;
      k.part(G.box(W + 0.52, 0.03, 0.045), M.roofRedDark, [0, 0.055 - sz * t * rl * sin(a) * 1, t * rl * cos(a) * 1 * 1], [sz * a, 0, 0]);
    }
    k.pop();
  }
  k.part(G.box(W + 0.55, 0.1, 0.16), M.woodDark, [0, 0.18 + H + rise + 0.07, 0]);
  const gable = (sx) => { for (let i = 0; i < 4; i++) k.part(G.box(0.05, 0.16, q2(D * (1 - i * 0.22))), i % 2 ? M.plank : M.plankDark, [sx * W / 2, 0.18 + H + 0.1 + i * 0.17, 0]); };
  gable(-1); gable(1);
  k.part(G.cyl(0.07, 0.07, 0.7, 6), M.metal, [0.8, 0.18 + H + rise + 0.3, -0.5]);
  k.part(G.cyl(0.1, 0.1, 0.06, 6), M.steelDark ?? M.metal, [0.8, 0.18 + H + rise + 0.66, -0.5]);
  // Outside: a barrel, two crab pots, a lantern on a post and a bench of two planks.
  k.part(G.cyl(0.28, 0.31, 0.62, 8), M.wood, [1.7, 0.31, 0.9]);
  for (const hy of [0.12, 0.5]) k.part(G.torus(0.295, 0.016, 4, 10), M.metal, [1.7, hy, 0.9], [PI / 2, 0, 0]);
  for (let i = 0; i < 2; i++) {
    k.part(G.cyl(0.26, 0.3, 0.42, 7), M.rope, [-1.75, 0.21 + i * 0.4, 0.8 + i * 0.1], [0, i, 0], [1, 1, 1]);
    k.part(G.torus(0.27, 0.03, 4, 8), M.wood, [-1.75, 0.42 + i * 0.4, 0.8 + i * 0.1], [PI / 2, 0, 0]);
  }
  k.part(G.cyl(0.05, 0.07, 1.7, 6), M.woodDark, [1.4, 0.85, 1.35]);
  k.part(G.box(0.32, 0.05, 0.05), M.woodDark, [1.25, 1.62, 1.35]);
  lantern(k, M, 1.1, 1.38, 1.35, 0.9);
  k.part(G.box(1.1, 0.07, 0.3), M.plank, [0.4, 0.3, 1.2]);
  for (const sx of [-1, 1]) k.part(G.box(0.07, 0.28, 0.26), M.woodDark, [0.4 + sx * 0.42, 0.14, 1.2]);
  k.pop();
}

/** An overturned dinghy: a rounded hull half sunk into the sand, a blue stripe and two oars. */
function dinghy(k, M, yaw) {
  k.push(0, 0, 0, yaw);
  k.part(G.sphere(0.6, 10, 6), M.boatHull, [0, 0.1, 0], [0, 0, 0], [0.78, 0.44, 1.7]);
  k.part(G.torus(0.6, 0.04, 4, 14), M.boatTrim, [0, 0.28, 0], [PI / 2, 0, 0], [0.7, 1.55, 0.5]);
  k.part(G.box(0.7, 0.06, 0.1), M.woodDark, [0, 0.45, 0.1]);
  for (const sx of [-1, 1]) k.part(G.cyl(0.025, 0.025, 1.7, 5), M.woodLight, [sx * 0.85, 0.07, 0.1], [PI / 2 - 0.1, 0, sx * 0.08]);
  k.pop();
}

/** The island's notice: a post with a weathered board and a little shingle roof, a carved tern on it. */
function notice(k, M, yaw) {
  k.push(0, 0, 0, yaw);
  for (const sx of [-1, 1]) k.part(G.cyl(0.06, 0.08, 1.5, 6), M.woodDark, [sx * 0.55, 0.75, 0]);
  k.part(G.box(1.35, 0.7, 0.07), M.plank, [0, 1.0, 0.03]);
  for (let i = 0; i < 3; i++) k.part(G.box(0.9 - i * 0.18, 0.05, 0.02), M.woodDark, [0, 1.14 - i * 0.14, 0.08]); // lines of text
  k.part(G.box(0.3, 0.12, 0.02), M.red, [0.38, 0.8, 0.08]);
  for (const sz of [-1, 1]) k.part(G.box(1.55, 0.05, 0.42), M.roofRedDark, [0, 1.46, sz * 0.18], [sz * 0.32, 0, 0]);
  k.pop();
}

/** The lookout bench: two plank seats on stone feet and a low back, facing the sea (+z). */
function lookoutBench(k, M, yaw) {
  k.push(0, 0, 0, yaw);
  for (const sx of [-1, 1]) {
    k.part(G.box(0.12, 0.42, 0.5), M.stoneDark, [sx * 0.62, 0.21, 0]);
    k.part(G.box(0.1, 0.55, 0.1), M.woodDark, [sx * 0.62, 0.55, -0.27]);
  }
  for (const z of [-0.14, 0.14]) k.part(G.box(1.55, 0.06, 0.2), M.woodLight, [0, 0.45, z]);
  for (const y of [0.7, 0.9]) k.part(G.box(1.55, 0.09, 0.05), M.plank, [0, y, -0.28]);
  k.part(G.torus(0.14, 0.03, 4, 8), M.rope, [0.5, 0.52, 0.2], [PI / 2, 0, 0]); // a coil of rope left on the seat
  k.pop();
}

export function buildTernIsle(k, M, isle) {
  for (const [kind, x, z, s, yaw] of isle.props) {
    k.push(x, heightAt(x, z) - 0.04, z, 0);
    if (kind === "palm") palm(k, M, s, x * 3 + z);
    else if (kind === "windPine") tree(k, M, "windPine", s);
    else if (kind === "boulder") rock(k, M, s, x + z);
    else if (kind === "driftwood") { k.push(0, 0, 0, yaw, s); driftwood(k, M, round(x + z)); k.pop(); }
    else if (kind === "hut") { k.push(0, 0, 0, 0, HUT_SCALE); hut(k, M, yaw); k.pop(); } // 1.45x so the door is about 1.9 high (the player is 1.7)
    else if (kind === "cairn") cairn(k, M, yaw);
    else if (kind === "sign") notice(k, M, yaw);
    else if (kind === "bench") lookoutBench(k, M, yaw);
    k.pop();
  }
  // The beached dinghy and tufts of marram grass between the sand and the grass.
  const dz = isle.z + isle.r * 0.62, dx = isle.x - isle.r * 0.26;
  k.push(dx, heightAt(dx, dz) - 0.05, dz, 0);
  dinghy(k, M, 0.6);
  k.pop();
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399 + 0.4, r = isle.r * (0.52 + 0.1 * hash(i + 4)), x = isle.x + cos(a) * r, z = isle.z + sin(a) * r;
    if (hypot(x - isle.x, z - (isle.z - isle.r * 0.6)) < 2.4) continue; // keep the bridge landing free
    k.push(x, heightAt(x, z), z, 0);
    beachGrass(k, M, i);
    k.pop();
  }
}
