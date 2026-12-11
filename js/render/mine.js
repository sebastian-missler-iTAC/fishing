// The Old Mine view (js/game/mine.js has the layout and rules): a dark cave built from rock blocks around the open floor,
// an old rail line with a rusted cart and timber arches, stalagmites, the black lake with slow ripples, glow-worms, drips and the
// cold light of the door. Lights stay in the scene all the time and only change intensity (adding or removing a light would
// recompile every material); the meshes hide when the player is elsewhere. Reads only the player's position.
import * as THREE from "three";
import { G, Kit, Batch, TIME } from "./kit.js";
import { WATER_MARKS } from "./waterStyle.js";
import { bareChunks, timber as handCut } from "./models/sceneryShapes.js";
import { MINE, SHAPES, PILLARS, LAKE, LAKE_Y, ROOST, DOOR, MINE_SPOTS, CARVED_STONE, FALLS_INSIDE, wallSamples } from "../game/mine.js";

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...o });
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const CAM = { x: 9 / Math.hypot(9, 22), z: 22 / Math.hypot(9, 22) }; // horizontal direction from the player toward the camera
const DOT = document.createElement("canvas");
DOT.width = DOT.height = 32;
{ const g = DOT.getContext("2d"), grad = g.createRadialGradient(16, 16, 0, 16, 16, 15); grad.addColorStop(0, "#fff"); grad.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = grad; g.fillRect(0, 0, 32, 32); }

