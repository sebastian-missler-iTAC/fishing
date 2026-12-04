// Standalone hunting prototype. Logic: js/game/hunting.js. Everything here is view, input and HUD.
import * as THREE from "three";
import { createMaterials, Batch, Kit, G, TIME, WIND } from "../js/render/kit.js";
import { tree, bush, rock, grassTuft, flowerCluster, fern, mushrooms, makePlayer, animateCharacter } from "../js/render/models.js";
import { makeDeer, makeRabbit, makeMountainGoat, makeFox } from "../js/render/models/wildlife.js";
import { createRng } from "../js/game/rng.js";
import { createHunt, WEAPONS, ANIMALS_DEMO, TIME_BUCKETS, aimSpread, animalZone, firstObstacle, shotHeight } from "../js/game/hunting.js";

const HALF = 60, BOUNDS = { minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF };
const CAMERA_OFFSET = new THREE.Vector3(9, 26, 22);
const FWD = new THREE.Vector2(-CAMERA_OFFSET.x, -CAMERA_OFFSET.z).normalize(); // screen-up on the ground
const RIGHT = new THREE.Vector2(-FWD.y, FWD.x);
const RELOAD = { bow: 0.7, rifle: 1.1 };
const SPEED = 6.5, SNEAK = 0.55;
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------------------------------------------------
// Renderer, camera, light
// ---------------------------------------------------------------------------------------------------------
const canvas = $("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#aedcee");
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 320);
const hemi = new THREE.HemisphereLight("#dcecf6", "#7e8c58", 1);
const sun = new THREE.DirectionalLight("#fff6e6", 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);
const LOOKS = {
  dawn: { bg: "#f1c8a6", sun: "#ffcf9a", sunI: 1.9, hemiI: 0.85, sky: "#f6dcc8" },
  day: { bg: "#aedcee", sun: "#fff6e6", sunI: 2.5, hemiI: 1, sky: "#dcecf6" },
  dusk: { bg: "#e5a07a", sun: "#ffb070", sunI: 1.6, hemiI: 0.75, sky: "#f0c4a8" },
  night: { bg: "#1d2a46", sun: "#8fa8ff", sunI: 0.55, hemiI: 0.5, sky: "#5a6c9a" },
};
function applyLook(bucket) {
  const l = LOOKS[bucket];
  scene.background.set(l.bg);
  sun.color.set(l.sun); sun.intensity = l.sunI;
  hemi.intensity = l.hemiI; hemi.color.set(l.sky);
}

// ---------------------------------------------------------------------------------------------------------
// World: flat grass patch with clearings, trees, bushes and rocks. Trees and rocks block movement.
// ---------------------------------------------------------------------------------------------------------
const M = createMaterials();
const wrng = createRng(2024);
const obstacles = [], grid = new Map();
const CELL = 4;
const cellKey = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
function addObstacle(x, z, r, h) {
  const o = h === undefined ? { x, z, r } : { x, z, r, h };
  obstacles.push(o);
  const key = cellKey(x, z);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(o);
}
function walkable(x, z, pad = 0.35) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
    for (const o of grid.get(`${i},${j}`) ?? []) if (Math.hypot(x - o.x, z - o.z) < o.r + pad) return false;
  }
  return true;
}
const clearings = [[0, 0, 12], [-28, 20, 10], [30, -22, 12], [22, 30, 9], [-30, -28, 11], [2, -40, 9], [-44, 2, 8], [45, 8, 8], [-8, 42, 8]];
const inClearing = (x, z, k = 1) => clearings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r * k);

{
  const ground = new THREE.PlaneGeometry(HALF * 2 + 40, HALF * 2 + 40, 70, 70).rotateX(-Math.PI / 2);
  const col = new Float32Array(ground.attributes.position.count * 3), c = new THREE.Color(), a = new THREE.Color("#8fb56a"), b = new THREE.Color("#7aa35c"), l = new THREE.Color("#a3c476");
  for (let i = 0; i < ground.attributes.position.count; i++) {
    const x = ground.attributes.position.getX(i), z = ground.attributes.position.getZ(i);
    const n = (Math.sin(x * 0.21) + Math.sin(z * 0.17 + 1) + Math.sin((x + z) * 0.09)) / 6 + 0.5;
    c.copy(a).lerp(b, n);
    if (inClearing(x, z)) c.lerp(l, 0.45);
    col.set([c.r, c.g, c.b], i * 3);
  }
  ground.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);

  const batch = new Batch(), k = new Kit(batch);
  const R = HALF + 14;
  for (let i = 0; i < 700; i++) {
    const x = wrng.range(-R, R), z = wrng.range(-R, R), inside = Math.abs(x) < HALF && Math.abs(z) < HALF;
    if (inClearing(x, z) || (!inside && Math.random() < 0.2)) continue;
    if (inside && i > 340) continue;
    const kind = wrng.pick(["oak", "pine", "pine", "birch", "oak"]), s = wrng.range(0.9, 1.45);
    if (!walkable(x, z, 1.4)) continue;
    k.push(x, 0, z, wrng.range(0, 6.28)); tree(k, M, kind, s); k.pop();
    addObstacle(x, z, 0.45 * s);
  }
  for (let i = 0; i < 170; i++) {
    const x = wrng.range(-R, R), z = wrng.range(-R, R);
    if (inClearing(x, z, 0.75)) continue;
    k.push(x, 0, z, wrng.range(0, 6.28)); bush(k, M, wrng.range(0.8, 1.3), i); k.pop();
  }
  for (let i = 0; i < 40; i++) {
    const x = wrng.range(-HALF, HALF), z = wrng.range(-HALF, HALF), s = wrng.range(0.6, 1.2);
    if (inClearing(x, z, 0.5) || !walkable(x, z, 1.5)) continue;
    k.push(x, 0, z); rock(k, M, s, i); k.pop();
    addObstacle(x, z, 0.85 * s, 1.3 + 0.3 * s); // Tall enough to stop flat rifle shots; a high arrow arc can still clear it.
  }
  for (let i = 0; i < 520; i++) {
    const x = wrng.range(-R, R), z = wrng.range(-R, R);
    k.push(x, 0, z); grassTuft(k, M, 0, 0, i); k.pop();
  }
  for (let i = 0; i < 90; i++) {
    const [cx, cz, r] = wrng.pick(clearings), a2 = wrng.range(0, 6.28), d = wrng.range(1, r);
    k.push(cx + Math.cos(a2) * d, 0, cz + Math.sin(a2) * d); flowerCluster(k, M, i); k.pop();
  }
  for (let i = 0; i < 60; i++) {
    const x = wrng.range(-HALF, HALF), z = wrng.range(-HALF, HALF);
    k.push(x, 0, z); (i % 3 ? fern : mushrooms)(k, M, i); k.pop();
  }
  scene.add(batch.build({ bake: true }));
}

