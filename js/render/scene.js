// Three.js view of the game state. Holds no gameplay rules; reads plain state each frame.
import * as THREE from "three";
import { WORLD, NPCS, INTERACTIONS } from "../game/world.js";
import { mantelDeer } from "../game/collection.js";
import { FISH_BY_ID, BOAT_PRICE, TRAWLER, HARPOON_GAME, NIBBLE, WEAPONS } from "../game/content.js";
import { dayFraction, bucketProgress } from "../game/time.js";
import { createFauna } from "../game/fauna.js";
import { GUIDE } from "../game/tutorial.js";
import { createGuideWalker } from "../game/guideWalk.js";
import { makeBait } from "./models/bait.js";
import { makePondDucks } from "./models/fauna.js";
import { animatePerson, batchPerson, freezePerson, syncPerson } from "./models/people.js";
import { makeWorldPerson } from "./models/npcs.js";
import { makeWorldPlayer, setHeroBand, disposeHero } from "./models/hero.js";
import { lookKey, defaultLook } from "../game/look.js";
import { createMaterials, TIME, WAVE_GAIN, TRENCH_GAIN, TRENCH_WAVES, G, Kit, Batch, GroupSink, waveHeight, bakeMeshes, skipTinyShadows } from "./kit.js";
import { buildTrench } from "./trench.js";
import { buildEnvironment, buildHome, SEA_Y, LAKE_Y } from "./environment.js";
import { MAP } from "../game/map.js";
import { heightAt, standHeight, waterAt } from "../game/terrain.js";
import * as models from "./models.js";
import { createBoardTexture, createSignTexture } from "./textures.js";
import { createVehicleView } from "./vehicles.js";
import { createFlashlightView } from "./flashlight.js";
import { createWorldGrass } from "./worldGrass.js";
import { createSplashFx } from "./splashFx.js";
import { createBoatWorld } from "./boatWorld.js";
import { NPC_BOATS, SEA_FINDS } from "../game/seaLife.js";
import { animateAt, createLifeView } from "./life.js";
import { createSecretsView } from "./secrets.js";
import { createProjectsView } from "./projects.js";
import { createHuntView } from "./hunt.js";
import { createMineView } from "./mine.js";
import { LAKE_Y as MINE_LAKE_Y } from "../game/mine.js";
import { createFaunaView } from "./fauna.js";
import { createAmbience } from "./ambience.js";
import { makeKeepsake } from "./models/treasure.js";

const CAMERA_OFFSET = new THREE.Vector3(9, 26, 22);
const LINE_POINTS = 14;
// Waters with a still, flat surface (the sea and the boats' waters ride the waves instead).
const STILL_WATERS = new Set(["lake", "forestLake", "river", "forestRiver", "mountainLake", "mine"]);
const MINE_DARK = { bg: new THREE.Color("#040507"), sky: new THREE.Color("#46506e"), ground: new THREE.Color("#17181f") };

// Day palette keyframes over the 0..1 day (Dawn .00-.25, Day .25-.50, Dusk .50-.75, Night .75-1).
const KEYS = [
  { f: 0.0, sky: "#6a6f9a", sun: "#ffb894", sunI: 0.9, hemiSky: "#8594c4", hemiGround: "#4a4656", hemiI: 0.85, lamps: 0.6 },
  { f: 0.08, sky: "#f1b69c", sun: "#ffc79a", sunI: 1.3, hemiSky: "#8fa6d4", hemiGround: "#6a5a64", hemiI: 0.85, lamps: 0.15 },
  { f: 0.2, sky: "#f6d8b4", sun: "#ffe0b8", sunI: 2.0, hemiSky: "#b8cfe6", hemiGround: "#7b7a5a", hemiI: 0.95, lamps: 0 },
  { f: 0.35, sky: "#aedcee", sun: "#fff6e6", sunI: 2.6, hemiSky: "#dcecf6", hemiGround: "#7e8c58", hemiI: 1.05, lamps: 0 },
  { f: 0.48, sky: "#b6dbe6", sun: "#ffe7bf", sunI: 2.4, hemiSky: "#d6e6ee", hemiGround: "#80845a", hemiI: 1.0, lamps: 0 },
  { f: 0.6, sky: "#f4a07a", sun: "#ff9a5a", sunI: 1.9, hemiSky: "#e0a8b6", hemiGround: "#5e4a52", hemiI: 0.8, lamps: 0.2 },
  { f: 0.71, sky: "#9a5f86", sun: "#ff7c6a", sunI: 1.0, hemiSky: "#8c6c9c", hemiGround: "#3e3448", hemiI: 0.65, lamps: 0.8 },
  { f: 0.8, sky: "#1d2850", sun: "#a8b8ff", sunI: 0.65, hemiSky: "#3a5088", hemiGround: "#1c2234", hemiI: 0.65, lamps: 1 },
  { f: 0.95, sky: "#1a2448", sun: "#a8b8ff", sunI: 0.65, hemiSky: "#3a5088", hemiGround: "#1c2234", hemiI: 0.65, lamps: 1 },
  { f: 1.0, sky: "#6a6f9a", sun: "#ffb894", sunI: 0.9, hemiSky: "#8594c4", hemiGround: "#4a4656", hemiI: 0.85, lamps: 0.6 },
];
// Sun/moon direction per bucket: dawn low east, day high, dusk low west (long shadows), night moon.
const SUN_DIRS = [[26, 12, 10], [9, 30, 14], [-26, 12, 10], [-10, 26, 14]].map(v => new THREE.Vector3(...v));
const SUN_BLEND = 0.08; // fraction of a bucket (~15 s) spent blending into the next direction

const KEY_COLORS = KEYS.map(k => ({
  sky: new THREE.Color(k.sky), sun: new THREE.Color(k.sun),
  hemiSky: new THREE.Color(k.hemiSky), hemiGround: new THREE.Color(k.hemiGround),
}));


