// Check that every exterior door in the village and outposts has a walkable
// connection to a world road. The extra paint margin covers the blended verge.
import { MAP } from "../js/game/map.js";
import { decorFor, worldPoint } from "../js/game/decor.js";
import { isLandWalkable, regionAt, roadEdgeAt, walkGrid } from "../js/game/terrain.js";
import "../js/game/world.js";

const { cell, width, height, minX, minZ } = walkGrid();
const reached = new Uint8Array(width * height);
const queue = [];
const point = (ix, iz) => [minX + (ix + 0.5) * cell, minZ + (iz + 0.5) * cell];
const keyAt = (x, z) => Math.floor((z - minZ) / cell) * width + Math.floor((x - minX) / cell);
const verge = 0.22;

function visit(ix, iz) {
  if (ix < 0 || iz < 0 || ix >= width || iz >= height) return;
  const key = iz * width + ix;
  if (reached[key]) return;
  const [x, z] = point(ix, iz);
  if (roadEdgeAt(x, z) > verge || !isLandWalkable(x, z)) return;
  reached[key] = 1;
  queue.push(key);
}

for (const road of MAP.roads.filter(road => road.kind === "road")) {
  for (let i = 1; i < road.points.length; i++) {
    const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i];
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / cell);
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      visit(Math.floor((ax + (bx - ax) * t - minX) / cell), Math.floor((az + (bz - az) * t - minZ) / cell));
    }
  }
}

for (let i = 0; i < queue.length; i++) {
  const key = queue[i], x = key % width, z = Math.floor(key / width);
  visit(x - 1, z);
  visit(x + 1, z);
  visit(x, z - 1);
  visit(x, z + 1);
}

let doors = 0, missing = 0;
for (const b of MAP.buildings) {
  if (b.kind === "pier") continue;
  const entries = [{ x: 0, edge: b.d / 2, side: 1, name: "front" }];
  for (const item of decorFor(b)) {
    if (item.type === "door" && item.wall === "back") entries.push({ x: item.s, edge: b.d / 2, side: -1, name: "back" });
    if (item.type === "millDoor") entries.push({ x: item.x, edge: -item.z, side: -1, name: "back" });
  }
  for (const entry of entries) {
    doors++;
    const step = [0.7, 1, 1.3, 1.6, 1.9, 2.2, 2.55, 3].map(distance => worldPoint(b, entry.x, (entry.edge + distance) * entry.side))
      .find(({ x, z }) => isLandWalkable(x, z));
    if (step && reached[keyAt(step.x, step.z)]) continue;
    console.error(`${b.id} ${entry.name} does not meet the road network`, step);
    missing++;
  }
}
// Leave enough space between village walls for the eaves and a person.
const village = MAP.buildings.filter(b => b.kind !== "pier" && regionAt(b.x, b.z).biome === "village");
const corners = b => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => worldPoint(b, x * b.w / 2, z * b.d / 2));
let tight = 0;
for (const [i, a] of village.entries()) for (const b of village.slice(i + 1)) {
  const shapeA = corners(a), shapeB = corners(b);
  const separates = [a.ry, a.ry + Math.PI / 2, b.ry, b.ry + Math.PI / 2].some(angle => {
    const project = ({ x, z }) => x * Math.cos(angle) - z * Math.sin(angle);
    const p = shapeA.map(project), q = shapeB.map(project);
    return Math.max(Math.min(...p) - Math.max(...q), Math.min(...q) - Math.max(...p)) >= 2;
  });
  if (separates) continue;
  console.error(`${a.id} and ${b.id} need at least two units of wall clearance`);
  tight++;
}

if (missing || tight) process.exitCode = 1;
else console.log(`entrance-check OK: ${doors} exterior entrances connected, ${village.length} village buildings with wall clearance`);
