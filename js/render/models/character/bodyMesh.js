import * as THREE from 'three';

export const COLORS = {
  linen: '#efd9ae', bone: '#f7e3c1', brass: '#d9a14d',
  sole: '#543e32', leather: '#805238', canvas: '#75877c',
};

// The wardrobe's gold: one warm yellow with a faint glow and a metallic sheen, shared by every golden piece (no custom shader).
export const GOLD = '#ecb93c', GOLD_LIGHT = '#f4d77a', GOLD_DEEP = '#a8741d';
const GOLDS = new Set([GOLD, GOLD_LIGHT, GOLD_DEEP]);
export const isGold = material => !!material.userData.gold;

export function tint(color, towards, amount) {
  return '#' + new THREE.Color(color).lerp(new THREE.Color(towards), amount).getHexString();
}

export function meshes() {
  const materials = new Map();
  return (parent, geometry, color, double = false) => {
    const key = color + double;
    if (!materials.has(key)) {
      const gold = GOLDS.has(color);
      const material = new THREE.MeshStandardMaterial({
        color, flatShading: true, roughness: gold ? .34 : .92, metalness: gold ? .62 : 0,
        emissive: gold ? color : '#000000', emissiveIntensity: gold ? .22 : 1, side: double ? THREE.DoubleSide : THREE.FrontSide,
      });
      if (gold) material.userData.gold = color;
      materials.set(key, material);
    }
    const mesh = new THREE.Mesh(geometry, materials.get(key));
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
}

export function group(x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  return node;
}

// Each section specifies height, width radius, depth radius and forward shift.
// The front chord makes room for seams without flattening the whole profile.
export function loft(add, parent, sections, color, sides = 10, shape) {
  const positions = [];
  const indices = [];
  sections.forEach(([y, width, depth, center = 0], row) => {
    for (let i = 0; i < sides; i++) {
      const angle = (i + .5) * 2 * Math.PI / sides;
      const x = Math.sin(angle);
      const z = Math.cos(angle);
      positions.push(...(shape ? shape(x, y, z, width, depth, center, row) : [x * width, y, z * depth + center]));
      if (row === 0) continue;
      const upper = (row - 1) * sides;
      const lower = row * sides;
      const next = (i + 1) % sides;
      indices.push(upper + i, lower + i, lower + next, upper + i, lower + next, upper + next);
    }
  });
  const last = (sections.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return add(parent, geometry, color);
}

export function panel(add, parent, points, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(points.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
  geometry.computeVertexNormals();
  add(parent, geometry, color, true);
}

export function bead(add, parent, x, y, z, width, height, depth, color) {
  const mesh = add(parent, new THREE.SphereGeometry(1, 7, 4), color);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  return mesh;
}

export function stroke(add, parent, p, q, radius, color) {
  const start = new THREE.Vector3(...p);
  const delta = new THREE.Vector3(...q).sub(start);
  const line = add(parent, new THREE.CylinderGeometry(radius, radius, delta.length(), 5), color);
  line.position.copy(start).addScaledVector(delta, .5);
  line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
}
