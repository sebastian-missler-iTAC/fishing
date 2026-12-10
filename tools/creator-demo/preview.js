import * as THREE from 'three';
import { skirtedLook } from '../../js/game/look.js';
import { buildBody } from '../../js/render/models/character/body.js';
import { buildHead, matte } from '../../js/render/models/character/head.js';
import { buildHair, buildHat } from '../../js/render/models/character/hair.js';

function light(scene) {
  scene.add(new THREE.HemisphereLight('#fff6e9', '#c4b2ad', 1.85));
  const key = new THREE.DirectionalLight('#ffddac', 1.7);
  key.position.set(-4, 6, 4);
  const rim = new THREE.DirectionalLight('#ffd8a9', 1.3);
  rim.position.set(1, 4, -4);
  const fill = new THREE.DirectionalLight('#fff0df', .56);
  fill.position.set(1, 1, 6);
  scene.add(key, rim, fill);
}

function pedestal() {
  const stage = new THREE.Group();
  function disc(top, bottom, height, y, colour) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 48), matte(colour));
    mesh.position.y = y;
    stage.add(mesh);
  }
  disc(1.37, 1.37, .13, -.15, '#675850');
  disc(1.43, 1.37, .065, -.071, '#9e7654');
  disc(1.37, 1.43, .074, -.037, '#c5986b');

  const edge = new THREE.Mesh(new THREE.RingGeometry(1.217, 1.235, 48), matte('#d6ad7c'));
  edge.rotation.x = -Math.PI / 2;
  edge.position.y = .002;
  stage.add(edge);

  for (let layer = 0; layer < 9; layer++) {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.7 - layer * .052, 32),
      new THREE.MeshBasicMaterial({ color: '#674d41', transparent: true, opacity: .048, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(.13, .004 + layer * .0001, -.02);
    shadow.scale.y = .67;
    shadow.renderOrder = layer + 1;
    stage.add(shadow);
  }
  return stage;
}

function assemble(look) {
  const body = buildBody(look);
  const portrait = buildHead(look);
  const hair = buildHair(look);
  const hat = buildHat(look);
  const head = new THREE.Group();
  head.position.y = look.body === 'girl' ? 2.79 : 2.81;
  head.add(portrait.head, hair, hat);
  const root = new THREE.Group().add(head, body.torso, body.lower, body.neck, ...body.arms, ...body.legs);
  const rests = [body.arms, body.elbows, body.legs, body.knees, body.feet]
    .map(nodes => nodes.map(node => node.rotation.clone()));
  return { root, body, portrait, hair, hat, head, rests };
}

function animate(character, look, pose, t, reduced) {
  const { root, body, portrait, head, rests } = character;
  const walk = pose === 'walk';
  const wave = pose === 'wave';
  const swing = reduced ? .72 : Math.sin(t * 7.5);
  const breath = reduced ? 0 : Math.sin(t * 2.4);
  const skirted = look.top === 'dress' || (look.top !== 'overalls' && look.bottom === 'skirt');
  const stride = skirted ? .24 : .43;
  const [arms, elbows, legs, knees, feet] = rests;
  for (let i = 0; i < 2; i++) {
    const step = swing * (i === 0 ? 1 : -1);
    const waving = wave && i === 0;
    body.arms[i].rotation.set(
      arms[i].x + (walk ? -step * .43 : waving ? -.15 : breath * .025),
      arms[i].y,
      arms[i].z + (waving ? -1.42 : 0)
    );
    body.elbows[i].rotation.set(
      elbows[i].x + (walk ? -Math.max(0, -step) * .28 : 0),
      elbows[i].y,
      elbows[i].z + (waving ? -1.04 + (reduced ? 0 : Math.sin(t * 8) * .35) : 0)
    );
    body.legs[i].rotation.x = legs[i].x + (walk ? step * stride : 0);
    body.knees[i].rotation.x = knees[i].x + (walk ? Math.max(0, -step) * .36 : 0);
    body.feet[i].rotation.x = feet[i].x + (walk ? -Math.max(0, step) * .14 : 0);
  }
  body.torso.scale.z = 1 + breath * .027;
  root.position.y = walk ? .025 + (reduced ? 0 : Math.abs(Math.cos(t * 7.5)) * .065) : 0;
  head.rotation.set(walk ? .04 : 0, breath * .04, wave ? -.105 : breath * .037);
  const phase = ((t + .7) % 4.15) / .16;
  portrait.blink(reduced || phase >= 1 ? 0 : Math.sin(phase * Math.PI));
}

const labels = {
  head: 'Head & face', hair: 'Hair', hat: 'Hat', torso: 'Torso & neck', arms: 'Arms & hands',
  legs: 'Legs', top: 'Upper garment', bottom: 'Lower garment', shoes: 'Shoes'
};