// Weather look targets (eased in over a few seconds): overcast dimming, rain amount, fog haze, storm extras.
const WEATHER_LOOK = {
  clear: { cloud: 0, rain: 0, fog: 0, storm: 0 },
  rain: { cloud: 0.4, rain: 0.45, fog: 0.1, storm: 0 },
  fog: { cloud: 0.3, rain: 0, fog: 1, storm: 0 },
  storm: { cloud: 0.9, rain: 1, fog: 0.3, storm: 1 },
};
const RAIN_DROPS = 700, RAIN_BOX = 26, RAIN_TOP = 20;
// The Deep Trench always looks stormy: overcast, drizzle, haze and lightning, whatever the forecast.
const TRENCH_LOOK = { cloud: 0.8, rain: 0.45, fog: 0.35, storm: 0.8 };
const TRENCH_TINT = new THREE.Color("#1c2a34");

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#aedcee");
  scene.fog = new THREE.Fog("#aedcee", 1000, 2000); // weather haze; always present so shaders never recompile

  // Rain: short streaks in a box that follows the camera focus.
  const wx = { cloud: 0, rain: 0, fog: 0, storm: 0, flash: 0, nextBolt: 0 };
  const rainPos = new Float32Array(RAIN_DROPS * 6), rainDrop = new Float32Array(RAIN_DROPS * 3);
  for (let i = 0; i < RAIN_DROPS; i++) rainDrop.set([(Math.random() * 2 - 1) * RAIN_BOX, Math.random() * RAIN_TOP, (Math.random() * 2 - 1) * RAIN_BOX], i * 3);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#dbe6f0", transparent: true, opacity: 0, depthWrite: false, fog: false }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  const greyTmp = new THREE.Color(), WHITE = new THREE.Color("#ffffff");
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 320);

  const hemi = new THREE.HemisphereLight("#dcecf6", "#7e8c58", 1);
  const sun = new THREE.DirectionalLight("#fff6e6", 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 120 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  const M = createMaterials();
  const env = buildEnvironment(M);
  const worldGrass = createWorldGrass();
  scene.add(env.root, env.farSea, env.offshoreSea, worldGrass.root);

  // Home interior: collection board with real portraits and the trophy shelf.
  const home = buildHome(M);
  scene.add(home.root);
  const mine = createMineView(scene); // the Old Mine: a dark cave far outside the map (js/render/mine.js)
  const board = createBoardTexture();
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.46), new THREE.MeshStandardMaterial({ map: board.texture, roughness: 0.9 }));
  boardMesh.position.copy(home.boardPos);
  scene.add(boardMesh);
  const trophyGroups = home.trophySlots.map(pos => { const g = new THREE.Group(); g.position.copy(pos); scene.add(g); return g; });
  const HOME_LIGHT = { sky: new THREE.Color("#ffe6c4"), ground: new THREE.Color("#6a4a30"), sun: new THREE.Color("#ffd9a8"), bg: new THREE.Color("#2a1d14"), dir: new THREE.Vector3(9, 30, 14) };

  // Village notice board (where the collection used to hang)
  {
    const nb = WORLD.noticeboard;
    const tex = createSignTexture([["VILLAGE", 56], ["NOTICES", 56], ["Orders & rumours", 30]], { width: 640, height: 320, bg: "#f7efdf", border: "#7a5638", fg: "#5a3e24" });
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(nb.w - 0.15, 2.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    notice.position.set(nb.x, 1.95, nb.z + 0.09);
    notice.receiveShadow = true;
    scene.add(notice);
  }

  // Night lamps
  const lampLights = WORLD.lamps.map(([x, z]) => {
    const l = new THREE.PointLight("#ffc46b", 0, 10, 1.6);
    l.position.set(x + 0.58, 2.1, z);
    scene.add(l);
    return l;
  });

  // Boats + offshore islets
  const mooredBoat = models.makeBoat(M, 0.58); // the offshore boat (scale 1) shrunk to fit the dock
  mooredBoat.position.set(WORLD.boatMooring.x, SEA_Y + 0.05, WORLD.boatMooring.z);
  scene.add(mooredBoat);
  const forSale = new THREE.Group();
  {
    const fk = new Kit(new GroupSink(forSale));
    fk.part(G.box(0.12, 1.9, 0.12), M.woodDark, [0, 0.95, 0]);
    const tex = createSignTexture([["FOR SALE", 64], ["Small fishing boat", 30], [`${BOAT_PRICE} coins`, 38]], { bg: "#f7efdf", border: "#3f6e8c" });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.06), [M.woodDark, M.woodDark, M.woodDark, M.woodDark, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), M.woodDark]);
    board.position.set(0, 1.75, 0.07);
    board.castShadow = true;
    forSale.add(board);
    forSale.position.set(WORLD.boatMooring.x - 1.6, 0.5, WORLD.boatMooring.z - 1);
    forSale.rotation.y = 0.5 + Math.PI;
  }
  scene.add(forSale);

  bakeMeshes(mooredBoat, new Set(mooredBoat.userData.keep), {});
  const off = WORLD.offshore;
  const bigBoat = models.makeBoat(M, 1);
  bakeMeshes(bigBoat, new Set(bigBoat.userData.keep));
  bigBoat.position.set(off.cx, SEA_Y - 0.12, off.cz - 0.3);
  scene.add(bigBoat);

  // Deep Trench: its seascape, the Ironhull Trawler out there, and the same trawler moored at the end of the dock.
  const trench = buildTrench(M);
  scene.add(trench.root);
  const tc = WORLD.trench;
  const trawler = models.makeTrawler(M, 1);
  trawler.position.set(tc.cx, SEA_Y - 0.3, tc.cz);
  scene.add(trawler);
  trench.floodlight.position.set(0, 4.3, -2.6);
  trawler.add(trench.floodlight);
  bakeMeshes(trawler, new Set([trawler.userData.harpoonGun]));
  const mooredTrawler = models.makeTrawler(M, 0.8);
  bakeMeshes(mooredTrawler, new Set([mooredTrawler.userData.harpoonGun]), {});
  mooredTrawler.position.set(WORLD.trawlerMooring.x, SEA_Y - 0.25, WORLD.trawlerMooring.z);
  scene.add(mooredTrawler);
  // Until it's repaired, the trawler lies run aground at the old pier: listing, low in the water, with a sign.
  const repairSign = new THREE.Group();
  {
    const rk = new Kit(new GroupSink(repairSign));
    rk.part(G.box(0.12, 1.7, 0.12), M.woodDark, [0, 0.85, 0]);
    const tex = createSignTexture([["WRECKED", 58], [TRAWLER.name, 26], ["Repair jobs at the pier", 26]], { bg: "#f2e6cc", border: "#8a3a30" });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.06), [M.woodDark, M.woodDark, M.woodDark, M.woodDark, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), M.woodDark]);
    board.position.set(0, 1.6, 0.07);
    board.rotation.z = 0.08;
    board.castShadow = true;
    repairSign.add(board);
    repairSign.position.set(WORLD.trawlerMooring.x + 1.9, 0.4, WORLD.trawlerMooring.z - 8.6);
    repairSign.rotation.y = -0.5;
  }
  scene.add(repairSign);
  const owned = { trawler: false, boat: false };
  // Harpoon rack on the old pier: a little stand with harpoons.
  const rack = new THREE.Group();
  {
    const rk = new Kit(new GroupSink(rack));
    rk.part(G.box(0.12, 1.4, 0.9), M.woodDark, [0, 0.7, 0]);
    rk.part(G.box(0.5, 0.1, 1.0), M.woodDark, [0.15, 0.05, 0]);
    rk.part(G.box(0.3, 0.08, 0.9), M.woodLight, [0.1, 1.1, 0]);
    for (const z of [-0.3, 0, 0.3]) {
      rk.part(G.cyl(0.03, 0.03, 1.9, 5), M.woodLight, [0.12, 0.95, z], [0, 0, -0.08]);
      rk.part(G.cone(0.06, 0.26, 4), M.metal, [0.04, 2.0, z], [0, 0, -0.08]);
    }
    rack.position.set(WORLD.harpoonRack.x - 0.6, heightAt(WORLD.harpoonRack.x, WORLD.harpoonRack.z) + 0.18, WORLD.harpoonRack.z);
  }
  scene.add(rack);
  // Markers for the spots on the boats ride with the deck (children of the boat, undoing its scale).
  const boatMarkers = [];
  for (const [boat, area, deckY] of [[bigBoat, "offshore", 0.84], [trawler, "trench", models.TRAWLER_DECK]]) {
    const s = boat.scale.x;
    for (const it of INTERACTIONS.filter(i => i.area === area)) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24).rotateX(-Math.PI / 2), M.spot);
      m.position.set((it.x - boat.position.x) / s, (deckY + 0.04) / s, (it.z - boat.position.z) / s);
      m.scale.setScalar(1 / s);
      boat.add(m);
      boatMarkers.push(m);
    }
  }
  const DECK_Y = { offshore: 0.24 - SEA_Y, trench: models.TRAWLER_DECK };

  // Harpoon round visuals: the giant, its spout, a thrown harpoon and the harpoon in the player's hands.
  const giants = new Map();
  let giantShown = null;
  const giantOf = id => {
    if (!giants.has(id)) { const g = models.makeGiant(FISH_BY_ID[id].art); g.visible = false; scene.add(g); giants.set(id, g); }
    return giants.get(id);
  };
  const SPOUT = 48;
  const spoutPos = new Float32Array(SPOUT * 3), spoutVel = new Float32Array(SPOUT * 3), spoutLife = new Float32Array(SPOUT);
  const spoutGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(spoutPos, 3));
  const spout = new THREE.Points(spoutGeo, new THREE.PointsMaterial({ color: "#f4faff", size: 8, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  spout.frustumCulled = false;
  scene.add(spout);
  let spoutCursor = 0;
  function blow(x, y, z) {
    for (let i = 0; i < 16; i++) {
      const j = spoutCursor++ % SPOUT;
      spoutPos.set([x, y, z], j * 3);
      spoutVel.set([(Math.random() - 0.5) * 1.4, 5 + Math.random() * 2.5, (Math.random() - 0.5) * 1.4], j * 3);
      spoutLife[j] = 1 + Math.random() * 0.4;
    }
  }
  const flyingHarpoon = models.makeHarpoon(M);
  flyingHarpoon.visible = false;
  scene.add(flyingHarpoon);
  const stuckHarpoons = Array.from({ length: 5 }, () => { const h = models.makeHarpoon(M); h.scale.setScalar(0.8); h.visible = false; scene.add(h); return h; });
  const isleBatch = new Batch();
  const ik = new Kit(isleBatch);
  [[-14, 70, 2.5], [16, 92, 3], [-20, 96, 2], [22, 66, 1.6]].map(([x, z, s]) => [off.cx + x, off.cz + z - 80, s]).forEach(([x, z, s], i) => {
    ik.part(G.cyl(s, s * 1.35, 1, 9), M.sand, [x, SEA_Y, z]);
    ik.part(G.cyl(s * 0.7, s, 0.4, 9), M.grass, [x, SEA_Y + 0.6, z]);
    ik.push(x, SEA_Y + 0.7, z, i); models.tree(ik, M, i % 2 ? "pine" : "oak", 0.8); ik.pop();
    ik.push(x + s * 0.6, SEA_Y + 0.5, z + s * 0.4); models.rock(ik, M, 0.5, i); ik.pop();
  });
  scene.add(isleBatch.build());

  // Player, rod line, bobber, splash
  // The hero wears the look of state.look (game/look.js). P forwards to the active rig, so everything below, the vehicles and the
  // flashlight keep using one name; `setLook` builds a fresh rig when the look changes (a few ms, only in the creator or at the mirror)
  // and swaps it in place.
  const buildHero = look => {
    const rig = batchPerson(makeWorldPlayer(look));
    rig.root.name = "Player";
    skipTinyShadows(rig.root);
    return rig;
  };
  let activeLook = defaultLook("girl"), activeKey = lookKey(activeLook), activeRig = buildHero(activeLook), goldenBand = false;
  const P = new Proxy({}, { get: (_, key) => activeRig[key], set: (_, key, value) => ((activeRig[key] = value), true) });
  const vehicles = createVehicleView(scene, M, P);
  scene.add(activeRig.root);
  const flashlight = createFlashlightView(P);
  function setLook(look) {
    const key = lookKey(look);
    if (key === activeKey) return;
    const next = buildHero(look);
    next.root.position.copy(activeRig.root.position);
    next.root.quaternion.copy(activeRig.root.quaternion);
    next.root.scale.copy(activeRig.root.scale);
    next.root.visible = activeRig.root.visible;
    next.rod.visible = activeRig.rod.visible;
    scene.remove(activeRig.root);
    scene.add(next.root);
    flashlight.mount(next.root); // the light and its beam move to the new body before the old one is freed
    disposeHero(activeRig);
    setHeroBand(next, goldenBand);
    activeRig = next;
    activeLook = look;
    activeKey = key;
  }
  const ambience = createAmbience(scene, M);
  const lifeView = createLifeView(scene, M, camera); // villagers on their rounds, wildlife and shared wind
  const heldHarpoon = models.makeHarpoon(M);
  heldHarpoon.visible = false;
  heldHarpoon.scale.setScalar(1 / P.worldScale);

  // Villagers: turn their heads toward the player and wave hello when they come close.
  const npcs = NPCS.map(n => {
    const rig = makeWorldPerson(n.outfit);
    rig.root.name = n.id;
    const far = freezePerson(rig);
    batchPerson(rig);
    rig.root.position.set(n.x, standHeight(n.x, n.z) + 0.02, n.z);
    rig.root.rotation.y = n.facing;
    far.position.copy(rig.root.position);
    far.rotation.y = n.facing;
    scene.add(rig.root, far);
    return { n, rig, far, near: false, waveUntil: 0, look: 0, phase: Math.random() * 6 };
  });
  // "!" over Nell: gold when an order can be handed in, leaf green when a new day has put up new orders and rumours.
  const questTex = {};
  const questMark = (() => {
    const mark = (fill, stroke, ink) => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d");
      g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = 8;
      g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = ink; g.font = "900 84px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("!", 64, 70);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    questTex.ready = mark("#f7c748", "#7a4d06", "#5a3a06");
    questTex.fresh = mark("#a9cf7a", "#3f6a2c", "#2c4a1c");
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: questTex.ready, depthTest: false, transparent: true }));
    s.scale.setScalar(0.9);
    s.renderOrder = 5;
    s.visible = false;
    scene.add(s);
    return s;
  })();
  const courier = npcs.find(c => c.n.id === "courier");

  // Wren, the new-game guide: walks ahead to each stop of the tour. A beacon floats over the current objective and a
  // chevron at the player's feet points towards it.
  const guide = {
    rig: batchPerson(makeWorldPerson(GUIDE.outfit)), pos: new THREE.Vector3(), facing: 0, walker: createGuideWalker(), stand: null,
    state: null, walkPhase: 0, look: 0, near: false, waveUntil: 0,
  };
  guide.rig.root.name = "Wren";
  skipTinyShadows(guide.rig.root);
  guide.rig.root.visible = false;
  scene.add(guide.rig.root);
  const beacon = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#6f9a5a"; g.strokeStyle = "#3f6a34"; g.lineWidth = 8;
    g.beginPath(); g.arc(64, 60, 48, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(52, 104); g.lineTo(64, 124); g.lineTo(76, 104); g.closePath(); g.fillStyle = "#3f6a34"; g.fill();
    g.strokeStyle = "#fffaf0"; g.lineWidth = 13; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(42, 50); g.lineTo(64, 72); g.lineTo(86, 50); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.setScalar(0.85);
    s.renderOrder = 5;
    s.visible = false;
    scene.add(s);
    return s;
  })();
  const groundArrow = (() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42); shape.lineTo(0.34, 0); shape.lineTo(0.17, 0); shape.lineTo(0.17, -0.3);
    shape.lineTo(-0.17, -0.3); shape.lineTo(-0.17, 0); shape.lineTo(-0.34, 0); shape.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    m.renderOrder = 4;
    m.visible = false;
    scene.add(m);
    return m;
  })();

  /** Wren walks her route to the current stand, then idles there: looks at the player and waves hello. */
  function updateGuide(tour, state, dt, t) {
    const { rig } = guide;
    const p = state.player;
    rig.root.visible = !!tour?.spot && state.player.area === "land";
    if (!tour?.spot) { guide.stand = null; return; }
    const stand = tour.spot;
    const { walker } = guide;
    if (guide.state !== state || !guide.stand) { walker.place(stand.x, stand.z, stand.facing); guide.state = state; }
    else if (stand.x !== guide.stand.x || stand.z !== guide.stand.z) walker.retarget(stand); // mid-walk she heads on from where she is
    guide.stand = stand;
    // She walks at a calm pace, brisker when the player is already at the next stop, and only really hurries far off screen.
    const leading = p.area !== "land" || Math.hypot(p.x - stand.x, p.z - stand.z) < Math.hypot(walker.x - stand.x, walker.z - stand.z);
    const playerDist = p.area === "land" ? Math.hypot(p.x - walker.x, p.z - walker.z) : Infinity;
    const walking = walker.step(dt, playerDist, leading, stand);
    guide.pos.set(walker.x, 0, walker.z);
    guide.facing = walker.facing;
    const k = 1 - Math.exp(-dt * 8);
    rig.root.position.set(guide.pos.x, standHeight(guide.pos.x, guide.pos.z) + 0.02, guide.pos.z);
    let dr = guide.facing - rig.root.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    rig.root.rotation.y += dr * Math.min(1, dt * 10);
    const dx = p.x - guide.pos.x, dz = p.z - guide.pos.z, dist = p.area === "land" ? Math.hypot(dx, dz) : Infinity;
    const near = dist < 4.5;
    if (near && !guide.near && !walking) guide.waveUntil = t + 2.4;
    guide.near = near;
    let yaw = 0;
    if (dist < 8 && !walking) { yaw = Math.atan2(dx, dz) - rig.root.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); yaw = Math.max(-1.1, Math.min(1.1, yaw)); }
    guide.look += (yaw - guide.look) * k;
    guide.walking = walking;
    if (walking) guide.walkPhase += dt * Math.PI * 2 * rig.shape.pace * Math.max(0.5, Math.min(1.5, walker.speed / 1.5));
    const waving = !walking && t < guide.waveUntil;
    const phase = walking ? guide.walkPhase / (Math.PI * 2 * rig.shape.pace) : t;
    animatePerson(rig, phase, walking ? "walk" : waving ? "wave" : "idle");
    rig.head.rotation.y += guide.look;
    rig.torso.rotation.y += guide.look * 0.25;
    if (rig.root.visible) syncPerson(rig);
  }

  /** The beacon over the objective and the chevron at the player's feet. Hidden while fishing. */
  function updateTourMarker(tour, p, elapsed) {
    const target = tour?.target;
    beacon.visible = !!target;
    groundArrow.visible = false;
    if (!target) return;
    const tx = target.guide ? guide.pos.x : target.x, tz = target.guide ? guide.pos.z : target.z;
    const ground = (target.area ?? "land") === "land" ? standHeight(tx, tz) : 0;
    const y = ground + (target.guide ? 3.35 : target.door ? 2.4 : 2.9);
    beacon.position.set(tx, y + Math.abs(Math.sin(elapsed * 3)) * 0.25, tz);
    beacon.scale.setScalar(0.85 + Math.sin(elapsed * 6) * 0.04);
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 3) return;
    groundArrow.visible = true;
    const r = 1.25 + Math.sin(elapsed * 4) * 0.08;
    groundArrow.position.set(p.x + (dx / d) * r, P.root.position.y + 0.07, p.z + (dz / d) * r);
    groundArrow.rotation.y = Math.atan2(dx, dz);
    groundArrow.material.opacity = 0.6 + Math.sin(elapsed * 4) * 0.2;
  }

  function animateNpcs(p, dt, t, busy) {
    const k = 1 - Math.exp(-dt * 6);
    for (const npc of npcs) {
      const { n, rig, far } = npc;
      const dx = p.x - n.x, dz = p.z - n.z, dist = p.area === "land" ? Math.hypot(dx, dz) : Infinity;
      const near = dist < 4.5;
      if (near && !npc.near && !busy) npc.waveUntil = t + 2.4;
      npc.near = near;
      let yaw = 0;
      if (dist < 8) { yaw = Math.atan2(dx, dz) - n.facing; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); yaw = Math.max(-1.1, Math.min(1.1, yaw)); }
      npc.look += (yaw - npc.look) * k;
      rig.root.visible = dist < Infinity && animateAt(camera, dist, n.x, rig.root.position.y, n.z);
      far.visible = !rig.root.visible && p.area === "land";
      if (!rig.root.visible) continue;
      const waving = t < npc.waveUntil;
      animatePerson(rig, t + npc.phase, waving ? "wave" : "idle");
      rig.head.rotation.y += npc.look;
      rig.torso.rotation.y += npc.look * 0.25;
      const [armL, armR] = rig.arms;
      if (n.outfit === "shopkeeper") {
        armL.arm.rotation.x = -0.49;
        armL.fore.rotation.x = -0.86;
        if (!waving) {
          armR.arm.rotation.x = -0.49;
          armR.fore.rotation.x = -0.86;
        }
      } else if (n.outfit === "sailor") {
        armL.arm.rotation.z = -0.57; // captain: hand on hip
        armL.fore.rotation.x = -1.37;
      }
      syncPerson(rig);
    }
  }
  const bobber = new THREE.Group();
  const bk = new Kit({ add: (geo, mat, m) => { const x = new THREE.Mesh(geo, mat); m.decompose(x.position, x.quaternion, x.scale); bobber.add(x); } });
  bk.part(G.sphere(0.16, 10, 8), M.red, [0, 0, 0]);
  bk.part(G.sphere(0.12, 10, 8), M.white, [0, 0.1, 0]);
  bk.part(G.cyl(0.02, 0.02, 0.25, 4), M.black, [0, 0.25, 0]);
  bobber.visible = false;
  scene.add(bobber);
  // The bait on the hook, hanging just under the float (one model per bait, built on first use).
  const hookBaits = {};
  let hookBaitId = null;
  function setHookBait(id) {
    if (id === hookBaitId) return;
    if (hookBaitId) hookBaits[hookBaitId].visible = false;
    hookBaitId = id;
    if (!id) return;
    if (!hookBaits[id]) {
      hookBaits[id] = makeBait(id);
      // Floating beside the float, lying on the water: hung under it the bait sat below the surface and could not be seen.
      hookBaits[id].position.set(0.2, 0.07, 0);
      hookBaits[id].rotation.z = Math.PI / 2;
      hookBaits[id].scale.setScalar(3.6);
      bobber.add(hookBaits[id]);
    }
    hookBaits[id].visible = true;
  }
  const lineGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
  const fishingLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: "#f5f0e6", transparent: true, opacity: 0.9 }));
  fishingLine.frustumCulled = false;
  scene.add(fishingLine);
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }));
  const splash2 = splash.clone();
  splash2.material = splash.material.clone();
  scene.add(splash, splash2);
  // Splashes where the bobber lands, on nibbles, bites, the hook-up, fish jumps and escapes (js/render/splashFx.js).
  const seaWorld = createBoatWorld({ scene, M, models, SEA_Y, npcDefs: NPC_BOATS, findDefs: SEA_FINDS.map(f => ({ ...f, x: 0, z: 0 })) });
  const splashFx = createSplashFx();
  scene.add(splashFx.group);
  const fxPrev = { session: null, phase: null, nibbleAt: -1, dir: 0, x: 0, y: 0, z: 0, gold: false };

  // Cast aim: a low dotted arc in front of the player. Soft blue/white = water you may fish, amber with a lock =
  // water that needs a permit, grey = land. A cast onto land plops: the bobber lands, puffs some dust and pops back.
  const AIM_DOTS = 20, AIM_COLORS = { water: "#d6eeff", locked: "#f2b04a", land: "#a6a39c" };
  const spriteTexture = draw => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    draw(c.getContext("2d"));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const dotTexture = spriteTexture(g => { g.fillStyle = "#fff"; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); });
  const aimPos = new Float32Array(AIM_DOTS * 3);
  const aimDots = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(aimPos, 3)),
    new THREE.PointsMaterial({ map: dotTexture, color: AIM_COLORS.water, size: 7, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, alphaTest: 0.05 }));
  aimDots.frustumCulled = false;
  aimDots.renderOrder = 6;
  const aimRingMat = new THREE.MeshBasicMaterial({ color: AIM_COLORS.water, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const aimRing = new THREE.Group();
  aimRing.add(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 28).rotateX(-Math.PI / 2), aimRingMat));
  aimRing.add(new THREE.Mesh(new THREE.CircleGeometry(0.14, 12).rotateX(-Math.PI / 2), aimRingMat));
  aimRing.renderOrder = 5;
  const aimLock = new THREE.Sprite(new THREE.SpriteMaterial({
    map: spriteTexture(g => {
      g.fillStyle = "#f2b04a"; g.strokeStyle = "#7a4d06"; g.lineWidth = 5;
      g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = "#5a3a06"; g.lineWidth = 6; g.lineCap = "round";
      g.beginPath(); g.arc(32, 27, 8, Math.PI, 0); g.stroke();
      g.fillStyle = "#5a3a06"; g.fillRect(21, 29, 22, 16);
    }), depthTest: false, transparent: true,
  }));
  aimLock.scale.setScalar(0.62);
  aimLock.renderOrder = 7;
  aimDots.visible = aimRing.visible = aimLock.visible = false;
  scene.add(aimDots, aimRing, aimLock);
  // Hover ring: a calm, thin warm ring on the ground under the mouse while the rod is in hand (before any charge).
  const hoverMat = new THREE.MeshBasicMaterial({ color: "#fff1cf", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), hoverMat);
  hoverRing.renderOrder = 5;
  hoverRing.visible = false;
  scene.add(hoverRing);
  let hoverFade = 0, hoverSea = null;
  function updateHover(pointer, dt, elapsed) {
    const hover = pointer && pickGround(pointer.x, pointer.y, elapsed);
    hoverFade = hover ? Math.min(1, hoverFade + dt * 6) : Math.max(0, hoverFade - dt * 8);
    hoverRing.visible = hoverFade > 0.02;
    if (!hoverRing.visible) return;
    if (hover) {
      hoverRing.position.set(hover.x, hover.y + 0.08, hover.z);
      hoverRing.rotation.set(0, 0, 0);
      hoverSea = hover.sea;
    }
    if (hoverSea) {
      // Follow the swell, including during the fade, and match the slope across the ring.
      const { x, z } = hoverRing.position;
      const waves = hoverSea === "trench" ? TRENCH_WAVES : undefined;
      const at = (dx, dz) => waveHeight(x + dx, z + dz, elapsed, waves);
      hoverRing.position.y = SEA_Y + at(0, 0) + 0.17;
      hoverRing.rotation.x = -Math.atan(at(0, 0.5) - at(0, -0.5));
      hoverRing.rotation.z = Math.atan(at(0.5, 0) - at(-0.5, 0));
    }
    hoverRing.scale.setScalar(0.55 + Math.sin(elapsed * 3) * 0.02);
    hoverMat.opacity = 0.5 * hoverFade;
  }
  // The plop: the bobber's flight out and back, plus a small ring and a few specks of dust where it landed.
  const DUST = 9, PLOP_S = 0.9;
  const dustPos = new Float32Array(DUST * 3);
  const dustPts = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dustPos, 3)),
    new THREE.PointsMaterial({ map: dotTexture, color: "#c9b99a", size: 6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false }));
  dustPts.frustumCulled = false;
  const dustRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#d8c9aa", transparent: true, opacity: 0, depthWrite: false }));
  dustPts.visible = dustRing.visible = false;
  scene.add(dustPts, dustRing);
  let plopFx = null; // { age, x, z, y }
  const castWaterY = (location, x, z, y, elapsed) => location === "mine" ? MINE_LAKE_Y + 0.05 : STILL_WATERS.has(location) ? y + 0.05 : SEA_Y + 0.1 + waveHeight(x, z, elapsed, location === "trench" ? TRENCH_WAVES : undefined);
  const plopSession = { mode: "rod", phase: "cast", t: 0, castMs: 450 };
  const aimTip = new THREE.Vector3();

  /** The dotted arc and the landing ring while the cast button is held. */
  function updateAim(aim, elapsed) {
    const on = !!aim;
    aimDots.visible = aimRing.visible = on;
    aimLock.visible = on && aim.kind === "locked";
    if (!on) return;
    const color = AIM_COLORS[aim.kind];
    aimDots.material.color.set(color);
    aimRingMat.color.set(color);
    const y = aim.kind === "land" ? (aim.area === "land" ? aim.y : P.root.position.y) + 0.1 : aim.area !== "land" ? castWaterY(aim.area, aim.x, aim.z, 0, elapsed) : castWaterY(aim.location, aim.x, aim.z, aim.y, elapsed);
    const startX = P.root.position.x + Math.sin(aim.facing) * 0.65;
    const startY = P.root.position.y + 0.48;
    const startZ = P.root.position.z + Math.cos(aim.facing) * 0.65;
    const lift = 0.35 + aim.distance * 0.09;
    for (let i = 0; i < AIM_DOTS; i++) {
      const u = i / (AIM_DOTS - 1);
      aimPos[i * 3] = startX + (aim.x - startX) * u;
      aimPos[i * 3 + 1] = startY + (y - startY) * u + Math.sin(u * Math.PI) * lift;
      aimPos[i * 3 + 2] = startZ + (aim.z - startZ) * u;
    }
    aimDots.geometry.attributes.position.needsUpdate = true;
    aimRing.position.set(aim.x, y, aim.z);
    aimRing.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.07 + aim.charge * 0.15);
    aimLock.position.set(aim.x, y + 0.9, aim.z);
  }

  /** A cast onto land: called once by the game. The bobber flies out, lands in a puff of dust and pops back. */
  function plop(aim) {
    plopFx = { age: 0, x: aim.x, z: aim.z, y: (aim.area === "land" ? aim.y : P.root.position.y) + 0.1 };
  }

  // Ambient life: the soft wildlife models, baked so each costs a couple of draw calls.
  const bakeActor = root => {
    const keep = new Set();
    root.traverse(o => { if (o !== root && o.isGroup) keep.add(o); });
    return bakeMeshes(root, keep) ?? root;
  };
  // Ducks paddle on the Village Pond and the Forest Lake (centre + a radius that stays inside the water).
  const duckLakes = ["villagePond", "forestLake"].map(id => {
    const w = MAP.water.find(b => b.id === id), x = w.poly.reduce((t, q) => t + q[0], 0) / w.poly.length, z = w.poly.reduce((t, q) => t + q[1], 0) / w.poly.length;
    return { x, z, y: w.surfaceY + 0.02, r: Math.min(...w.poly.map(q => Math.hypot(q[0] - x, q[1] - z))) };
  });
  const ducks = [0, 1, 2, 3].map(() => { const d = bakeActor(makePondDucks()); scene.add(d); return d; });
  const sampleWildlife = createFauna();
  const wildlife = createFaunaView(scene, M);

  // --- Frame state ----------------------------------------------------------------
  const tipWorld = new THREE.Vector3();
  const camTarget = new THREE.Vector3(), camLook = new THREE.Vector3(), sunDir = SUN_DIRS[1].clone();
  const lightBasis = { dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() }, shadowFocus = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let areaNow = "land", vaneOn = false, camInit = false, shownFacing = Math.PI, walkPhase = 0, heldSpecies = null, footstep = false;
  const pose = { legL: 0, legR: 0, armLx: 0, armLz: 0, armRx: 0, armRz: 0, foreL: 0, foreR: 0, torsoX: 0, headX: 0, headY: 0, bodyY: 0 };

  const viewGround = { footprint: 21, area: 870 }; // the picture on the ground (corner distance from the player, area): streaming follows it (resize)
  let shadowRange = 34; // chunks this close to the player cast shadows (set from the view size in resize)
  let viewScale = 1;
  const mobile = matchMedia("(hover: none) and (pointer: coarse)").matches;
  let sceneryDetail = mobile ? "low" : "high";

  function updatePixelRatio() {
    const cap = viewScale > 1 || sceneryDetail !== "high" ? 1.25 : 2;
    const ratio = Math.min(devicePixelRatio, cap);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  }

  function setSceneryDetail(value) {
    const detail = value === "off" || value === "low" || value === "high" ? value : mobile ? "low" : "high";
    const shadowSize = detail === "high" ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(shadowSize, shadowSize);
    }
    sceneryDetail = detail;
    updatePixelRatio();
    resize();
  }

  // The title and scripted cameras use a wider view and a lighter pixel ratio.
  function setTitleView(scale) {
    if (scale === viewScale) return;
    viewScale = scale;
    updatePixelRatio();
    resize();
  }
  function resize() {
    updatePixelRatio(); // the window may have moved to a screen with another devicePixelRatio, or been zoomed
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const viewHeight = Math.max(19, 15 / aspect) * viewScale;
    Object.assign(camera, { left: (-viewHeight * aspect) / 2, right: (viewHeight * aspect) / 2, top: viewHeight / 2, bottom: -viewHeight / 2 });
    camera.updateProjectionMatrix();
    // The sun's shadow map and the chunk shadow range follow the screen: the ground footprint of the view (its corner distance from the
    // player) plus a margin for slopes and for casters just off screen whose shadows fall in. A fixed +-28 box clipped the top corners
    // of wide windows, so shadows appeared late at the edge. Stepped in 4s so the box (and its texel snapping) only changes with the window.
    const footprint = Math.hypot((viewHeight * aspect) / 2, viewHeight / 2 / Math.sin(Math.atan2(CAMERA_OFFSET.y, Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z))));
    viewGround.footprint = footprint;
    viewGround.area = (viewHeight * aspect) * (viewHeight / Math.sin(Math.atan2(CAMERA_OFFSET.y, Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z))));
    const half = Math.min(48, Math.max(28, Math.ceil((footprint + 12) / 4) * 4));
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
    sun.shadow.camera.updateProjectionMatrix();
    shadowRange = sceneryDetail === "high"
      ? Math.max(34, Math.ceil(footprint + 20))
      : Math.max(28, Math.ceil(footprint + 10));
  }

  function applyLighting(f) {
    let i = 0;
    while (i < KEYS.length - 2 && f >= KEYS[i + 1].f) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = Math.min(1, Math.max(0, (f - a.f) / (b.f - a.f)));
    const ca = KEY_COLORS[i], cb = KEY_COLORS[i + 1];
    scene.background.copy(ca.sky).lerp(cb.sky, t);
    sun.color.copy(ca.sun).lerp(cb.sun, t);
    sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
    hemi.color.copy(ca.hemiSky).lerp(cb.hemiSky, t);
    hemi.groundColor.copy(ca.hemiGround).lerp(cb.hemiGround, t);
    hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
    const lamps = a.lamps + (b.lamps - a.lamps) * t;
    for (const l of lampLights) l.intensity = lamps * 14;
    M.window.emissiveIntensity = lamps * 1.6;
    M.lampGlass.emissiveIntensity = 0.2 + lamps * 2.2;
    return lamps;
  }

  function setWallboard(discovered) { board.draw(discovered); }

  // Hidden spots, the bottle on the line and the keepsakes from secrets on the house shelf.
  const secrets = createSecretsView(scene);
  const projectsView = createProjectsView(scene, M, secrets); // restoration project stages: the pond pier and the mine door (js/render/projects.js)
  const huntView = createHuntView(scene); // game animals, arrows, the aim reticle and bundles (js/render/hunt.js)
  /** Empty a group and free the GPU buffers of geometry only its models owned. Shared geometry (kit.js `G`, softKit and
   * module constants carry userData.shared) and all materials stay alive for the next model. */
  function disposeUnshared(group) {
    group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    group.clear();
  }
  const keepsakeGroup = new THREE.Group();
  scene.add(keepsakeGroup);
  let keepsakeKey = "";
  function setKeepsakes(list) {
    const key = list.map(k => k.id).join();
    if (key === keepsakeKey) return;
    keepsakeKey = key;
    disposeUnshared(keepsakeGroup);
    const h = WORLD.home;
    list.forEach((k, i) => {
      const item = makeKeepsake(k.id);
      const upper = i < 4, lower = Math.max(1, list.length - 4); // up to 4 on the upper shelf, the rest centred on the ledge (fits 5 in the 2.84 m cabinet)
      const slot = upper ? (i - 1.5) * 0.61 : (i - 4 - (lower - 1) / 2) * (lower > 4 ? 0.52 : 0.61);
      item.position.set(h.minX + (upper ? 0.36 : 0.81), upper ? 1.70 : 1.08, h.cz - 2.95 + slot);
      item.rotation.y = Math.PI / 2 + (i % 3 - 1) * 0.15;
      item.scale.setScalar(1.08);
      keepsakeGroup.add(item);
    });
  }

  /**
   * A fish model scaled to a display length in world units. The length grows with the species' size (a 20 cm bluegill
   * about 0.55, a metre-long pike about 0.95, capped at 1.3), so a catch reads at a glance without dwarfing the player.
   * On a trophy plaque (about 1.3 wide) fish show a quarter larger, up to 1.15.
   */
  const fishBox = new THREE.Box3(), fishSize = new THREE.Vector3();
  function displayFish(speciesId, { plaque = false, sizeCm } = {}) {
    const sp = FISH_BY_ID[speciesId];
    const f = models.makeHeldFish(sp.art);
    fishBox.setFromObject(f, true).getSize(fishSize);
    const cm = sizeCm ?? (sp.sizeCm[0] + sp.sizeCm[1]) / 2;
    const hand = Math.min(1.3, 0.45 + 0.5 * cm / 100);
    const length = plaque ? Math.min(1.15, hand * 1.25) : hand;
    f.scale.setScalar(length / Math.max(0.01, fishSize.x, fishSize.z));
    return f;
  }

  let trophyKey = "";
  function setTrophies(trophies) {
    const key = trophies.map(t => t ? `${t.uid}:${t.sizeCm}` : "-").join();
    if (key === trophyKey) return;
    trophyKey = key;
    trophies.forEach((t, i) => {
      disposeUnshared(trophyGroups[i]);
      if (!t) return;
      const f = displayFish(t.speciesId, { plaque: true, sizeCm: t.sizeCm });
      trophyGroups[i].add(f);
    });
  }

  /** The cellar hatch at home: nailed shut at tier 0, open (lid up, ladder, glow) once the cellar is dug. */
  function setCellar(tier) {
    home.hatchClosed.visible = !tier;
    home.hatchOpen.visible = tier > 0;
  }
  setCellar(0);

  // Collection milestone rewards: pennants at home, a weathervane on the roof, golden bobber and wristband.
  const gold = new THREE.MeshStandardMaterial({ color: "#f2c24a", roughness: 0.3, metalness: 0.6, flatShading: true });
  const pennants = new THREE.Group();
  {
    // Bunting across the back wall above the trophy shelf: one pennant per water completed (8) and per hunting ground (4).
    const h = WORLD.home, x0 = h.cx + 1.2, x1 = h.cx + 5.2, y = 3.02, z = h.minZ + 0.3;
    const string = new THREE.Mesh(G.box(x1 - x0 + 0.4, 0.02, 0.02), M.woodDark);
    string.position.set((x0 + x1) / 2, y + 0.02, z);
    pennants.add(string);
    const FLAGS = 12;
    for (let i = 0; i < FLAGS; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.16, 0, 0), new THREE.Vector3(0.16, 0, 0), new THREE.Vector3(0, -0.34, 0)]);
      geo.computeVertexNormals();
      const flag = new THREE.Mesh(geo, mat);
      flag.position.set(x0 + (i * (x1 - x0)) / (FLAGS - 1), y, z);
      flag.userData.mat = mat;
      flag.visible = false;
      pennants.add(flag);
    }
    string.userData.isString = true;
  }
  scene.add(pennants);
  const vane = new THREE.Group();
  {
    const vk = new Kit(new GroupSink(vane));
    vk.part(G.cyl(0.04, 0.05, 1.1, 5), M.metal, [0, 0.55, 0]);
    vk.part(G.box(0.8, 0.04, 0.04), M.metal, [0, 0.62, 0]);
    vk.part(G.box(0.04, 0.04, 0.8), M.metal, [0, 0.62, 0]);
    const fish = new THREE.Group();
    const fk = new Kit(new GroupSink(fish));
    fk.part(G.sphere(0.22, 8, 6), gold, [0, 0, 0], [0, 0, 0], [1.8, 0.8, 0.3]);
    fk.part(G.cone(0.18, 0.3, 4), gold, [-0.48, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.3]);
    fish.position.y = 1.2;
    vane.add(fish);
    vane.userData.fish = fish;
    vane.position.copy(env.vane);
    vane.visible = false;
  }
  scene.add(vane);
  // Harpooneer milestone: a carved wooden whale hanging from the rafters over the rug, like a ship's mobile.
  const carvedWhale = new THREE.Group();
  {
    const w = models.makeGiant({ color: "#b98a58", fin: "#8a6242", belly: "#d8b484", flippers: true });
    w.scale.setScalar(0.21);
    carvedWhale.add(w);
    const ck = new Kit(new GroupSink(carvedWhale));
    for (const x of [-0.55, 0.45]) ck.part(G.cyl(0.012, 0.012, 1.2, 4), M.rope, [x, 0.78, 0]);
  }
  carvedWhale.position.set(WORLD.home.cx + 0.2, 2.55, WORLD.home.cz + 0.3);
  carvedWhale.visible = false;
  scene.add(carvedWhale);
  // Field Guide milestone: a small antler plaque between the two back-wall displays.
  const antlers = new THREE.Group();
  {
    const ak = new Kit(new GroupSink(antlers));
    ak.part(G.box(0.5, 0.36, 0.06), M.woodDark, [0, 0, 0]);
    for (const side of [-1, 1]) {
      ak.part(G.cyl(0.03, 0.045, 0.6, 5), M.cream, [side * 0.22, 0.28, 0.06], [0, 0, -side * 0.55]);
      ak.part(G.cyl(0.022, 0.03, 0.34, 5), M.cream, [side * 0.42, 0.62, 0.06], [0, 0, -side * 0.15]);
      ak.part(G.cyl(0.02, 0.026, 0.22, 5), M.cream, [side * 0.26, 0.58, 0.06], [0, 0, side * 0.5]);
    }
  }
  antlers.position.set(WORLD.home.cx + 0.38, 2.22, WORLD.home.minZ + 0.2);
  antlers.scale.setScalar(0.7);
  antlers.visible = false;
  scene.add(antlers);
  // Legend Hunter milestone: a crest over the fireplace, the White Stag's pale antlers on a shield ringed by five gold studs.
  const legendCrest = new THREE.Group();
  {
    const lk = new Kit(new GroupSink(legendCrest));
    lk.part(G.cyl(0.42, 0.42, 0.07, 6), M.woodDark, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1.15]);
    lk.part(G.cyl(0.34, 0.34, 0.04, 6), M.wood, [0, 0, 0.04], [Math.PI / 2, 0, 0], [1, 1, 1.15]);
    lk.part(G.sphere(0.1, 7, 5), M.cream, [0, -0.06, 0.08], [0, 0, 0], [0.8, 1.3, 0.6]); // the stag's skull
    for (const side of [-1, 1]) {
      lk.part(G.cyl(0.022, 0.034, 0.46, 5), M.cream, [side * 0.16, 0.2, 0.09], [0, 0, -side * 0.6]);
      lk.part(G.cyl(0.018, 0.024, 0.26, 5), M.cream, [side * 0.33, 0.47, 0.09], [0, 0, -side * 0.12]);
      lk.part(G.cyl(0.016, 0.02, 0.17, 5), M.cream, [side * 0.2, 0.42, 0.09], [0, 0, side * 0.55]);
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.15 + i * 0.175);
      lk.part(G.sphere(0.035, 6, 4), gold, [Math.cos(a) * 0.36, Math.sin(a) * 0.4, 0.07]);
    }
  }
  legendCrest.position.set(WORLD.home.minX + 0.76, 2.4, WORLD.home.cz - 0.4);
  legendCrest.rotation.y = Math.PI / 2;
  legendCrest.scale.setScalar(1.4);
  legendCrest.visible = false;
  scene.add(legendCrest);
  // The mantel displays the most distinctive deer the player has recorded.
  // The gold-studded Legend Hunter crest takes this spot once claimed.
  const deerMount = antlers.clone();
  deerMount.position.copy(legendCrest.position).add(new THREE.Vector3(0, -0.19, 0));
  deerMount.rotation.y = legendCrest.rotation.y;
  scene.add(deerMount);
  let deerDisplayed = false;
  function setHuntExhibit(log) {
    const deer = mantelDeer(log);
    deerDisplayed = !!deer;
    deerMount.scale.setScalar({ game_white_stag: 1.02, stag: 0.88, roe: 0.68 }[deer] ?? 1);
    deerMount.visible = deerDisplayed && !legendCrest.visible;
  }

  const bobberRed = bobber.children[0].material;
  function setMilestones(fx) {
    pennants.children.filter(f => !f.userData.isString).forEach((f, i) => { f.visible = i < fx.pennants.length; if (f.visible) f.userData.mat.color.set(fx.pennants[i]); });
    pennants.children[0].visible = fx.pennants.length > 0;
    vaneOn = fx.weathervane;
    carvedWhale.visible = fx.carvedWhale;
    antlers.visible = fx.antlers;
    legendCrest.visible = fx.legendCrest;
    deerMount.visible = deerDisplayed && !fx.legendCrest;
    bobber.children[0].material = fx.goldenBobber ? gold : bobberRed;
    goldenBand = !!fx.goldenBand;
    setHeroBand(P, goldenBand);
  }

  /** Where a screen point meets the ground: the ray is marched down to the terrain (and bridge decks), then refined. */
  function pickGround(clientX, clientY, waterTime = null) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (areaNow !== "land" && waterTime === null) { // deck or room plane for movement and aim
      groundPlane.constant = -P.root.position.y;
      const hit = new THREE.Vector3();
      return raycaster.ray.intersectPlane(groundPlane, hit) ? { x: hit.x, z: hit.z } : null;
    }
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    const above = t => {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      let y = standHeight(x, z);
      if (waterTime !== null) {
        // A hover ray hits the visible surface before the floor underneath it.
        if (areaNow !== "land") y = castWaterY(areaNow, x, z, 0, waterTime);
        else {
          const water = waterAt(x, z);
          if (water) y = Math.max(y, castWaterY(water.location, x, z, water.surfaceY, waterTime));
        }
      }
      return o.y + d.y * t - y;
    };
    let lo = 0, hi = -1;
    for (let t = 0; t < 400; t += 0.5) if (above(t) <= 0) { hi = t; break; } else lo = t;
    if (hi < 0) return null;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (above(m) > 0) lo = m; else hi = m; }
    const x = o.x + d.x * hi, z = o.z + d.z * hi;
    if (waterTime === null) return { x, z };
    const y = o.y + d.y * hi;
    const sea = areaNow !== "land" ? areaNow : waterAt(x, z)?.kind === "sea" && y > standHeight(x, z) + 0.01 ? "sea" : null;
    return { x, y, z, sea };
  }

  function screenAxes() {
    const fwd = new THREE.Vector3(-CAMERA_OFFSET.x, 0, -CAMERA_OFFSET.z).normalize();
    return { up: { x: fwd.x, z: fwd.z }, right: { x: -fwd.z, z: fwd.x } };
  }

  // --- Player animation ------------------------------------------------------------
  const playerOptions = { game: true, progress: 0, held: false, thrown: false, stowRod: false };
  const PLAYER_STATES = { idle: "idle", walk: "walk", charge: "charge", cast: "cast", wait: "wait", bite: "bite", fight: "reel", harpoon: "harpoon", celebrate: "catch", sad: "sad", aim: "aim", "aim-rifle": "aim-rifle" };
  // While aiming on the move the legs keep walking under the aiming arms (copied from a walk pose each frame).
  const gait = P.legs.map(() => ({
    position: new THREE.Vector3(), rotation: new THREE.Quaternion(), knee: new THREE.Quaternion(), foot: new THREE.Quaternion(),
  }));
  function aimWhileWalking(pose, t) {
    animatePerson(P, t, "walk", playerOptions);
    P.legs.forEach((leg, i) => {
      gait[i].position.copy(leg.position);
      gait[i].rotation.copy(leg.quaternion);
      gait[i].knee.copy(P.knees[i].quaternion);
      gait[i].foot.copy(P.shoes[i].quaternion);
    });
    animatePerson(P, t, pose, playerOptions);
    P.legs.forEach((leg, i) => {
      leg.position.copy(gait[i].position);
      leg.quaternion.copy(gait[i].rotation);
      P.knees[i].quaternion.copy(gait[i].knee);
      P.shoes[i].quaternion.copy(gait[i].foot);
    });
  }
  function animatePlayer(mode, session, dt, t, hunting = null) {
    let phase = t;
    playerOptions.progress = 0;
    playerOptions.held = false;
    playerOptions.thrown = false;
    playerOptions.stowRod = false;
    if (mode === "walk") {
      const before = walkPhase;
      walkPhase += dt * 11;
      // A foot lands at each half cycle of the leg swing.
      if (Math.floor(before / Math.PI) !== Math.floor(walkPhase / Math.PI)) footstep = true;
      phase = walkPhase / (Math.PI * 2 * P.shape.pace);
    } else if (mode === "cast") playerOptions.progress = Math.min(1, session.t / session.castMs);
    else if (mode === "charge") playerOptions.progress = Math.min(1, session.charge);
    else if (mode === "fight") playerOptions.held = !!session.reelHeld;
    else if (mode === "harpoon") { playerOptions.thrown = !!session.harpoon?.flight; playerOptions.stowRod = true; }
    const armed = !!hunting && hunting.tool !== "rod";
    P.stowsBow = WEAPONS[hunting?.tool]?.kind === "bow";
    if (P.bow) P.bow.userData.long = hunting?.tool === "longbow"; // the longbow is the same bow, drawn taller
    if (armed && hunting.pose && hunting.moving) {
      const before = walkPhase;
      walkPhase += dt * (hunting.sneak ? 6.5 : 11);
      if (Math.floor(before / Math.PI) !== Math.floor(walkPhase / Math.PI)) footstep = true;
      aimWhileWalking(hunting.pose, walkPhase / (Math.PI * 2 * P.shape.pace));
    } else animatePerson(P, phase, armed && hunting.pose ? hunting.pose : PLAYER_STATES[mode] ?? "idle", playerOptions);
    if (armed) {
      if (P.rod) P.rod.visible = false; // the rod stays home while a weapon is in hand
      if (hunting.sneak) { P.body.position.y -= 0.12; P.torso.rotation.x += 0.3; }
    }
    // At the bow the harpoon takes the rod's place in the hand (and flies off while thrown).
    const harpoon = mode === "harpoon";
    if (harpoon && heldHarpoon.parent !== P.handSocket) P.handSocket.add(heldHarpoon);
    heldHarpoon.visible = harpoon && !session.harpoon?.flight;
  }

  function setHeldFish(speciesId) {
    if (heldSpecies === speciesId) return;
    heldSpecies = speciesId;
    P.heldFish.clear();
    if (speciesId) {
      const f = displayFish(speciesId);
      f.scale.divideScalar(P.worldScale); // the hand sits inside the player's scaled root
      // With the arm raised the hand's -y points up: hold the fish above the hand, upright and side-on.
      f.position.set(0, -0.32 / P.worldScale, 0.05 / P.worldScale);
      f.rotation.set(0, 0, Math.PI);
      P.heldFish.add(f);
    }
  }

  function updateLine(session, t) {
    const pts = lineGeo.attributes.position.array;
    (session.mode === "harpoon" ? heldHarpoon.userData.tail : P.tip).getWorldPosition(tipWorld);
    const b = bobber.position;
    const taut = session.phase === "fight" ? 0.05 : session.phase === "cast" ? 0.3 : 0.9;
    for (let i = 0; i < LINE_POINTS; i++) {
      const u = i / (LINE_POINTS - 1);
      pts[i * 3] = tipWorld.x + (b.x - tipWorld.x) * u;
      pts[i * 3 + 2] = tipWorld.z + (b.z - tipWorld.z) * u;
      pts[i * 3 + 1] = tipWorld.y + (b.y + 0.15 - tipWorld.y) * u - Math.sin(u * Math.PI) * taut * (1 + Math.sin(t * 2) * 0.05);
    }
    lineGeo.attributes.position.needsUpdate = true;
  }

  /** Overcast light, fog, rain streaks, lightning and storm swell; eased toward the current weather. */
  function applyWeather(weather, dt, elapsed, indoors, danger = false) {
    const base = WEATHER_LOOK[weather] ?? WEATHER_LOOK.clear, k = 1 - Math.exp(-dt / 3);
    const target = danger ? Object.fromEntries(Object.keys(TRENCH_LOOK).map(key => [key, Math.max(base[key], TRENCH_LOOK[key])])) : base;
    TRENCH_GAIN.value += ((weather === "storm" ? 1.35 : 1) - TRENCH_GAIN.value) * k;
    for (const key of ["cloud", "rain", "fog", "storm"]) wx[key] += ((indoors ? 0 : target[key]) - wx[key]) * (indoors ? 1 : k);
    const bg = scene.background;
    const grey = (bg.r + bg.g + bg.b) / 3 * 0.92;
    bg.lerp(greyTmp.setRGB(grey, grey, grey * 1.06), wx.cloud * 0.75);
    hemi.color.lerp(greyTmp.setRGB(grey + 0.1, grey + 0.1, grey + 0.14), wx.cloud * 0.4);
    sun.intensity *= 1 - wx.cloud * 0.7;
    hemi.intensity *= 1 - wx.cloud * 0.12;
    // Lightning: a bright flash now and then; the thunder follows from the audio side.
    let lightning = false;
    if (wx.storm > 0.6 && elapsed > wx.nextBolt) {
      if (wx.nextBolt) { wx.flash = 1; lightning = true; }
      wx.nextBolt = elapsed + (danger ? 4 + Math.random() * 7 : 6 + Math.random() * 10);
    }
    wx.flash *= Math.exp(-dt * 7);
    if (wx.flash > 0.01) { hemi.intensity += wx.flash * 2.5; bg.lerp(WHITE, wx.flash * 0.5); }
    scene.fog.color.copy(bg);
    const f = wx.fog;
    scene.fog.near = f > 0.01 ? THREE.MathUtils.lerp(45, 6, f) : 1000;
    scene.fog.far = f > 0.01 ? THREE.MathUtils.lerp(110, 58, f) : 2000;
    WAVE_GAIN.value = 1 + wx.storm * 0.9 + wx.rain * 0.15;
    rain.visible = wx.rain > 0.02;
    if (rain.visible) {
      const n = Math.floor(RAIN_DROPS * Math.min(1, wx.rain));
      rainGeo.setDrawRange(0, n * 2);
      rain.material.opacity = 0.16 + 0.2 * wx.rain;
      const fall = (13 + 9 * wx.storm) * dt, len = 0.55 + wx.storm * 0.45, slant = 0.2 + wx.storm * 0.45;
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        let y = rainDrop[j + 1] - fall;
        if (y < 0) { y += RAIN_TOP; rainDrop[j] = (Math.random() * 2 - 1) * RAIN_BOX; rainDrop[j + 2] = (Math.random() * 2 - 1) * RAIN_BOX; }
        rainDrop[j + 1] = y;
        const x = rainDrop[j], z = rainDrop[j + 2], o = i * 6;
        rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
        rainPos[o + 3] = x + slant * len; rainPos[o + 4] = y + len; rainPos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(camLook.x, camLook.y - 2, camLook.z);
    }
    return lightning;
  }

  // --- Boats: they ride the wave surface (heave from height, pitch/roll from its slope) and the player rides the deck.
  const ride = (obj, baseY, x, z, elapsed, k = 1, w = undefined) => {
    const d = 1.2, h = waveHeight(x, z, elapsed, w);
    obj.position.y = baseY + h;
    obj.rotation.x = -Math.atan((waveHeight(x, z + d, elapsed, w) - waveHeight(x, z - d, elapsed, w)) / (2 * d)) * k;
    obj.rotation.z = Math.atan((waveHeight(x + d, z, elapsed, w) - waveHeight(x - d, z, elapsed, w)) / (2 * d)) * k;
    return h;
  };
  const deckTmp = new THREE.Vector3(), yawQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  /** Stand the player on a boat's deck: their deck position turned with the boat's pitch and roll, then lifted with it. */
  function standOnDeck(boat, deckY, p) {
    deckTmp.set(p.x - boat.position.x, deckY, p.z - boat.position.z).applyQuaternion(boat.quaternion).add(boat.position);
    P.root.position.copy(deckTmp);
    P.root.quaternion.copy(boat.quaternion).multiply(yawQ.setFromAxisAngle(UP, shownFacing));
  }
  function rideBoats(p, elapsed) {
    mooredBoat.visible = p.area === "land" && !owned.boat; // an owned boat is the sea boat (js/render/boatWorld.js)
    mooredTrawler.visible = rack.visible = p.area === "land";
    ride(mooredBoat, SEA_Y + 0.05, WORLD.boatMooring.x, WORLD.boatMooring.z, elapsed);
    if (mooredBoat.visible) mooredBoat.userData.update(elapsed);
    if (owned.trawler) ride(mooredTrawler, SEA_Y - 0.25, WORLD.trawlerMooring.x, WORLD.trawlerMooring.z, elapsed, 0.8);
    else { // aground: listing to port, bow down, barely rocking
      mooredTrawler.position.y = SEA_Y - 1.0 + Math.sin(elapsed * 0.7) * 0.03;
      mooredTrawler.rotation.set(0.13, 0.35, -0.45 + Math.sin(elapsed * 0.7) * 0.01);
    }
    repairSign.visible = p.area === "land" && !owned.trawler;
    bigBoat.visible = p.area === "offshore";
    ride(bigBoat, SEA_Y - 0.12, off.cx, off.cz, elapsed, 0.8);
    if (bigBoat.visible) bigBoat.userData.update(elapsed);
    trawler.visible = trench.root.visible = p.area === "trench";
    ride(trawler, SEA_Y - 0.3, tc.cx, tc.cz, elapsed, 0.7, TRENCH_WAVES);
    if (p.area === "offshore") standOnDeck(bigBoat, DECK_Y.offshore, p);
    else if (p.area === "trench") standOnDeck(trawler, DECK_Y.trench, p);
    else P.root.rotation.set(0, shownFacing, 0);
  }

  /** Where a lane position (0..1) is at sea for the bow spot: `dist` ahead, spread across 12 units. */
  function laneWorld(spot, u, dist, out) {
    const fx = Math.sin(spot.facing), fz = Math.cos(spot.facing);
    return out.set(spot.x + fx * dist + fz * (u - 0.5) * 12, 0, spot.z + fz * dist - fx * (u - 0.5) * 12);
  }
  const hv = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), lastSurfaced: false, lastHits: 0, lastPos: 0.5, y: -4, spoutAt: 0 };
  const STUCK = [[-0.4, 0.75, 0.2], [0.3, 0.8, -0.25], [-1.1, 0.7, -0.15], [0.9, 0.72, 0.18], [-1.7, 0.6, 0.1]];
  /** The harpoon round in 3D: the giant surfacing along the lane, its spout, the thrown harpoon and the rope. */
  function updateHarpoonView(s, dt, elapsed) {
    // Spout droplets always settle, even after the session ends.
    for (let i = 0; i < SPOUT; i++) {
      if (spoutLife[i] <= 0) { spoutPos[i * 3 + 1] = -50; continue; }
      spoutLife[i] -= dt;
      spoutVel[i * 3 + 1] -= 7 * dt;
      for (let a = 0; a < 3; a++) spoutPos[i * 3 + a] += spoutVel[i * 3 + a] * dt;
    }
    spoutGeo.attributes.position.needsUpdate = true;
    if (!s) {
      if (giantShown) giantShown.visible = false;
      flyingHarpoon.visible = false;
      stuckHarpoons.forEach(h => { h.visible = false; });
      hv.lastHits = 0;
      return;
    }
    const g = giantOf(s.encounter.speciesId);
    if (giantShown && giantShown !== g) giantShown.visible = false;
    giantShown = g;
    g.scale.setScalar(0.75);
    const h = s.harpoon, f = s.fight;
    const lanePos = s.phase === "fight" ? f.fishPos : h ? h.pos : 0.5 + Math.sin(elapsed * 0.4) * 0.25;
    const surfaced = s.phase === "fight" || s.phase === "bite" || (h && h.surfaced);
    laneWorld(s.spot, lanePos, s.phase === "fight" ? 7 : 8.5, hv.a);
    const water = SEA_Y + waveHeight(hv.a.x, hv.a.z, elapsed, TRENCH_WAVES);
    const targetY = s.phase === "cast" || s.phase === "wait" ? water - 5 : surfaced ? water + (s.phase === "fight" ? -0.1 : 0.15) : water - 3.2;
    hv.y += (targetY - hv.y) * (1 - Math.exp(-dt * 3));
    g.visible = hv.y > water - 4.6;
    // Face the way it swims (head = +x), with a gentle roll in the swell.
    const dir = lanePos - hv.lastPos;
    hv.lastPos = lanePos;
    const fx = Math.sin(s.spot.facing), fz = Math.cos(s.spot.facing);
    if (Math.abs(dir) > 0.0004) g.userData.dir = Math.sign(dir);
    const d = g.userData.dir ?? 1;
    g.position.set(hv.a.x, hv.y, hv.a.z);
    g.rotation.set(0, Math.atan2(-(-fx * d), fz * d), Math.sin(elapsed * 0.9) * 0.08);
    // Spouts: on the bite, whenever it surfaces again, and now and then while up.
    if (surfaced && (!hv.lastSurfaced || elapsed > hv.spoutAt)) {
      g.localToWorld(hv.b.set(1.2, 0.9, 0));
      blow(hv.b.x, hv.b.y, hv.b.z);
      hv.spoutAt = elapsed + 2.4 + Math.random() * 1.5;
    }
    hv.lastSurfaced = surfaced;
    // Harpoons that struck ride on its back.
    const hits = s.phase === "fight" ? (h?.need ?? 0) : h?.hits ?? 0;
    stuckHarpoons.forEach((sh, i) => {
      sh.visible = i < hits && g.visible;
      if (!sh.visible) return;
      if (sh.parent !== g) g.add(sh);
      sh.position.set(...STUCK[i]);
      sh.rotation.set(0.3, 0, -0.9 + i * 0.2);
    });
    // A harpoon in the air: an arc from the hand to where the aim was.
    if (h?.flight) {
      heldHarpoon.getWorldPosition(hv.b);
      laneWorld(s.spot, h.flight.at, 8.5, hv.c);
      hv.c.y = water + 0.3;
      const t = 1 - h.flight.left / HARPOON_GAME.flight, arc = Math.sin(Math.PI * t) * 2.2;
      const x = hv.b.x + (hv.c.x - hv.b.x) * t, y = hv.b.y + (hv.c.y - hv.b.y) * t + arc, z = hv.b.z + (hv.c.z - hv.b.z) * t;
      const vy = (hv.c.y - hv.b.y) + Math.cos(Math.PI * t) * Math.PI * 2.2;
      flyingHarpoon.position.set(x, y, z);
      flyingHarpoon.quaternion.setFromUnitVectors(UP, hv.a.set(hv.c.x - hv.b.x, vy, hv.c.z - hv.b.z).normalize());
      flyingHarpoon.visible = true;
    } else flyingHarpoon.visible = false;
    // Splash rings where a harpoon lands or the giant thrashes.
    if (h && h.resultAt >= 0 && h.t - h.resultAt < 1) {
      const k = h.t - h.resultAt;
      laneWorld(s.spot, h.resultPos, 8.5, hv.c);
      [splash, splash2].forEach((sp, i) => {
        const u = Math.min(1, k * 1.4 + i * 0.25);
        sp.position.set(hv.c.x, water + 0.05, hv.c.z);
        sp.scale.setScalar(2 + u * 7);
        sp.material.opacity = 0.9 * (1 - u);
      });
    } else if (s.phase === "fight") {
      [splash, splash2].forEach((sp, i) => {
        const u = (elapsed * 0.9 + i * 0.5) % 1;
        sp.position.set(hv.a.x, water + 0.05, hv.a.z);
        sp.scale.setScalar(3 + u * 6);
        sp.material.opacity = 0.7 * (1 - u);
      });
    } else splash.material.opacity = splash2.material.opacity = 0;
    // The rope: once a harpoon is in, from the harpoon in hand to the giant's back.
    bobber.visible = false;
    if (hits > 0 && g.visible) {
      g.localToWorld(bobber.position.set(-0.4, 0.6, 0));
      P.root.updateMatrixWorld(true);
      updateLine(s, elapsed);
      fishingLine.visible = true;
    } else fishingLine.visible = false;
  }

  function setOwned(state) {
    owned.trawler = !!state.trawlerOwned;
    owned.boat = !!state.boatOwned;
    if (owned.trawler) mooredTrawler.rotation.set(0, 0, 0);
    for (const t of [trawler, mooredTrawler]) t.userData.harpoonGun.visible = !!state.harpoonOwned;
  }

  function render({ sea = null, state, session, walking, dt, elapsed, result, questReady = false, ordersNew = false, weather = "clear", tour = null, aim = null, hover = null, ride = null, life = null, reveal = null, hunting = null, flashlightOn = false, shake = 0, title = null, cine = null }) {
    TIME.value = elapsed;
    footstep = false;
    setLook(state.look);
    const p = state.player;
    areaNow = p.area;
    const overworld = p.area === "land";
    P.root.position.set(p.x, p.area === "offshore" ? 0.12 : p.area === "home" ? 0.07 : standHeight(p.x, p.z) + 0.02, p.z);
    let dFacing = p.facing - shownFacing;
    dFacing = Math.atan2(Math.sin(dFacing), Math.cos(dFacing));
    shownFacing += dFacing * Math.min(1, dt * 12);
    P.root.rotation.y = shownFacing;

    const active = session && session.phase !== "done" ? session : null;
    // Legendary bites and boss fights: golden ripples and a slow camera push-in.
    const boss = !!active && !!FISH_BY_ID[active.encounter.speciesId].legendary && (active.phase === "bite" || active.phase === "fight");
    const harpoonMode = active?.mode === "harpoon";
    const zoom = boss && !harpoonMode ? 1.22 : 1;
    if (Math.abs(camera.zoom - zoom) > 0.001) { camera.zoom += (zoom - camera.zoom) * Math.min(1, dt * 2.5); camera.updateProjectionMatrix(); }
    splash.material.color.set(boss ? "#ffd36a" : "#ffffff");
    splash2.material.color.copy(splash.material.color);
    const mode = result === "caught" ? "celebrate" : result ? "sad" : active ? (active.phase === "harpoon" ? "harpoon" : active.phase === "cast" ? (harpoonMode ? "wait" : "cast") : active.phase === "fight" ? "fight" : active.phase === "bite" ? "bite" : "wait") : aim ? "charge" : plopFx ? "cast" : walking && !state.riding ? "walk" : "idle";
    animatePlayer(mode, active ?? (mode === "charge" ? aim : plopFx ? Object.assign(plopSession, { t: plopFx.age * 1000 }) : null), dt, elapsed, active ? null : hunting);
    if (hunting && (overworld || p.area === "mine")) {
      huntView.update(hunting.hunt, { dt, t: elapsed, events: hunting.events, bundles: hunting.bundles });
      huntView.setAim(hunting.aim);
    } else huntView.hide();
    if (plopFx) { plopFx.age += dt; if (plopFx.age >= PLOP_S) plopFx = null; }
    rideBoats(p, elapsed);
    // The sea boat, the other boats and the finds (js/render/boatWorld.js); while aboard it places the player on the deck.
    seaWorld.update({ sea: sea && overworld ? { ...sea, focus: p } : null, elapsed, dt, P, facing: shownFacing, hidden: !!title });
    vehicles.update(state, ride, dt);
    flashlight.update(state, flashlightOn);
    // The ambience renderer owns camera-local smoke and leaf effects.
    lifeView.update({ frame: life, player: p, dt, elapsed });
    wildlife.update(sampleWildlife(p, state.timeMs, weather, elapsed), p, dt, elapsed);
    npcs.forEach(n => { n.rig.root.visible = overworld; });
    animateNpcs(p, dt, elapsed, !!session);
    updateGuide(tour, state, dt, elapsed);
    updateTourMarker(tour, p, elapsed);
    questMark.visible = (questReady || ordersNew) && p.area === "land";
    if (questMark.visible) {
      questMark.material.map = questReady ? questTex.ready : questTex.fresh;
      questMark.position.set(courier.n.x, standHeight(courier.n.x, courier.n.z) + 3.45 + Math.abs(Math.sin(elapsed * 3)) * 0.25, courier.n.z);
      questMark.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.04);
    }
    setHeldFish(result === "caught" ? session?.encounter.speciesId : null);

    // Bobber + line (at the bow: the giant, its spout and the harpoons instead)
    updateHarpoonView(harpoonMode ? active : null, dt, elapsed);
    if (active && !harpoonMode) {
      const cast = active.cast;
      const bx = cast.x, bz = cast.z;
      const waterY = castWaterY(active.location, bx, bz, cast.y, elapsed);
      const castT = active.phase === "cast" ? Math.min(1, active.t / active.castMs) : 1;
      let by = waterY + Math.sin(elapsed * 2.5) * 0.04, ox = 0, oz = 0;
      if (active.phase === "cast") by = waterY + Math.sin(castT * Math.PI) * 2.5;
      if (active.phase === "bite") by = waterY - 0.16 + Math.sin(elapsed * 30) * 0.07;
      else if (active.phase === "wait" && active.nibbleAt >= 0 && active.t - active.nibbleAt < NIBBLE.ms) by = waterY - 0.06 + Math.sin(elapsed * 40) * 0.035; // a nibble: just a twitch
      if (active.phase === "fight") {
        const lane = active.fight.fishPos - 0.5;
        ox = Math.cos(cast.facing) * lane * 2.4;
        oz = -Math.sin(cast.facing) * lane * 2.4;
        by = waterY - 0.06 + Math.sin(elapsed * 18) * 0.05;
      }
      bobber.visible = true;
      setHookBait(active.bait ?? "worm");
      bobber.position.set(cast.ox + (bx + ox - cast.ox) * castT, by, cast.oz + (bz + oz - cast.oz) * castT);
      P.root.updateMatrixWorld(true);
      updateLine(active, elapsed);
      fishingLine.visible = true;
      // Splash events from the session's changes.
      const gold = boss ? { tint: "#ffd36a", scale: 1.5 } : undefined, at = bobber.position;
      if (fxPrev.session !== active) Object.assign(fxPrev, { session: active, phase: null, nibbleAt: -1, dir: 0 });
      if (fxPrev.phase !== active.phase) {
        if (fxPrev.phase === "cast" && active.phase === "wait") splashFx.trigger("land", at.x, waterY, at.z);
        else if (active.phase === "bite") splashFx.trigger("bite", at.x, waterY, at.z, gold);
        else if (active.phase === "fight") splashFx.trigger("hook", at.x, waterY, at.z, gold);
        fxPrev.phase = active.phase;
      }
      if (active.nibbleAt !== fxPrev.nibbleAt) { if (active.nibbleAt >= 0) splashFx.trigger("nibble", at.x, waterY, at.z); fxPrev.nibbleAt = active.nibbleAt; }
      if (active.phase === "fight") {
        const dir = Math.sign(active.fight.fishDir) || 0;
        if (fxPrev.dir && dir && dir !== fxPrev.dir) splashFx.trigger("jump", at.x, waterY, at.z, gold);
        if (dir) fxPrev.dir = dir;
      }
      fxPrev.x = at.x; fxPrev.y = waterY; fxPrev.z = at.z; fxPrev.gold = !!gold;
      const ripple = active.phase === "bite" || active.phase === "fight";
      [splash, splash2].forEach((s, i) => {
        const k = ((elapsed * (active.phase === "bite" ? 2.2 : 1.2) + i * 0.5) % 1);
        s.position.set(bobber.position.x, waterY + 0.02, bobber.position.z);
        s.scale.setScalar(1 + k * 3);
        s.material.opacity = ripple ? (boss ? 1 : 0.8) * (1 - k) : 0;
        if (boss) s.scale.multiplyScalar(1.6);
      });
    } else if (!harpoonMode) {
      // The session just ended: the fish escaped, the line broke or the fish is lifted out (or the line was pulled in early).
      const ended = fxPrev.session;
      if (ended && ended.phase === "done") {
        const big = fxPrev.phase === "fight" || fxPrev.phase === "bite";
        splashFx.trigger(big ? "escape" : "nibble", fxPrev.x, fxPrev.y, fxPrev.z, fxPrev.gold ? { tint: "#ffd36a", scale: 1.4 } : undefined);
      }
      if (ended) fxPrev.session = null;
      bobber.visible = false;
      setHookBait(null);
      fishingLine.visible = false;
      splash.material.opacity = splash2.material.opacity = 0;
    }
    splashFx.update(dt);
    // A fished-up letter rises on the line (reveal = { kind, x, y, z, location, t, dur }); hidden spots and their glints.
    const risen = secrets.update({
      state, dt, elapsed,
      reveal: reveal ? { kind: reveal.kind, x: reveal.x, z: reveal.z, y: castWaterY(reveal.location, reveal.x, reveal.z, reveal.y, elapsed), u: Math.min(1, reveal.t / reveal.dur) } : null,
    });
    if (risen) {
      bobber.visible = false;
      bobber.position.copy(risen);
      P.root.updateMatrixWorld(true);
      updateLine({ mode: "rod", phase: "fight" }, elapsed);
      fishingLine.visible = true;
    }
    keepsakeGroup.visible = p.area === "home";
    updateAim(active ? null : aim, elapsed);
    // A cast onto land: the bobber's flight out and back, and the dust where it landed.
    const dustOn = !!plopFx && plopFx.age > 0.4;
    dustPts.visible = dustRing.visible = dustOn;
    if (plopFx && !active) {
      const u = plopFx.age / PLOP_S;
      P.root.updateMatrixWorld(true);
      P.tip.getWorldPosition(aimTip);
      const out = u < 0.45 ? u / 0.45 : u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45; // 0 at the rod, 1 at the landing point
      const arc = u < 0.45 ? Math.sin(out * Math.PI) * 1.6 : u < 0.55 ? Math.abs(Math.sin((u - 0.45) / 0.1 * Math.PI)) * 0.45 : Math.sin(out * Math.PI) * 0.9;
      const e = out * out * (3 - 2 * out);
      bobber.visible = true;
      bobber.position.set(aimTip.x + (plopFx.x - aimTip.x) * e, aimTip.y + (plopFx.y - aimTip.y) * e + arc, aimTip.z + (plopFx.z - aimTip.z) * e);
      updateLine(plopSession, elapsed);
      fishingLine.visible = true;
      if (dustOn) {
        const d = (plopFx.age - 0.4) / 0.5;
        dustPts.material.opacity = Math.max(0, 0.8 * (1 - d));
        dustRing.material.opacity = Math.max(0, 0.6 * (1 - d));
        dustRing.position.set(plopFx.x, plopFx.y, plopFx.z);
        dustRing.scale.setScalar(1 + d * 4);
        for (let i = 0; i < DUST; i++) {
          const a = (i / DUST) * Math.PI * 2 + 0.4, r = 0.25 + d * 0.9;
          dustPos[i * 3] = plopFx.x + Math.cos(a) * r;
          dustPos[i * 3 + 1] = plopFx.y + 0.08 + Math.sin(d * Math.PI) * 0.35 * (0.6 + (i % 3) * 0.25);
          dustPos[i * 3 + 2] = plopFx.z + Math.sin(a) * r;
        }
        dustPts.geometry.attributes.position.needsUpdate = true;
      }
    }
    forSale.visible = !state.boatOwned;
    for (const m of env.markers) m.material.opacity = 0.3 + Math.sin(elapsed * 2) * 0.15;
    vane.visible = vaneOn && overworld;
    if (vane.visible) vane.userData.fish.rotation.y = Math.sin(elapsed * 0.4) * 0.8;
    if (carvedWhale.visible) carvedWhale.rotation.set(0, 0.5 + Math.sin(elapsed * 0.5) * 0.12, Math.sin(elapsed * 0.8) * 0.03);
    env.buoys.forEach((b, i) => { b.position.y = SEA_Y + waveHeight(b.position.x, b.position.z, elapsed); b.rotation.z = Math.sin(elapsed * 1.3 + i) * 0.18; });
    M.foam.opacity = M.skerryFoam.opacity = 0.35 + Math.sin(elapsed * 1.2) * 0.2;

    // Ducks paddle around the lakes.
    ducks.forEach((d, i) => {
      const lake = duckLakes[i >> 1], a = elapsed * (i % 2 ? -0.12 : 0.09) + i * 2.5, r = lake.r * (i % 2 ? 0.45 : 0.72);
      d.visible = overworld;
      d.position.set(lake.x + Math.cos(a) * r, lake.y - 0.04 + Math.sin(elapsed * 2 + i) * 0.02, lake.z + Math.sin(a) * r);
      d.rotation.y = -a + (i % 2 ? Math.PI : 0); // clockwise vs counter-clockwise swimmer
      d.update(dt, elapsed + i * 1.7, "swim");
    });

    // Lighting from time of day (also drives day/night critters)
    const lamps = applyLighting(dayFraction(title?.lightMs ?? state.timeMs));
    {
      const b = Math.floor(dayFraction(title?.lightMs ?? state.timeMs) * 4) % 4, p = bucketProgress(title?.lightMs ?? state.timeMs);
      const k = p > 1 - SUN_BLEND ? THREE.MathUtils.smoothstep(p, 1 - SUN_BLEND, 1) : 0;
      sunDir.copy(SUN_DIRS[b]).lerp(SUN_DIRS[(b + 1) % 4], k);
    }
    // Indoors: warm, steady light whatever the time of day, with a flickering fire.
    const indoors = p.area === "home";
    if (indoors) {
      scene.background.copy(HOME_LIGHT.bg);
      hemi.color.copy(HOME_LIGHT.sky); hemi.groundColor.copy(HOME_LIGHT.ground); hemi.intensity = 1.05;
      sun.color.copy(HOME_LIGHT.sun); sun.intensity = 1.5;
      sunDir.copy(HOME_LIGHT.dir);
      M.window.emissiveIntensity = 0.6 + lamps * 0.8;
    }
    home.fireLight.intensity = indoors ? 7 + Math.sin(elapsed * 9) * 1.2 + Math.sin(elapsed * 23) * 0.6 : 0;
    home.fire.emissiveIntensity = 1.4 + Math.sin(elapsed * 11) * 0.3;

    // Camera follows the player with gentle easing (snaps when changing areas); height eases more slowly than the ground plane.
    vehicles.leadCamera(camTarget.set(p.x, p.area === "land" ? P.root.position.y : 0, p.z).add(CAMERA_OFFSET));
    if (session?.mode === "harpoon" && session.phase !== "done") camTarget.add(hv.c.set(Math.sin(session.spot.facing) * 6.5, 0, Math.cos(session.spot.facing) * 6.5));
    const v = title ?? cine; // the title's drifting camera or a cutscene's (js/app/cutscene.js): a scripted view instead of the follow camera
    if (v) { // orbits a few degrees around its focus and glides sideways, never eased
      const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), n = Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z);
      const ox = CAMERA_OFFSET.x / n, oz = CAMERA_OFFSET.z / n; // along the screen's right axis (oz, -ox) and its up axis on the ground (-ox, -oz)
      camLook.set(v.x + oz * v.slide - ox * v.lift, v.y, v.z - ox * v.slide - oz * v.lift);
      camera.position.set(camLook.x + CAMERA_OFFSET.x * c + CAMERA_OFFSET.z * sn, camLook.y + CAMERA_OFFSET.y, camLook.z - CAMERA_OFFSET.x * sn + CAMERA_OFFSET.z * c);
      camera.lookAt(camLook);
      camInit = false; // a started game snaps the camera to its player
    } else if (!camInit || camera.position.distanceTo(camTarget) > 40) { camera.position.copy(camTarget); camInit = true; }
    else {
      const kx = 1 - Math.exp(-dt * 6), ky = 1 - Math.exp(-dt * 2.6);
      camera.position.x += (camTarget.x - camera.position.x) * kx;
      camera.position.z += (camTarget.z - camera.position.z) * kx;
      camera.position.y += (camTarget.y - camera.position.y) * ky;
    }
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * 0.9 * shake; camera.position.z += (Math.random() - 0.5) * 0.9 * shake; camera.position.y += (Math.random() - 0.5) * 0.4 * shake; } // the camera eases back (a bear's strike)
    if (!v) {
      camLook.copy(camera.position).sub(CAMERA_OFFSET);
      camera.lookAt(camLook);
    }
    {
      const L = lightBasis.dir.copy(sunDir).normalize();
      lightBasis.right.crossVectors(lightBasis.up.set(0, 1, 0), L).normalize();
      lightBasis.up.crossVectors(L, lightBasis.right);
      const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
      const snap = v => Math.round(v / texel) * texel;
      const x = snap(camLook.dot(lightBasis.right)), y = snap(camLook.dot(lightBasis.up)), z = camLook.dot(L);
      shadowFocus.copy(lightBasis.right).multiplyScalar(x).addScaledVector(lightBasis.up, y).addScaledVector(L, z);
      sun.target.position.copy(shadowFocus);
      sun.position.copy(shadowFocus).add(sunDir);
    }

    const inTrench = p.area === "trench";
    if (inTrench) { scene.background.lerp(TRENCH_TINT, 0.5); hemi.intensity = Math.max(0.6, hemi.intensity * 0.85); sun.intensity *= 0.75; }
    const inMine = p.area === "mine";
    if (inMine) { // underground: black, a faint cool fill, no sun; the lamp, the flashlight, the door and the lake do the lighting
      scene.background.copy(MINE_DARK.bg);
      hemi.color.copy(MINE_DARK.sky); hemi.groundColor.copy(MINE_DARK.ground); hemi.intensity = 0.55;
      sun.intensity = 0;
    }
    const lightning = applyWeather(weather, dt, elapsed, indoors || inMine, inTrench);
    if (inMine) { scene.fog.color.copy(MINE_DARK.bg); scene.fog.near = 36; scene.fog.far = 68; } // fog is measured from the camera, about 35 units from the player
    mine.update({ active: inMine, player: p, elapsed, dt });
    if (inTrench) {
      trench.update({ elapsed, dt, boat: trawler, night: lamps, flash: lightning });
      // At the bow the floodlight swings forward onto the water where the giants surface.
      const bow = session?.mode === "harpoon" && session.phase !== "done";
      trench.floodlight.position.set(0, bow ? 5 : 4.3, bow ? 9.5 : -2.6);
    }
    if (!inTrench) trench.beacon.intensity = trench.floodlight.intensity = 0; // lights stay in the scene: no shader recompiles
    projectsView.update({ elapsed, lamps, area: p.area, x: p.x, z: p.z });
    const wind = (1 + wx.storm * 2.5 + wx.rain * 0.6) * (0.7 + 0.9 * (life?.wind ?? 0.3));
    env.update({ p: cine ?? p, area: p.area, dt, elapsed, shadowRange, daylight: 1 - lamps, wind });
    camera.updateMatrixWorld();
    worldGrass.update({
      p: title || cine ? null : p, center: title ? camLook : cine ?? p,
      camera, elapsed, dt, wind, outdoors: p.area === "land", view: viewGround,
      quality: title && sceneryDetail === "high" ? "low" : sceneryDetail,
    });
    updateHover(active || aim ? null : hover, dt, elapsed);
    env.farSea.visible = !inTrench && (p.area === "offshore" || (p.area === "land" && p.z > 88));
    env.farSea.position.set(p.x, SEA_Y - 0.9, p.z);
    // The batched body follows the posed rig; without this only the live parts (band, legs, rod) would move.
    syncPerson(P);
    ambience.update(state, camLook, elapsed, dt, weather, life?.wind ?? 0.3, lamps);
    renderer.render(scene, camera);
    return { footstep, lightning, lifeEvents: lifeView.events, guide: { x: guide.pos.x, z: guide.pos.z, walking: guide.walking, visible: guide.rig.root.visible } };
  }

  resize();
  return { hunt: huntView, render, resize, setTitleView, setSceneryDetail, plop, pickGround, screenAxes, setProjects: state => projectsView.set(state), setWallboard, setTrophies, setCellar, setMilestones, setOwned, setKeepsakes, setHuntExhibit, secrets, renderer, camera, scene, env, lifeView };
}
