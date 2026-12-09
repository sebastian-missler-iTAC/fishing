// Live 3D preview of the hero for the character creator: the same builder as the world (models/hero.js) on a small turntable,
// drawn into the dialog's canvas by its own short-lived renderer. Created when the creator opens, disposed when it closes.
import * as THREE from "three";
import { makeHero } from "./models/hero.js";
import { animatePerson } from "./models/people.js";
import { disposeOwnGeometry } from "./kit.js";

export function createHeroPreview(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); }
  catch { return null; } // no WebGL: the creator still works, it just has no picture
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#fff6e2", "#8a7a5c", 1.75));
  const sun = new THREE.DirectionalLight("#ffe9c4", 2.2);
  sun.position.set(-2.5, 3.5, 4);
  scene.add(sun);
  const rim = new THREE.DirectionalLight("#bfd8ff", 0.5);
  rim.position.set(3, 2, -3);
  scene.add(rim);
  // A soft round shadow under the feet.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ color: 0x5a3d22, transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  const stand = new THREE.Group();
  scene.add(stand);

  let rig = null, yaw = -0.5, spin = 0.35, time = 0, bounce = 0, raf = 0, last = 0, running = false, dragging = false;
  const size = () => {
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight);
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Frame the whole body with a little air above the head and below the feet, whatever the stage's shape.
    const need = 1.95, dist = need / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.fov = 24;
    camera.position.set(0, 0.98, Math.max(dist, dist * 0.95 / Math.min(1, camera.aspect * 1.25)));
    camera.lookAt(0, 0.8, 0);
    camera.updateProjectionMatrix();
  };
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  function setLook(look) {
    if (rig) { stand.remove(rig.root); disposeOwnGeometry(rig.root); }
    rig = makeHero(look);
    stand.add(rig.root);
    bounce = 1;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    if (!dragging) yaw += spin * dt;
    bounce = Math.max(0, bounce - dt * 4.5);
    if (rig) {
      animatePerson(rig, time, "idle");
      rig.rod.visible = false; // just the person
      rig.root.rotation.y = yaw;
      rig.root.scale.setScalar(1 + Math.sin(bounce * Math.PI) * 0.035); // a small pop when something changes
    }
    size();
    renderer.render(scene, camera);
  }

  // Drag to turn.
  let lastX = 0;
  const down = e => { dragging = true; lastX = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
  const move = e => { if (dragging) { yaw += (e.clientX - lastX) * 0.012; lastX = e.clientX; } };
  const up = () => { dragging = false; };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    setLook,
    /** Turn by an angle (the arrow buttons); the slow spin pauses for a moment. */
    turn(delta) { yaw += delta; },
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      if (rig) disposeOwnGeometry(rig.root);
      shadow.geometry.dispose(); shadow.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