function release(...roots) {
  const resources = new Set();
  for (const root of roots) {
    root?.traverse(node => {
      if (!node.isMesh) return;
      resources.add(node.geometry);
      for (const material of [node.material].flat()) resources.add(material);
    });
  }
  for (const resource of resources) resource.dispose();
}

export function createPreview(canvas, parts, initialLook) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.autoClear = false;
  const stage = new THREE.Scene();
  const sheet = new THREE.Scene();
  light(stage);
  light(sheet);
  stage.add(pedestal());
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40);
  camera.position.set(0, 4.2, 11);
  camera.lookAt(0, 1.65, 0);
  const detail = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 30);
  detail.position.set(0, 2.5, 9);
  detail.lookAt(0, 0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = Object.keys(labels).map(key => {
    const cell = document.createElement('div');
    cell.className = 'part';
    parts.append(cell);
    return { key, cell };
  });
  const canvasSize = new ResizeObserver(() => renderer.setSize(canvas.clientWidth, canvas.clientHeight, false));
  canvasSize.observe(canvas);
  let look, character, drag;
  let mode = 'model', pose = 'idle', turning = false, angle = -.29, time = 0, previous;

  function setLook(next) {
    if (character) {
      stage.remove(character.root);
      release(character.root, ...cards.map(card => card.object));
    }
    look = next;
    character = assemble(look);
    stage.add(character.root);
    let triangles = 0;
    character.root.traverse(node => {
      if (node.isMesh) triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
    });
    canvas.dataset.triangles = triangles;
    for (const card of cards) {
      if (card.object) sheet.remove(card.object);
      card.object = null;
    }
  }

  function buildSheet() {
    const anatomy = character.body.sheet();
    const pieces = {
      ...anatomy, head: buildHead(look).head, hair: buildHair(look, false), hat: buildHat(look)
    };
    for (const card of cards) {
      const piece = pieces[card.key];
      const box = new THREE.Box3().setFromObject(piece);
      const size = box.getSize(new THREE.Vector3());
      card.cell.textContent = box.isEmpty() ? 'Hat / none' : labels[card.key];
      if (box.isEmpty()) continue;
      piece.position.sub(box.getCenter(new THREE.Vector3()));
      card.object = new THREE.Group().add(piece);
      card.object.visible = false;
      card.span = Math.max(size.y, .95 * Math.hypot(size.x, size.z)) * 1.22;
      sheet.add(card.object);
    }
  }

  function frame(now) {
    const dt = Math.min(.05, (now - (previous ?? now)) / 1000);
    time += dt;
    previous = now;
    if (turning && !drag) angle += dt * .55;
    const frameBox = canvas.getBoundingClientRect();
    const { width, height } = frameBox;
    if (!width || !height) return;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.clear();
    if (mode === 'model') {
      const footer = canvas.parentElement.querySelector('.view-footer').offsetHeight;
      const viewHeight = height - footer - 43;
      const span = Math.max(4.38, 3.13 * viewHeight / width);
      const halfWidth = span * width / viewHeight / 2;
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = span / 2;
      camera.bottom = -span / 2;
      camera.updateProjectionMatrix();
      renderer.setViewport(0, footer, width, viewHeight);
      character.root.rotation.y = angle;
      animate(character, look, pose, time, reduced.matches);
      renderer.render(stage, camera);
    } else {
      if (!cards.some(card => card.object)) buildSheet();
      renderer.setScissorTest(true);
      for (const { object, cell, span } of cards) {
        if (!object) continue;
        const rect = cell.getBoundingClientRect();
        const w = rect.width - 6, h = rect.height - 25;
        const x = rect.left - frameBox.left + 3, y = frameBox.bottom - rect.bottom + 22;
        renderer.setViewport(x, y, w, h);
        renderer.setScissor(x, y, w, h);
        const halfHeight = span / (2 * Math.min(1, w / h));
        detail.top = halfHeight;
        detail.bottom = -halfHeight;
        detail.left = -halfHeight * w / h;
        detail.right = halfHeight * w / h;
        detail.updateProjectionMatrix();
        object.rotation.y = angle;
        object.visible = true;
        renderer.render(sheet, detail);
        object.visible = false;
      }
    }
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    angle += (event.clientX - drag.x) * .012;
    drag.x = event.clientX;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    const step = { ArrowLeft: -.26, ArrowRight: .26 }[event.key];
    if (!step) return;
    event.preventDefault();
    angle += step;
  });
  setLook(initialLook);
  renderer.setAnimationLoop(frame);
  return {
    setLook,
    setMode(next) { mode = next; },
    setPose(next) { pose = next; time = 0; },
    setTurning(next) { turning = next; }
  };
}
