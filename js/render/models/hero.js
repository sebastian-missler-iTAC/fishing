// The creator and the world use the same procedural wardrobe on the game's player joints.
import { THREE, finish, pivot } from "./softKit.js";
import { person, addRod, addHuntingProps, spool } from "./people.js";
import { disposeOwnGeometry } from "../kit.js";
import { skirtedLook, toModelLook } from "../../game/look.js";
import { buildBody } from "./character/body.js";
import { buildHead } from "./character/head.js";
import { buildHair, buildHat as buildBaseHat } from "./character/hair.js";
import { buildWardrobeHat, dressWardrobe, goldMeshes } from "./character/wardrobe.js";

const buildHat = look => buildWardrobeHat(look) ?? buildBaseHat(look);

const MODEL_SCALE = 0.455;

function scaled(node, parent, y = 0) {
  node.position.set(0, y, 0);
  node.scale.setScalar(MODEL_SCALE);
  parent.add(node);
  return node;
}

function graft(source, driver, exceptions = []) {
  const part = scaled(new THREE.Group(), driver);
  part.add(...source.children.filter(child => !exceptions.includes(child)));
  return part;
}

export function makeHero(rawLook) {
  const look = toModelLook(rawLook);
  const art = buildBody(look);
  const portrait = buildHead(look);
  const hair = buildHair(look);
  const hat = buildHat(look);
  const skirted = skirtedLook(look);
  const shoulder = art.arms[1].position;
  const hip = art.legs[1].position;
  const knee = art.knees[1].position;
  const foot = art.feet[1].position;
  const hand = art.hands[1].position;
  const matColor = color => new THREE.Color(color).getHex();
  const colors = [look.topColor, look.bottomColor, look.skin, look.skin, look.bottomColor].map(matColor);
  const waist = hip.y * MODEL_SCALE;
  const thigh = -knee.y * MODEL_SCALE;
  const shin = -foot.y * MODEL_SCALE;
  const sleeve = -art.elbows[1].position.y * MODEL_SCALE;
  const owned = new Set();
  dressWardrobe(look, art); // unlocked outfit pieces: layer, neck, back, wrist

  return person(look.body, colors, rig => {
    rig.articulatedLegs = true;
    rig.ownedMaterials = owned;
    rig.unbatched = [art.skirtShell, ...(art.rideSkirt ?? [])].filter(Boolean);
    rig.heroKind = look.body;
    rig.torso.children.find(child => child.isMesh).removeFromParent();
    rig.head.position.z = 0;
    scaled(art.torso, rig.torso, -waist);
    scaled(art.neck, rig.torso, -waist);
    const pelvis = pivot(rig.body, 0, waist);
    scaled(art.lower, pelvis, -waist);
    const headArt = new THREE.Group().add(portrait.head, hair, hat);
    scaled(headArt, rig.head);
    rig.art = { torso: art.torso, neck: art.neck, lower: art.lower, head: headArt, hat }; // the village cast reshapes and dresses these (npcs.js)
    rig.armArt = [];

    rig.knees = [];
    rig.legArt = [];
    for (const [i, { arm, fore, hand, upperMesh, foreMesh }] of rig.arms.entries()) {
      upperMesh.removeFromParent();
      foreMesh.removeFromParent();
      rig.arms[i].upperMesh = rig.arms[i].foreMesh = null;
      const armArt = graft(art.arms[i], arm, [art.elbows[i]]);
      const foreArt = graft(art.elbows[i], fore, [art.hands[i]]);
      rig.armArt.push({ upper: armArt, fore: foreArt });
      scaled(art.hands[i], hand);
      rig.arms[i].stretch = scale => {
        armArt.scale.y = foreArt.scale.y = scale * MODEL_SCALE;
        fore.position.z = art.elbows[i].position.z * MODEL_SCALE;
      };

      const leg = rig.legs[i], shoe = rig.shoes[i];
      leg.children.find(child => child.isMesh).removeFromParent();
      shoe.children.find(child => child.isMesh).removeFromParent();
      const drivenKnee = pivot(leg, 0, -thigh, knee.z * MODEL_SCALE);
      drivenKnee.add(shoe);
      rig.knees.push(drivenKnee);
      rig.legArt.push({
        thigh: graft(art.legs[i], leg, [art.knees[i]]),
        shin: graft(art.knees[i], drivenKnee, [art.feet[i]]),
      });
      rig.legArt[i].stretch = (upper, lower) => {
        rig.legArt[i].thigh.scale.y = MODEL_SCALE * upper;
        rig.legArt[i].shin.scale.y = MODEL_SCALE * lower;
      };
      graft(art.feet[i], shoe);
    }

    // Only the procedural art owns materials. Props use the game's shared palette.
    rig.root.traverse(node => { if (node.isMesh) owned.add(node.material); });
    rig.unbatched.push(...goldMeshes(rig.root)); // gold keeps its own metal material instead of the skin's vertex colours
    addRod(rig, finish(0x9a6a47), -rig.shape.depth - .057, finish(0x514037));
    addHuntingProps(rig, false, finish(0x9a6a47), finish(0x393631));
    rig.plainCrate = true;
    const wrist = rig.arms[1].hand;
    rig.band = spool(wrist, finish(0xf2c24a), .044, .044, .018, 0, .030, 0, 10);
    rig.band.castShadow = false;
    rig.band.visible = false;
    rig.afterPose = (active, state, time) => {
      const seated = state === "sit" || state === "ride";
      pelvis.rotation.x = seated ? active.torso.rotation.x * .50 : 0;
      if (art.skirtShell) art.skirtShell.visible = !seated;
      for (const panel of art.rideSkirt ?? []) panel.visible = seated;
      // The world batches eye geometry at gameplay distance, while the creator can show the full blink.
      if (!active.skinDriver) {
        const phase = ((time + .7) % 4.15) / .16;
        portrait.blink(phase < 1 ? Math.sin(phase * Math.PI) : 0);
      }
    };
    rig.parts = () => ({
      ...art.sheet(), head: buildHead(look).head, hair: buildHair(look, false), hat: buildHat(look),
    });
  }, {
    ownHead: true, waist, thigh, shin, sleeve, shoeY: thigh + shin,
    footZ: foot.z * MODEL_SCALE, hipZ: hip.z * MODEL_SCALE, handZ: hand.z * MODEL_SCALE,
    reachRatio: -hand.y * MODEL_SCALE / sleeve,
    neck: (look.body === "girl" ? 2.79 : 2.81) * MODEL_SCALE - waist,
    shoulder: shoulder.x * MODEL_SCALE, chest: shoulder.y * MODEL_SCALE - waist - .085,
    stance: hip.x * MODEL_SCALE, depth: .12, stride: skirted ? .22 : .36,
    armRest: art.arms.map(arm => arm.rotation.z),
  });
}

/** Preserve world size and casting reach for existing gameplay. */
export function makeWorldPlayer(look) {
  const rig = makeHero(look);
  rig.worldScale = 1.515;
  rig.root.scale.setScalar(rig.worldScale);
  rig.rod.scale.y = 2.75 / (1.44 * rig.worldScale);
  return rig;
}

export function setHeroBand(rig, golden) {
  rig.band.visible = !!golden;
}

export function disposeHero(rig) {
  disposeOwnGeometry(rig.root);
  rig.root.children.find(child => child.isSkinnedMesh)?.skeleton.dispose();
  for (const material of rig.ownedMaterials) material.dispose();
}