// ---------------------------------------------------------------------------------------------------------
// Player and weapons
// ---------------------------------------------------------------------------------------------------------
const rig = makePlayer();
rig.rod.visible = false;
scene.add(rig.root);
const matOf = (hex, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, flatShading: true, ...extra });
function stick(parent, a, b, r, material) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
  const m = new THREE.Mesh(G.cyl(r, r, d.length(), 5), material);
  m.position.copy(va).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  parent.add(m);
}
const weaponModels = { bow: new THREE.Group(), rifle: new THREE.Group() };
{
  const wood = matOf("#8a5a36"), string = matOf("#f2e6cc"), metal = matOf("#3c3f44", { metalness: 0.4 }), stock = matOf("#a8784e");
  const pts = [];
  for (let i = 0; i <= 8; i++) { const y = -0.55 + (i * 1.1) / 8; pts.push([0, y, 0.14 * (1 - (y / 0.55) ** 2)]); }
  for (let i = 0; i < 8; i++) stick(weaponModels.bow, pts[i], pts[i + 1], 0.022, wood);
  stick(weaponModels.bow, [0, -0.55, 0], [0, 0.55, 0], 0.005, string);
  const body = new THREE.Mesh(G.box(0.07, 0.1, 0.55), stock);
  body.position.set(0, 0, -0.05); body.castShadow = true;
  const barrel = new THREE.Mesh(G.cyl(0.025, 0.025, 0.7, 6), metal);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.04, 0.5); barrel.castShadow = true;
  weaponModels.rifle.add(body, barrel);
}
const weaponMount = new THREE.Group();
weaponMount.position.set(0.2, 1.12, 0.38);
rig.root.add(weaponMount);
const flash = new THREE.Mesh(G.sphere(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffe9a0", transparent: true, opacity: 0.9 }));
flash.position.set(0, 0.05, 1.0); flash.visible = false;
weaponMount.add(flash);

// ---------------------------------------------------------------------------------------------------------
// Animal views
// ---------------------------------------------------------------------------------------------------------
const tintCache = new Map();
function tint(root, hex, amount) {
  const target = new THREE.Color(hex);
  root.traverse(o => {
    if (!o.isMesh) return;
    const key = o.material.uuid + hex + amount;
    if (!tintCache.has(key)) {
      const m = o.material.clone();
      const lum = m.color.r * 0.3 + m.color.g * 0.6 + m.color.b * 0.1;
      if (lum > 0.12) m.color.lerp(target, amount);
      tintCache.set(key, m);
    }
    o.material = tintCache.get(key);
  });
  return root;
}
function makePheasant() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.position.y = 0.26;
  const part = (parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const copper = matOf("#9b5a2e"), dark = matOf("#5a3320"), green = matOf("#2f6b5a"), cream = matOf("#efe4cc"), red = matOf("#c0392b"), tailM = matOf("#b9854a"), legM = matOf("#b08a5a"), beakM = matOf("#e2b34a");
  part(body, G.sphere(1, 8, 6), copper, 0, 0, 0, 0.15, 0.14, 0.27);
  part(body, G.sphere(1, 7, 5), dark, 0, -0.03, 0.1, 0.12, 0.1, 0.14);
  const neck = new THREE.Group();
  neck.position.set(0, 0.07, 0.2);
  body.add(neck);
  part(neck, G.sphere(1, 7, 5), cream, 0, 0.03, 0.01, 0.065, 0.05, 0.065);
  const head = new THREE.Group();
  head.position.set(0, 0.1, 0.05);
  neck.add(head);
  part(head, G.sphere(1, 7, 5), green, 0, 0, 0, 0.065, 0.065, 0.075);
  for (const s of [-1, 1]) part(head, G.sphere(1, 5, 4), red, s * 0.045, -0.005, 0.03, 0.025, 0.03, 0.025);
  part(head, G.cone(0.025, 0.07, 4), beakM, 0, -0.01, 0.1).rotation.x = Math.PI / 2;
  part(body, G.cone(0.06, 0.6, 5), tailM, 0, 0.05, -0.5).rotation.x = -Math.PI / 2 + 0.12;
  const legs = [-1, 1].map(s => {
    const leg = new THREE.Group();
    leg.position.set(s * 0.05, -0.08, 0.02);
    body.add(leg);
    part(leg, G.cyl(0.012, 0.012, 0.2, 4), legM, 0, -0.1, 0);
    return leg;
  });
  const wings = [-1, 1].map(s => {
    const w = new THREE.Group();
    w.position.set(s * 0.13, 0.05, 0);
    body.add(w);
    part(w, G.sphere(1, 6, 4), copper, s * 0.12, 0, 0, 0.14, 0.02, 0.2);
    return w;
  });
  root.update = (dt, t, state) => {
    const fly = state === "fly", walk = state === "walk";
    wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (fly ? Math.sin(t * 30) * 0.9 + 0.3 : -0.15); });
    legs.forEach((l, i) => { l.rotation.x = walk ? Math.sin(t * 9 + i * Math.PI) * 0.6 : fly ? 0.9 : 0; });
    body.rotation.x = fly ? -0.4 : 0;
    neck.rotation.x = state === "idle" ? Math.max(0, Math.sin(t * 1.7)) * 0.9 : walk ? Math.sin(t * 9) * 0.1 : -0.1;
  };
  return root;
}
const MODELS = {
  hare: () => { const m = makeRabbit(); m.scale.setScalar(1.1); return m; },
  roe: () => makeDeer(),
  fox: () => makeFox(),
  boar: () => { const m = tint(makeMountainGoat(), "#3f322a", 0.82); m.scale.set(1.2, 0.85, 1.3); return m; },
  stag: () => { const m = tint(makeDeer(), "#f6f3ec", 0.8); m.scale.setScalar(1.2); return m; },
  pheasant: makePheasant,
};
const LIE_H = { hare: 0.3, roe: 1.0, fox: 0.5, boar: 0.75, stag: 1.2, pheasant: 0.2 };
const SPECIES_COLOR = { hare: "#b08a66", roe: "#c98a52", fox: "#d8602a", boar: "#5a4a40", stag: "#f4f0e8", pheasant: "#2f6b5a" };
const views = new Map();
function createView(a) {
  const wrap = new THREE.Group(), inner = new THREE.Group(), model = MODELS[a.speciesId]();
  inner.add(model); wrap.add(inner);
  scene.add(wrap);
  const dbg = new THREE.Group();
  dbg.visible = false;
  wrap.add(dbg);
  const v = { wrap, inner, model, downT: 0, dbg, a, t: Math.random() * 10 };
  views.set(a.id, v);
  return v;
}

