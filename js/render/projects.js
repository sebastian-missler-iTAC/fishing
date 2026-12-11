// What village restoration projects look like in the world, stage by stage (rules and state: js/game/projects.js). Reads state
// only. Today: the Forest Lake Pier (stakes, half a deck, the finished pier with its platform) and the Old Mine portal in the
// western mountains (boarded shut, planks pulled off, open tunnel), the Island Bridge to Tern Isle (survey stakes, piers, a deck
// being laid, the finished arch; the islet's scenery is always there, models/islandBridge.js) and the lighthouse on its skerry off the
// Sea Shore (five stages, models/lighthouse.js; finished it sweeps a beam at night and lights the water).
import * as THREE from "three";
import { G, Kit, GroupSink, bakeMeshes } from "./kit.js";
import { rockChunks } from "./models/sceneryShapes.js";
import { buildBuilding } from "./models/buildings.js";
import { buildIslandBridge, buildTernIsle } from "./models/islandBridge.js";
import { buildLighthouse, makeBeamRig, makeLitWaterGlow, LH, NO_SHADOW, BEAM_MATERIAL, LAMP } from "./models/lighthouse.js";
import { MAP } from "../game/map.js";
import { LIGHTHOUSE } from "../game/lighthouse.js";
import { WORLD } from "../game/world.js";
import { SEA_Y } from "./waterBodies.js";
import { PROJECT_BY_ID } from "../game/content.js";
import { stageOf, pierRects, projectDone } from "../game/projects.js";
import { SECRET_YAW, secretSpot } from "../game/letters.js";
import { FALLS_DOOR, mineOpen } from "../game/mine.js";
import { heightAt, PIER_DECK_Y } from "../game/terrain.js";

const { PI, sin, cos } = Math;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.88, ...extra });
const P = {
  plank: mat("#a67f56"), plankPale: mat("#c4a172"), plankGrey: mat("#ab9f87"), warn: mat("#b0584c"), iron: mat("#4d5258", { metalness: 0.3, roughness: 0.6 }),
  ore: mat("#91805d"), slab: mat("#d3c8ac"), slabInk: mat("#8d8268"),
  // The tunnel: near-black faces that get darker with depth, so the opening reads as a hole.
  dark1: mat("#211a15", { roughness: 1 }), dark2: mat("#120e0b", { roughness: 1 }), dark3: mat("#050403", { roughness: 1 }),
  timberDark: mat("#3a281c"), timber: mat("#6b4529"), timberLight: mat("#8a5e38"),
  lanternOff: mat("#9b8a5e"),
};

const disposeGroup = group => group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });

