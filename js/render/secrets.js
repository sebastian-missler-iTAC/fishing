// Hidden spots on the map: a prop per secret, a glint close by, the chest or dig animation when one is opened, and
// the bottle that rises on the line when a letter is fished up. Reads state only; nothing here changes the game.
import * as THREE from "three";
import { makeSecretProp, makeSparkle, makeChest, makeBottle, makeAncientTablet, makeJournal } from "./models/treasure.js";
import { SECRETS, SECRET_YAW, SPARKLE_RADIUS, secretArea, secretSpot, secretStatus } from "../game/letters.js";
import { heightAt } from "../game/terrain.js";
import { bakeMeshes } from "./kit.js";

const SPARKLE_Y = { tree: 1.5, stump: 1.0, dig: 0.7, tidepool: 0.6, mushroom: 0.65, rock: 1.2, wreck: 0.8, seawreck: 2.6, bridge: 0.65, cache: 0.9, journal: 0.75 };
// The glint floats in front of tall props (the owl oak's trunk would hide it from the camera at the prop's centre).
const SPARKLE_Z = { tree: 0.85 };
// The chest pops out beside the player, sideways in screen space, so the camera sees it whatever the player stands between.
const CHEST_SIDE = 1.6, CHEST_SCALE = 1.4;
const CAM_RIGHT = (() => { const l = Math.hypot(9, 22); return { x: 22 / l, z: -9 / l }; })(); // screen-right on the ground (camera offset 9/22)
const ANIM = { chest: 1.7, dig: 1.5, bottle: 1.5, journal: 1.6 };
const smooth = u => u * u * (3 - 2 * u);
const clamp01 = v => Math.min(1, Math.max(0, v));

/** Ground height under a secret: the overworld's terrain, or the flat floor of the Old Mine. */
const groundY = (secret, x, z) => (secretArea(secret) === "mine" ? 0 : secret.type === "seawreck" ? -0.6 : heightAt(x, z)); // the Gull sits in the sea