// Debug zone outlines (unit circle scaled to each ellipse).
const circleGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * 6.2832), 0, Math.sin((i / 48) * 6.2832))));
const dbgMats = { body: new THREE.LineBasicMaterial({ color: "#3fbf6a", depthTest: false }), vital: new THREE.LineBasicMaterial({ color: "#e0453a", depthTest: false }), alert: new THREE.LineBasicMaterial({ color: "#e2b34a", transparent: true, opacity: 0.6, depthTest: false }) };
const dbgLines = [];
function dbgLine(kind) {
  const l = new THREE.LineLoop(circleGeo, dbgMats[kind]);
  l.renderOrder = 20;
  scene.add(l);
  dbgLines.push(l);
  return l;
}

// ---------------------------------------------------------------------------------------------------------
// Effects: puffs (leaves/feathers/dust), projectiles, bundles, ground rings
// ---------------------------------------------------------------------------------------------------------
const PUFF_N = 400;
const puffPos = new Float32Array(PUFF_N * 3).fill(-100), puffCol = new Float32Array(PUFF_N * 3), puffVel = new Float32Array(PUFF_N * 3), puffLife = new Float32Array(PUFF_N);
const puffGeo = new THREE.BufferGeometry();
puffGeo.setAttribute("position", new THREE.BufferAttribute(puffPos, 3));
puffGeo.setAttribute("color", new THREE.BufferAttribute(puffCol, 3));
const dot = document.createElement("canvas");
dot.width = dot.height = 32;
{ const g = dot.getContext("2d"); g.fillStyle = "#fff"; g.beginPath(); g.arc(16, 16, 14, 0, 6.3); g.fill(); }
const puffs = new THREE.Points(puffGeo, new THREE.PointsMaterial({ size: 8, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(dot), alphaTest: 0.4, transparent: true }));
puffs.frustumCulled = false;
scene.add(puffs);
let puffNext = 0;
const PALETTES = { leaf: ["#6f9d58", "#88ad5c", "#a3c476", "#b9a35c", "#8a6242"], feather: ["#efe4cc", "#b9854a", "#9b5a2e", "#ffffff", "#2f6b5a"], dust: ["#d8bf8e", "#c4a676", "#b89a6a"] };
function puff(x, z, y, kind, n = 24, power = 1) {
  const pal = PALETTES[kind], c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const j = puffNext++ % PUFF_N, ang = Math.random() * 6.28, sp = (0.6 + Math.random() * 1.6) * power;
    puffPos.set([x, y, z], j * 3);
    puffVel.set([Math.cos(ang) * sp, (1 + Math.random() * 2) * power, Math.sin(ang) * sp], j * 3);
    c.set(pal[Math.floor(Math.random() * pal.length)]);
    puffCol.set([c.r, c.g, c.b], j * 3);
    puffLife[j] = 0.7 + Math.random() * 0.6;
  }
}
function updatePuffs(dt) {
  for (let j = 0; j < PUFF_N; j++) {
    if (puffLife[j] <= 0) continue;
    puffLife[j] -= dt;
    if (puffLife[j] <= 0) { puffPos[j * 3 + 1] = -100; continue; }
    puffVel[j * 3 + 1] -= 4.5 * dt;
    for (let i = 0; i < 3; i++) puffPos[j * 3 + i] += puffVel[j * 3 + i] * dt;
    puffVel[j * 3] *= 0.97; puffVel[j * 3 + 2] *= 0.97;
    if (puffPos[j * 3 + 1] < 0.05) { puffPos[j * 3 + 1] = 0.05; puffVel[j * 3 + 1] = 0; }
  }
  puffGeo.attributes.position.needsUpdate = true;
  puffGeo.attributes.color.needsUpdate = true;
}

function arrowMesh() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(G.cyl(0.018, 0.018, 0.9, 4), matOf("#c9a274"));
  shaft.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(G.cone(0.05, 0.14, 4), matOf("#555a60"));
  head.rotation.x = Math.PI / 2; head.position.z = 0.5;
  const fletch = new THREE.Mesh(G.box(0.01, 0.1, 0.16), matOf("#c9463d"));
  fletch.position.z = -0.4;
  g.add(shaft, head, fletch);
  return g;
}
const tracerMat = new THREE.MeshBasicMaterial({ color: "#fff3b0" });
const projViews = new Map();
const lastProj = new Map();
const stuck = [];

function bundleMesh(speciesId) {
  const g = new THREE.Group();
  const cloth = new THREE.Mesh(G.ico(1, 1), matOf("#e8dcc0"));
  cloth.scale.set(0.34, 0.22, 0.28); cloth.position.y = 0.2; cloth.castShadow = true;
  const knot = new THREE.Mesh(G.sphere(0.09, 6, 4), matOf("#d4c4a0"));
  knot.position.y = 0.42;
  const tag = new THREE.Mesh(G.sphere(0.07, 6, 4), matOf(SPECIES_COLOR[speciesId]));
  tag.position.set(0.18, 0.42, 0.04);
  const pole = new THREE.Mesh(G.cyl(0.015, 0.015, 0.8, 4), matOf("#8a5a36"));
  pole.rotation.z = Math.PI / 2; pole.position.y = 0.34; pole.castShadow = true;
  g.add(cloth, knot, tag, pole);
  return g;
}
const bundles = [];

const ringMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
const ringGeo = (inner = 0.93) => new THREE.RingGeometry(inner, 1, 64).rotateX(-Math.PI / 2);
function ring(color, opacity, inner, order) {
  const m = new THREE.Mesh(ringGeo(inner), ringMat(color, opacity));
  m.renderOrder = order; m.position.y = 0.07;
  scene.add(m);
  return m;
}
const reticle = ring("#fff7e0", 0.95, 0.9, 30);
const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12).rotateX(-Math.PI / 2), ringMat("#fff7e0", 1));
reticleDot.renderOrder = 31; reticleDot.position.y = 0.08;
scene.add(reticleDot);
const rangeNear = ring("#e2b34a", 0.35, 0.995, 10), rangeFar = ring("#c9463d", 0.2, 0.995, 10);
const aimArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: "#fff7e0", transparent: true, opacity: 0.5, depthTest: false }));
aimArc.renderOrder = 25; aimArc.frustumCulled = false; aimArc.visible = false;
scene.add(aimArc);
const noiseRings = [];

// ---------------------------------------------------------------------------------------------------------
// Audio (tiny WebAudio sounds, created on first gesture)
// ---------------------------------------------------------------------------------------------------------
let ac = null;
function audio() {
  if (!ac) { try { ac = new AudioContext(); } catch { return null; } }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
function noiseBurst(a, dur, f0, f1, gain, type = "lowpass") {
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = type;
  f.frequency.setValueAtTime(f0, a.currentTime); f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  src.connect(f).connect(g).connect(a.destination); src.start();
}
function tone(a, type, f0, f1, dur, gain) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
function sfx(kind) {
  const a = audio();
  if (!a) return;
  if (kind === "bow") { tone(a, "triangle", 340, 150, 0.2, 0.12); noiseBurst(a, 0.06, 4000, 1500, 0.05, "highpass"); }
  else if (kind === "rifle") { noiseBurst(a, 0.4, 3000, 250, 0.5); tone(a, "sine", 80, 40, 0.25, 0.5); }
  else if (kind === "thud") { tone(a, "sine", 130, 50, 0.16, 0.3); noiseBurst(a, 0.07, 1200, 300, 0.12); }
  else if (kind === "pickup") { tone(a, "sine", 520, 540, 0.1, 0.1); setTimeout(() => tone(a, "sine", 700, 720, 0.12, 0.1), 90); }
}

// ---------------------------------------------------------------------------------------------------------
// State, hunt
// ---------------------------------------------------------------------------------------------------------
const rng = createRng(Date.now() & 0xffff);
const hunt = createHunt(rng, { bounds: BOUNDS, isWalkable: (x, z) => walkable(x, z, 0.4), bucket: "dusk", obstacles });
const state = {
  weapon: "bow", aiming: false, aimTime: 0, reload: 0, elapsed: 0,
  player: { x: 0, z: 6, facing: Math.PI, moving: false, sneak: false },
  aim: { x: 0, z: 0 }, aimOverride: null, mouseAt: 0, ndc: new THREE.Vector2(), mouseDown: false,
  bag: {}, log: [], debug: false, shake: 0,
  wind: { dir: 200, strength: 1, gusty: false, dx: 0, dz: 0, speed: 0 },
};
const keys = new Set();
rig.root.position.set(state.player.x, 0, state.player.z);

function logLine(text, cls = "") {
  state.log.unshift({ text, cls });
  state.log.length = Math.min(state.log.length, 6);
  $("log").innerHTML = state.log.map(l => `<div class="${l.cls}">${l.text}</div>`).join("");
}
let toastTimer = 0;
function toast(text) {
  const el = $("toast");
  el.textContent = text; el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = 0; }, 1500);
}
const nameOf = id => ANIMALS_DEMO[id].name.toLowerCase();

// ---------------------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit3 = new THREE.Vector3();
addEventListener("pointermove", e => {
  const r = canvas.getBoundingClientRect();
  state.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  state.mouseAt = performance.now();
  state.aimOverride = null;
});
canvas.addEventListener("pointerdown", e => { if (e.button === 0) { audio(); beginAim(); } });
addEventListener("pointerup", e => { if (e.button === 0) endAim(); });
addEventListener("keydown", e => {
  if (e.target.matches("input, select, textarea")) return;
  if (e.code === "Space") { e.preventDefault(); if (!e.repeat) { audio(); beginAim(); } return; }
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "KeyQ") switchWeapon();
  if (e.code === "KeyE") pickUp(true);
});
addEventListener("keyup", e => {
  if (e.code === "Space") endAim();
  keys.delete(e.code);
});
addEventListener("blur", () => { keys.clear(); state.aiming = false; state.aimTime = 0; });

function beginAim() { if (state.reload <= 0) { state.aiming = true; state.aimTime = 0; } }
function endAim() {
  if (!state.aiming) return;
  state.aiming = false;
  doFire();
}
function switchWeapon() {
  state.weapon = state.weapon === "bow" ? "rifle" : "bow";
  state.aimTime = 0;
  syncWeaponUi();
}
function doFire() {
  if (state.reload > 0) return null;
  const w = WEAPONS[state.weapon], pl = state.player;
  const p = hunt.fire(w, { from: { x: pl.x, z: pl.z }, target: { x: state.aim.x, z: state.aim.z }, aimTime: state.aimTime, moving: pl.moving });
  state.reload = RELOAD[w.id];
  state.aimTime = 0;
  return p;
}

// ---------------------------------------------------------------------------------------------------------
// Per-frame logic
// ---------------------------------------------------------------------------------------------------------
const camLook = new THREE.Vector3(), camPos = new THREE.Vector3(0, 0, 6).add(CAMERA_OFFSET);
let walkClock = 0, camInit = false;

