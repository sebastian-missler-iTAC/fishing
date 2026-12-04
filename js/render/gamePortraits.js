// Portraits of the game animals for the collection board: each 3D model from models/game.js is photographed once on
// a small offscreen canvas (its own short-lived WebGL context, released right after) and kept as a PNG data URL.
import * as THREE from "three";
import { GAME } from "./models/game.js";
import { WILD, makeWild } from "./models/wild.js";

const W = 192, H = 144;
let cache = null;

function renderAll() {
  cache = new Map();
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); }
  catch { return cache; } // no WebGL: the board falls back to icons
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#fff6e2", "#6b7a52", 1.5));
  const sun = new THREE.DirectionalLight("#fff1d6", 2.2);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(26, W / H, 0.05, 100);
  const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
  for (const g of [...GAME.filter(g => g.states.length), ...WILD]) { // GAME also has bundles and the arrow: no states
    const model = g.states ? g.make(g.states.includes("peck") ? { raiseInFlight: false } : undefined) : makeWild(g.id);
    model.update?.(0, 0.4, "idle");
    model.rotation.y = -0.65; // three-quarter view, head to the left
    scene.add(model);
    box.setFromObject(model, true);
    box.getSize(size); box.getCenter(center);
    const fit = Math.max(size.x / (W / H), size.y) * 0.62 / Math.tan(THREE.MathUtils.degToRad(13)) + size.z * 0.5;
    camera.position.set(center.x, center.y + size.y * 0.25, center.z + fit);
    camera.lookAt(center);
    renderer.render(scene, camera);
    cache.set(g.id, canvas.toDataURL("image/png"));
    scene.remove(model);
    model.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return cache;
}

/** Data URL of a game animal's portrait by model id (GAME ids, e.g. "red-stag"), or null. Renders all on first use. */
export function gamePortrait(modelId) {
  return (cache ?? renderAll()).get(modelId) ?? null;
}
