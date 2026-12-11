// The player's fishing boat: a small open motorboat (about 8 units long). A lofted, flat-shaded hull (pointed raked bow, flared sides,
// painted topsides, a red waterline stripe and a dark teal bottom) with a wooden gunwale, planked deck, a tiny open-backed cabin with
// a windshield and a roof, an outboard at the transom, rod holders with two rods, fenders, a crate and a bucket, a life ring, nav and
// lantern lights, a flag and name boards. Built once into a Group; `bakeMeshes` merges it (pass `userData.keep`) and
// `userData.update(t)` churns the foam behind the motor. Bow = +z, the deck top is at y = BOAT_DECK (unscaled).
import * as THREE from "three";
import { G, Kit, GroupSink } from "../kit.js";
import { painted, timber } from "./sceneryShapes.js";
import { crate } from "./props.js";

const { PI, sin, cos, pow, max, min, atan2, hypot } = Math;

/** Deck height above the boat's origin, and the stern/bow tips: scene.js and world.js size the walkable deck from these. */
export const BOAT_DECK = 0.84;
export const BOAT_STERN = -3.55, BOAT_BOW = 4.62;
/** The deck the player may walk on (boat frame): the open aft part; the cabin and foredeck are solid. */
export const BOAT_WALK = { minX: -1.5, maxX: 1.5, minZ: -3.1, maxZ: 1.6 };

const MOTOR_X = 0.55, Z_BEAM = 0.6, BEAM = 1.8, KEEL_LOW = -0.45, GUN = 1.18, RAKE = 0.7;
const STATIONS = [BOAT_STERN, -3.1, -2.2, -1.2, -0.2, Z_BEAM, 1.5, 2.4, 3.1, 3.7, 4.15, 4.45, BOAT_BOW];
const clamp01 = v => min(1, max(0, v));
const smooth = t => t * t * (3 - 2 * t);
const fract = v => v - Math.floor(v);
const hash = (a, b = 0) => fract(sin(a * 127.1 + b * 311.7) * 43758.5453);

// --- Hull shape: everything is a function of z (along the boat) and y (height) -----------------------------------------------------
const bowU = z => max(0, (z - Z_BEAM) / (BOAT_BOW - Z_BEAM));
const beamAt = z => z >= BOAT_BOW ? 0 : z <= Z_BEAM ? 1.5 + 0.3 * smooth((z - BOAT_STERN) / (Z_BEAM - BOAT_STERN)) : BEAM * pow(1 - pow(bowU(z), 1.7), 0.62);
const gunY = z => GUN + 0.32 * bowU(z) ** 2 + (z < Z_BEAM ? 0.05 * ((Z_BEAM - z) / (Z_BEAM - BOAT_STERN)) ** 2 : 0);
const keelY = z => KEEL_LOW + (0.05 - KEEL_LOW) * bowU(z) ** 1.5;
/** Half width of the outer hull at height y: V-shaped bottom, flaring out to the gunwale, with the stem raked forward at the top. */
function sideX(z, y) {
  const k = keelY(z), g = gunY(z), h = clamp01((y - k) / (g - k));
  return beamAt(z + RAKE * (1 - h)) * (0.22 + 0.78 * pow(h, 0.75));
}

// --- A tiny triangle collector: faces are turned to face the reference direction, so the winding never has to be right ----------------
function collector() {
  const pos = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  const tri = (a, b, c, out) => {
    u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    u.cross(v);
    if (u.lengthSq() < 1e-10) return;
    if (u.x * out[0] + u.y * out[1] + u.z * out[2] < 0) [b, c] = [c, b];
    pos.push(...a, ...b, ...c);
  };
  return {
    quad(a, b, c, d, out) { tri(a, b, c, out); tri(a, c, d, out); },
    geometry(shade) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      return painted(g, shade);
    },
  };
}