export function createMineView(scene) {
  const rand = lcg(0x6d1e);
  const root = new THREE.Group();
  root.name = "old-mine";
  root.position.set(MINE.cx, 0, MINE.cz);
  root.visible = false;
  scene.add(root);

  const floorA = std("#464347"), floorB = std("#36363e"), rockA = std("#59575c"), rockB = std("#41454d"), rockC = std("#65615d"), rockPale = std("#8b8475");
  const timber = std("#5a4330"), timberDark = std("#3f2f22"), iron = std("#6a5a52", { roughness: 0.7 }), rust = std("#7a4a30"), guano = std("#26262a");
  const glowCyan = new THREE.MeshBasicMaterial({ color: "#7fe8ff", fog: false }), glowPink = new THREE.MeshBasicMaterial({ color: "#d9a0ff", fog: false });
  // A faint cold glow from the way out, not a solid panel: dim, see-through and never written to depth.
  const daylight = new THREE.MeshBasicMaterial({ color: "#8fa6bb", transparent: true, opacity: 0.32, depthWrite: false, fog: false });

  const batch = new Batch(), k = new Kit(batch);

  // --- Floor ---------------------------------------------------------------------------------------------------
  SHAPES.forEach((s, i) => {
    const mat = i % 2 ? floorA : floorB;
    if (s.zone === "lake") { // the lake chamber's floor has the lake cut out of it: the water sits in a sunken basin
      const floor = new THREE.Shape().absellipse(s.x, -s.z, s.rx, s.rz, 0, Math.PI * 2);
      floor.holes.push(new THREE.Path(LAKE.map(([x, z]) => new THREE.Vector2(x, -z))));
      k.part(new THREE.ShapeGeometry(floor, 40).rotateX(-Math.PI / 2), mat, [0, 0, 0]);
    } else if (s.t === "e") k.part(G.circle(1, 32), mat, [s.x, 0.0, s.z], [0, 0, 0], [s.rx, 1, s.rz]);
    else {
      const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
      k.push((s.ax + s.bx) / 2, 0, (s.az + s.bz) / 2, -Math.atan2(dz, dx));
      k.part(G.box(len, 0.1, s.w * 2), mat, [0, -0.05, 0]);
      k.pop();
      for (const [x, z] of [[s.ax, s.az], [s.bx, s.bz]]) k.part(G.circle(1, 18), mat, [x, 0, z], [0, 0, 0], [s.w, 1, s.w]);
    }
  });
  // A few loose stones on the floor.
  for (let i = 0; i < 70; i++) {
    const s = SHAPES[Math.floor(rand() * SHAPES.length)];
    let x, z;
    if (s.t === "e") { const a = rand() * 6.28, r = Math.sqrt(rand()) * 0.85; x = s.x + Math.cos(a) * s.rx * r; z = s.z + Math.sin(a) * s.rz * r; }
    else { const u = rand(); x = s.ax + (s.bx - s.ax) * u + (rand() - 0.5) * s.w; z = s.az + (s.bz - s.az) * u + (rand() - 0.5) * s.w; }
    const r = 0.1 + rand() * 0.2;
    k.part(G.dodeca(1), rand() < 0.5 ? rockB : rockA, [x, r * 0.3, z], [rand() * 3, rand() * 3, 0], [r * 1.3, r * 0.8, r]);
  }
  k.part(G.circle(1, 20), guano, [ROOST.x, 0.012, ROOST.z + 1], [0, 0, 0], [3.4, 1, 2.4]); // the bats' droppings

  // --- Walls: rock blocks around the rim. Walls facing the camera stay low (a cutaway), the others stand tall. -----------
  const walls = wallSamples(1.25);
  for (const [i, w] of walls.entries()) {
    if (Math.abs(w.x - DOOR.x) < 1.9 && w.z > DOOR.z - 2) continue; // the doorway
    if (Math.abs(w.x - FALLS_INSIDE.x) < 2.0 && w.z < FALLS_INSIDE.z + 0.6) continue; // the rear opening behind the falls
    const f = w.nx * CAM.x + w.nz * CAM.z; // 1: the wall faces the camera
    const h = f > 0.55 ? 0.8 + rand() * 0.6 : f > 0.2 ? 2.1 + rand() * 0.7 : 4 + rand() * 1.2;
    const pick = rand(), mat = pick < 0.4 ? rockA : pick < 0.75 ? rockB : rockC;
    const out = 0.55 + rand() * 0.35, r = 1.05 + rand() * 0.35;
    k.part(bareChunks[i % bareChunks.length], mat, [w.x + w.nx * out, h / 2 - 0.15, w.z + w.nz * out],
      [rand() * 0.32, rand() * 6, rand() * 0.32], [r, h / 2 + 0.1, r]);
    if (h > 3) k.part(G.dodeca(1), rand() < 0.5 ? rockB : rockA, [w.x + w.nx * (out + 1.7), h / 2, w.z + w.nz * (out + 1.7)], [rand() * 3, rand() * 6, 0], [1.5, h / 2 + 0.6, 1.5]); // a second row closes the gaps
    // Narrow, asymmetric bedding shows along the far wall, under the broad rock silhouettes.
    if (h > 3 && i % 3 !== 2) {
      const lay = Math.atan2(w.nx, w.nz), x = w.x + w.nx * 0.12, z = w.z + w.nz * 0.12;
      const y = h * 0.55 + Math.sin(w.x * 0.3 + w.z * 0.16) * 0.33;
      k.part(G.dodeca(1), i % 3 ? rockC : rockPale, [x, y, z], [0, lay, 0.09], [r * 0.86, 0.10, 0.31]);
      k.part(G.dodeca(1), rockB, [x, y - 0.24, z], [0, lay, 0.09], [r * 0.8, 0.14, 0.25]);
    }
  }

  // --- Stalagmites ---------------------------------------------------------------------------------------------
  for (const [x, z, r] of PILLARS) {
    k.part(G.dodeca(1), rockB, [x, 0.25, z], [0.4, rand() * 6, 0], [r * 1.25, 0.35, r * 1.25]);
    k.part(G.cone(r, 2.5, 7), rockPale, [x, 1.25, z], [0, rand() * 6, 0]);
    k.part(G.cone(r * 0.45, 1.3, 6), rockPale, [x + r * 0.9, 0.65, z + r * 0.3], [0, 0, 0.1]);
  }

  // --- The old rail line and timber arches along the entrance tunnel -------------------------------------------------
  const line = [[0, 30], [0, 28], [1.5, 19.5], [0, 10], [0, 6]];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
    k.push(ax, 0, az, ry);
    for (let u = 0.5; u < len; u += 0.95) k.part(G.box(0.22, 0.08, 1.15), timberDark, [u, 0.05, 0]); // ties
    for (const side of [-0.38, 0.38]) k.part(G.box(len, 0.07, 0.07), iron, [len / 2, 0.12, side]);
    k.pop();
  }
  for (const [ax, az, bx, bz] of [[0, 28, 1.5, 19.5], [1.5, 19.5, 0, 10]]) {
    const dx = bx - ax, dz = bz - az, ry = -Math.atan2(dz, dx);
    for (const u of [0.25, 0.7]) {
      k.push(ax + dx * u, 0, az + dz * u, ry);
      for (const side of [-1.65, 1.65]) {
        k.part(handCut(0.28, 2.5, 0.28), timber, [0, 1.25, side]);
        k.part(handCut(0.14, 0.65, 0.14), timber, [0, 2.22, side * 0.83], [Math.sign(side) * 0.65, 0, 0]);
      }
      k.part(handCut(0.3, 0.3, 4.2, 1), timberDark, [0, 2.55, 0]);
      k.pop();
    }
  }
  // A rusted cart that never made it out.
  k.push(-8, 0, 6.2, 0.5);
  k.part(G.box(1.5, 0.6, 0.95), rust, [0, 0.55, 0]);
  k.part(G.box(1.4, 0.1, 0.85), rockB, [0, 0.82, 0]);
  for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) k.part(G.cyl(0.2, 0.2, 0.08, 8), iron, [x, 0.2, z * 0.95], [Math.PI / 2, 0, 0]);
  for (const [x, z, r] of [[-0.3, 0, 0.25], [0.25, 0.1, 0.2], [0.05, -0.15, 0.22]]) k.part(G.dodeca(1), rockPale, [x, 0.95, z], [x * 5, 1, 0], [r, r * 0.7, r]);
  k.pop();

  // --- The door ------------------------------------------------------------------------------------------------------
  for (const s of [-1, 1]) k.part(G.box(0.3, 2.7, 0.32), timber, [s * 1.45, 1.35, DOOR.z]);
  k.part(G.box(3.4, 0.34, 0.4), timberDark, [0, 2.8, DOOR.z]);
  k.part(G.box(2.6, 2.6, 0.06), daylight, [0, 1.3, DOOR.z + 0.35]); // the world outside, a faint cold glow

  // --- The rear exit of the Seep Chamber (behind Skyfall Falls): timber frame, a leaning ladder, wet stones ------------------------------
  const FX = FALLS_INSIDE.x, FZ = FALLS_INSIDE.z - 0.5; // the frame stands just behind the exit spot, against the north wall
  for (const s of [-1, 1]) {
    k.part(G.box(0.3, 2.9, 0.32), timber, [FX + s * 1.5, 1.45, FZ]);
    k.part(G.box(0.55, 0.25, 0.6), rockB, [FX + s * 1.5, 0.1, FZ]); // footing
    k.part(G.box(0.12, 1.0, 0.16), timberDark, [FX + s * 1.1, 2.45, FZ + 0.05], [0, 0, s * 0.8]); // corner brace
  }
  k.part(G.box(3.6, 0.36, 0.42), timberDark, [FX, 2.95, FZ]);
  k.part(G.box(2.9, 0.12, 0.26), timber, [FX, 2.62, FZ + 0.04]);
  k.part(G.box(3.4, 0.2, 0.2), timber, [FX, 2.52, FZ + 0.22], [0, 0, 0.02]);
  for (const s of [-1, 1]) k.part(G.box(0.1, 3.1, 0.12), timberDark, [FX + s * 0.42, 1.3, FZ + 0.42], [-0.13, 0, 0]); // ladder rails leaning on the lintel
  for (let i = 0; i < 6; i++) k.part(G.box(0.86, 0.07, 0.1), timber, [FX, 0.35 + i * 0.4, FZ + 0.44 - i * 0.052]); // rungs
  for (const [x, z, r] of [[-1.4, 0.7, 0.4], [1.6, 0.9, 0.35], [-2.1, 1.6, 0.28], [2.3, 1.7, 0.3], [0.2, 1.4, 0.22]]) k.part(G.dodeca(1), rockB, [FX + x, r * 0.35, FZ + z], [x, 1, 0], [r * 1.3, r * 0.7, r]); // wet stones
  // The light and the water that spill in through it: a faint see-through curtain of streaks, a soft glare and a pale pool on the floor.
  const curtainTex = (() => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 128;
    const g = c.getContext("2d");
    const v = g.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, "rgba(220,240,255,0.55)"); v.addColorStop(1, "rgba(150,200,235,0.3)");
    g.fillStyle = v; g.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(255,255,255,${0.18 + (i % 3) * 0.12})`;
      g.fillRect(i * 4 + (i % 2), (i * 37) % 90, 1.6, 26 + (i * 13) % 50);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: curtainTex, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
  curtain.position.set(FX, 1.4, FZ - 0.55);
  root.add(curtain);
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ color: "#cfe6ff", map: new THREE.CanvasTexture(DOT), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glare.position.set(FX, 1.5, FZ + 0.25);
  glare.scale.set(7, 5, 1);
  root.add(glare);
  const spill = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#a9d2f0", transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  spill.position.set(FX, 0.03, FZ + 1.9);
  spill.scale.set(3.3, 1, 2.4);
  root.add(spill);
  const MISTS = 22, mistSeed = Array.from({ length: MISTS }, () => [rand(), rand(), rand()]), mistPos = new Float32Array(MISTS * 3);
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({ color: "#d7ecff", size: 0.9, map: new THREE.CanvasTexture(DOT), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  mist.frustumCulled = false;
  root.add(mist);

  // --- Glow crystals around the lake and the den -------------------------------------------------------------------------
  for (const [x, z, n, mat] of [[35.5, -8.4, 5, glowCyan], [48.5, 3.2, 4, glowCyan], [FALLS_INSIDE.x - 3.4, -19.4, 3, glowCyan], [FALLS_INSIDE.x + 3.3, -22.2, 3, glowCyan], [41, 8.7, 4, glowPink], [-37, -12, 3, glowCyan], [-49.5, -9.5, 4, glowPink], [-34, 12, 3, glowCyan]]) {
    for (let i = 0; i < n; i++) k.part(G.cone(0.08 + rand() * 0.07, 0.35 + rand() * 0.5, 5), mat, [x + (rand() - 0.5) * 1.6, 0.2, z + (rand() - 0.5) * 1.2], [(rand() - 0.5) * 0.4, 0, (rand() - 0.5) * 0.4]);
  }

  // --- The two treasures' surroundings: faint amber and cyan glows so they can be found in the dark ------------------------------
  const glowAmber = new THREE.MeshBasicMaterial({ color: "#ffcf7a", fog: false });
  const journalAt = [MINE_SPOTS.secret_miners_journal.x - MINE.cx, MINE_SPOTS.secret_miners_journal.z - MINE.cz];
  const cacheAt = [MINE_SPOTS.secret_prospector_cache.x - MINE.cx, MINE_SPOTS.secret_prospector_cache.z - MINE.cz];
  for (const [x, z, n, mat] of [[journalAt[0] + 1.3, journalAt[1] - 1.1, 5, glowCyan], [journalAt[0] - 0.9, journalAt[1] + 1.6, 3, glowAmber], [cacheAt[0] - 1.0, cacheAt[1] + 0.4, 3, glowPink]]) {
    for (let i = 0; i < n; i++) k.part(G.cone(0.07 + rand() * 0.06, 0.3 + rand() * 0.45, 5), mat, [x + (rand() - 0.5) * 1.1, 0.18, z + (rand() - 0.5) * 0.9], [(rand() - 0.5) * 0.4, 0, (rand() - 0.5) * 0.4]);
  }
  // A standing slab with a carved heart: "A + R" (the lantern keeper and the mapmaker of the old letters), tucked by the ledge.
  k.push(CARVED_STONE.x, 0, CARVED_STONE.z, 0.1);
  k.part(G.box(0.9, 1.15, 0.2), rockPale, [0, 0.575, 0], [0, 0, 0.03]);
  k.part(G.cone(0.38, 0.34, 4), rockPale, [0, 1.3, 0], [0, Math.PI / 4, 0], [1.2, 1, 0.45]);
  k.part(G.box(1.1, 0.2, 0.5), rockB, [0, 0.1, 0.05]);
  k.pop();
  // Wet stones along the lake's edge.
  for (let i = 0; i < LAKE.length; i++) {
    const [ax, az] = LAKE[i], [bx, bz] = LAKE[(i + 1) % LAKE.length];
    for (let u = 0; u < 1; u += 0.34) k.part(G.dodeca(1), rockB, [ax + (bx - ax) * u, 0.06, az + (bz - az) * u], [rand() * 3, rand() * 3, 0], [0.32, 0.2, 0.3]);
  }

  const rock = batch.build({ castShadow: false, receiveShadow: false, bake: true });
  root.add(rock);

  // The carving: a canvas plane on the slab's front (the camera's side).
  {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(0,0,0,0)"; g.clearRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(38,34,34,0.9)"; g.fillStyle = "rgba(38,34,34,0.85)"; g.lineWidth = 6; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(64, 104); g.bezierCurveTo(8, 66, 30, 14, 64, 44); g.bezierCurveTo(98, 14, 120, 66, 64, 104); g.stroke();
    g.font = "bold 30px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("A+R", 64, 58);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    face.position.set(CARVED_STONE.x + 0.02, 0.72, CARVED_STONE.z + 0.125);
    face.rotation.y = 0.1;
    root.add(face);
  }
  // Soft halos (additive sprites, no lights): the journal's lantern and the cache's tin lamp.
  const halos = [[journalAt[0] - 0.68, 1.22, journalAt[1] - 0.03, 3.4], [cacheAt[0] + 0.76, 0.2, cacheAt[1] - 0.2, 1.5]].map(([x, y, z, size]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color: "#ffb860", map: new THREE.CanvasTexture(DOT), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.set(x, y, z);
    sp.scale.setScalar(size);
    root.add(sp);
    return sp;
  });

  // --- The lake --------------------------------------------------------------------------------------------------------
  const lakeShape = new THREE.Shape(LAKE.map(([x, z]) => new THREE.Vector2(x, -z)));
  const lakeGeo = new THREE.ShapeGeometry(lakeShape).rotateX(-Math.PI / 2);
  // The basin under the water: a dark bed and steep stone sides down from the floor's cut edge.
  const BED = -0.9, bedMat = std("#101b20"), sideMat = std("#262a30", { side: THREE.DoubleSide });
  const bed = new THREE.Mesh(lakeGeo.clone(), bedMat);
  bed.position.y = BED;
  root.add(bed);
  const sidePos = [];
  for (let i = 0; i < LAKE.length; i++) {
    const [ax, az] = LAKE[i], [bx, bz] = LAKE[(i + 1) % LAKE.length];
    sidePos.push(ax, 0, az, bx, 0, bz, ax, BED, az, bx, 0, bz, bx, BED, bz, ax, BED, az);
  }
  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute("position", new THREE.Float32BufferAttribute(sidePos, 3));
  sideGeo.computeVertexNormals();
  root.add(new THREE.Mesh(sideGeo, sideMat));
  const lakeMat = new THREE.MeshStandardMaterial({ color: "#142d35", emissive: "#1d4550", emissiveIntensity: 0.78, roughness: 0.53, metalness: 0.04, transparent: true, opacity: 0.88 });
  // Still water in the dark: deep in the middle, lighter toward the shallow rim, with slow shimmering ripple lines of the
  // glow-worm light drifting across it.
  {
    const cx = LAKE.reduce((n, p) => n + p[0], 0) / LAKE.length, cz = LAKE.reduce((n, p) => n + p[1], 0) / LAKE.length;
    const rx = Math.max(...LAKE.map(p => Math.abs(p[0] - cx))), rz = Math.max(...LAKE.map(p => Math.abs(p[1] - cz)));
    lakeMat.customProgramCacheKey = () => "world-painted-mine-lake";
    lakeMat.onBeforeCompile = shader => {
      shader.uniforms.uTime = TIME;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vLakeP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vLakeP = position.xz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nuniform float uTime;\nvarying vec2 vLakeP;\n${WATER_MARKS}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          vec2 q = (vLakeP - vec2(${cx.toFixed(2)}, ${cz.toFixed(2)})) / vec2(${rx.toFixed(2)}, ${rz.toFixed(2)});
          float rim = smoothstep(0.45, 1.0, length(q));
          vec2 uv = vec2((vLakeP.x + vLakeP.y * 0.40) * 0.47, vLakeP.y * 0.88 - vLakeP.x * 0.09);
          float shimmer = waterMark(uv + vec2(uTime * 0.048, -uTime * 0.024), length(fwidth(vLakeP)) * 0.20, uTime * 0.62);
          float drift = 0.05 * sin(vLakeP.x * 1.14 + vLakeP.y * 0.66 + uTime * 0.48);
          totalEmissiveRadiance *= 0.38 + 0.9 * rim + drift;
          totalEmissiveRadiance += vec3(0.18, 0.36, 0.42) * shimmer * (0.11 + 0.32 * rim);
          diffuseColor.a = mix(0.95, 0.78, rim);`);
    };
  }
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.position.y = LAKE_Y;
  root.add(lake);
  const lakeCx = LAKE.reduce((n, p) => n + p[0], 0) / LAKE.length, lakeCz = LAKE.reduce((n, p) => n + p[1], 0) / LAKE.length;
  const rings = Array.from({ length: 4 }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: "#9fdcec", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 28).rotateX(-Math.PI / 2), mat);
    m.position.y = LAKE_Y + 0.02;
    root.add(m);
    return { m, mat, t: -i * 1.7, x: 0, z: 0 };
  });

  // --- Glow-worms over the lake and the gallery, and drips -------------------------------------------------------------
  const WORMS = 46, wormBase = new Float32Array(WORMS * 3), wormPos = new Float32Array(WORMS * 3);
  for (let i = 0; i < WORMS; i++) {
    const inLake = i < 28;
    wormBase[i * 3] = inLake ? lakeCx + (rand() - 0.5) * 14 : (rand() - 0.5) * 22;
    wormBase[i * 3 + 1] = 0.9 + rand() * 2.6;
    wormBase[i * 3 + 2] = inLake ? lakeCz + (rand() - 0.5) * 9 : -2 + (rand() - 0.5) * 16;
  }
  const wormGeo = new THREE.BufferGeometry();
  wormGeo.setAttribute("position", new THREE.BufferAttribute(wormPos, 3));
  const worms = new THREE.Points(wormGeo, new THREE.PointsMaterial({ color: "#8ff0ff", size: 0.28, map: new THREE.CanvasTexture(DOT), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  worms.frustumCulled = false;
  root.add(worms);
  const DRIPS = 10, dripPos = new Float32Array(DRIPS * 3).fill(-50), dripState = Array.from({ length: DRIPS }, () => ({ t: -rand() * 6, x: 0, z: 0, fall: 0.8 + rand() * 0.3 }));
  const dripGeo = new THREE.BufferGeometry();
  dripGeo.setAttribute("position", new THREE.BufferAttribute(dripPos, 3));
  const drips = new THREE.Points(dripGeo, new THREE.PointsMaterial({ color: "#bfe6ff", size: 0.14, map: new THREE.CanvasTexture(DOT), transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
  drips.frustumCulled = false;
  root.add(drips);

  // --- Lights (always in the scene; intensity 0 elsewhere) ------------------------------------------------------------------
  const lamp = new THREE.PointLight("#ffcf94", 0, 13, 1.5); // the soft pool of the player's own lamp
  const doorLight = new THREE.PointLight("#b5d2ff", 0, 17, 1.4);
  doorLight.position.set(MINE.cx + DOOR.x, 1.9, MINE.cz + DOOR.z - 2.2);
  const lakeLight = new THREE.PointLight("#4fd6e6", 0, 20, 1.5);
  lakeLight.position.set(MINE.cx + lakeCx, 1.3, MINE.cz + lakeCz);
  scene.add(lamp, doorLight, lakeLight);

  function update({ active, player, elapsed, dt }) {
    root.visible = active;
    lamp.intensity = active ? 8 : 0;
    doorLight.intensity = active ? 11 + Math.sin(elapsed * 1.3) * 0.6 : 0;
    lakeLight.intensity = active ? 5 + Math.sin(elapsed * 0.9) * 0.8 : 0;
    halos.forEach((h, i) => { h.material.opacity = 0.42 + Math.sin(elapsed * 1.9 + i * 2.1) * 0.1; });
    if (!active) return;
    // the exit behind the falls: the curtain's streaks slide down, the glare breathes, the mist drifts up and in
    curtainTex.offset.set(Math.sin(elapsed * 0.4) * 0.03, -elapsed * 0.18);
    glare.material.opacity = 0.36 + Math.sin(elapsed * 1.1) * 0.06;
    spill.material.opacity = 0.15 + Math.sin(elapsed * 0.8 + 1) * 0.03;
    for (let i = 0; i < MISTS; i++) {
      const [a, b, c] = mistSeed[i], u = (elapsed * 0.09 + c) % 1;
      mistPos[i * 3] = FALLS_INSIDE.x + (a - 0.5) * 4.2 + Math.sin(elapsed * 0.5 + i) * 0.35;
      mistPos[i * 3 + 1] = 0.3 + u * 2.4;
      mistPos[i * 3 + 2] = FALLS_INSIDE.z - 0.1 + b * 3.4 - u * 0.4;
    }
    mistGeo.attributes.position.needsUpdate = true;
    mist.material.opacity = 0.2 + Math.sin(elapsed * 0.7) * 0.04;
    lamp.position.set(player.x, 2.35, player.z);
    // ripples: a slow ring now and then at a random spot on the lake
    for (const r of rings) {
      r.t += dt;
      if (r.t > 6.5) { r.t = 0; const a = Math.random() * 6.28, d = Math.random() * 5; r.x = lakeCx + Math.cos(a) * d * 1.4; r.z = lakeCz + Math.sin(a) * d * 0.9; }
      const u = r.t / 3.2;
      r.m.visible = u >= 0 && u < 1;
      if (r.m.visible) { r.m.position.x = r.x; r.m.position.z = r.z; r.m.scale.setScalar(0.2 + u * 2.4); r.mat.opacity = 0.5 * (1 - u) * Math.min(1, u * 8); }
    }
    for (let i = 0; i < WORMS; i++) {
      wormPos[i * 3] = wormBase[i * 3] + Math.sin(elapsed * 0.35 + i * 1.7) * 0.7;
      wormPos[i * 3 + 1] = wormBase[i * 3 + 1] + Math.sin(elapsed * 0.5 + i) * 0.25;
      wormPos[i * 3 + 2] = wormBase[i * 3 + 2] + Math.cos(elapsed * 0.3 + i * 2.3) * 0.7;
    }
    wormGeo.attributes.position.needsUpdate = true;
    worms.material.opacity = 0.55 + Math.sin(elapsed * 1.7) * 0.2;
    for (let i = 0; i < DRIPS; i++) {
      const d = dripState[i];
      d.t += dt;
      if (d.t < 0) { dripPos[i * 3 + 1] = -50; continue; }
      if (d.t > d.fall + 3 || d.x === 0) { d.t = 0; const a = Math.random() * 6.28, r = 2 + Math.random() * 9; d.x = player.x - MINE.cx + Math.cos(a) * r; d.z = player.z - MINE.cz + Math.sin(a) * r * 0.8; } // a new drip above a spot near the player
      const u = d.t / d.fall;
      dripPos[i * 3] = d.x; dripPos[i * 3 + 2] = d.z;
      dripPos[i * 3 + 1] = u < 1 ? 5 - u * u * 5 : -50;
    }
    dripGeo.attributes.position.needsUpdate = true;
  }

  return { root, update, lamp, doorLight, lakeLight };
}
