import * as THREE from "three";
import { FISH_BY_ID } from "../game/content.js";
import { deckAt, heightAt, normalAt, standHeight } from "../game/terrain.js";
import { timeBucket } from "../game/time.js";
import { bakeMeshes } from "./kit.js";
import { makeHeldFish } from "./models.js";
import { animatePerson } from "./models/people.js";
import { animateVehicle, makeBike, makeTruck } from "./models/vehicles.js";

const UP = new THREE.Vector3(0, 1, 0);
const VEHICLE_MODELS = { bike: makeBike, truck: makeTruck };
// Beyond the play view and the reach of a vehicle's dusk shadow.
const SHADOW_RANGE = 42;

function addGroundLight(truck) {
  const light = new THREE.SpotLight("#ffe0a2", 0, 15, 0.39, 0.75, 2);
  light.position.set(0, 0.96, 2.26);
  light.target.position.set(0, 0, 11);
  truck.add(light, light.target);
  return light;
}

function addBikeGroundLight(bike) {
  const light = new THREE.SpotLight("#ffe0a2", 0, 7.5, 0.27, 0.72, 2);
  light.position.set(0, 0.72, 0.4);
  light.target.position.set(0, 0, 6.8);
  bike.add(light, light.target);
  return light;
}

function addHeadlightBeams(model, { length, radius, drop }) {
  const geometry = new THREE.ConeGeometry(radius, length, 16, 1, true)
    .translate(0, -length / 2, 0)
    .rotateX(-Math.PI / 2 + Math.atan2(drop, length));
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 }, glow: { value: new THREE.Color("#ffdf9a") } },
    vertexShader: `
      varying vec3 viewNormal;
      varying float alongBeam;
      void main() {
        viewNormal = normalMatrix * normal;
        alongBeam = 1.0 - uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float strength;
      uniform vec3 glow;
      varying vec3 viewNormal;
      varying float alongBeam;
      void main() {
        if (strength == 0.0) discard;
        float side = abs(normalize(viewNormal).z);
        float fade = 1.0 - smoothstep(0.04, 1.0, alongBeam);
        gl_FragColor = vec4(glow, strength * side * side * fade);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  material.customProgramCacheKey = () => "vehicle-headlight-beam";
  for (const socket of model.userData.beamSockets) socket.add(new THREE.Mesh(geometry, material));
  return material.uniforms.strength;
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
  const riderWorld = new THREE.Vector3();
  const riderPose = {
    kind: "bike", legScale: 1, seat: new THREE.Vector3(),
    grips: [new THREE.Vector3(), new THREE.Vector3()],
    feet: [new THREE.Vector3(), new THREE.Vector3()],
  };
  const riderOptions = { vehicle: riderPose };
  const cameraLead = new THREE.Vector3();
  let seated = false;

  function syncCargo(truck, cooler) {
    let changed = false;
    for (const [i, slot] of truck.userData.fishSlots.entries()) {
      const species = FISH_BY_ID[cooler[i]?.speciesId];
      const id = species?.id ?? null;
      if ((slot.userData.speciesId ?? null) === id) continue;
      changed = true;
      slot.clear();
      slot.userData.speciesId = id;
      if (species) {
        if (!cargo.has(id)) cargo.set(id, bedFish(species.art));
        slot.add(cargo.get(id).clone());
      }
    }
    return changed;
  }

  function updateShadows(model, active, cargoChanged) {
    if (model.userData.shadowsActive === active && !cargoChanged) return;
    model.userData.shadowsActive = active;
    model.traverse(object => {
      if (object.castShadow) object.userData.vehicleShadowCaster = true;
      if (object.userData.vehicleShadowCaster) object.castShadow = active;
    });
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
    const scale = player.worldScale * (bike ? 0.9 : 0.51);
    const { seat, handlebar, pedals, steering } = model.userData;
    player.root.scale.setScalar(scale);
    player.root.quaternion.copy(model.quaternion);
    riderPose.kind = kind;
    riderPose.legScale = Math.min(1, 1 / scale);
    // Keep the game camera centered around the driver's hips as before, while passing the pose exact contacts.
    offset.copy(seat.position).addScaledVector(UP, -player.shape.waist * scale);
    player.root.position.copy(riderWorld.copy(offset).applyQuaternion(model.quaternion).add(model.position));
    riderPose.seat.copy(seat.position).sub(offset).divideScalar(scale);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      const hand = riderPose.grips[i];
      const foot = riderPose.feet[i];
      if (bike) {
        hand.set(side * 0.237, 0.294, -0.096).applyQuaternion(handlebar.quaternion).add(handlebar.position);
        foot.set(side * 0.158, 0.015, side * 0.117).applyQuaternion(pedals.quaternion).add(pedals.position);
      } else {
        hand.set(side * 0.121, 0.058, -0.012).applyQuaternion(steering.quaternion).add(steering.position);
        foot.set(seat.position.x + side * 0.10, 0.70, 0.56);
      }
      hand.sub(offset).divideScalar(scale);
      foot.sub(offset).divideScalar(scale);
    }
    animatePerson(player, 0, "ride", riderOptions);
  }

  function update(state, ride, dt) {
    const rider = state.player.area === "land" ? state.riding : null;
    const speed = ride?.speed ?? 0;
    const steer = ride?.steer ?? 0;
    const time = timeBucket(state.timeMs);
    const dark = time === "dusk" || time === "night";
    for (const [kind, makeModel] of Object.entries(VEHICLE_MODELS)) {
      const mounted = rider === kind;
      const location = mounted ? state.player : state.parked?.[kind];
      if (!state.vehicles?.[kind] || !location || state.player.area !== "land") {
        if (models[kind]) models[kind].visible = false;
        continue;
      }

      if (!models[kind]) {
        const model = makeModel(materials);
        const truck = kind === "truck";
        model.userData.beamStrength = addHeadlightBeams(model, truck
          ? { length: 8, radius: 0.74, drop: 0.76 }
          : { length: 4.8, radius: 0.52, drop: 0.76 });
        model.userData.groundLight = truck ? addGroundLight(model) : addBikeGroundLight(model);
        model.visible = false;
        models[kind] = model;
        scene.add(model);
      }
      const model = models[kind];
      place(model, location, dt);
      animateVehicle(model, { speed: mounted ? speed : 0, steer: mounted ? steer : 0, dt });
      if (mounted) poseRider(kind, model);
      const { lens, beamStrength, groundLight } = model.userData;
      // Uniform changes keep the same programs across the day/night switch.
      lens.emissiveIntensity = dark ? 2.25 : 0;
      beamStrength.value = dark ? 0.26 : 0;

      if (groundLight) groundLight.intensity = dark && (kind !== "bike" || mounted) ? (kind === "bike" ? 30 : 72) : 0;
      const cargoChanged = kind === "truck" && syncCargo(model, state.cooler ?? []);
      const near = (location.x - state.player.x) ** 2 + (location.z - state.player.z) ** 2 < SHADOW_RANGE ** 2;
      updateShadows(model, near, cargoChanged);
    }
    if (seated && !rider) {
      player.root.scale.setScalar(player.worldScale);
      player.rod.visible = true;
    }
    seated = !!rider;
    const lead = rider ? Math.min(2.6, speed * 0.12) : 0;
    cameraLead.set(Math.sin(state.player.facing) * lead, 0, Math.cos(state.player.facing) * lead);
  }

  return { update, leadCamera: target => target.add(cameraLead) };
}
