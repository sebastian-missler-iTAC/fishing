// A local WebGL view of the same assembled player, plus separate views of the selected parts.
import * as THREE from "three";
import { disposeHero, makeHero } from "./models/hero.js";
import { animatePerson } from "./models/people.js";
import { disposeOwnGeometry } from "./kit.js";

function light(scene) {
  scene.add(new THREE.HemisphereLight("#fff6e9", "#c4b2ad", 1.85));
  for (const [color, strength, x, y, z] of [
    ["#ffddac", 1.7, -4, 6, 4], ["#ffd8a9", 1.3, 1, 4, -4], ["#fff0df", .56, 1, 1, 6],
  ]) {
    const lamp = new THREE.DirectionalLight(color, strength);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
}

function pedestal() {
  const stand = new THREE.Group();
  for (const [top, bottom, height, y, color] of [
    [.61, .61, .047, -.058, "#63534a"],
    [.64, .61, .023, -.031, "#a07857"],
    [.61, .64, .02, -.01, "#c8996e"],
  ]) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .88 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 40), material);
    deck.position.y = y;
    stand.add(deck);
  }
  for (let i = 0; i < 7; i++) {
    const material = new THREE.MeshBasicMaterial({ color: "#574035", transparent: true, opacity: .048, depthWrite: false });
    const contact = new THREE.Mesh(new THREE.CircleGeometry(.29 - i * .023, 24), material);
    contact.position.set(.03, .003 + i * .0003, -.012);
    contact.rotation.x = -Math.PI / 2;
    contact.scale.y = .7;
    contact.renderOrder = i + 1;
    stand.add(contact);
  }
  return stand;
}

function disposeArt(...roots) {
  const materials = new Set();
  for (const root of roots) {
    disposeOwnGeometry(root);
    root.traverse(node => { if (node.isMesh) materials.add(node.material); });
  }
  for (const material of materials) material.dispose();
}

function frameCamera(camera, width, height, span) {
  const halfHeight = span / (2 * Math.min(1, width / height));
  camera.left = -halfHeight * width / height;
  camera.right = -camera.left;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
}

export function createHeroPreview(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); }
  catch { return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.7, window.devicePixelRatio || 1));
  renderer.autoClear = false;

  const model = new THREE.Scene();
  const sheet = new THREE.Scene();
  light(model);
  light(sheet);
  const stand = pedestal();
  model.add(stand);
  const portrait = new THREE.OrthographicCamera(-1, 1, 1, -1, .05, 40);
  portrait.position.set(0, 2.71, 8);
  portrait.lookAt(0, .8, 0);
  const detail = new THREE.OrthographicCamera(-1, 1, 1, -1, .05, 40);
  detail.position.set(0, 2.5, 9);
  detail.lookAt(0, 0, 0);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cells = [...canvas.parentElement.querySelectorAll("[data-part]")];
  let files = [];
  let rig, raf = 0, last = 0, time = 0, running = false, rotation = -.39;
  let mode = "model", pose = "idle", turning = false, drag;

  function clearParts() {
    disposeArt(...files.map(file => file.object));
    for (const { object } of files) sheet.remove(object);
    files = [];
  }

  function buildParts() {
    const parts = rig.parts();
    for (const cell of cells) {
      const part = parts[cell.dataset.part];
      const bounds = new THREE.Box3().setFromObject(part);
      cell.classList.toggle("empty", bounds.isEmpty());
      if (bounds.isEmpty()) continue;
      const size = bounds.getSize(new THREE.Vector3());
      part.position.sub(bounds.getCenter(new THREE.Vector3()));
      const object = new THREE.Group().add(part);
      object.visible = false;
      sheet.add(object);
      files.push({ cell, object, span: Math.max(size.y, Math.hypot(size.x, size.z) * .94) * 1.20 });
    }
  }

  function setLook(look) {
    if (rig) {
      clearParts();
      model.remove(rig.root);
      disposeHero(rig);
    }
    rig = makeHero(look);
    model.add(rig.root);
    if (mode === "sheet") buildParts();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!rig || !canvas.clientWidth || !canvas.clientHeight) return;
    if (turning && !drag) rotation += dt * .55;
    time += dt;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.clear();
    if (mode === "model") {
      animatePerson(rig, reduced.matches ? (pose === "walk" ? .13 : 0) : time, pose);
      rig.rod.visible = false;
      rig.root.rotation.y = rotation;
      // The stage can be a tall card or a small side panel on narrow screens.
      frameCamera(portrait, w, h, 1.98);
      renderer.render(model, portrait);
      return;
    }
    const canvasRect = canvas.getBoundingClientRect();
    renderer.setScissorTest(true);
    for (const { cell, object, span } of files) {
      const box = cell.getBoundingClientRect();
      const width = box.width - 6, height = box.height - 19;
      if (width <= 0 || height <= 0) continue;
      const x = box.left - canvasRect.left + 3, y = canvasRect.bottom - box.bottom + 16;
      renderer.setViewport(x, y, width, height);
      renderer.setScissor(x, y, width, height);
      frameCamera(detail, width, height, span);
      object.rotation.y = rotation;
      object.visible = true;
      renderer.render(sheet, detail);
      object.visible = false;
    }
  }

  const down = event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
  };
  const move = event => {
    if (drag?.id !== event.pointerId) return;
    rotation += (event.clientX - drag.x) * .012;
    drag.x = event.clientX;
  };
  const up = () => { drag = null; };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", up);

  return {
    setLook,
    turn(delta) { rotation += delta; },
    setTurning(next) { turning = next; },
    setPose(next) { pose = next; time = 0; },
    setMode(next) {
      mode = next;
      if (rig && mode === "sheet" && !files.length) buildParts();
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", up);
      clearParts();
      if (rig) disposeHero(rig);
      disposeArt(stand);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