function moveInput() {
  const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const r = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const v = new THREE.Vector2().addScaledVector(FWD, f).addScaledVector(RIGHT, r);
  return v.lengthSq() > 0 ? v.normalize() : null;
}

function computeAim() {
  const pl = state.player, w = WEAPONS[state.weapon];
  if (state.aimOverride) { state.aim.x = state.aimOverride.x; state.aim.z = state.aimOverride.z; return "override"; }
  if (performance.now() - state.mouseAt < 4000) {
    ray.setFromCamera(state.ndc, camera);
    if (ray.ray.intersectPlane(groundPlane, hit3)) { state.aim.x = hit3.x; state.aim.z = hit3.z; }
    return "mouse";
  }
  // Keyboard: reticle ahead of the player, lightly snapping to the closest animal inside a ~25 degree cone.
  const dist = Math.min(10, w.range * 0.8), fx = Math.sin(pl.facing), fz = Math.cos(pl.facing);
  let ax = pl.x + fx * dist, az = pl.z + fz * dist, best = 1e9;
  for (const a of hunt.animals) {
    if (a.state === "down") continue;
    const dx = a.x - pl.x, dz = a.z - pl.z, d = Math.hypot(dx, dz);
    if (d < 1 || d > w.falloff + 4) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
    if (ang < 0.436 && ang * d < best) { best = ang * d; ax = a.x; az = a.z; }
  }
  state.aim.x = ax; state.aim.z = az;
  return "keyboard";
}

function windNow(t) {
  const wd = state.wind, rad = (wd.dir * Math.PI) / 180;
  wd.dx = Math.cos(rad); wd.dz = Math.sin(rad);
  wd.speed = Math.max(0, wd.strength * (wd.gusty ? 1 + 0.7 * Math.sin(t * 0.7) * Math.sin(t * 1.9 + 1) : 1));
  WIND.value = 0.5 + wd.speed * 0.4;
}