export function createSecretsView(scene) {
  const root = new THREE.Group();
  root.name = "Secrets";
  scene.add(root);

  const spots = SECRETS.flatMap(secret => {
    const spot = secretSpot(secret.id);
    if (!spot) return [];
    const group = new THREE.Group();
    group.position.set(spot.x, groundY(secret, spot.x, spot.z), spot.z);
    group.rotation.y = SECRET_YAW; // every prop faces the camera, so its front and the chest that opens are seen
    const prop = makeSecretProp(secret.type);
    bakeMeshes(prop); // the props are static: a few draw calls instead of one per part
    const sparkle = makeSparkle({ marker: true });
    sparkle.position.set(0, SPARKLE_Y[secret.type] ?? 0.9, SPARKLE_Z[secret.type] ?? 0.15);
    if (secret.glint) {
      // Hand-placed glints face the path independently of how the prop is turned.
      const { x, y, z } = secret.glint;
      sparkle.position.set(x, y, z).applyQuaternion(group.quaternion.clone().invert());
    }
    sparkle.scale.setScalar(5.4);
    sparkle.visible = false;
    group.add(prop, sparkle);
    group.visible = false;
    root.add(group);
    return [{ secret, spot, group, prop, sparkle, flat: false }];
  });
  const lastPlayer = { x: 0, z: 0 };
  const byId = new Map(spots.map(s => [s.secret.id, s]));

  // The thing that pops out while a secret opens (a chest, or the bottle at the tide pools); one at a time.
  let anim = null;
  const reveals = { bottle: makeBottle(), ancient: makeAncientTablet() };
  const revealGlint = makeSparkle();
  for (const model of Object.values(reveals)) { model.visible = false; model.scale.setScalar(2.6); root.add(model); }
  revealGlint.visible = false;
  root.add(revealGlint);
  const itemPos = new THREE.Vector3();

  /** Starts the opening animation for a secret; onDone runs when it ends (immediately when it is not in the scene). */
  function play(id, onDone) {
    const entry = byId.get(id);
    if (!entry) { onDone?.(); return; }
    if (anim) { anim.finish(); }
    const kind = entry.secret.type === "dig" ? "dig" : entry.secret.type === "tidepool" || entry.secret.type === "nest" || entry.secret.type === "seawreck" ? "bottle" : entry.secret.type === "journal" ? "journal" : "chest";
    let object = null;
    if (kind === "chest") {
      object = makeChest();
      // Beside the player on the side away from the prop, at ground height, front (+z) toward the camera.
      const away = Math.sign((lastPlayer.x - entry.spot.x) * CAM_RIGHT.x + (lastPlayer.z - entry.spot.z) * CAM_RIGHT.z) || 1;
      const wx = lastPlayer.x + CAM_RIGHT.x * CHEST_SIDE * away, wz = lastPlayer.z + CAM_RIGHT.z * CHEST_SIDE * away;
      const dx = wx - entry.spot.x, dz = wz - entry.spot.z, c = Math.cos(SECRET_YAW), sn = Math.sin(SECRET_YAW);
      object.position.set(dx * c - dz * sn, groundY(entry.secret, wx, wz) - entry.group.position.y, dx * sn + dz * c); // world offset into the group's turned frame
      object.scale.setScalar(0.01);
      entry.group.add(object);
    } else if (kind === "bottle" || kind === "journal") {
      object = kind === "journal" ? makeJournal() : makeBottle();
      object.position.set(0, kind === "journal" ? 0.3 : 0, 0.2);
      object.scale.setScalar(0.01);
      entry.group.add(object);
    }
    const glint = makeSparkle();
    glint.position.set(0, 0.5, 0.4);
    entry.group.add(glint);
    let done = false;
    anim = {
      id, kind, entry, object, glint, base: object ? { x: object.position.x, y: object.position.y, z: object.position.z } : null, t: 0, dur: ANIM[kind],
      finish() {
        if (done) return;
        done = true;
        if (object) entry.group.remove(object);
        entry.group.remove(glint);
        entry.prop.position.set(0, 0, 0);
        if (anim && anim.id === id) anim = null;
        onDone?.();
      },
    };
  }

  function tickAnim(dt, elapsed) {
    const a = anim;
    a.t += dt;
    const u = clamp01(a.t / a.dur);
    if (a.kind === "chest") {
      const grow = smooth(clamp01(u / 0.22)), lid = smooth(clamp01((u - 0.25) / 0.45));
      a.object.scale.setScalar(Math.max(0.01, grow * CHEST_SCALE));
      a.object.open(lid * 1.75);
      a.glint.position.set(a.base.x, a.object.position.y + 0.45 * CHEST_SCALE + lid * 0.7, a.base.z);
      a.glint.scale.setScalar(0.5 + lid * 1.4);
      a.glint.visible = u > 0.25;
      a.object.position.y = a.base.y - (u > 0.85 ? (u - 0.85) * 2.2 : 0); // sinks away at the end
    } else if (a.kind === "bottle" || a.kind === "journal") {
      const rise = smooth(clamp01(u / 0.7)), base = a.kind === "journal" ? 0.3 : -0.1;
      a.object.scale.setScalar(Math.max(0.01, (a.kind === "journal" ? 2.2 : 1.4) * smooth(clamp01(u / 0.2))));
      a.object.position.set(0, base + rise * 1.1 + Math.sin(elapsed * 4) * 0.04, 0.3);
      a.object.rotation.y = elapsed * 2.4;
      a.glint.position.set(0, 0.6 + rise * 1.0, 0.4);
      a.glint.scale.setScalar(0.5 + rise * 1.2);
    } else {
      // Digging: the mound shakes, then settles lower.
      const shake = (1 - u) * Math.sin(a.t * 38) * 0.05;
      a.entry.prop.position.set(shake, 0, shake * 0.6);
      a.entry.prop.scale.set(1 + u * 0.15, 1 - 0.65 * smooth(clamp01((u - 0.2) / 0.6)), 1 + u * 0.15);
      a.glint.position.set(0, 0.35 + u * 0.9, 0.2);
      a.glint.scale.setScalar(0.4 + u * 1.4);
    }
    a.glint.pulse(elapsed);
    if (a.t >= a.dur) a.finish();
  }

  /**
   * Per frame. reveal = { kind: "bottle" | "ancient", x, y, z, u } while a fished-up letter rises on the line; returns the
   * item's world position then (so the line can be drawn to it), otherwise null.
   */
  function update({ state, dt, elapsed, reveal = null }) {
    const p = state.player;
    lastPlayer.x = p.x; lastPlayer.z = p.z;
    for (const entry of spots) {
      const dist = Math.hypot(entry.spot.x - p.x, entry.spot.z - p.z);
      const status = secretStatus(entry.secret, state);
      entry.group.visible = p.area === secretArea(entry.secret) && dist < 90;
      if (!entry.group.visible) continue;
      const near = dist <= SPARKLE_RADIUS && status !== "found" && !(anim && anim.id === entry.secret.id);
      entry.sparkle.visible = near;
      if (near) entry.sparkle.pulse(elapsed);
      if (status === "found" && entry.secret.type === "dig" && !entry.flat && !(anim && anim.id === entry.secret.id)) {
        entry.flat = true;
        entry.prop.scale.set(1.15, 0.35, 1.15);
      } else if (status !== "found" && entry.flat) {
        entry.flat = false;
        entry.prop.scale.set(1, 1, 1);
      }
    }
    if (anim) tickAnim(dt, elapsed);

    for (const [kind, model] of Object.entries(reveals)) model.visible = !!reveal && reveal.kind === kind;
    revealGlint.visible = !!reveal && !!reveals[reveal.kind];
    if (!reveal) return null;
    const rise = smooth(clamp01(reveal.u / 0.55));
    const model = reveals[reveal.kind];
    if (!model) return null; // a kind without a rising prop (sighting notes)
    itemPos.set(reveal.x, reveal.y - 0.35 + rise * 1.7 + Math.sin(elapsed * 3.2) * 0.05, reveal.z);
    model.position.copy(itemPos);
    model.rotation.set(0, elapsed * 2.2, Math.sin(elapsed * 1.7) * 0.12);
    revealGlint.position.set(reveal.x, itemPos.y + 0.1, reveal.z + 0.1);
    revealGlint.scale.setScalar(2.4 + rise);
    revealGlint.pulse(elapsed);
    return itemPos;
  }

  /** Show or hide a secret's prop (the open mine door replaces the boarded one, see projects.js). The glint and the secret stay. */
  function setPropVisible(id, visible) { const entry = byId.get(id); if (entry) entry.prop.visible = visible; }

  return { update, play, isPlaying: () => !!anim, setPropVisible };
}
