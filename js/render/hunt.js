// Hunting view: game animals, flying arrows, the aim reticle and line, puffs, stuck arrows and bundles to pick up.
// Reads the hunt (js/game/hunting.js) and the aim the main loop computes; owns no game rules.
import * as THREE from "three";
import { G, disposeOwnGeometry, bakeMeshes, bakeCycle, showCycle } from "./kit.js";
import { GAME, makeArrow, makeFurBundle, makeFeatherBundle } from "./models/game.js";
import { WILD_BY_ID, makeWild } from "./models/wild.js";
import { standHeight, waterAt } from "../game/terrain.js";
import { GAME_BY_ID, WEAPONS } from "../game/content.js";
const isBow = id => WEAPONS[id]?.kind === "bow";

const MAKERS = Object.fromEntries(GAME.map(g => [g.id, g.make]));
const ANIM_OF = { graze: "graze", walk: "walk", alert: "alert", trot: "walk", flee: "run", wounded: "wounded" };
const BIRD_ANIM_OF = { graze: "peck", walk: "walk", alert: "idle", trot: "walk", flee: "fly", wounded: "fly" };
const PALETTES = { leaf: ["#6f9d58", "#88ad5c", "#a3c476", "#b9a35c", "#8a6242"], feather: ["#efe4cc", "#b9854a", "#9b5a2e", "#ffffff", "#2f6b5a"], dust: ["#d8bf8e", "#c4a676", "#b89a6a"] };
const PUFF_N = 300;
// Two bright eyes of the cave's stalkers (and anything hit by the flashlight beam there): the only thing you see of them in the dark.
const EYE_MAT = new THREE.MeshBasicMaterial({ color: "#fff09a", fog: false });
const LINE_POINTS = 24;