/** A strip of the outer hull between two height functions, on both sides and across the transom. */
function hullBand(lo, hi, { grow = 0, transom = true, bottom = false } = {}) {
  const c = collector();
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const z0 = STATIONS[i], z1 = STATIONS[i + 1];
    for (const s of [-1, 1]) {
      const p = (z, y) => [s * (sideX(z, y) + grow), y, z];
      c.quad(p(z0, hi(z0)), p(z0, lo(z0)), p(z1, lo(z1)), p(z1, hi(z1)), [s, -0.25, 0]);
    }
    if (bottom) {
      const w = z => 0.22 * beamAt(z + RAKE);
      c.quad([-w(z0), keelY(z0), z0], [w(z0), keelY(z0), z0], [w(z1), keelY(z1), z1], [-w(z1), keelY(z1), z1], [0, -1, 0]);
    }
  }
  if (transom) {
    const z = BOAT_STERN - grow, l = lo(BOAT_STERN), h = hi(BOAT_STERN);
    c.quad([-sideX(BOAT_STERN, h), h, z], [-sideX(BOAT_STERN, l), l, z], [sideX(BOAT_STERN, l), l, z], [sideX(BOAT_STERN, h), h, z], [0, 0, -1]);
  }
  return c;
}

const noise = (m, f) => 1 + (hash(f, 3.1) - 0.5) * 0.1;
const paint = base => (m, f) => { const t = base * noise(m, f); return [t, t * 0.99, t * 0.97]; };

let cache = null;
function shapes() {
  if (cache) return cache;
  const wl0 = 0.18, wl1 = 0.3;
  cache = {};
  cache.topside = hullBand(() => wl1, gunY).geometry((m, f) => { const t = noise(m, f) * (m.y < 0.55 ? 1.08 : 1.22); return [t, t * 0.99, t * 0.96]; });
  cache.stripe = hullBand(() => wl0, () => wl1, { grow: 0.012 }).geometry(paint(1));
  cache.bottom = hullBand(keelY, () => wl0, { bottom: true }).geometry((m, f) => { const t = 0.62 * noise(m, f); return [t, t * 1.02, t * 1.04]; });
  cache.rubRail = hullBand(z => gunY(z) - 0.3, z => gunY(z) - 0.2, { grow: 0.035, transom: false }).geometry(paint(0.9));

  // Inner liner above the deck, and the gunwale cap on top (a flat ribbon with a short skirt).
  const liner = collector(), cap = collector(), skirt = collector();
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const z0 = STATIONS[i], z1 = STATIONS[i + 1];
    for (const s of [-1, 1]) {
      const inner = (z, y) => [s * max(0, sideX(z, y) - 0.07), y, z];
      liner.quad(inner(z0, BOAT_DECK), inner(z0, gunY(z0)), inner(z1, gunY(z1)), inner(z1, BOAT_DECK), [-s, 0, 0]);
      const top = (z, w) => [s * max(0, sideX(z, gunY(z)) + 0.035 - w), gunY(z) + 0.05, z];
      cap.quad(top(z0, 0), top(z0, 0.17), top(z1, 0.17), top(z1, 0), [0, 1, 0]);
      const sk = (z, y) => [s * (sideX(z, gunY(z)) + 0.035), y, z];
      skirt.quad(sk(z0, gunY(z0) + 0.05), sk(z0, gunY(z0) - 0.07), sk(z1, gunY(z1) - 0.07), sk(z1, gunY(z1) + 0.05), [s, 0, 0]);
    }
  }
  {
    const zi = BOAT_STERN + 0.07, xi = sideX(BOAT_STERN, BOAT_DECK) - 0.07, xg = sideX(BOAT_STERN, gunY(BOAT_STERN)) - 0.07, g = gunY(BOAT_STERN);
    liner.quad([-xi, BOAT_DECK, zi], [-xg, g, zi], [xg, g, zi], [xi, BOAT_DECK, zi], [0, 0, 1]);
    const xo = sideX(BOAT_STERN, g) + 0.035;
    cap.quad([-xo, g + 0.05, BOAT_STERN - 0.035], [xo, g + 0.05, BOAT_STERN - 0.035], [xo, g + 0.05, BOAT_STERN + 0.15], [-xo, g + 0.05, BOAT_STERN + 0.15], [0, 1, 0]);
    skirt.quad([-xo, g + 0.05, BOAT_STERN - 0.035], [-xo, g - 0.07, BOAT_STERN - 0.035], [xo, g - 0.07, BOAT_STERN - 0.035], [xo, g + 0.05, BOAT_STERN - 0.035], [0, 0, -1]);
  }
  cache.liner = liner.geometry((m, f) => { const t = 1.02 * noise(m, f); return [t, t * 0.99, t * 0.96]; });
  cache.cap = cap.geometry((m, f) => { const t = 1.02 * noise(m, f); return [t, t * 0.97, t * 0.92]; });
  cache.skirt = skirt.geometry((m, f) => { const t = 0.86 * noise(m, f); return [t, t * 0.96, t * 0.9]; });

  // The cabin roof: a trapezoid slab (wider aft, narrow at the windshield).
  const roof = new THREE.Shape([[-1.22, -1.45], [1.22, -1.45], [0.94, -3.62], [-0.94, -3.62]].map(([x, z]) => new THREE.Vector2(x, z)));
  cache.roof = painted(new THREE.ExtrudeGeometry(roof, { depth: 0.1, bevelEnabled: false }).rotateX(-PI / 2), (m, f) => { const t = (m.y > 0.05 ? 1.05 : 0.8) * noise(m, f + 7); return [t, t, t]; });
  return cache;
}

