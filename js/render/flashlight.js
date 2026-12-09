import * as THREE from "three";
import { timeBucket } from "../game/time.js";

function makeBeam() {
  const geometry = new THREE.ConeGeometry(1.7, 13, 20, 1, true)
    .translate(0, -6.5, 0)
    .rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 }, glow: { value: new THREE.Color("#ffdfa0") } },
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
  material.customProgramCacheKey = () => "player-flashlight-beam";
  return { geometry, material };
}

/** A stable player light; runtime toggles only adjust intensity/uniforms, never scene membership. */
export function createFlashlightView(player) {
  const spot = new THREE.SpotLight("#ffe3ad", 0, 24, 0.56, 0.6, 1.6);
  spot.position.set(0.32, 0.88, 0.2);
  spot.target.position.set(0.32, 0.2, 10);
  spot.castShadow = false;
  player.root.add(spot, spot.target);

  const { geometry, material } = makeBeam();
  const beam = new THREE.Mesh(geometry, material);
  beam.position.set(0.32, 0.82, 0.28);
  beam.frustumCulled = false;
  player.root.add(beam);

  return {
    /** Move the light and its beam onto another body (the hero swap). */
    mount(root) { root.add(spot, spot.target, beam); },
    update(state, flashlightOn) {
      const dark = state.player.area === "mine" || ["dusk", "night"].includes(timeBucket(state.timeMs));
      const on = dark && state.player.area !== "home" && !state.riding && flashlightOn;
      spot.intensity = on ? 110 : 0;
      material.uniforms.strength.value = on ? 0.17 : 0;
    },
  };
}