export function createHuntView(scene) {
  const root = new THREE.Group();
  root.name = "hunt";
  scene.add(root);

  // --- Animals ------------------------------------------------------------------------------------------------
  const views = new Map(), warned = new Set();
  const makeFallback = () => { const g = new THREE.Group(); g.update = () => {}; return g; };
  const tumble = new THREE.Box3();
  /** A fresh articulated model of a species: wildlife from models/wild.js, the classic game animals from models/game.js. */
  function buildModel(sp) {
    const make = MAKERS[sp.model];
    if (WILD_BY_ID[sp.model]) return makeWild(sp.model);
    if (typeof make !== "function") { // a species without a model: log once, show a stand-in instead of throwing every frame
      if (!warned.has(sp.id)) { warned.add(sp.id); console.error(`hunt view: no model "${sp.model}" for species "${sp.id}"`); }
      return makeFallback();
    }
    return sp.kind === "bird" ? make({ raiseInFlight: false }) : make();
  }
  // Animals that are not among the closest show a baked, static copy of their pose (a few draw calls instead of ~30 each), shared
  // per species and pose; the close ones stay articulated.
  // Only the closest animals within 13 u stay articulated (~40 draw calls each, a far copy takes 3): the 3 closest, 2 with more
  // than 4 animals within 20 u and 1 with more than 6 (a ring of 12 cost 262 calls at dusk, budget 250).
  const NEAR_DIST = 13, CROWD_DIST = 20, templates = new Map();
  const nearMax = crowd => (crowd > 6 ? 1 : crowd > 4 ? 2 : 3);
  function farCopy(sp, pose) {
    const key = `${sp.id}:${pose}`;
    let t = templates.get(key);
    if (!t) { // moving poses become a flipbook of a few baked frames, still ones a single frame
      t = bakeCycle(buildModel(sp), pose, at => { const m = buildModel(sp); m.update?.(0, at, pose); return bakeMeshes(m) ?? m; });
      templates.set(key, t);
    }
    return t.clone();
  }
  function createView(a) {
    const sp = GAME_BY_ID[a.speciesId];
    const model = buildModel(sp);
    const wrap = new THREE.Group(), inner = new THREE.Group();
    inner.add(model);
    wrap.add(inner);
    root.add(wrap);
    let eyes = null;
    if (sp.danger?.stalk) {
      eyes = new THREE.Group();
      for (const side of [-1, 1]) { const e = new THREE.Mesh(G.sphere(0.05, 6, 5), EYE_MAT); e.position.set(side * 0.1, 0, 0); eyes.add(e); }
      eyes.position.set(0, (sp.height ?? 1.2) * 0.8, (sp.body?.cz ?? 0) + (sp.body?.rz ?? 0.8) * 0.98);
      wrap.add(eyes);
    }
    const v = { wrap, inner, model, eyes, far: null, farKey: null, pose: WILD_BY_ID[sp.model]?.pose ?? (sp.kind === "bird" ? BIRD_ANIM_OF : ANIM_OF), downT: 0, phase: Math.random() * 10 };
    views.set(a.id, v);
    return v;
  }
  function syncAnimals(hunt, dt, t) {
    const dark = hunt.ground === "mine";
    const crowd = hunt.animals.reduce((n, a) => n + (a.state !== "down" && a.dist <= CROWD_DIST), 0);
    const near = new Set(hunt.animals.filter(a => a.state !== "down" && a.dist <= NEAR_DIST).sort((p, q) => p.dist - q.dist).slice(0, nearMax(crowd)).map(a => a.id));
    for (const a of hunt.animals) {
      const v = views.get(a.id) ?? createView(a);
      // Swimmers ride the water surface; a downed animal floats there while it drifts to the shore.
      const water = (a.wet && !a.flying) || a.floating ? waterAt(a.x, a.z) : null;
      v.wrap.position.set(a.x, (water ? water.surfaceY + 0.045 : standHeight(a.x, a.z)) + a.y, a.z);
      v.wrap.rotation.y = a.facing;
      if (a.state === "down") {
        v.downT += dt;
        const settle = THREE.MathUtils.smoothstep(v.downT, 0, 0.4);
        v.model.update(dt, 0, "down");
        v.inner.rotation.z = -(1 - settle) * Math.PI / 2;
        v.inner.position.y = 0;
        if (settle < 1) v.inner.position.y = v.wrap.position.y - tumble.setFromObject(v.inner, true).min.y;
        continue;
      }
      const swimming = a.wet && !a.flying && !!water;
      const pose = swimming ? "swim" : a.sleeping && a.state === "graze" ? "sleep" : v.pose[a.state] ?? "idle";
      if (v.eyes) v.eyes.visible = dark && (a.lit || ((a.state === "stalk" || a.state === "warn" || a.state === "charge") && (t + v.phase) % 6 < 4.2));
      if (!near.has(a.id) && a.dist !== undefined) {
        const key = `${a.speciesId}:${pose}`;
        if (v.farKey !== key) {
          if (v.far) v.inner.remove(v.far);
          v.far = farCopy(GAME_BY_ID[a.speciesId], pose);
          v.farKey = key;
          v.inner.add(v.far);
        }
        v.model.visible = false; v.far.visible = true;
        showCycle(v.far, t + v.phase);
        continue;
      }
      if (v.far) v.far.visible = false;
      v.model.visible = true;
      v.model.update(dt, t + v.phase, pose);
    }
    if (views.size === hunt.animals.length) return;
    const alive = new Set(hunt.animals.map(a => a.id));
    for (const [id, v] of views) if (!alive.has(id)) { root.remove(v.wrap); disposeOwnGeometry(v.model); views.delete(id); } // the far flipbook copy shares the template's geometry, so only the articulated model is freed
  }

  // --- Puffs: leaves, feathers and dust ------------------------------------------------------------------------
  const puffPos = new Float32Array(PUFF_N * 3).fill(-1000), puffCol = new Float32Array(PUFF_N * 3), puffVel = new Float32Array(PUFF_N * 3), puffLife = new Float32Array(PUFF_N);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute("position", new THREE.BufferAttribute(puffPos, 3));
  puffGeo.setAttribute("color", new THREE.BufferAttribute(puffCol, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  { const g = dot.getContext("2d"); g.fillStyle = "#fff"; g.beginPath(); g.arc(16, 16, 14, 0, 6.3); g.fill(); }
  const puffs = new THREE.Points(puffGeo, new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(dot), alphaTest: 0.4, transparent: true }));
  puffs.frustumCulled = false;
  root.add(puffs);
  let puffNext = 0, puffsLive = 0;
  const color = new THREE.Color();
  function puff(x, z, y, kind, n = 24, power = 1) {
    const pal = PALETTES[kind], ground = standHeight(x, z);
    for (let i = 0; i < n; i++) {
      const j = puffNext++ % PUFF_N, ang = Math.random() * 6.28, sp = (0.6 + Math.random() * 1.6) * power;
      puffPos.set([x, ground + y, z], j * 3);
      puffVel.set([Math.cos(ang) * sp, (1 + Math.random() * 2) * power, Math.sin(ang) * sp], j * 3);
      color.set(pal[Math.floor(Math.random() * pal.length)]);
      puffCol.set([color.r, color.g, color.b], j * 3);
      puffLife[j] = 0.7 + Math.random() * 0.6;
    }
    puffsLive = 1.4;
  }
  function updatePuffs(dt) {
    if (puffsLive <= 0) return;
    puffsLive -= dt;
    for (let j = 0; j < PUFF_N; j++) {
      if (puffLife[j] <= 0) continue;
      puffLife[j] -= dt;
      if (puffLife[j] <= 0) { puffPos[j * 3 + 1] = -1000; continue; }
      puffVel[j * 3 + 1] -= 4.5 * dt;
      for (let i = 0; i < 3; i++) puffPos[j * 3 + i] += puffVel[j * 3 + i] * dt;
      puffVel[j * 3] *= 0.97; puffVel[j * 3 + 2] *= 0.97;
      const floor = standHeight(puffPos[j * 3], puffPos[j * 3 + 2]) + 0.05;
      if (puffPos[j * 3 + 1] < floor) { puffPos[j * 3 + 1] = floor; puffVel[j * 3 + 1] = 0; }
    }
    puffGeo.attributes.position.needsUpdate = true;
    puffGeo.attributes.color.needsUpdate = true;
  }

  // --- Projectiles and stuck arrows -----------------------------------------------------------------------------
  const tracerMat = new THREE.MeshBasicMaterial({ color: "#fff3b0" });
  const projViews = new Map(), lastProj = new Map(), stuck = [];
  function syncProjectiles(hunt, dt) {
    const seen = new Set();
    for (const p of hunt.projectiles) {
      seen.add(p.id);
      let m = projViews.get(p.id);
      if (!m) {
        m = isBow(p.wid) ? makeArrow() : new THREE.Mesh(G.box(0.04, 0.04, 2.4), tracerMat);
        root.add(m);
        projViews.set(p.id, m);
      }
      const y = standHeight(p.x, p.z) + p.y;
      const prev = lastProj.get(p.id) ?? { x: p.fromX, y: standHeight(p.fromX, p.fromZ) + 1.1, z: p.fromZ };
      m.position.set(p.x, y, p.z);
      const dx = p.x - prev.x, dy = y - prev.y, dz = p.z - prev.z;
      if (dx * dx + dy * dy + dz * dz > 1e-8) m.lookAt(p.x + dx, y + dy, p.z + dz);
      lastProj.set(p.id, { x: p.x, y, z: p.z });
    }
    for (const [id, m] of projViews) if (!seen.has(id)) { root.remove(m); disposeOwnGeometry(m); projViews.delete(id); lastProj.delete(id); }
    for (let i = stuck.length - 1; i >= 0; i--) {
      stuck[i].life -= dt;
      if (stuck[i].life <= 0) { root.remove(stuck[i].mesh); disposeOwnGeometry(stuck[i].mesh); stuck.splice(i, 1); }
    }
  }
  function stickArrow(x, z, y, lookX, lookZ, pitch = null) {
    const mesh = makeArrow(), ground = standHeight(x, z);
    mesh.position.set(x, ground + y, z);
    if (pitch === null) mesh.lookAt(lookX, ground + y, lookZ);
    else mesh.rotation.set(pitch, Math.random() * 6.28, 0);
    root.add(mesh);
    stuck.push({ mesh, life: 6 });
    if (stuck.length > 8) { const old = stuck.shift().mesh; root.remove(old); disposeOwnGeometry(old); }
  }

  /** Visual reactions to the hunt's events (sounds and texts are the main loop's). */
  function onEvents(events) {
    for (const e of events) {
      const bird = e.speciesId && GAME_BY_ID[e.speciesId]?.kind === "bird";
      if (e.type === "hit") puff(e.x, e.z, 0.8, bird ? "feather" : "leaf", 8, 0.7);
      else if (e.type === "down") puff(e.x, e.z, 0.5, bird ? "feather" : "leaf", 30, 1.1);
      else if (e.type === "miss") {
        puff(e.x, e.z, 0.1, "dust", 8, 0.5);
        if (isBow(e.weapon)) stickArrow(e.x, e.z, 0.25, 0, 0, 0.9);
      } else if (e.type === "blocked") {
        puff(e.x, e.z, 1.0, "leaf", 12, 0.6);
        if (isBow(e.weapon)) stickArrow(e.x - (e.dirX ?? 0) * 0.5, e.z - (e.dirZ ?? 0) * 0.5, 1.0, e.x + (e.dirX ?? 0), e.z + (e.dirZ ?? 0));
      }
    }
  }

  // --- Bundles to pick up -------------------------------------------------------------------------------------
  const bundleViews = new Map();
  function syncBundles(bundles, t) {
    for (const b of bundles) {
      let m = bundleViews.get(b.id);
      if (!m) {
        const species = GAME_BY_ID[b.speciesId ?? (b.item?.kind === "game" ? b.item.speciesId : null)];
        m = species?.kind === "bird" ? makeFeatherBundle() : makeFurBundle(); // a dropped fish lies in a plain bundle too
        m.scale.setScalar(2.6); // big enough to spot from the game camera
        m.rotation.y = Math.random() * 6.28;
        root.add(m);
        bundleViews.set(b.id, m);
      }
      m.position.set(b.x, standHeight(b.x, b.z) + 0.03 + Math.sin(t * 2 + (b.item?.uid ?? b.id)) * 0.03, b.z);
    }
    if (bundleViews.size === bundles.length) return;
    const keep = new Set(bundles.map(b => b.id));
    for (const [id, m] of bundleViews) if (!keep.has(id)) { root.remove(m); disposeOwnGeometry(m); bundleViews.delete(id); }
  }

  // --- Reticle and aim line -----------------------------------------------------------------------------------
  const ringMat = (c, opacity) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const reticleGeo = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2);
  const reticlePos = reticleGeo.attributes.position, RETICLE_DIRS = [];
  for (let i = 0; i < reticlePos.count; i++) {   // unit direction per vertex, so the stroke can keep a constant width at any radius
    const x = reticlePos.getX(i), z = reticlePos.getZ(i), l = Math.hypot(x, z) || 1;
    RETICLE_DIRS.push(x / l, z / l, l > 0.95);
  }
  const reticle = new THREE.Mesh(reticleGeo, ringMat("#fff7e0", 0.95));
  const STROKE = 0.05, TOO_FAR = new THREE.Color("#a39a8a"), tint = new THREE.Color();
  function shapeReticle(r) {
    const inner = Math.max(0, r - Math.min(STROKE, r * 0.5));
    for (let i = 0; i < reticlePos.count; i++) {
      const k = RETICLE_DIRS[i * 3 + 2] ? r : inner;
      reticlePos.setXYZ(i, RETICLE_DIRS[i * 3] * k, 0, RETICLE_DIRS[i * 3 + 1] * k);
    }
    reticlePos.needsUpdate = true;
  }
  reticle.renderOrder = 30;
  const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12).rotateX(-Math.PI / 2), ringMat("#fff7e0", 1));
  reticleDot.renderOrder = 31;
  const rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.995, 1, 96).rotateX(-Math.PI / 2), ringMat("#e2b34a", 0.35));
  rangeRing.renderOrder = 10;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: LINE_POINTS }, () => new THREE.Vector3())),
    new THREE.LineBasicMaterial({ color: "#fff7e0", transparent: true, opacity: 0.5, depthTest: false }));
  line.renderOrder = 25;
  line.frustumCulled = false;
  for (const m of [reticle, reticleDot, rangeRing, line]) { m.visible = false; root.add(m); }

  /** aim: null (hidden) or { x, z, spread, fade (0..1, out of range), from: {x, z}, range, color, line: [{x, y, z}] | null, blocked }. */
  function setAim(aim) {
    const on = !!aim;
    const fade = on ? (aim.fade ?? 1) : 0;
    reticle.visible = reticleDot.visible = on && fade > 0.02;
    rangeRing.visible = on;
    line.visible = on && !!aim.line;
    if (!on) return;
    const gy = standHeight(aim.x, aim.z);
    reticle.position.set(aim.x, gy + 0.07, aim.z);
    if (reticle.visible) shapeReticle(aim.spread);
    tint.set(aim.color).lerp(TOO_FAR, 1 - fade);
    reticle.material.color.copy(tint);
    reticle.material.opacity = 0.95 * fade;
    reticleDot.position.set(aim.x, gy + 0.08, aim.z);
    reticleDot.material.color.copy(tint);
    reticleDot.material.opacity = fade;
    rangeRing.position.set(aim.from.x, standHeight(aim.from.x, aim.from.z) + 0.06, aim.from.z);
    rangeRing.scale.set(aim.range, 1, aim.range);
    if (!aim.line) return;
    const pos = line.geometry.attributes.position;
    for (let i = 0; i < LINE_POINTS; i++) {
      const p = aim.line[Math.min(i, aim.line.length - 1)];
      pos.setXYZ(i, p.x, standHeight(p.x, p.z) + p.y, p.z);
    }
    pos.needsUpdate = true;
    line.material.color.set(aim.blocked ? "#e0392b" : "#fff7e0");
    line.material.opacity = aim.blocked ? 0.95 : 0.55;
  }

  return {
    LINE_POINTS,
    /** Per frame: sync animals, shots and bundles; events are this frame's hunt events. */
    update(hunt, { dt, t, events = [], bundles = [] }) {
      root.visible = true;
      if (hunt) {
        syncAnimals(hunt, dt, t);
        syncProjectiles(hunt, dt);
        onEvents(events);
      }
      syncBundles(bundles, t);
      updatePuffs(dt);
    },
    setAim,
    hide() { root.visible = false; },
  };
}