// --- The name boards ---------------------------------------------------------------------------------------------------------------
let nameMat = null, namePlane = null;
function nameBoard() {
  if (!nameMat) {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 96;
    const g = canvas.getContext("2d");
    g.fillStyle = "#2f4f4c"; g.fillRect(0, 0, 512, 96);
    g.strokeStyle = "#d9b96e"; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
    g.fillStyle = "#f6e7c1"; g.font = '800 56px "Segoe UI Rounded", "Nunito", "Segoe UI", system-ui, sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DRIFTWOOD", 256, 52);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    nameMat = new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
    namePlane = new THREE.PlaneGeometry(1, 0.19);
    namePlane.userData.shared = true;
  }
  return { mat: nameMat, plane: namePlane };
}

const wood = (k, mat, w, h, d, x, y, z, rot = [0, 0, 0], seed = 0) => k.part(timber(w, h, d, seed), mat, [x, y, z], rot);
const eulerOf = m => { const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ"); return [e.x, e.y, e.z]; };

/** A board lying on the hull side (side s, centre z, height y): follows the flare and the curve of the hull. */
function hullBoard(k, M, s, z, y, w, h) {
  const t = new THREE.Vector3(s * (sideX(z + 0.2, y) - sideX(z - 0.2, y)), 0, 0.4).normalize();
  const up = new THREE.Vector3(s * (sideX(z, y + 0.1) - sideX(z, y - 0.1)), 0.2, 0).normalize();
  const n = new THREE.Vector3().crossVectors(t, up).multiplyScalar(-s).normalize(); // outward
  const xAxis = s > 0 ? t.clone().negate() : t.clone(); // text runs left to right as seen from outside
  const basis = new THREE.Matrix4().makeBasis(xAxis, new THREE.Vector3().crossVectors(n, xAxis), n);
  const r = eulerOf(basis), p = [s * sideX(z, y), y, z];
  const at = d => [p[0] + n.x * d, p[1] + n.y * d, p[2] + n.z * d];
  const { mat, plane } = nameBoard();
  k.part(timber(w + 0.08, h + 0.08, 0.05, 1), M.woodDark, at(0.035), r);
  k.part(plane, mat, at(0.066), r, [w, h / 0.19, 1]);
}

/**
 * The boat. `scale` is the final scale (1 = the offshore boat). userData: { keep: groups bakeMeshes must keep, update(t) animates
 * the foam, lights: the glass meshes }.
 */
export function makeBoat(M, scale = 1) {
  const g = new THREE.Group();
  const k = new Kit(new GroupSink(g));
  const S = shapes();

  // Hull
  k.part(S.bottom, M.boatTrim);
  k.part(S.stripe, M.red);
  k.part(S.topside, M.boatHull);
  k.part(S.rubRail, M.wood);
  k.part(S.liner, M.boatHull);
  k.part(S.cap, M.woodLight);
  k.part(S.skirt, M.wood);
  // Deck planks, athwartships, each as wide as the hull is there.
  for (let j = 0, z = BOAT_STERN + 0.1; ; j++, z += 0.34) {
    const w = 2 * (sideX(z, BOAT_DECK) - 0.06);
    if (w < 0.3 || z > BOAT_BOW) break;
    k.part(timber(w, 0.06, 0.335, j), j % 2 ? M.plank : M.plankDark, [0, BOAT_DECK - 0.03, z]);
  }
  // Keel line under the water and a stem band
  wood(k, M.woodDark, 0.1, 0.12, 0.6, 0, 0.62, BOAT_BOW - 0.18, [0.62, 0, 0]);

  // Stern: bench seat, outboard motor, transom name board
  wood(k, M.woodLight, 2.3, 0.09, 0.36, 0, BOAT_DECK + 0.42, -3.27);
  for (const x of [-1.0, 1.0]) wood(k, M.woodDark, 0.1, 0.4, 0.3, x, BOAT_DECK + 0.2, -3.27, [0, 0, 0], 2);
  k.part(G.box(2.1, 0.06, 0.3), M.boatTrim, [0, BOAT_DECK + 0.485, -3.27]);
  // outboard (to starboard, so the name board stays readable): bracket, cowl, leg, gear case and propeller
  k.push(MOTOR_X, 0, 0);
  wood(k, M.steelDark, 0.46, 0.34, 0.2, 0, 1.0, -3.7, [0, 0, 0], 1);
  k.part(G.box(0.46, 0.62, 0.52), M.boatTrim, [0, 1.38, -4.0]);
  k.part(G.box(0.48, 0.12, 0.54), M.red, [0, 1.08, -4.0]);
  k.part(G.box(0.4, 0.05, 0.4), M.steelDark, [0, 1.71, -4.0]);
  k.part(G.cyl(0.07, 0.07, 0.5, 6), M.steelDark, [0.1, 1.94, -4.0], [0, 0, PI / 2]); // tiller arm
  k.part(G.box(0.24, 1.15, 0.3), M.steelDark, [0, 0.46, -4.0]);
  k.part(G.sphere(0.16, 6, 4), M.steelDark, [0, -0.12, -4.0], [0, 0, 0], [0.75, 0.8, 2.1]);
  k.part(G.box(0.05, 0.34, 0.1), M.metal, [0, -0.12, -4.42], [0, 0, 0.5]);
  k.part(G.box(0.05, 0.34, 0.1), M.metal, [0, -0.12, -4.42], [0, 0, -1.07]);
  k.pop();
  { // transom board
    const { mat, plane } = nameBoard();
    wood(k, M.woodDark, 1.12, 0.3, 0.05, -0.55, 0.98, BOAT_STERN - 0.04, [0, 0, 0], 2);
    k.part(plane, mat, [-0.55, 0.98, BOAT_STERN - 0.075], [0, PI, 0], [1.04, 1.35, 1]);
  }
  // Hull side name boards (readable from the game camera's side)
  for (const s of [-1, 1]) hullBoard(k, M, s, 1.65, 0.7, 1.32, 0.25);

  // Cleats: stern corners and bow
  for (const [x, z] of [[-1.3, -3.0], [1.3, -3.0], [-0.42, 3.95], [0.42, 3.95]]) {
    k.part(G.box(0.3, 0.05, 0.08), M.metal, [x, BOAT_DECK + 0.13, z], [0, z > 0 ? 0.3 * (x > 0 ? 1 : -1) : 0, 0]);
    for (const dx of [-0.09, 0.09]) k.part(G.box(0.05, 0.1, 0.06), M.metal, [x + dx, BOAT_DECK + 0.06, z]);
  }
  // Coils of rope: one in the stern corner, one on the foredeck
  for (let i = 0; i < 3; i++) k.part(G.torus(0.19 - i * 0.012, 0.045, 5, 12), M.rope, [-1.15, BOAT_DECK + 0.05 + i * 0.07, -2.3], [PI / 2, 0, i]);
  for (let i = 0; i < 3; i++) k.part(G.torus(0.24 - i * 0.015, 0.05, 5, 12), M.rope, [0.02, BOAT_DECK + 0.05 + i * 0.075, 4.05], [PI / 2, 0, i * 1.3]);
  // Fish crate with a couple of catches, and a blue bucket
  k.push(1.33, BOAT_DECK, -1.75, 0.25, 0.62);
  crate(k, M, 2);
  k.pop();
  k.part(G.cyl(0.2, 0.16, 0.34, 8), M.blue, [-1.32, BOAT_DECK + 0.17, -1.2]);
  k.part(G.cyl(0.215, 0.215, 0.05, 8), M.white, [-1.32, BOAT_DECK + 0.35, -1.2]);
  k.part(G.torus(0.19, 0.016, 3, 8), M.steelDark, [-1.32, BOAT_DECK + 0.42, -1.2], [PI / 2, 0, 0]);

  // Rod holders on the gunwales with two rods
  for (const [s, z, lean] of [[1, -1.9, 0.42], [-1, -0.7, 0.36]]) {
    const x = sideX(z, gunY(z)) - 0.1, y = gunY(z) + 0.05;
    k.part(G.cyl(0.055, 0.045, 0.3, 6), M.steelDark, [s * x, y + 0.1, z], [-0.2, 0, -s * lean]);
    k.part(G.box(0.14, 0.04, 0.1), M.metal, [s * x, y + 0.01, z]);
    const dir = new THREE.Vector3(s * sin(lean), cos(lean) * cos(0.2), -cos(lean) * sin(0.2)).normalize();
    const base = new THREE.Vector3(s * x, y + 0.05, z);
    const mid = base.clone().add(dir.clone().multiplyScalar(1.25));
    k.part(G.cyl(0.012, 0.03, 2.5, 5), M.woodDark, [mid.x, mid.y, mid.z], [-0.2, 0, -s * lean]);
    const reel = base.clone().add(dir.clone().multiplyScalar(0.34));
    k.part(G.cyl(0.07, 0.07, 0.07, 6), M.steelDark, [reel.x + s * 0.06, reel.y, reel.z], [0, 0, PI / 2]);
    k.part(G.cyl(0.03, 0.03, 0.34, 5), M.rope, [base.x, base.y - 0.02, base.z], [0, 0, 0]);
  }
  // Fenders hanging outside the gunwale
  for (const [s, z, mat] of [[1, -2.0, M.white], [1, 0.5, M.blue], [-1, -2.0, M.blue], [-1, 0.5, M.white]]) {
    const y = gunY(z) - 0.35, x = s * (sideX(z, y) + 0.13);
    k.part(G.cyl(0.11, 0.11, 0.4, 7), mat, [x, y, z]);
    k.part(G.sphere(0.11, 7, 4), mat, [x, y + 0.2, z], [0, 0, 0], [1, 0.6, 1]);
    k.part(G.sphere(0.11, 7, 4), mat, [x, y - 0.2, z], [0, 0, 0], [1, 0.6, 1]);
    k.part(G.cyl(0.014, 0.014, 0.4, 3), M.rope, [x * 0.97, y + 0.38, z], [0, 0, -s * 0.15]);
  }

  // Cabin: open at the back, with a lower panel, a window band and a roof; the aft posts carry the roof.
  const A = [1.15, 1.95], B = [0.78, 3.3];
  const wall = (s, y0, y1, mat, thick, t0 = 0, t1 = 1, seed = 0) => {
    const ax = s * (A[0] + (B[0] - A[0]) * t0), az = A[1] + (B[1] - A[1]) * t0, bx = s * (A[0] + (B[0] - A[0]) * t1), bz = A[1] + (B[1] - A[1]) * t1;
    const len = hypot(bx - ax, bz - az);
    k.part(timber(thick, y1 - y0, len, seed), mat, [(ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2], [0, atan2(bx - ax, bz - az), 0]);
  };
  for (const s of [-1, 1]) {
    wall(s, BOAT_DECK, 1.42, M.boatHull, 0.09, 0, 1, s);
    wall(s, 1.42, 1.9, M.window, 0.05);
    wall(s, 1.9, 1.99, M.boatHull, 0.1, 0, 1, s + 3);
    for (const t of [0.04, 0.5, 0.96]) {
      const x = s * (A[0] + (B[0] - A[0]) * t), z = A[1] + (B[1] - A[1]) * t;
      wood(k, M.boatHull, 0.1, 0.5, 0.1, x, 1.66, z, [0, 0, 0], 2);
    }
    k.part(G.cyl(0.05, 0.05, 1.1, 6), M.woodLight, [s * 1.05, BOAT_DECK + 0.55, 1.55]); // aft roof post
  }
  wood(k, M.boatHull, 1.62, 0.56, 0.1, 0, 1.12, 3.3, [0, 0, 0], 1); // dash front
  k.part(G.box(1.58, 0.5, 0.04), M.window, [0, 1.66, 3.34], [-0.3, 0, 0]); // windshield (glass never casts)
  wood(k, M.boatHull, 0.07, 0.52, 0.07, 0, 1.66, 3.3, [-0.3, 0, 0]);
  wood(k, M.woodDark, 1.5, 0.1, 0.3, 0, 1.36, 3.08, [0, 0, 0], 2); // dash
  k.part(G.torus(0.15, 0.025, 4, 10), M.woodDark, [0.3, 1.52, 2.84], [-0.85, 0, 0]); // steering wheel
  k.part(G.cyl(0.02, 0.02, 0.2, 4), M.steelDark, [0.3, 1.45, 2.92], [-0.85, 0, 0]);
  wood(k, M.woodLight, 1.5, 0.1, 0.38, 0, 1.0, 2.3, [0, 0, 0], 0); // helm bench
  k.part(G.box(1.4, 0.1, 0.34), M.red, [0, 1.09, 2.3]);
  k.part(S.roof, M.boatTrim, [0, 1.99, 0]);
  wood(k, M.woodLight, 2.46, 0.05, 0.08, 0, 1.97, 1.45, [0, 0, 0], 1); // roof edge
  // Life ring on the starboard cabin wall
  { const x = 0.97 + 0.09, z = 2.6;
    k.part(G.torus(0.25, 0.07, 6, 12), M.red, [x, 1.2, z], [0, PI / 2, 0]);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.part(G.box(0.05, 0.1, 0.16), M.white, [x + 0.01, 1.2 + sin(a) * 0.25, z + cos(a) * 0.25], [0, 0, 0]); }
  }
  // Flag, aerial and a mast light on the roof
  k.part(G.cyl(0.018, 0.02, 0.9, 5), M.woodDark, [-0.68, 2.5, 1.7]);
  k.part(G.box(0.62, 0.3, 0.02), M.red, [-0.68 + 0.32, 2.78, 1.7], [0, 0.1, 0]);
  k.part(G.box(0.62, 0.08, 0.025), M.white, [-0.68 + 0.32, 2.78, 1.7], [0, 0.1, 0]);
  k.part(G.cyl(0.008, 0.012, 1.1, 3), M.steelDark, [0.7, 2.55, 1.95]);
  k.part(G.cyl(0.03, 0.03, 0.3, 5), M.steelDark, [0.0, 2.2, 3.25]);
  // Lights: a bow light on a short post, a lantern hanging from the aft post, one on the roof
  const lights = [];
  const lamp = (geo, x, y, z) => { const m = new THREE.Mesh(geo, M.lampGlass); m.position.set(x, y, z); g.add(m); lights.push(m); return m; };
  k.part(G.cyl(0.03, 0.04, 0.5, 5), M.steelDark, [0, BOAT_DECK + 0.45, 4.28]);
  lamp(G.box(0.15, 0.14, 0.15), 0, BOAT_DECK + 0.78, 4.28);
  k.part(G.cone(0.13, 0.1, 4), M.steelDark, [0, BOAT_DECK + 0.9, 4.28], [0, PI / 4, 0]);
  k.part(G.torus(0.07, 0.012, 3, 8), M.steelDark, [-1.05, 1.55, 1.55], [0, 0, 0]);
  lamp(G.cyl(0.075, 0.09, 0.2, 6), -1.05, 1.42, 1.55);
  k.part(G.cone(0.1, 0.08, 6), M.steelDark, [-1.05, 1.56, 1.55]);
  lamp(G.sphere(0.09, 6, 4), 0, 2.38, 3.25);

  g.traverse(o => { if (o.isMesh && (o.material === M.window || o.material === M.lampGlass)) o.castShadow = false; });

  // Foam behind the motor: three puffs spreading and fading in turn (their groups stay alive through bakeMeshes).
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Group();
    const mat = M.foam.clone();
    const dk = new Kit(new GroupSink(puff, { castShadow: false }));
    for (const [x, z, r] of [[0, 0, 0.5], [-0.35, -0.2, 0.3], [0.38, -0.12, 0.34], [0.1, -0.42, 0.26]]) dk.part(G.circle(r, 9), mat, [x, 0, z]);
    puff.position.set(MOTOR_X, 0.2, -4.3);
    puff.userData.mat = mat;
    g.add(puff);
    puffs.push(puff);
  }
  g.userData = {
    lights,
    keep: puffs,
    update(t) {
      puffs.forEach((p, i) => {
        const ph = fract(t * 0.42 + i / 3);
        p.position.z = -4.25 - ph * 1.5;
        p.scale.set(0.5 + ph * 1.3, 1, 0.55 + ph * 1.1);
        p.userData.mat.opacity = 0.62 * (1 - ph) * smooth(clamp01(ph * 6));
      });
    },
  };
  g.userData.update(0);
  g.scale.setScalar(scale);
  return g;
}