function tick(dt) {
  state.elapsed += dt;
  const t = state.elapsed;
  TIME.value = t;
  const pl = state.player, w = WEAPONS[state.weapon];
  state.reload = Math.max(0, state.reload - dt);
  windNow(t);

  const dir = moveInput();
  pl.sneak = keys.has("ShiftLeft") || keys.has("ShiftRight");
  pl.moving = !!dir;
  if (dir) {
    const sp = SPEED * (pl.sneak ? SNEAK : 1) * dt;
    const nx = pl.x + dir.x * sp, nz = pl.z + dir.y * sp;
    if (walkable(nx, nz, 0.45)) { pl.x = nx; pl.z = nz; }
    else if (walkable(nx, pl.z, 0.45)) pl.x = nx;
    else if (walkable(pl.x, nz, 0.45)) pl.z = nz;
    pl.x = Math.max(BOUNDS.minX + 1, Math.min(BOUNDS.maxX - 1, pl.x));
    pl.z = Math.max(BOUNDS.minZ + 1, Math.min(BOUNDS.maxZ - 1, pl.z));
  }
  camera.updateMatrixWorld();
  const mode = computeAim();
  // Facing: toward the reticle in mouse mode and while aiming, otherwise the way we walk.
  let want = pl.facing;
  if (mode !== "keyboard" || state.aiming) want = Math.atan2(state.aim.x - pl.x, state.aim.z - pl.z);
  else if (dir) want = Math.atan2(dir.x, dir.y);
  let dA = ((want - pl.facing + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  pl.facing += dA * Math.min(1, dt * 14);

  if (state.aiming && !pl.moving) state.aimTime += dt;
  else if (pl.moving) state.aimTime = 0;

  const out = hunt.update(dt, { player: { x: pl.x, z: pl.z, moving: pl.moving, sneak: pl.sneak }, wind: state.wind });
  handleEvents(out.events);
  syncAnimals(dt, t);
  syncProjectiles(dt);
  pickUp(false);
  updatePuffs(dt);

  // Player rig
  rig.root.position.set(pl.x, 0, pl.z);
  rig.root.rotation.y = pl.facing;
  walkClock += dt * (pl.sneak ? 0.6 : 1);
  animateCharacter(rig, walkClock, pl.moving ? "walk" : "idle");
  if (pl.sneak) { rig.body.position.y -= 0.16; rig.torso.rotation.x = 0.3; } else rig.torso.rotation.x = 0;
  for (const id in weaponModels) { const on = id === state.weapon; if (on && !weaponModels[id].parent) weaponMount.add(weaponModels[id]); if (!on && weaponModels[id].parent) weaponMount.remove(weaponModels[id]); }
  flash.visible = flash.visible && state.reload > RELOAD.rifle - 0.07 && state.weapon === "rifle";

  // Reticle + range rings
  const dist = Math.hypot(state.aim.x - pl.x, state.aim.z - pl.z);
  const spread = aimSpread(w, { aimTime: state.aiming ? state.aimTime : 0, moving: pl.moving, dist });
  const over = hunt.animalAt(state.aim.x, state.aim.z, 0.35);
  reticle.position.set(state.aim.x, 0.07, state.aim.z);
  reticle.scale.set(spread, 1, spread);
  reticle.material.color.set(over ? "#ff6a4a" : state.reload > 0 ? "#b5a98d" : "#fff7e0");
  reticleDot.position.set(state.aim.x, 0.08, state.aim.z);
  reticleDot.material.color.copy(reticle.material.color);
  rangeNear.position.set(pl.x, 0.06, pl.z); rangeNear.scale.set(w.range, 1, w.range);
  rangeFar.position.set(pl.x, 0.06, pl.z); rangeFar.scale.set(w.falloff, 1, w.falloff);
  aimArc.visible = state.aiming;
  if (state.aiming) {
    // Line of fire: a tree or rock between the player and the reticle catches the shot, so the line turns red and stops there.
    const probe = { flight: dist, dist }, blockAt = firstObstacle(obstacles, pl.x, pl.z, state.aim.x, state.aim.z, t => shotHeight(probe, w, t));
    state.blocked = !!blockAt;
    const lineEnd = blockAt ? blockAt.t : 1;
    // The line follows the shot's real path and ends on the ground at the reticle centre (or at the obstacle).
    const pos = aimArc.geometry.attributes.position, n = pos.count;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * lineEnd;
      pos.setXYZ(i, pl.x + (state.aim.x - pl.x) * u, shotHeight(probe, w, u), pl.z + (state.aim.z - pl.z) * u);
    }
    pos.needsUpdate = true;
    aimArc.material.color.set(state.blocked ? "#e0392b" : "#fff7e0");
    aimArc.material.opacity = state.blocked ? 0.95 : 0.5;
  }
  state.spread = spread;
  state.overAnimal = !!over;

  // Camera
  const aspect = canvas.clientWidth / canvas.clientHeight, vh = Math.max(19, 15 / aspect);
  Object.assign(camera, { left: (-vh * aspect) / 2, right: (vh * aspect) / 2, top: vh / 2, bottom: -vh / 2 });
  camera.updateProjectionMatrix();
  const target = new THREE.Vector3(pl.x, 0, pl.z).add(CAMERA_OFFSET);
  if (!camInit) { camPos.copy(target); camInit = true; }
  camPos.lerp(target, Math.min(1, dt * 6));
  state.shake = Math.max(0, state.shake - dt * 3);
  camera.position.copy(camPos);
  camera.position.x += (Math.random() - 0.5) * state.shake * 0.4;
  camera.position.z += (Math.random() - 0.5) * state.shake * 0.4;
  camLook.copy(camPos).sub(CAMERA_OFFSET);
  camera.lookAt(camLook);
  sun.position.copy(camLook).add(new THREE.Vector3(14, 32, 9));
  sun.target.position.copy(camLook);

  // Debug overlays
  updateDebug();
  for (let i = noiseRings.length - 1; i >= 0; i--) {
    const r = noiseRings[i];
    r.t += dt;
    const u = r.t / 0.9;
    if (u >= 1 || !state.debug) { scene.remove(r.mesh); noiseRings.splice(i, 1); continue; }
    r.mesh.scale.set(r.radius * u, 1, r.radius * u);
    r.mesh.material.opacity = 0.5 * (1 - u);
  }
  hud(dt);
}

// Debug lines: one pooled set per animal view (body, vital, alert radius).
function updateDebug() {
  for (const v of views.values()) {
    if (!v.lines) v.lines = { body: dbgLine("body"), vital: dbgLine("vital"), alert: dbgLine("alert") };
    const on = state.debug && v.a.state !== "down";
    for (const k of ["body", "vital", "alert"]) v.lines[k].visible = on;
    if (!on) continue;
    for (const k of ["body", "vital"]) {
      const z = animalZone(v.a, k, hunt.tuning.vitalScale);
      v.lines[k].position.set(z.x, 0.1, z.z);
      v.lines[k].rotation.y = z.facing;
      v.lines[k].scale.set(z.rx, 1, z.rz);
    }
    const pl = state.player, mult = pl.sneak ? 0.7 : pl.moving ? 1.25 : 1, r = v.a.sp.alertRadius * mult;
    v.lines.alert.position.set(v.a.x, 0.1, v.a.z);
    v.lines.alert.scale.set(r, 1, r);
  }
}

const ANIM_OF = { graze: "idle", walk: "walk", alert: "idle", trot: "walk", flee: "flee", wounded: "flee" };
function syncAnimals(dt, t) {
  for (const a of hunt.animals) {
    const v = views.get(a.id) ?? createView(a);
    v.a = a;
    v.wrap.position.set(a.x, a.y, a.z);
    v.wrap.rotation.y = a.facing;
    let anim = ANIM_OF[a.state] ?? "idle";
    const bird = a.sp.kind === "bird";
    if (bird && (a.state === "flee" || a.state === "wounded")) anim = "fly";
    if (a.speciesId === "roe" || a.speciesId === "stag") { if (a.state === "alert") anim = "alert"; }
    if (a.state === "down") {
      v.downT += dt;
      const k = Math.min(1, v.downT / 0.4), th = k * 1.45;
      v.inner.rotation.z = th;
      v.inner.position.x = LIE_H[a.speciesId] * Math.sin(th) * 0.92;
      v.inner.position.y = 0.04;
      continue;
    }
    const slow = a.state === "wounded" ? 0.7 : 1;
    v.model.update?.(dt * slow, t + v.t, anim);
    v.inner.rotation.z = a.limp && !bird ? Math.sin(t * 9) * 0.07 : 0;
    v.inner.position.y = a.limp && !bird ? Math.abs(Math.sin(t * 9)) * -0.03 : 0;
  }
  const alive = new Set(hunt.animals.map(a => a.id));
  for (const [id, v] of views) {
    if (alive.has(id)) continue;
    scene.remove(v.wrap);
    if (v.lines) for (const k in v.lines) { scene.remove(v.lines[k]); dbgLines.splice(dbgLines.indexOf(v.lines[k]), 1); }
    views.delete(id);
  }
}

function syncProjectiles(dt) {
  const seen = new Set();
  for (const p of hunt.projectiles) {
    seen.add(p.id);
    let m = projViews.get(p.id);
    if (!m) {
      if (p.wid === "bow") m = arrowMesh();
      else { m = new THREE.Mesh(G.box(0.04, 0.04, 2.4), tracerMat); }
      scene.add(m);
      projViews.set(p.id, m);
    }
    const prev = lastProj.get(p.id) ?? { x: p.fromX, y: 1.1, z: p.fromZ };
    m.position.set(p.x, p.y, p.z);
    const dx = p.x - prev.x, dy = p.y - prev.y, dz = p.z - prev.z;
    if (dx * dx + dy * dy + dz * dz > 1e-8) m.lookAt(p.x + dx, p.y + dy, p.z + dz);
    lastProj.set(p.id, { x: p.x, y: p.y, z: p.z });
  }
  for (const [id, m] of projViews) if (!seen.has(id)) { scene.remove(m); projViews.delete(id); lastProj.delete(id); }
  for (let i = stuck.length - 1; i >= 0; i--) {
    stuck[i].life -= dt;
    if (stuck[i].life <= 0) { scene.remove(stuck[i].mesh); stuck.splice(i, 1); }
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === "shot") {
      sfx(e.weapon);
      if (e.weapon === "rifle") { flash.visible = true; state.shake = 0.6; }
    } else if (e.type === "noise") {
      if (state.debug) {
        const mesh = ring(e.loud ? "#c9463d" : "#e2b34a", 0.5, 0.97, 12);
        mesh.position.set(e.x, 0.08, e.z);
        noiseRings.push({ mesh, t: 0, radius: e.radius });
      }
    } else if (e.type === "hit") {
      sfx("thud");
      const bird = ANIMALS_DEMO[e.speciesId].kind === "bird";
      puff(e.x, e.z, 0.8, bird ? "feather" : "leaf", 8, 0.7);
      if (e.zone === "vital") logLine(`vital · ${nameOf(e.speciesId)}`, "vital");
      else if (e.quality === "wounded") logLine(`body · wounded ${nameOf(e.speciesId)}`);
      else logLine(`body · ${nameOf(e.speciesId)} (good)`);
    } else if (e.type === "down") {
      const bird = ANIMALS_DEMO[e.speciesId].kind === "bird";
      puff(e.x, e.z, 0.5, bird ? "feather" : "leaf", 30, 1.1);
    } else if (e.type === "miss") {
      puff(e.x, e.z, 0.1, "dust", 8, 0.5);
      logLine("miss", "miss");
      if (e.weapon === "bow") {
        const mesh = arrowMesh();
        mesh.position.set(e.x, 0.25, e.z);
        mesh.rotation.set(0.9, Math.random() * 6.28, 0);
        scene.add(mesh);
        stuck.push({ mesh, life: 5 });
      }
    } else if (e.type === "blocked") {
      sfx("thud");
      puff(e.x, e.z, 1.0, "leaf", 12, 0.6);
      logLine("blocked · hit a tree or rock", "miss");
      if (e.weapon === "bow") {
        const mesh = arrowMesh();
        mesh.position.set(e.x - (e.dirX ?? 0) * 0.5, 1.0, e.z - (e.dirZ ?? 0) * 0.5);
        mesh.lookAt(e.x + (e.dirX ?? 0), 1.0, e.z + (e.dirZ ?? 0));
        scene.add(mesh);
        stuck.push({ mesh, life: 6 });
      }
    } else if (e.type === "scare") {
      logLine(`scared off ${e.count}`, "miss");
    } else if (e.type === "despawn") {
      if (e.reason === "down") {
        const mesh = bundleMesh(e.speciesId);
        mesh.position.set(e.x, 0, e.z);
        mesh.rotation.y = Math.random() * 6.28;
        scene.add(mesh);
        bundles.push({ mesh, x: e.x, z: e.z, speciesId: e.speciesId, quality: e.quality, born: state.elapsed });
      } else if (e.reason === "escaped") logLine(`escaped · wounded ${nameOf(e.speciesId)}`, "miss");
    }
  }
}

