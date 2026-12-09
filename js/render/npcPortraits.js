// Head-and-shoulders portraits of the village NPCs for the UI: each 3D model from models/people.js is photographed once on
// a small offscreen canvas (its own short-lived WebGL context, released right after) and kept as a PNG data URL.
import * as THREE from "three";
import { WORLD_OUTFITS, makePlayer, makeGuy } from "./models/people.js";

// The two heroes of the New Game choice, photographed like the villagers.
const HEROES = { heroGirl: [() => makePlayer()], heroGuy: [() => makeGuy()] };

const SIZE = 128; // drawn at 46-64 CSS px in the UI, so this stays crisp on 2x screens
let cache = null;

function renderAll() {
  cache = new Map();
  const canvas = document.createElement("canvas");
  canvas.width = SIZE; canvas.height = SIZE;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); }
  catch { return cache; } // no WebGL: the UI keeps its own icon
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#fff6e2", "#8a7a5c", 1.7));
  const sun = new THREE.DirectionalLight("#ffe9c4", 2.1);
  sun.position.set(-2.5, 3.5, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 50);
  const head = new THREE.Vector3(), top = new THREE.Box3();
  for (const [id, [make]] of [...Object.entries(WORLD_OUTFITS), ...Object.entries(HEROES)]) {
    const rig = make();
    // Just the person: nothing held or stowed that would poke into the frame.
    for (const prop of [rig.rod, rig.bow, rig.rifle, rig.cane, rig.stool, rig.carry, ...(rig.handProps ?? [])]) if (prop) prop.visible = false;
    rig.root.rotation.y = -0.6; // three-quarter view, face to the left
    scene.add(rig.root);
    rig.root.updateMatrixWorld(true);
    head.setFromMatrixPosition(rig.head.matrixWorld);
    top.setFromObject(rig.head); // head plus hat
    const faceH = rig.shape.face[1];
    const feet = new THREE.Vector3().setFromMatrixPosition(rig.root.matrixWorld).y;
    // Villagers: down to the shoulders. The heroes are shown full length, head to feet, so both are framed the same.
    const upper = top.max.y, lower = id in HEROES ? feet - 0.03 : head.y - faceH * 1.9;
    const height = upper - lower;
    const centerY = (upper + lower) / 2;
    // Agnes has a taller swept hairstyle than the head bounds alone suggest.
    const framing = id === "agnes" ? 1.2 : 1.08;
    const distance = (height * framing) / 2 / Math.tan(THREE.MathUtils.degToRad(10));
    camera.position.set(head.x, centerY + 0.02, head.z + distance);
    camera.lookAt(head.x, centerY, head.z);
    renderer.render(scene, camera);
    cache.set(id, canvas.toDataURL("image/png"));
    scene.remove(rig.root);
    rig.root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return cache;
}

/** Data URL of a villager's portrait by world outfit id (the `outfit` of NPCS / villager actors, e.g. "shopkeeper", "hugo"), or null. Renders all on first use. */
export function npcPortrait(outfitId) {
  return (cache ?? renderAll()).get(outfitId) ?? null;
}

/** Outfit ids that have a portrait, in WORLD_OUTFITS order (the gallery page lists these). */
export const NPC_PORTRAIT_IDS = Object.keys(WORLD_OUTFITS);
