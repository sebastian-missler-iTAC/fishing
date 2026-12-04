// Small wildlife models and their distant, shadowless copies.
import * as THREE from "three";
import { PUFFIN_LEDGE } from "../game/fauna.js";
import { Batch, G, Kit, bakeMeshes } from "./kit.js";
import {
  makeBeaver, makeButterfly, makeCat, makeChicken, makeCrab, makeDog, makeGoosePair, makeHedgehog,
  makeOtter, makeOwl, makePuffin, makeSeal, makeSquirrel, makeWoodpecker,
} from "./models/fauna.js";

const MAKERS = {
  squirrel: makeSquirrel, hedgehog: makeHedgehog, owl: makeOwl, woodpecker: makeWoodpecker,
  otter: makeOtter, beaver: makeBeaver, goosePair: makeGoosePair, crab: makeCrab, seal: makeSeal,
  puffin: makePuffin, cat: makeCat, dog: makeDog, chicken: makeChicken,
  blueButterfly: () => makeButterfly("ocean", { inWorld: true }),
  roseButterfly: () => makeButterfly("rose", { inWorld: true }),
};
const NEAR_DISTANCE = 9;
const flatPaint = new Map();

function bakedAnimal(pose, animated) {
  const root = MAKERS[pose.kind]();
  if (pose.kind === "blueButterfly" || pose.kind === "roseButterfly") root.scale.multiplyScalar(1.55);
  const keep = new Set();
  if (!animated) root.update(0, 0.25, pose.state);
  root.traverse(part => {
    if (animated && part.isGroup) keep.add(part);
    if (!part.isMesh) return;
    part.castShadow = false;
    if (animated) return;
    const paint = part.material;
    if (!flatPaint.has(paint)) {
      const flat = paint.clone();
      flat.flatShading = true;
      flatPaint.set(paint, flat);
    }
    part.material = flatPaint.get(paint);
  });
  return bakeMeshes(root, keep);
}

function puffinLedge(materials) {
  // A low stack beyond the western tide line, with a flat cap just under the puffins.
  const batch = new Batch();
  const k = new Kit(batch);
  k.part(G.dodeca(1), materials.stone, [0, 0.3, 0], [0, 0.2, 0.11], [1.73, 1.61, 1.31]);
  k.part(G.cyl(0.94, 1.19, 0.65, 7), materials.stoneLight, [0, 1.52, -0.07], [0, 0.4, 0], [1.1, 1, 0.8]);
  k.part(G.dodeca(1), materials.stoneDark, [1.4, -0.25, 0.14], [0.2, 0.4, 0], [0.88, 0.88, 0.74]);
  k.part(G.dodeca(1), materials.stone, [-1.46, -0.24, 0.4], [0.13, 0.2, 0.09], [0.74, 0.72, 0.88]);
  const ledge = batch.build({ castShadow: false, bake: true });
  ledge.name = "Puffin ledge";
  ledge.position.set(PUFFIN_LEDGE.x, PUFFIN_LEDGE.y - 1.845, PUFFIN_LEDGE.z);
  return ledge;
}

export function createFaunaView(scene, materials) {
  const root = new THREE.Group();
  root.name = "Small wildlife";
  scene.add(root);
  const ledge = puffinLedge(materials);
  root.add(ledge);
  const actors = new Map();
  const distant = new Map();
  const near = new Map();

  function getModel(pose, animated) {
    if (animated) {
      let model = near.get(pose.kind);
      if (!model) {
        model = bakedAnimal(pose, true);
        root.add(model);
        near.set(pose.kind, model);
      }
      return model;
    }
    const key = `${pose.kind}:${pose.state}`;
    let template = distant.get(key);
    if (!template) {
      template = bakedAnimal(pose, false);
      distant.set(key, template);
    }
    const model = template.clone();
    root.add(model);
    return model;
  }

  function update(poses, player, dt, elapsed) {
    root.visible = player.area === "land";
    if (!root.visible) return;
    ledge.visible = Math.hypot(player.x - PUFFIN_LEDGE.x, player.z - PUFFIN_LEDGE.z) < 70;
    for (const { model } of actors.values()) model.visible = false;
    // At most one close actor keeps an articulated model. Every other actor shares baked pose geometry.
    for (const [i, pose] of poses.entries()) {
      const animated = i === 0 && pose.distance < NEAR_DISTANCE;
      const style = animated ? "near" : pose.state;
      let entry = actors.get(pose.id);
      if (entry?.style !== style) {
        if (entry && entry.style !== "near") root.remove(entry.model);
        entry = { model: getModel(pose, animated), style };
        actors.set(pose.id, entry);
      }
      const { model } = entry;
      const t = elapsed + pose.phase;
      const motion = animated ? 0 : pose.state === "climb" ? (1 - Math.cos(t * 1.42)) * 0.42
        : pose.state === "walk" || pose.state === "run" ? Math.abs(Math.sin(t * 12)) * 0.035 : 0;
      model.name = pose.id;
      model.visible = true;
      model.position.set(pose.x, pose.y + motion, pose.z);
      model.rotation.set(0, pose.facing, !animated && pose.state === "fly" ? Math.sin(t * 6) * 0.2 : 0);
      if (animated) model.update(dt, t, pose.state);
    }
  }

  return { update };
}