function pickUp(byKey) {
  const pl = state.player;
  for (let i = bundles.length - 1; i >= 0; i--) {
    const b = bundles[i], d = Math.hypot(b.x - pl.x, b.z - pl.z);
    b.mesh.position.y = Math.sin((state.elapsed - b.born) * 2) * 0.03 + 0.03;
    if (d < 1.2 || (byKey && d < 3)) {
      state.bag[b.speciesId] = (state.bag[b.speciesId] ?? 0) + 1;
      scene.remove(b.mesh); bundles.splice(i, 1);
      sfx("pickup");
      logLine(`picked up · ${nameOf(b.speciesId)} (${b.quality})`);
      toast(`+ ${ANIMALS_DEMO[b.speciesId].name}`);
      renderBag();
      if (byKey) return;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------------------------------------
function syncWeaponUi() {
  const w = WEAPONS[state.weapon];
  $("wname").textContent = w.name;
  $("wprice").textContent = `${w.price.toLocaleString()} coins`;
}
function renderBag() {
  const ids = Object.keys(state.bag);
  const total = ids.reduce((s, id) => s + state.bag[id] * ANIMALS_DEMO[id].value, 0);
  $("bag").innerHTML = ids.length
    ? ids.map(id => `<div><span>${ANIMALS_DEMO[id].name}</span><b>${state.bag[id]}</b></div>`).join("") + `<div style="opacity:.7"><span>worth</span><span>${total}</span></div>`
    : `<div style="opacity:.55">bag empty</div>`;
}
let hudClock = 0;
function hud(dt) {
  const w = WEAPONS[state.weapon];
  $("aimfill").style.width = `${Math.round((state.aiming && !state.player.moving ? Math.min(1, state.aimTime / w.aimTime) : 0) * 100)}%`;
  hudClock += dt;
  if (hudClock < 0.1) return;
  hudClock = 0;
  const wd = state.wind, sx = wd.dx * RIGHT.x + wd.dz * RIGHT.y, sy = wd.dx * FWD.x + wd.dz * FWD.y;
  $("windg").setAttribute("transform", `rotate(${(Math.atan2(sx, sy) * 180) / Math.PI}) scale(${0.6 + Math.min(wd.speed, 6) / 6 * 0.7})`);
  $("windtext").textContent = `wind ${wd.speed.toFixed(1)} u/s`;
  $("wspread").textContent = `spread r ${state.spread?.toFixed(2)} · ${state.reload > 0 ? "reloading" : state.aiming ? "aiming" : "Q switch weapon"}`;
  const s = hunt.stats, acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const near = hunt.animals.filter(a => a.state !== "down").length;
  $("stats").innerHTML = [
    ["groups / budget", `${hunt.activeGroups()} / ${hunt.tuning.groupBudget}`],
    ["animals", near],
    ["director quiet", hunt.quiet > 0 ? `${Math.ceil(hunt.quiet)} s` : "-"],
    ["pity", hunt.sought ? `${hunt.pity} / ${hunt.tuning.pityN} (${ANIMALS_DEMO[hunt.sought].name})` : "no sought species"],
    ["bucket", hunt.bucket],
    ["shots / hits", `${s.shots} / ${s.hits} (${acc}%)`],
    ["vital / body / miss", `${s.vital} / ${s.body} / ${s.misses}`],
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
}

// ---------------------------------------------------------------------------------------------------------
// Tuning panel
// ---------------------------------------------------------------------------------------------------------
const tune = $("tunebody");
function heading(text) { const h = document.createElement("h4"); h.textContent = text; tune.append(h); }
function slider(label, min, max, step, get, set) {
  const wrap = document.createElement("div");
  wrap.className = "slider";
  const id = `s${Math.random().toString(36).slice(2)}`;
  wrap.innerHTML = `<label for="${id}"><span>${label}</span><b></b></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}">`;
  const input = wrap.querySelector("input"), out = wrap.querySelector("b");
  input.value = get(); out.textContent = (+get()).toFixed(step < 1 ? 2 : 0);
  input.addEventListener("input", () => { set(+input.value); out.textContent = (+input.value).toFixed(step < 1 ? 2 : 0); });
  tune.append(wrap);
  return wrap;
}
function checkbox(label, get, set) {
  const l = document.createElement("label");
  l.style.cssText = "display:flex;gap:6px;align-items:center;margin-top:3px;font-size:12px";
  l.innerHTML = `<input type="checkbox"><span>${label}</span>`;
  const i = l.querySelector("input");
  i.checked = get();
  i.addEventListener("change", () => set(i.checked));
  tune.append(l);
}
function select(label, options, get, set) {
  const l = document.createElement("label");
  l.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:12px";
  l.innerHTML = `<span>${label}</span><select>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>`;
  const s = l.querySelector("select");
  s.value = get();
  s.addEventListener("change", () => set(s.value));
  tune.append(l);
}
const WEAPON_SLIDERS = [["range", 4, 40, 0.5], ["falloff", 6, 50, 0.5], ["baseSpread", 0.4, 4, 0.05], ["minSpread", 0.05, 1.2, 0.05], ["aimTime", 0.2, 2.5, 0.05], ["speed", 8, 200, 1], ["noise", 2, 60, 1]];
for (const id of ["bow", "rifle"]) {
  heading(`${WEAPONS[id].name} (${WEAPONS[id].price} coins)`);
  for (const [key, min, max, step] of WEAPON_SLIDERS) slider(key, min, max, step, () => WEAPONS[id][key], v => { WEAPONS[id][key] = v; });
}
heading("Wind");
slider("strength (u/s)", 0, 8, 0.1, () => state.wind.strength, v => { state.wind.strength = v; });
slider("direction (deg)", 0, 359, 1, () => state.wind.dir, v => { state.wind.dir = v; });
checkbox("gusty", () => state.wind.gusty, v => { state.wind.gusty = v; });
heading("Director");
const T = hunt.tuning;
checkbox("spawning on", () => T.spawning, v => { T.spawning = v; });
slider("group budget", 0, 6, 1, () => T.groupBudget, v => { T.groupBudget = v; });
slider("spawn distance", 15, 45, 1, () => T.spawnDist, v => { T.spawnDist = v; });
slider("interval min (s)", 2, 40, 1, () => T.spawnInterval[0], v => { T.spawnInterval = [v, Math.max(v, T.spawnInterval[1])]; });
slider("interval max (s)", 4, 90, 1, () => T.spawnInterval[1], v => { T.spawnInterval = [Math.min(v, T.spawnInterval[0]), v]; });
slider("pity N", 1, 12, 1, () => T.pityN, v => { T.pityN = v; });
slider("vital zone scale", 0.5, 2.5, 0.05, () => T.vitalScale, v => { T.vitalScale = v; });
select("time of day", TIME_BUCKETS.map(b => [b, b]), () => hunt.bucket, v => { hunt.setBucket(v); applyLook(v); });
select("sought species", [["", "none"], ...Object.values(ANIMALS_DEMO).map(s => [s.id, s.name])], () => hunt.sought ?? "", v => hunt.setSought(v || null));
heading("Tools");
checkbox("debug zones", () => state.debug, v => { state.debug = v; });
const buttons = document.createElement("div");
buttons.className = "buttons";
buttons.innerHTML = `<button id="b-spawn">Spawn now</button><button id="b-copy">Copy values</button><button id="b-reset">Clear animals</button>`;
tune.append(buttons);
const area = document.createElement("textarea");
area.readOnly = true; area.style.display = "none";
tune.append(area);
$("b-spawn").onclick = () => { if (!hunt.spawnNow()) toast("no free spot"); };
$("b-reset").onclick = () => { hunt.reset(); };
$("b-copy").onclick = () => {
  const json = JSON.stringify({
    weapons: Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, Object.fromEntries(WEAPON_SLIDERS.map(([k]) => [k, w[k]]))])),
    wind: { strength: state.wind.strength, dir: state.wind.dir, gusty: state.wind.gusty },
    director: { ...T }, bucket: hunt.bucket, sought: hunt.sought,
  }, null, 2);
  area.value = json; area.style.display = "block";
  navigator.clipboard?.writeText(json).then(() => toast("Copied"), () => toast("Copy blocked: use the text box"));
};
for (const b of document.querySelectorAll("button, select, input")) b.addEventListener("keydown", e => { if (e.code === "Space") e.preventDefault(); });
$("tune").addEventListener("pointerdown", e => e.stopPropagation());

// ---------------------------------------------------------------------------------------------------------
// Loop + test API
// ---------------------------------------------------------------------------------------------------------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w && h) renderer.setSize(w, h, false);
}
addEventListener("resize", resize);
resize();
applyLook(hunt.bucket);
syncWeaponUi();
renderBag();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.huntDemo = {
  hunt, state, views, bundles,
  spawn: (id, x, z, n) => hunt.spawn(id, x, z, n),
  setPlayer: (x, z) => { state.player.x = x; state.player.z = z; camInit = false; },
  aimAt: (x, z) => { state.aimOverride = { x, z }; },
  fire: ({ aimed = false } = {}) => {
    if (aimed) state.aimTime = WEAPONS[state.weapon].aimTime;
    state.reload = 0;
    return doFire();
  },
  step: ms => { for (let t = 0; t < ms; t += 16) tick(0.016); },
};