export function createProjectsView(scene, M, secrets) {
  const root = new THREE.Group();
  root.name = "Projects";
  scene.add(root);
  const shown = new Map(); // project id -> { stage, group }

  /** Rebuild a project's group when its stage changes. `stage` 0 shows nothing unless `always`. */
  function swap(id, stage, build, { always = false, parent = root, post = null } = {}) {
    if (shown.get(id)?.stage === stage) return;
    const old = shown.get(id);
    if (old?.group) { old.group.parent?.remove(old.group); disposeGroup(old.group); }
    let group = null;
    if (stage > 0 || always) {
      group = new THREE.Group();
      group.name = `Project ${id} stage ${stage}`;
      build(new Kit(new GroupSink(group)), group, stage);
      bakeMeshes(group);
      post?.(group, stage);
      parent.add(group);
    }
    shown.set(id, { stage, group });
  }

  // --- Forest Lake Pier: world coordinates; pierRects gives the straight deck and the square platform at its end ------
  function buildPier(k, group, stage) {
    const deck = PROJECT_BY_ID.forestPier.deck, last = PROJECT_BY_ID.forestPier.stages.length + 1;
    const lift = (deck.y ?? PIER_DECK_Y) - PIER_DECK_Y; // the lake sits higher than the sea the pier model is built for
    group.position.y = lift;
    const [x0, z0] = deck.from, [x1, z1] = deck.to, len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
    const ux = sin(ry), uz = cos(ry), px = cos(ry), pz = -sin(ry); // along the pier and across it
    const edge = deck.w / 2 - 0.17;
    const rects = stage >= last ? pierRects(deck) : stage >= 2 ? pierRects(deck, { fraction: 0.5 }) : [];
    for (const r of rects) buildBuilding(k, M, { kind: "pier", id: `${r.id}Built`, x: r.x, z: r.z, w: r.w, d: r.d, ry: r.ry });
    if (stage >= last) {
      // Lanterns on the platform's outer corners (the lamp glass is lit at dusk and night like the village lamps).
      const e = deck.platform, ex = x1 + ux * (e.d - 0.3), ez = z1 + uz * (e.d - 0.3);
      for (const s of [-1, 1]) {
        const lx = ex + px * s * (e.w / 2 - 0.3), lz = ez + pz * s * (e.w / 2 - 0.3);
        k.part(G.cyl(0.07, 0.09, 2.1, 6), M.woodDark, [lx, 1.5, lz]);
        k.part(G.box(0.26, 0.3, 0.26), M.lampGlass, [lx, 2.65, lz]);
        k.part(G.cone(0.22, 0.2, 4), M.woodDark, [lx, 2.9, lz], [0, PI / 4, 0]);
      }
      return;
    }
    // Stakes every 3 units along the unfinished part, with a rope between each pair.
    for (let t = stage >= 2 ? len * 0.5 + 1.5 : 0.8; t <= len; t += 3) {
      const cx = x0 + ux * t, cz = z0 + uz * t;
      for (const s of [-1, 1]) k.part(G.cyl(0.14, 0.2, 2.3, 7), s > 0 ? M.wood : M.woodDark, [cx + px * s * edge, -0.5, cz + pz * s * edge]);
      k.part(G.cyl(0.025, 0.025, deck.w - 0.3, 4), M.rope, [cx, 0.7, cz], [0, ry, PI / 2]);
    }
    // A stack of planks and a coil of rope on the bank, waiting to be used.
    const bx = x0 + px * 2.6 - ux * 1.2, bz = z0 + pz * 2.6 - uz * 1.2, by = heightAt(bx, bz) - lift;
    for (let i = 0; i < 4; i++) k.part(G.box(1.4, 0.1, 0.34), i % 2 ? M.woodLight : M.plank, [bx, by + 0.07 + i * 0.11, bz], [0, ry + 0.2 + (i % 2) * 0.08, 0]);
    k.part(G.torus(0.22, 0.07, 6, 10), M.rope, [bx + 1.2, by + 0.1, bz + 0.2], [PI / 2, 0, 0]);
  }

  // --- Old Mine portal: local frame of the secret spot (front, the way the opening faces, is +z toward the camera) -------
  const mineSpot = secretSpot("secret_old_mine");
  const mineRoot = new THREE.Group();
  mineRoot.name = "Project oldMine";
  let baseY = 0;
  if (mineSpot) {
    baseY = heightAt(mineSpot.x, mineSpot.z);
    mineRoot.position.set(mineSpot.x, baseY, mineSpot.z);
    mineRoot.rotation.y = SECRET_YAW;
    scene.add(mineRoot);
  }
  const mc = cos(SECRET_YAW), ms = sin(SECRET_YAW);
  /** Ground height at a local point, relative to the portal's floor. */
  const gy = (lx, lz) => (mineSpot ? heightAt(mineSpot.x + lx * mc + lz * ms, mineSpot.z - lx * ms + lz * mc) - baseY : 0);
  const rock = (k, x, y, z, s, sy = 0.8, m = M.stone, seed = 0) => k.part(rockChunks[Math.abs(Math.floor(x * 3 + z * 5 + seed * 7)) % 6], m, [x, y, z], [0.3 + seed, x * 3 + z * 5 + seed, 0.15], [s, s * sy, s * 0.9]);

  // --- The way into the mine behind Skyfall Falls: a timber-propped opening in a rock mound east of the falls' lip (shown once the mine is open) ---
  const fallsRoot = new THREE.Group();
  fallsRoot.name = "Falls entrance";
  fallsRoot.position.set(FALLS_DOOR.x, heightAt(FALLS_DOOR.x, FALLS_DOOR.z), FALLS_DOOR.z);
  fallsRoot.rotation.y = SECRET_YAW; // faces the camera like the other portals
  fallsRoot.visible = false;
  scene.add(fallsRoot);
  {
    const k = new Kit(new GroupSink(fallsRoot)), W = 1.9, H = 2.2;
    const mass = [[0, 1.5, -1.9, 1.7, 0.8], [-1.7, 1.0, -1.4, 1.3, 0.85], [1.7, 1.0, -1.5, 1.3, 0.85], [-2.6, 0.5, -0.6, 0.9, 0.8], [2.6, 0.45, -0.7, 0.85, 0.8], [0, 2.8, -1.4, 1.3, 0.65], [-1.0, 2.4, -0.9, 0.9, 0.7], [1.0, 2.35, -0.9, 0.9, 0.7], [0.3, 3.4, -1.9, 0.9, 0.6], [-1.9, 1.9, -1.9, 1.1, 0.8], [2.0, 1.8, -2.0, 1.1, 0.8]];
    mass.forEach(([x, y, z, sz, sy], i) => rock(k, x, y - 0.2, z, sz, sy, i % 4 === 3 ? M.stoneDark : i % 5 === 2 ? M.stoneLight : M.stone, i * 0.4));
    for (const [x, y, z, sz] of [[-1.2, 3.0, -0.4, 0.55], [1.3, 2.7, -0.5, 0.5], [0.2, 3.9, -1.4, 0.5]]) rock(k, x, y, z, sz, 0.4, M.moss, x);
    k.part(G.box(W, H, 0.1), P.dark3, [0, H / 2, -2.0]);
    for (const s of [-1, 1]) k.part(G.box(0.12, H, 2.0), s < 0 ? P.dark1 : P.dark2, [s * (W / 2 - 0.02), H / 2, -1.0]);
    k.part(G.box(W, 0.1, 2.0), P.dark2, [0, H - 0.05, -1.0]);
    k.part(G.box(W - 0.1, 0.08, 2.0), P.dark3, [0, 0.02, -1.0]);
    for (const s of [-1, 1]) {
      k.part(G.box(0.4, H + 0.2, 0.5), M.woodDark, [s * (W / 2 + 0.12), (H + 0.2) / 2 - 0.1, 0.1]);
      k.part(G.box(0.62, 0.22, 0.7), M.stoneDark, [s * (W / 2 + 0.12), 0.06, 0.1]);
      k.part(G.box(0.1, 0.9, 0.16), M.wood, [s * (W / 2 - 0.35), H - 0.4, 0.28], [0, 0, s * 0.78]);
    }
    k.part(G.box(W + 1.0, 0.42, 0.6), M.woodDark, [0, H + 0.1, 0.1]);
    k.part(G.box(W + 1.35, 0.16, 0.78), M.wood, [0, H + 0.4, 0.1]);
    for (const x of [-0.7, 0, 0.7]) k.part(G.box(0.14, 0.07, 0.08), M.metal, [x, H + 0.1, 0.42]);
    // wet planks on the ground, a lantern on a post and a few stones
    for (let i = 0; i < 3; i++) k.part(G.box(1.3, 0.08, 0.28), i % 2 ? P.plank : P.plankPale, [0.3, 0.06 + i * 0.09, 1.0], [0, 0.3 + i * 0.07, 0]);
    k.part(G.cyl(0.06, 0.08, 1.9, 6), M.woodDark, [-1.65, 0.95, 0.9]);
    k.part(G.box(0.4, 0.05, 0.05), M.woodDark, [-1.45, 1.82, 0.9]);
    k.part(G.box(0.2, 0.26, 0.2), M.lampGlass, [-1.28, 1.58, 0.9]);
    k.part(G.cone(0.16, 0.12, 4), P.iron, [-1.28, 1.76, 0.9], [0, PI / 4, 0]);
    for (const [x, z, s] of [[2.0, 1.1, 0.3], [-2.4, 1.6, 0.24], [1.5, 1.8, 0.2]]) rock(k, x, s * 0.3, z, s, 0.7, M.stoneDark, x);
  }
  bakeMeshes(fallsRoot);
  // a faint cold glow deep inside the opening: the falls' light seeping through, so the dark reads as a way through (not baked: see-through)
  const fallsGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.7), new THREE.MeshBasicMaterial({ color: "#8fb4d0", transparent: true, opacity: 0.32, depthWrite: false }));
  fallsGlow.position.set(0, 1.05, -1.92);
  fallsRoot.add(fallsGlow);

  function buildMine(k, group, stage) {
    const last = PROJECT_BY_ID.oldMine.stages.length + 1, open = stage >= last, W = 2.4, H = 3.0, post = 1.55;
    // The rock face: a mound of low-poly boulders that the portal is set into, stone and moss as on the mountains.
    const mass = [[0, 2.3, -2.6, 3.6, 0.75], [-2.8, 1.7, -1.9, 2.5, 0.85], [2.9, 1.6, -2.0, 2.4, 0.85], [-4.6, 0.9, -1.4, 1.8, 0.8], [4.7, 0.9, -1.5, 1.7, 0.8],
      [0, 4.1, -1.7, 2.5, 0.65], [-2.0, 3.6, -0.9, 1.7, 0.7], [2.1, 3.5, -0.8, 1.6, 0.7], [-3.7, 2.7, -2.8, 2.0, 0.8], [3.8, 2.6, -2.9, 2.1, 0.8],
      [-3.1, 1.2, -0.3, 1.5, 0.9], [3.15, 1.2, -0.3, 1.45, 0.9], [-3.3, 0.35, 0.9, 0.8, 0.7], [3.5, 0.3, 0.7, 0.75, 0.7], [0.4, 5.3, -3.2, 1.7, 0.6]];
    mass.forEach(([x, y, z, s, sy], i) => rock(k, x * 0.95, y * 0.85, z * 0.9, s * 0.8, sy, i % 4 === 3 ? M.stoneDark : i % 5 === 2 ? M.stoneLight : M.stone, i * 0.4));
    for (const [x, y, z, s] of [[-2.0, 4.3, -0.6, 0.9], [1.6, 4.9, -1.4, 0.8], [3.2, 3.5, -1.5, 0.7]]) rock(k, x, y, z, s, 0.4, M.moss, x); // moss on the shoulders
    // The tunnel: black inner faces receding into the mountain, two dark timber sets on the way.
    k.part(G.box(W, H, 0.1), P.dark3, [0, H / 2, -3.2]);
    for (const s of [-1, 1]) k.part(G.box(0.12, H, 3.2), s < 0 ? P.dark1 : P.dark2, [s * (W / 2 - 0.02), H / 2, -1.6]);
    k.part(G.box(W, 0.1, 3.2), P.dark2, [0, H - 0.05, -1.6]);
    k.part(G.box(W - 0.1, 0.08, 3.2), P.dark3, [0, 0.02, -1.6]); // floor
    for (const [z, c] of [[-1.1, P.timberDark], [-2.2, P.dark1]]) {
      for (const s of [-1, 1]) k.part(G.box(0.2, H - 0.2, 0.22), c, [s * (W / 2 - 0.12), (H - 0.2) / 2, z]);
      k.part(G.box(W, 0.22, 0.24), c, [0, H - 0.2, z]);
    }
    // The portal: two thick posts on stone footings, a heavy lintel with a cap beam, and angled braces at the corners.
    for (const s of [-1, 1]) {
      k.part(G.box(0.55, H + 0.3, 0.65), M.woodDark, [s * post, (H + 0.3) / 2 - 0.15, 0.08]);
      k.part(G.box(0.8, 0.3, 0.9), M.stoneDark, [s * post, 0.1, 0.1]); // footing
      k.part(G.box(0.12, 1.15, 0.2), M.wood, [s * (post - 0.62), H - 0.55, 0.3], [0, 0, s * 0.78]); // brace
    }
    k.part(G.box(post * 2 + 0.9, 0.6, 0.75), M.woodDark, [0, H + 0.15, 0.1]);
    k.part(G.box(post * 2 + 1.3, 0.2, 0.95), M.wood, [0, H + 0.55, 0.1]);
    for (const x of [-1.3, -0.4, 0.5, 1.4]) k.part(G.box(0.16, 0.08, 0.1), M.metal, [x, H + 0.15, 0.5]); // nail heads
    // Rails out of the tunnel onto the path, following the ground.
    for (const s of [-1, 1]) {
      for (let z = -2.6; z < 5.4; z += 0.8) {
        const y0 = gy(s * 0.38, z) + 0.12, y1 = gy(s * 0.38, z + 0.8) + 0.12;
        k.part(G.box(0.07, 0.07, 0.86), P.iron, [s * 0.38, (y0 + y1) / 2 + 0.02, z + 0.4], [-Math.atan2(y1 - y0, 0.8), 0, 0]);
      }
    }
    for (let z = -2.4; z < 5.4; z += 0.55) k.part(G.box(1.0, 0.08, 0.14), M.woodDark, [0, gy(0, z) + 0.07, z]);
    // The fossil slab beside the door (the secret's glint hovers over it).
    const sx = 2.3, sz = 1.5;
    k.part(G.box(0.85, 1.05, 0.18), P.slab, [sx, gy(sx, sz) + 0.5, sz], [-0.12, -0.3, 0.1]);
    for (let i = 0; i < 4; i++) k.part(G.box(0.05, 0.4 - i * 0.04, 0.04), P.slabInk, [sx - 0.12 + i * 0.1, gy(sx, sz) + 0.55, sz + 0.1], [-0.12, -0.3, 0.3]);
    k.part(G.box(0.5, 0.05, 0.05), P.slabInk, [sx, gy(sx, sz) + 0.55, sz + 0.1], [-0.12, -0.3, 0.1]);
    rock(k, sx - 0.5, gy(sx - 0.5, sz + 0.1) + 0.1, sz + 0.1, 0.3, 0.7, M.stoneDark);
    // A lantern on a post by the track, lit once the mine is open (the lamp glass glows at dusk and night).
    const lx = -2.2, lz = 1.3, lg = gy(lx, lz);
    k.part(G.cyl(0.07, 0.09, 2.3, 6), M.woodDark, [lx, lg + 1.05, lz]);
    k.part(G.box(0.5, 0.06, 0.06), M.woodDark, [lx + 0.22, lg + 2.15, lz]);
    k.part(G.cyl(0.015, 0.015, 0.18, 4), P.iron, [lx + 0.45, lg + 2.05, lz]);
    k.part(G.box(0.22, 0.28, 0.22), open ? M.lampGlass : P.lanternOff, [lx + 0.45, lg + 1.85, lz]);
    k.part(G.cone(0.18, 0.14, 4), P.iron, [lx + 0.45, lg + 2.05, lz], [0, PI / 4, 0]);

    const cart = (x, z, upright) => { // an ore cart: upright on the rails, or tipped over beside them
      const g = gy(x, z);
      k.push(x, g + (upright ? 0.12 : 0.35), z, upright ? 0 : 0.5, 1, 0, upright ? 0 : 1.25);
      k.part(G.box(1.0, 0.5, 1.5), P.iron, [0, 0.55, 0]);
      k.part(G.box(1.12, 0.1, 1.62), M.woodDark, [0, 0.83, 0]);
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) k.part(G.cyl(0.17, 0.17, 0.1, 8), M.woodDark, [sx * 0.38, 0.17, sz * 0.5], [0, 0, PI / 2]);
      if (upright) for (const [ox, oz, s] of [[-0.2, -0.3, 0.3], [0.2, 0.1, 0.34], [-0.1, 0.4, 0.26]]) rock(k, ox, 0.95, oz, s, 0.8, P.ore, ox * 9);
      k.pop();
    };
    if (open) {
      cart(0, 2.5, true);
      // Scaffolding remnants: a pole, a plank stack and a barrel beside the portal.
      for (const z of [-0.2, 0.7]) k.part(G.cyl(0.05, 0.05, 2.4, 5), M.wood, [-3.0, gy(-3.0, z) + 1.1, z]);
      k.part(G.box(0.1, 0.1, 1.0), M.wood, [-3.0, gy(-3.0, 0.25) + 1.7, 0.25]);
      k.part(G.cyl(0.28, 0.3, 0.55, 8), M.wood, [3.3, gy(3.3, 0.9) + 0.28, 0.9]);
      for (const y of [0.15, 0.42]) k.part(G.torus(0.285, 0.015, 4, 10), P.iron, [3.3, gy(3.3, 0.9) + y, 0.9], [PI / 2, 0, 0]);
      return;
    }
    cart(-3.0, 2.6, false);
    for (let i = 0; i < 4; i++) rock(k, -3.5 + i * 0.25, gy(-3.4, 3.1) + 0.1, 3.0 + (i % 2) * 0.3, 0.16, 0.7, P.ore, i);
    if (stage <= 1) {
      // Boarded shut: planks across the dark opening, a pair of braces and a faded warning plank. Stage 1 has most of them pulled off.
      const rows = stage === 0 ? [0.45, 0.98, 1.52, 2.06, 2.6] : [0.45, 2.6];
      rows.forEach((y, i) => k.part(G.box(W + 0.7, 0.3, 0.09), i % 2 ? P.plankGrey : P.plank, [((i * 5) % 3 - 1) * 0.04, y, 0.46], [0, 0, ((i * 7) % 5 - 2) * 0.012]));
      if (stage === 0) {
        for (const s of [-1, 1]) k.part(G.box(0.26, 3.5, 0.08), P.plankPale, [s * 0.4, 1.5, 0.53], [0, 0, s * 0.55]);
        k.part(G.box(1.9, 0.4, 0.07), P.plankPale, [0.1, 1.75, 0.6], [0, 0, 0.07]);
        for (const x of [-0.65, -0.2, 0.25, 0.7]) k.part(G.box(0.13, 0.46, 0.04), P.warn, [x, 1.75, 0.65], [0, 0, 0.07 + 0.55]);
      } else {
        k.part(G.box(0.3, 2.1, 0.07), P.plank, [0.35, 1.3, 0.55], [0, 0, 0.35]); // one plank hanging by a nail
        k.part(G.box(0.3, 1.5, 0.07), P.plankPale, [-1.9, 0.75, 1.0], [0.25, 0.3, 1.15]); // pulled off, leaning on a post
        k.part(G.box(1.9, 0.3, 0.09), P.plankGrey, [1.0, 0.1 + gy(1.0, 1.6), 1.6], [0, 0.4, 0]);
      }
    }
    if (stage >= 1) {
      // Scaffolding on the left of the portal, a lumber pile on the right and a crowbar against the post.
      for (const x of [-3.0, -4.2]) for (const z of [-0.2, 0.9]) k.part(G.cyl(0.05, 0.05, 2.6, 5), M.wood, [x, gy(x, z) + 1.2, z]);
      for (const z of [-0.2, 0.9]) k.part(G.box(1.4, 0.08, 0.08), M.wood, [-3.6, gy(-3.6, z) + 1.9, z]);
      k.part(G.box(1.4, 0.07, 1.2), P.plankPale, [-3.6, gy(-3.6, 0.35) + 1.0, 0.35]);
      k.part(G.box(0.07, 2.2, 0.07), M.wood, [-3.0, gy(-3.0, 1.2) + 1.0, 1.2], [-0.2, 0, 0.35]);
      for (let i = 0; i < 3; i++) k.part(G.box(1.5, 0.09, 0.3), i % 2 ? P.plank : P.plankPale, [3.6, gy(3.6, 1.5) + 0.08 + i * 0.1, 1.5], [0, 0.35 + i * 0.05, 0]);
      k.part(G.cyl(0.02, 0.02, 1.0, 4), P.iron, [1.9, gy(1.9, 0.7) + 0.5, 0.7], [0.1, 0, -0.45]);
    }
  }

  // --- The Island Bridge (world coordinates, models/islandBridge.js) and the scenery of Tern Isle, which is always there --------
  const buildBridge = (k, group, stage) => buildIslandBridge(k, M, PROJECT_BY_ID.islandBridge.deck, stage);
  // The lighthouse causeway: the same planked ramps, flat-built from the beach to the skerry, with rails and lamps but no entrance gate.
  const buildCauseway = k => buildIslandBridge(k, M, PROJECT_BY_ID.lighthouse.deck, 3, { gate: false });
  const buildIsle = k => buildTernIsle(k, M, MAP.islands.find(i => i.id === "ternIsle"));

  // --- Lighthouse: the skerry off the Sea Shore (always there, five stages) and a twin out at sea for the boat's view -------
  // One point light stays in the scene from the start (only its intensity changes, so no shader recompiles); the beam and the glow on
  // the water are additive meshes, the lantern glass and lamp core are emissive materials driven in update().
  const lighthouseRoot = new THREE.Group(), farRoot = new THREE.Group();
  lighthouseRoot.name = "Project lighthouse";
  lighthouseRoot.position.set(LIGHTHOUSE.x, SEA_Y, LIGHTHOUSE.z);
  farRoot.name = "Project lighthouse (offshore view)";
  farRoot.position.set(WORLD.offshore.cx + 11.4, SEA_Y, WORLD.offshore.cz + 0.2);
  farRoot.scale.setScalar(0.78); // the camera is orthographic: the twin keeps (nearly) its real size, so the 13-unit tower clearly outsizes the 8-unit boat; placed so the tower top stays in the boat view
  farRoot.visible = false;
  scene.add(lighthouseRoot, farRoot);
  const lamp = new THREE.PointLight("#ffe3a0", 0, 38, 1.5);
  lamp.position.set(LIGHTHOUSE.x + LAMP.x, SEA_Y + LAMP.y, LIGHTHOUSE.z + LAMP.z);
  scene.add(lamp);
  const lit = { stage: 0, near: null, far: null }; // the live parts (beam rig, water glow) of the finished lighthouse, per copy
  const lighthousePost = key => (group, stage) => {
    // Transparent parts draw after the sea in a fixed order (the sort by distance flipped as the player walked around): glass, foam, glow, beam.
    group.traverse(o => {
      if (!o.isMesh) return;
      if (NO_SHADOW.has(o.material) || o.material === M.skerryFoam) o.castShadow = false;
      if (o.material === LH.glass) o.renderOrder = 1;
      else if (o.material === M.skerryFoam) o.renderOrder = 2;
    });
    lit[key] = null;
    if (stage < 4) return;
    const rig = makeBeamRig(), glow = key === "near" ? makeLitWaterGlow() : null;
    group.add(rig);
    if (glow) group.add(glow);
    lit[key] = { rig, glow, phase: key === "near" ? 0 : 2.1 };
  };

  /** Per frame: the lantern glass, the beam sweeping the sea, the lit water and the lamp, all at their strongest at night. */
  function update({ elapsed, lamps, area, x = 0, z = 0 }) {
    const on = lit.stage >= 4, night = on ? Math.min(1, Math.max(0, lamps)) : 0;
    const near = Math.min(1, Math.max(0, (90 - Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z)) / 40)); // 1 within 50 units, 0 beyond 90
    LH.glass.emissiveIntensity = on ? 0.12 + night * 2.8 : 0;
    LH.core.emissiveIntensity = on ? 0.3 + night * 4 : 0;
    BEAM_MATERIAL.opacity = night * 0.42;
    for (const live of [lit.near, lit.far]) {
      if (!live) continue;
      live.rig.rotation.y = elapsed * 0.5 + live.phase;
      live.rig.visible = night > 0.02;
      // The lit ring is only drawn where it matters: it fades out as the player leaves the Sea Shore (a ring is a casting hint, not scenery from afar).
      if (live.glow) { live.glow.material.opacity = night * 0.85 * near; live.glow.visible = night * near > 0.02; }
    }
    lamp.intensity = area === "land" ? night * 24 : 0;
    farRoot.visible = area === "offshore" && on;
  }

  /** Redraw what changed. The secret's old boarded prop is hidden for good: the portal replaces it (its glint stays). */
  function set(state) {
    const pierStage = stageOf(state, "forestPier");
    swap("forestPier", pierStage, buildPier);
    fallsRoot.visible = mineOpen(state); // the opening behind the falls exists only once the old workings are open
    swap("islandBridge", stageOf(state, "islandBridge"), buildBridge, { always: true });
    swap("ternIsle", 1, buildIsle, { always: true });
    swap("lighthouseCauseway", projectDone(state, "lighthouse") ? 1 : 0, buildCauseway);
    if (mineSpot) {
      swap("oldMine", stageOf(state, "oldMine"), buildMine, { always: true, parent: mineRoot });
      secrets.setPropVisible("secret_old_mine", false);
    }
    lit.stage = stageOf(state, "lighthouse");
    swap("lighthouse", lit.stage, (k, g, stage) => buildLighthouse(k, M, stage), { always: true, parent: lighthouseRoot, post: lighthousePost("near") });
    swap("lighthouseFar", lit.stage >= 4 ? 4 : 0, (k, g, stage) => buildLighthouse(k, M, stage), { parent: farRoot, post: lighthousePost("far") });
    if (lit.stage < 4) lit.far = null;
  }
  return { set, update };
}
