import * as THREE from "three";
import { FISH_BY_ID } from "../game/content.js";
import { deckAt, heightAt, normalAt, standHeight } from "../game/terrain.js";
import { timeBucket } from "../game/time.js";
import { bakeMeshes } from "./kit.js";
import { makeHeldFish } from "./models.js";
import { animateVehicle, makeBike, makeTruck } from "./models/vehicles.js";

const UP = new THREE.Vector3(0, 1, 0);
const VEHICLE_MODELS = { bike: makeBike, truck: makeTruck };

function addHeadlight(truck) {
  const light = new THREE.SpotLight("#ffe0a2", 0, 15, 0.39, 0.75, 2);
  light.position.set(0, 0.96, 2.26);
  light.target.position.set(0, 0, 11);
  truck.add(light, light.target);
  return light;
}

function bedFish(art) {
  const fish = makeHeldFish(art);
  fish.rotation.x = -Math.PI / 2; // The fish lies on its side in the truck bed.
  const bounds = new THREE.Box3().setFromObject(fish, true);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = Math.min(0.33 / size.x, 0.26 / size.z);
  fish.scale.setScalar(scale);
  fish.position.copy(bounds.getCenter(new THREE.Vector3()).multiplyScalar(-scale));
  fish.position.y = -bounds.min.y * scale;
  const root = new THREE.Group();
  root.add(fish);
  return bakeMeshes(root);
}

export function createVehicleView(scene, materials, player) {
  const models = {};
  const cargo = new Map();
  const tilt = new THREE.Quaternion();
  const yaw = new THREE.Quaternion();
  const alignment = new THREE.Quaternion();
  const normal = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const pedals = new THREE.Vector3();
  const cameraLead = new THREE.Vector3();
  let seated = false;

  function syncCargo(truck, cooler) {
    for (const [i, slot] of truck.userData.fishSlots.entries()) {
      const species = FISH_BY_ID[cooler[i]?.speciesId];
      const id = species?.id ?? null;
      if ((slot.userData.speciesId ?? null) === id) continue;
      slot.clear();
      slot.userData.speciesId = id;
      if (species) {
        if (!cargo.has(id)) cargo.set(id, bedFish(species.art));
        slot.add(cargo.get(id).clone());
      }
    }
  }

  function place(model, { x, z, facing }, dt) {
    const deck = deckAt(x, z);
    offset.set(x, deck?.y ?? heightAt(x, z), z);
    const snap = !model.visible || model.position.distanceToSquared(offset) > 25;
    model.position.copy(offset);
    model.visible = true;
    if (deck?.kind === "bridge") {
      const e = 0.25;
      normal.set(standHeight(x - e, z) - standHeight(x + e, z), e * 2, standHeight(x, z - e) - standHeight(x, z + e)).normalize();
    } else if (deck) normal.copy(UP);
    else normal.fromArray(normalAt(x, z));

    tilt.setFromUnitVectors(UP, normal);
    yaw.setFromAxisAngle(UP, facing);
    alignment.copy(tilt).multiply(yaw);
    model.quaternion.slerp(alignment, snap ? 1 : 1 - Math.exp(-dt * 16));
  }

  function poseRider(kind, model) {
    const bike = kind === "bike";
    // The full-size angler rides the bike, and a smaller seated pose fits the truck cab.
    const scale = bike ? 0.9 : 0.51;
    const { seat, handlebar } = model.userData;
    player.root.scale.setScalar(scale);
    player.root.quaternion.copy(model.quaternion);
    offset.copy(seat.position).addScaledVector(UP, -player.legs[0].position.y * scale);
    player.root.position.copy(offset.applyQuaternion(model.quaternion).add(model.position));
    player.body.position.y = 0;
    player.head.rotation.set(0, 0, 0);
    player.torso.rotation.x = bike ? 0.33 : 0.08;
    player.torso.scale.y = 1;
    player.rod.visible = bike;

    for (const [i, leg] of player.legs.entries()) {
      const side = i === 0 ? -1 : 1;
      if (bike) {
        const crank = model.userData.pedals;
        pedals.set(side * 0.158, 0, side * 0.117).applyQuaternion(crank.quaternion).add(crank.position).sub(seat.position);
        leg.rotation.x = Math.atan2(-pedals.z, -pedals.y);
        leg.scale.y = Math.hypot(pedals.y, pedals.z) / (0.78 * scale);
      } else {
        leg.rotation.x = -0.95;
        leg.scale.y = 0.75;
      }
      const { arm, fore } = player.arms[i];
      arm.rotation.set(bike ? -0.82 + side * handlebar.rotation.y * 0.55 : -0.65, 0, -side * (bike ? 0.15 : 0.35));
      fore.rotation.x = bike ? -0.54 : -1;
    }
  }

  function update(state, ride, dt) {
    const rider = state.player.area === "land" ? state.riding : null;
    const speed = ride?.speed ?? 0;
    const steer = ride?.steer ?? 0;
    for (const [kind, makeModel] of Object.entries(VEHICLE_MODELS)) {
      const mounted = rider === kind;
      const location = mounted ? state.player : state.parked?.[kind];
      if (!state.vehicles?.[kind] || !location || state.player.area !== "land") {
        if (models[kind]) models[kind].visible = false;
        continue;
      }

      if (!models[kind]) {
        const model = makeModel(materials);
        if (kind === "truck") model.userData.beam = addHeadlight(model);
        model.visible = false;
        models[kind] = model;
        scene.add(model);
      }
      const model = models[kind];
      place(model, location, dt);
      animateVehicle(model, { speed: mounted ? speed : 0, steer: mounted ? steer : 0, dt });
      if (mounted) poseRider(kind, model);

      if (kind === "truck") {
        const time = timeBucket(state.timeMs);
        const dark = time === "dusk" || time === "night";
        model.userData.headlights.material.emissiveIntensity = dark ? 2.25 : 0;
        model.userData.beam.intensity = dark ? 72 : 0;
        syncCargo(model, state.cooler ?? []);
      }
    }
    if (seated && !rider) {
      player.root.scale.setScalar(1);
      player.legs.forEach(leg => { leg.scale.y = 1; });
      player.rod.visible = true;
    }
    seated = !!rider;
    const lead = rider ? Math.min(2.6, speed * 0.12) : 0;
    cameraLead.set(Math.sin(state.player.facing) * lead, 0, Math.cos(state.player.facing) * lead);
  }

  return { update, leadCamera: target => target.add(cameraLead) };
}
