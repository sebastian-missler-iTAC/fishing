// Ambient simulation. The game clock drives schedules, while each animal has its own seeded behavior stream.
import { BUCKET_LENGTH_MS, DAY_LENGTH_MS } from "./content.js";
import { MAP } from "./map.js";
import { worldPoint } from "./decor.js";
import { createRng } from "./rng.js";
import { deckAt, heightAt, isLandWalkable, roadEdgeAt, standHeight, waterAt } from "./terrain.js";
import { timeBucket } from "./time.js";
import { guideRoute } from "./tutorial.js";
import { nearestInteraction, PLAYER_RADIUS, WORLD } from "./world.js";
import { unknownKeys } from "./clues.js";

const RANGE = 80;
const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const within = (a, b, r = RANGE) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= r * r;
const point = ([x, z]) => ({ x, z });
const poi = id => MAP.pois.find(p => p.id === id);
const bucketSeconds = BUCKET_LENGTH_MS / 1000;
const daySeconds = DAY_LENGTH_MS / 1000;
const nightfall = bucketSeconds * 3;
// Night starts around 21:00. An hour into the eight-hour night is one eighth of its bucket.
const lightsOut = nightfall + bucketSeconds / 8;

const PLAZA = [[-4.3, 5.2], [4.1, 3.5], [1.1, 6.7], [-4.7, -4.1], [4.9, -4.8]];
// The inn and bakery doors face north, away from the camera: these spots stand far enough out front (or to the east)
// that the building never hides the villagers.
const INN = [[-10.9, 18.4], [-7.8, 18.9], [-2.4, 23.8], [-10.2, 18.8], [-6.1, 19.2]];
const BAKERY = [[-16.0, -0.8], [-14.0, 0.4], [-12.6, 1.2], [-11.2, 6.2]];

const VILLAGER_ROLES = {
  baker: {
    outfit: "pip", meet: BAKERY[2], evening: PLAZA[0],
    lines: { dawn: "The first loaves are still warm enough to fog my glasses.", day: "I left the bakery window open. The whole lane smells like rye.", dusk: "There's always a heel of bread left for the walk home.", rain: "A rainy morning calls for a second batch of cinnamon buns." },
  },
  innkeeper: {
    outfit: "martha", meet: PLAZA[1], evening: INN[0],
    lines: { dawn: "I aired the quilts before the gulls were awake.", day: "There's always a spare stool by the inn window.", dusk: "The kettle's on, and nobody needs to be in a hurry.", rain: "Leave your wet boots by the hearth. They'll be dry by supper." },
    clues: [
      { speciesId: "myth_sea_serpent", facts: ["time","need"], place: "the inn", text: "A sailor told me, over my soup, that some waves have a face. Late dusk, once you know every fish of the open sea." },
    ],
  },
  miller: {
    outfit: "otto", meet: BAKERY[1], evening: INN[1],
    lines: { dawn: "The sails usually catch their first breeze just after breakfast.", day: "You can tell how the wind is doing by listening to the millstone.", dusk: "That's another sack of flour on Pip's doorstep.", storm: "The sails have plenty to say when the wind blows like this." },
  },
  oldAbe: {
    outfit: "grandpaAbe", activity: "fish", facing: -0.75, meet: PLAZA[2], evening: INN[2],
    lines: { dawn: "The trick is to watch the water before you watch your float.", day: "I once caught a fish so old it remembered when this was a puddle.", dusk: "No bites today, but plenty of time to sit and think.", fog: "Listen for the rings on the water. Your ears will find them first." },
    clues: [
      { speciesId: "legend_old_whiskers", facts: ["time","gear"], place: "the Village Pond", text: "Late at night, when the lamps burn low, something ancient stirs under the pier. Bring a proper rod and a stout line, or it won't even consider you." },
    ],
  },
  juniper: {
    outfit: "juniper", activity: "water", facing: 0.75, meet: BAKERY[3], evening: PLAZA[1],
    lines: { dawn: "I water the flowerbeds while the village is still yawning.", day: "The bees like the little flowers best. I've started doing the same.", dusk: "I leave the last of the water in the saucers for the birds.", rain: "The clouds got to my flowerbeds before I did." },
  },
  toby: {
    outfit: "toby", activity: "hop", meet: PLAZA[3], evening: PLAZA[2],
    lines: { dawn: "I heard two frogs before breakfast. I'm looking for the third!", day: "If you stand very still, a dragonfly might land right on your boot.", dusk: "Grandpa Abe says the best puddles are on the way home.", rain: "My boots are full, but I'm still looking for a bigger puddle." },
    clues: [
      { speciesId: "lake_tench", facts: ["weather"], place: "the Village Pond", text: "When it rains the tench at the Forest Lake come up to look at the raindrops! I think they like puddles too." },
      { speciesId: "lake_rain_dace", facts: ["weather"], place: "the Village Pond", text: "The little silver fish with raindrop spots only comes out in the rain. I counted, it was seven." },
      { speciesId: "myth_crystal_koi", facts: ["time","need"], place: "the Village Pond", text: "Grandpa Abe says a glass fish comes at first light, but only if you've met every fish in the pond. I have met five!" },
    ],
  },
  elsie: {
    outfit: "elsie", activity: "paint", facing: 0.2, meet: PLAZA[4], evening: PLAZA[3],
    lines: { dawn: "The sea was peach for six whole minutes. I counted.", day: "I brought three blues, and of course the sea is green today.", dusk: "If you like that color, wait until the sun drops a little farther.", fog: "Fog leaves out all the fussy parts of the picture." },
    clues: [
      { speciesId: "offshore_moonfish", facts: ["weather"], place: "the dune top", text: "Out past the boats, in the fog, I saw a round silver shape rise like a second moon. Only in the fog, mind." },
    ],
  },
  rowan: {
    outfit: "rowan", activity: "watch", facing: 2.1, meet: INN[2], evening: PLAZA[4],
    lines: { dawn: "The woods sound different before the first footprints.", day: "The heron stands so still even the river seems to forget about it.", dusk: "I think that last call was a thrush. Tomorrow I'll bring my notebook.", fog: "Even in fog, you can tell a bird by where it chooses to sing." },
    clues: [
      { speciesId: "forest_river_rain_chub", facts: ["weather"], place: "the deer clearing", text: "Rain chub rise to watch the raindrops. Watch the creek when it's drizzling." },
      { speciesId: "river_grayling", facts: ["weather"], place: "the deer clearing", text: "In the fog, grayling come up the river like pale sails. It's the only weather they trust." },
      { speciesId: "game_ghost_goose", facts: ["ground", "weather"], place: "the deer clearing", text: "When fog lies on Westmoor Marsh there's a goose out there the colour of the fog itself. I've only heard its wings." },
      { speciesId: "game_golden_pheasant", facts: ["ground", "time"], place: "the deer clearing", text: "At first light a golden bird walks the reeds at Westmoor. I'm keeping its name out of my notebook until I see it twice." },
    ],
  },
  gus: {
    outfit: "gus", activity: "nets", facing: 0.45, meet: INN[3], evening: INN[3],
    lines: { dawn: "Come down to the pier early enough and the tide will bring you ribbons of kelp.", day: "One good knot saves a long afternoon at the mending bench.", dusk: "The gulls have stopped arguing. I suppose it's time for supper.", storm: "Leave a little slack on a mooring line when the wind's up." },
    clues: [
      { speciesId: "myth_island_turtle", facts: ["time","need"], place: "the old pier", text: "One of the little islands swims. Midday, near shore, for anglers who've seen thirty kinds of creature. I've counted my own. Twenty-nine." },
      { speciesId: "sea_garfish", facts: ["weather"], place: "the old pier", text: "Garfish come in with the storm, silver spears in the swell. Fair weather and they won't show." },
      { speciesId: "offshore_great_white", facts: ["weather"], place: "the old pier", text: "The great white is only about in a storm. I don't fish in storms. That's why I'm still here." },
      { speciesId: "myth_ghost_ship_fish", facts: ["moon","time"], place: "the old pier", text: "Late on a moonless night, far out, a sail that isn't a sail. Black as pitch. Whatever it is, it's not on any chart." },
      { speciesId: "trench_barreleye", facts: ["bait"], place: "the old pier", text: "Down in the trench there's a fish with a see-through head. It only goes for glowbait, a lamp for a lamp." },
      { speciesId: "myth_moby_dick", facts: ["weather","need"], place: "the old pier", text: "A white whale rises in the trench in a storm, for a harpooneer who has met every giant of the deep. I'm not that man." },
    ],
  },
  hazel: {
    outfit: "hazel", meet: INN[4], evening: [-67, -75],
    lines: { dawn: "By the lake I can usually spot the first deer tracks before breakfast.", day: "Keep to the trail if you want to see the deer. They already know every inch of it.", dusk: "There's enough light for one last look back at the hills.", rain: "Rain makes the tracks sharper. It takes the sound out of your footsteps, too." },
    clues: [
      { speciesId: "legend_willow_warden", facts: ["water","time","gear"], place: "the lake trail", text: "The long leaves that swim upstream in the Forest River? In the second half of dusk, with a Quick Reel. Don't wave, it startles." },
      { speciesId: "forest_lake_mist_smelt", facts: ["weather"], place: "the lake trail", text: "Mist smelt show up only when fog settles on the lake. Pale as a breath on cold glass." },
      { speciesId: "game_white_stag", facts: ["ground", "time"], place: "the lake trail", text: "A white stag crosses the Far Bank Heath at dawn. I've found its tracks but never caught it standing still." },
      { speciesId: "game_silverhorn", facts: ["ground", "time"], place: "the lake trail", text: "Up on the Highland Slopes, in the middle of the day, a ram with silver horns keeps watch over the scree." },
    ],
  },
  maribel: {
    outfit: "maribel", activity: "hives", facing: -Math.PI / 2, meet: [-32, -34], evening: [-29, -36],
    lines: { dawn: "I count the hives by sound before I open a lid.", day: "The clover's in flower. You can taste it in this week's honey.", dusk: "They're landing with their legs full. Another good day for the hives.", rain: "The bees stay inside in the rain. I patch the roofs while they wait." },
  },
  lark: {
    outfit: "lark", meet: INN[4], evening: [14, -38], roadRoute: true, rest: 2,
    lines: { dawn: "The bakery gets the first letter. I get the first bun.", day: "I can tell who's home by which gates the wind blows open.", dusk: "That was the last envelope. The sack is much lighter on the way home.", rain: "The letters are dry. Ask me about my socks some other day." },
  },
  silas: {
    outfit: "silas", activity: "carve", facing: -Math.PI / 2, meet: [-45, -32], evening: [-54, 6],
    lines: { dawn: "I sharpen my tools before the lane fills up.", day: "The grain already knows which way the tail ought to curve.", dusk: "A few more curls of wood and this little trout can go home.", rain: "Wet cedar smells beautiful. I give it a day to dry before carving." },
  },
  kit: {
    outfit: "kid", activity: "hop", moving: "run", rest: 2, meet: [-39, 36], evening: [-34, 39],
    lines: { day: "I can make the kite turn. I'm still working on making it come down." },
  },
  fern: {
    outfit: "kidAlt", activity: "hop", moving: "run", rest: 1.4, meet: [29, 34], evening: [31, 35],
    lines: { day: "I nearly caught it with one hand that time!" },
  },
  iva: {
    outfit: "hiker", backtrack: true, rest: 16,
    lines: { day: "The lake comes into view between the trees just up the trail." },
  },
  oren: {
    outfit: "hikerAlt", backtrack: true, rest: 12,
    lines: { day: "I stop at each switchback. There's a different view every time." },
  },
  edda: {
    outfit: "angler", activity: "fish", facing: 0,
    lines: { day: "You can have the rest of the bank. This little gap suits me fine." },
  },
  perry: {
    outfit: "anglerAlt", activity: "fish", facing: Math.PI / 2,
    lines: { day: "It took me longer to walk up here than I plan to spend fishing." },
  },
  ash: {
    outfit: "forester", backtrack: true, rest: 14,
    lines: { day: "I keep the fallen branches off the trail so the new growth can fill in around it." },
  },
  tess: {
    outfit: "cyclist", vehicle: "bike", speed: 4.2,
    lines: { day: "I take the bends slowly. Someone's usually crossing by the flowerbeds." },
  },
};

/** Every villager clue line with its speaker: [{ villager, speciesId, facts, place, text }] (data for the collection board hints). */
export const VILLAGER_CLUES = Object.entries(VILLAGER_ROLES).flatMap(([villager, role]) => (role.clues ?? []).map(clue => ({ villager, ...clue })));

const VILLAGERS = MAP.npcs.filter(npc => Object.hasOwn(VILLAGER_ROLES, npc.id));
const talkDistance = 1.95;
const villagerRadius = PLAYER_RADIUS + 0.38;

// Doors in the blueprint may be represented by the building center. Find a dry standing point outside.
function nearbyLand(origin, toward = origin) {
  if (isLandWalkable(origin.x, origin.z)) return origin;
  for (let r = 0.75; r <= 12; r += 0.75) {
    const heading = Math.atan2(toward.z - origin.z, toward.x - origin.x);
    for (let i = 0; i < 16; i++) {
      const a = heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 16;
      const p = { x: origin.x + r * Math.cos(a), z: origin.z + r * Math.sin(a) };
      if (isLandWalkable(p.x, p.z)) return p;
    }
  }
  return origin;
}

function landLine(a, b) {
  const steps = Math.ceil(distance(a, b) / 0.08);
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    if (!isLandWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

// The road graph's center lines can brush a tree, sign or solid building trim. Repair only those links
// in the walk grid. Neighbors are cardinal so a detour cannot cut a solid corner.
function detour(from, to) {
  const cell = 0.5;
  const ix = x => Math.floor(x / cell);
  const at = i => (i + 0.5) * cell;
  const targetX = ix(to.x), targetZ = ix(to.z);
  const start = { x: ix(from.x), z: ix(from.z), prev: null };
  for (const margin of [8, 20]) {
    const minX = Math.min(start.x, targetX) - margin, maxX = Math.max(start.x, targetX) + margin;
    const minZ = Math.min(start.z, targetZ) - margin, maxZ = Math.max(start.z, targetZ) + margin;
    const width = maxX - minX + 1;
    const key = (x, z) => (z - minZ) * width + x - minX;
    const visited = new Uint8Array(width * (maxZ - minZ + 1));
    const queue = [start];
    visited[key(start.x, start.z)] = 1;
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.x === targetX && current.z === targetZ) {
        const path = [to];
        for (let p = current; p.prev; p = p.prev) path.push({ x: at(p.x), z: at(p.z) });
        path.reverse();
        const simple = [];
        let last = from;
        for (let j = 0; j < path.length; j++) {
          let k = j;
          while (k + 1 < path.length && landLine(last, path[k + 1])) k++;
          last = path[k];
          simple.push(last);
          j = k;
        }
        return simple;
      }
      for (const [dx, dz] of dirs) {
        const x = current.x + dx, z = current.z + dz, index = key(x, z);
        if (x < minX || x > maxX || z < minZ || z > maxZ || visited[index] || !isLandWalkable(at(x), at(z))) continue;
        visited[index] = 1;
        queue.push({ x, z, prev: current });
      }
    }
  }
  return [];
}

function walkRoute(from, waypoints) {
  const points = [from];
  for (const end of waypoints) {
    const next = nearbyLand(end);
    const previous = points[points.length - 1];
    if (distance(next, previous) < 0.06) continue;
    if (landLine(previous, next)) points.push(next);
    else {
      const around = detour(previous, next);
      if (!around.length) break;
      points.push(...around);
    }
  }
  let length = 0;
  const legs = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1], to = points[i];
    const span = distance(from, to);
    if (span < 0.05) continue;
    legs.push({ from, to, start: length, span, facing: Math.atan2(to.x - from.x, to.z - from.z) });
    length += span;
  }
  return { legs, length, end: points[points.length - 1] };
}

function roadWalk(from, to) {
  return walkRoute(from, guideRoute(from, to).map(point));
}

function frontStep(home) {
  const building = MAP.buildings.find(b => b.x === home.x && b.z === home.z);
  if (!building) return nearbyLand(home);
  for (let distance = 0.63; distance <= 3; distance += 0.24) {
    const step = worldPoint(building, 0, building.d / 2 + distance);
    if (isLandWalkable(step.x, step.z)) return step;
  }
  return nearbyLand(worldPoint(building, 0, building.d / 2 + 3));
}

function makeRound(work, route, speed, role) {
  if (!route?.length) return null;
  const stops = route.map(coords => nearbyLand(point(coords)));
  if (role.backtrack) stops.push(...stops.slice(0, -1).reverse());
  stops.push(work);
  const waypoints = role.roadRoute ? stops.flatMap((stop, i) => guideRoute(stops[i - 1] ?? work, stop).map(point)) : stops;
  const round = walkRoute(work, waypoints);
  if (!round.length || distance(round.end, work) > 0.1) return null;
  return { ...round, duration: round.length / speed, rest: role.rest ?? 0 };
}

function makeSchedule(npc, index, rng) {
  const role = VILLAGER_ROLES[npc.id];
  const work = nearbyLand(point(npc.work));
  const speed = role.speed ?? rng.range(1.16, 1.46);
  const round = makeRound(work, npc.route, speed, role);
  const actor = {
    id: npc.id, name: npc.name, outfit: role.outfit, speed, role, work, round, phases: null,
    clock: null, hold: 0, avoidance: 0, heard: 0, pose: { r: 0.52, vehicle: role.vehicle },
  };
  if (!npc.home) return actor;

  const home = frontStep(point(npc.home));
  const meet = nearbyLand(point(role.meet), work);
  const evening = nearbyLand(point(role.evening), work);
  const trip = (from, to, start) => {
    const route = roadWalk(from, to);
    const duration = route.length / speed;
    return { ...route, start, duration, finish: start + duration };
  };
  // Starts are staggered, and longer trips push the next stop back.
  const dawn = trip(home, work, 7 + index * 2.7);
  const lunch = trip(work, meet, bucketSeconds + 84 + index * 1.8);
  const back = trip(meet, work, Math.max(bucketSeconds + 228 + index * 1.1, lunch.finish + 23));
  const social = trip(work, evening, Math.max(bucketSeconds * 2 + 11 + index * 3.5, back.finish + 5));
  const homeward = trip(evening, home, 0);
  const homeStart = Math.max(social.finish, lightsOut - homeward.duration - 13 + index * 2);
  homeward.start = homeStart;
  homeward.finish = homeStart + homeward.duration;
  return {
    ...actor, home,
    phases: [dawn, lunch, back, social, homeward],
  };
}

function walkPose(route, traveled, pose, activity) {
  const leg = route.legs.find(leg => traveled < leg.start + leg.span) ?? route.legs.at(-1);
  const t = clamp((traveled - leg.start) / leg.span, 0, 1);
  pose.x = leg.from.x + (leg.to.x - leg.from.x) * t;
  pose.z = leg.from.z + (leg.to.z - leg.from.z) * t;
  pose.facing = leg.facing;
  pose.moving = true;
  pose.activity = activity;
}

function workPose(actor, elapsed, pose, shift = Infinity) {
  pose.activity = actor.role.activity ?? "idle";
  if (actor.round) {
    const cycle = actor.round.duration + actor.round.rest;
    const age = elapsed % cycle;
    if (age < actor.round.duration && elapsed - age + actor.round.duration <= shift) {
      const activity = actor.role.vehicle ? "ride" : actor.role.moving ?? "walk";
      walkPose(actor.round, age * actor.speed, pose, activity);
    }
  }
}

function scheduledPose(actor, time, pose) {
  pose.moving = false;
  pose.activity = "idle";
  pose.facing = actor.role.facing ?? 0;
  if (!actor.phases) {
    if (time >= nightfall) return false;
    pose.x = actor.work.x;
    pose.z = actor.work.z;
    workPose(actor, time, pose);
    return true;
  }
  pose.x = actor.home.x;
  pose.z = actor.home.z;
  if (time < actor.phases[0].start) return false;
  for (let i = 0; i < actor.phases.length; i++) {
    const trip = actor.phases[i];
    if (time < trip.start) {
      if (i === 1 || i === 3) {
        const start = actor.phases[i - 1].finish;
        workPose(actor, time - start, pose, trip.start - start);
      }
      return true;
    }
    if (time < trip.finish) {
      walkPose(trip, (time - trip.start) * actor.speed, pose, "walk");
      return true;
    }
    pose.x = trip.end.x;
    pose.z = trip.end.z;
  }
  return false;
}

const habitats = [];
function habitat(id, kind, anchor, offsets = [[0, 0]], options = {}) {
  offsets.forEach(([dx, dz], index) => {
    habitats.push({ id: `${id}-${index + 1}`, kind, x: anchor.x + dx, z: anchor.z + dz, ...options });
  });
}

// Only small creatures are ambient: every deer, fox, hare and goat is game (js/game/hunt.js), so none roam here unhuntable.
habitat("heron", "heron", poi("wild_heron"), [[9.4, 0.5]]);
habitat("marmot", "marmot", poi("wild_marmots"), [[-2.6, -1], [2.4, 3]]);
habitat("eagle", "eagle", poi("wild_marmots"), [[-3.1, -3.2]]);
habitat("eagle-bend", "eagle", poi("view_eagle_bend"), [[1.8, -4.2]]);
habitat("songbirds-village", "songbirds", { x: -29, z: 20 });
habitat("songbirds-woods", "songbirds", { x: -23, z: -99 });
habitat("songbirds-lake", "songbirds", { x: -82, z: -69 });
habitat("songbirds-mountain", "songbirds", { x: 28, z: -234 });

const stillWater = [
  { id: "villagePond", point: { x: -38, z: 20 }, frog: { x: -35, z: 11 } },
  { id: "forestLake", point: { x: -98, z: -84 }, frog: { x: -80, z: -76 } },
  { id: "mountainLake", point: { x: 55, z: -247 }, frog: { x: 60, z: -231 } },
];
for (const lake of stillWater) {
  habitat(`${lake.id}-frog`, "frog", lake.frog);
  habitat(`${lake.id}-dragonfly`, "dragonfly", lake.point, [[2.3, -2.4]], { water: lake.id });
  habitat(`${lake.id}-jump`, "fishJump", lake.point, [[0, 0]], { water: lake.id, jitter: lake.id === "villagePond" ? 4 : 9 });
}
for (const body of MAP.water.filter(body => body.path)) {
  body.path.forEach(([x, z], i) => {
    if (i > 0 && i % 2 === 0) habitat(`${body.id}-jump-${i}`, "fishJump", { x, z }, [[0, 0]], { water: body.id, jitter: 2.5 });
  });
}
for (const x of [-113, -56, -5, 49, 108]) {
  habitat(`sea-jump-${x}`, "fishJump", { x, z: 100 }, [[0, 0]], { water: "ocean", jitter: 4.2 });
}
for (const area of ["offshore", "trench"]) {
  const { cx, cz } = WORLD[area];
  habitat(`${area}-jump`, "fishJump", { x: cx, z: cz + 7 }, [[-4, 0], [4, 1]], { area, jitter: 2.8 });
}

const animalRules = {
  heron: { scared: 7.2, stroll: 0.65, radius: 3, idle: [10, 23] },
  marmot: { scared: 5.3, stroll: 1.12, sprint: 4.65, radius: 5, idle: [7, 17] },
  frog: { scared: 2.8, stroll: 1.25, sprint: 2.4, radius: 4, idle: [3, 11] },
};

function makeAnimal(habitat, seed, index) {
  const rng = createRng(seed ^ Math.imul(index + 11, 0x9e3779b1));
  return { ...habitat, rng, phase: rng.range(0, TAU), delay: rng.range(1.5, 9),
    home: null, pose: { id: habitat.id, kind: habitat.kind }, target: null, timer: 0, behavior: "idle", cycle: -1 };
}

function activityIn(kind, bucket, weather) {
  if (kind === "frog" || kind === "dragonfly") return bucket === "day" && (kind === "frog" || weather !== "storm");
  if (kind === "songbirds" || kind === "eagle") return bucket !== "night" && weather !== "storm";
  return bucket !== "night" || kind === "fishJump";
}

function groundHeight(actor) {
  if (actor.kind === "heron") return (waterAt(actor.pose.x, actor.pose.z)?.surfaceY ?? heightAt(actor.pose.x, actor.pose.z)) - 0.09;
  return standHeight(actor.pose.x, actor.pose.z);
}

function animalHome(actor) {
  const original = { x: actor.x, z: actor.z };
  return actor.kind === "heron" || actor.kind === "eagle" || actor.kind === "dragonfly" ? original : nearbyLand(original);
}

function wakeAnimal(actor) {
  actor.home ??= animalHome(actor);
  const { x, z } = actor.home;
  Object.assign(actor.pose, { x, z, y: 0, facing: actor.phase, behavior: "idle" });
  actor.pose.y = groundHeight(actor);
  actor.behavior = "idle";
  actor.timer = actor.delay;
  actor.target = null;
  if (actor.kind === "marmot" && !actor.burrow) {
    actor.burrow = chooseGround(actor, 3.7, 6.4) ?? actor.home;
  }
}

function chooseGround(actor, min, max, away = null) {
  let best = null, bestScore = -Infinity;
  const heading = actor.rng.range(0, TAU);
  for (let i = 0; i < 12; i++) {
    const angle = heading + i * TAU / 12;
    const d = actor.rng.range(min, max);
    const center = away ? actor.pose : actor.home;
    const p = { x: center.x + Math.cos(angle) * d, z: center.z + Math.sin(angle) * d };
    if (away && !within(p, actor.home, max + 8)) continue;
    const dry = actor.kind === "heron" ? waterAt(p.x, p.z)?.location === "river" : landLine(actor.pose, p);
    if (!dry) continue;
    if (!away) return p;
    const score = distance(p, away);
    if (score > bestScore) { best = p; bestScore = score; }
  }
  return best;
}

function approach(pose, target, step) {
  const dx = target.x - pose.x, dz = target.z - pose.z;
  const remaining = Math.hypot(dx, dz);
  if (remaining < 0.04) return true;
  const ratio = Math.min(1, step / remaining);
  pose.x += dx * ratio;
  pose.z += dz * ratio;
  pose.facing = Math.atan2(dx, dz);
  return ratio === 1;
}

function landAnimal(actor, dt, player, vehicle, events) {
  const rules = animalRules[actor.kind], pose = actor.pose;
  const scareDistance = rules.scared * (vehicle ? 1.55 : 1);
  const startled = within(pose, player, scareDistance);
  actor.timer -= dt;
  if (actor.behavior === "hidden") {
    if (actor.timer > 0 || startled) return false;
    wakeAnimal(actor);
    return true;
  }
  if (actor.behavior === "alert") {
    if (actor.timer > 0) return true;
    actor.target = actor.burrow;
    actor.behavior = "flee";
  } else if (startled && !["flee", "return"].includes(actor.behavior)) {
    if (actor.kind === "marmot") {
      actor.behavior = "alert";
      actor.timer = 0.48;
      pose.behavior = "idle";
      pose.facing = Math.atan2(player.x - pose.x, player.z - pose.z);
      if (within(pose, player, 18)) events.push({ type: "whistle", x: pose.x, z: pose.z });
      return true;
    }
    // The heron leaves the water before running its flight leg downstream.
    if (actor.kind === "heron") {
      const direction = player.z > pose.z ? -1 : 1;
      actor.flightFromY = pose.y;
      actor.target = { x: pose.x + (player.x > pose.x ? -6 : 6), z: pose.z + direction * 24 };
      actor.timer = 2.75;
    } else {
      actor.target = chooseGround(actor, 6, vehicle ? 17 : 12, player);
      if (!actor.target) actor.target = chooseGround(actor, 1.7, 5.8, player);
    }
    if (actor.target) actor.behavior = "flee";
  }
  if (actor.behavior === "flee" && actor.kind === "heron") {
    pose.behavior = "flee";
    approach(pose, actor.target, dt * 10);
    pose.y = Math.max(actor.flightFromY, heightAt(pose.x, pose.z) + 0.12) + (2.75 - actor.timer) * 2.65;
    if (actor.timer > 0) return true;
    actor.behavior = "hidden";
    actor.timer = 22;
    return false;
  }
  if (actor.behavior === "flee") {
    pose.behavior = "flee";
    const arrived = approach(pose, actor.target, dt * rules.sprint);
    pose.y = groundHeight(actor);
    if (arrived) {
      actor.behavior = actor.kind === "marmot" ? "hidden" : "rest";
      actor.timer = actor.rng.range(5, 12);
      return actor.behavior !== "hidden";
    }
    return true;
  }
  if (actor.behavior === "rest" && actor.timer <= 0) {
    actor.target = landLine(pose, actor.home) ? actor.home : chooseGround(actor, 1.5, rules.radius);
    actor.behavior = actor.target ? "return" : "idle";
  }
  if (actor.behavior === "idle" && actor.timer <= 0) {
    actor.target = chooseGround(actor, 1.1, rules.radius);
    if (actor.target) actor.behavior = "walk";
    else actor.timer = 3;
  }
  const walking = actor.behavior === "walk" || actor.behavior === "return";
  pose.behavior = walking ? "walk" : "idle";
  if (walking) {
    if (approach(pose, actor.target, dt * rules.stroll)) {
      actor.behavior = "idle";
      actor.timer = actor.rng.range(...rules.idle);
    }
    pose.y = groundHeight(actor);
  }
  return true;
}

function airAnimal(actor, seconds, player) {
  const pose = actor.pose;
  if (actor.kind === "songbirds") {
    pose.behavior = within(actor.home, player, 6) || Math.sin(seconds * 0.39 + actor.phase) > 0.45 ? "fly" : "idle";
    return;
  }
  const eagle = actor.kind === "eagle";
  const a = seconds * (eagle ? 0.24 : 1.25) + actor.phase;
  const radius = eagle ? 6.3 : 1.7;
  pose.x = actor.x + Math.sin(a) * radius;
  pose.z = actor.z + Math.cos(a) * radius;
  pose.facing = Math.atan2(Math.cos(a), -Math.sin(a));
  pose.behavior = "fly";
  const surface = waterAt(pose.x, pose.z)?.surfaceY ?? heightAt(pose.x, pose.z);
  pose.y = surface + (eagle ? 4.5 + Math.sin(a * 2) * 0.7 : 0.34 + Math.sin(a * 1.4) * 0.19);
}

function fishJump(actor, seconds, bucket, seed) {
  const brisk = bucket === "dawn" || bucket === "dusk";
  const interval = (brisk ? 13 : 32) + actor.phase;
  const age = (seconds + actor.phase * 4.27) % interval;
  if (age >= 1.38) return false;
  const cycle = Math.floor((seconds + actor.phase * 4.27) / interval);
  if (actor.cycle !== cycle) {
    actor.cycle = cycle;
    const rng = createRng(seed ^ Math.imul(cycle + 1, 0x85ebca6b) ^ Math.floor(actor.phase * 0x10000000));
    for (let i = 0; i < 6; i++) {
      const r = i === 5 ? 0 : actor.jitter, x = actor.x + rng.range(-r, r), z = actor.z + rng.range(-r, r);
      const water = waterAt(x, z);
      if (actor.area || water?.id === actor.water) {
        // The ocean and its separate rooms share the sea's nominal height.
        Object.assign(actor.pose, { x, z, y: (water?.surfaceY ?? -0.5) + 0.045, facing: rng.range(0, TAU), behavior: "jump" });
        break;
      }
    }
  }
  return Number.isFinite(actor.pose.x);
}

const gust = (seconds, weather) => {
  const base = { clear: 0.24, fog: 0.12, rain: 0.45, storm: 0.72 }[weather] ?? 0.24;
  return clamp(base + (0.5 + 0.5 * Math.sin(seconds * 0.29 + Math.sin(seconds * 0.13) * 2)) ** 3 * 0.27, 0, 1);
};

export function createLife() {
  const frame = { villagers: [], wildlife: [], events: [], wind: 0 };
  const desired = {};
  const current = {};
  let gameState = null, lastSeconds = null, previouslyLand = false;
  let villagers = [], animals = [];

  function reset() {
    gameState = null;
    lastSeconds = null;
    previouslyLand = false;
    frame.villagers.length = frame.wildlife.length = frame.events.length = 0;
  }

  function update(dt, state, { weather = "clear", vehicle = false } = {}) {
    const seconds = state.timeMs / 1000;
    const player = state.player;
    const land = player.area === "land";
    const seed = state.weatherSeed >>> 0;
    const newGame = gameState !== state;
    const timeDelta = lastSeconds === null ? 0 : (seconds - lastSeconds + daySeconds) % daySeconds;
    const timeJump = timeDelta > 0.8;
    if (newGame) {
      gameState = state;
      animals = habitats.map((habitat, i) => makeAnimal(habitat, seed, i));
      villagers = [];
    }
    if (land && !villagers.length) {
      villagers = VILLAGERS.map((npc, i) => makeSchedule(npc, i, createRng(seed ^ Math.imul(i + 1, 0x85ebca6b))));
    }
    if (timeJump) for (const actor of animals) { actor.active = false; actor.cycle = -1; }
    frame.villagers.length = frame.wildlife.length = frame.events.length = 0;
    const bucket = timeBucket(state.timeMs);
    const now = state.day * daySeconds + seconds;
    frame.wind = gust(now, weather);
    if (land) {
      for (const actor of villagers) {
        const inRange = scheduledPose(actor, seconds, desired) && within(player, desired, RANGE + 4);
        if (!inRange) { actor.clock = null; continue; }
        if (timeJump || !previouslyLand || actor.clock === null) {
          actor.clock = seconds;
          actor.hold = actor.avoidance = 0;
        }
        actor.hold = Math.max(0, actor.hold - dt);
        // Give the player space. Pauses borrow time from the next stationary period.
        if (seconds < actor.clock) actor.clock = seconds;
        const cycling = Boolean(actor.role.vehicle);
        const slowing = cycling && within(player, actor.pose, 5);
        const rate = slowing && seconds - actor.clock < 6 ? 0.28 : 1.25;
        const next = Math.min(seconds, actor.clock + timeDelta * rate);
        const visible = scheduledPose(actor, next, current);
        if (!visible) continue;
        const blocked = !cycling && current.moving && within(player, current, 1.48);
        const idle = current.moving && (blocked || actor.hold > 0);
        const speed = timeDelta && !idle ? actor.speed * (next - actor.clock) / timeDelta : 0;
        if (!idle || seconds - actor.clock > 7) actor.clock = next;
        if (idle) scheduledPose(actor, actor.clock, current);
        const giveWay = blocked || cycling && within(player, current, 3);
        const offset = cycling ? 1.02 : 0.62;
        const playerSide = Math.cos(current.facing) * (player.x - current.x) - Math.sin(current.facing) * (player.z - current.z);
        const sidestep = giveWay ? (playerSide <= 0 ? offset : -offset) : 0;
        actor.avoidance += (sidestep - actor.avoidance) * Math.min(1, dt * 4);
        const x = current.x + Math.cos(current.facing) * actor.avoidance, z = current.z - Math.sin(current.facing) * actor.avoidance;
        const canSidestep = Math.abs(actor.avoidance) > 0.05 && isLandWalkable(x, z) && roadEdgeAt(x, z) < 0.45;
        Object.assign(actor.pose, { id: actor.id, name: actor.name, outfit: actor.outfit, x: canSidestep ? x : current.x,
          z: canSidestep ? z : current.z, facing: current.facing, moving: current.moving && !idle, activity: idle ? "idle" : current.activity,
          speed: current.moving ? speed : 0 });
        actor.pose.y = standHeight(actor.pose.x, actor.pose.z) + 0.02;
        if (within(player, actor.pose)) frame.villagers.push(actor.pose);
      }
    }

    for (const actor of animals) {
      if (player.area !== (actor.area ?? "land") || !within(player, actor, RANGE + 4) || !activityIn(actor.kind, bucket, weather)) {
        actor.active = false;
        continue;
      }
      let visible = true;
      if (actor.kind === "fishJump") {
        visible = fishJump(actor, now, bucket, seed);
      } else {
        if (!actor.active) wakeAnimal(actor);
        actor.active = true;
        if (animalRules[actor.kind]) visible = landAnimal(actor, dt, player, vehicle, frame.events);
        else airAnimal(actor, now, player);
      }
      if (visible && within(player, actor.pose)) frame.wildlife.push(actor.pose);
    }
    previouslyLand = land;
    lastSeconds = seconds;
    return frame;
  }

  function interaction(player) {
    if (player.area !== "land") return null;
    let best = null, closest = talkDistance;
    for (const actor of frame.villagers) {
      const d = distance(actor, player);
      if (d > closest) continue;
      closest = d;
      best = { id: actor.id, type: "villager", area: "land", x: actor.x, z: actor.z, r: talkDistance,
        label: `Talk to ${actor.name}`, name: actor.name, outfit: actor.outfit };
    }
    return best;
  }

  function dialogue(id, state, weather) {
    const actor = villagers.find(actor => actor.id === id);
    if (!actor) return "";
    actor.hold = 4;
    const { lines } = actor.role;
    const timed = lines[timeBucket(state.timeMs)] ?? lines.dusk ?? lines.day;
    if (lines[weather] && ((actor.heard++ + state.day) % 3 !== 2)) return lines[weather];
    return timed;
  }

  /** Like dialogue(), but a villager with something new to teach gives that clue first: { line, clue } (clue may be null). */
  function talk(id, state, weather) {
    const actor = villagers.find(a => a.id === id);
    const clue = actor?.role.clues?.find(c => unknownKeys(state, c.speciesId, c.facts).length) ?? null;
    if (!clue) return { line: dialogue(id, state, weather), clue: null };
    actor.hold = 4;
    return { line: clue.text, clue };
  }

  function blocked(x, z, fromX, fromZ) {
    const occupied = frame.villagers.some(actor => {
      if (actor.vehicle) return false;
      const next = (actor.x - x) ** 2 + (actor.z - z) ** 2;
      return next < villagerRadius ** 2 && next < (actor.x - fromX) ** 2 + (actor.z - fromZ) ** 2;
    });
    return occupied && !nearestInteraction({ x, z, area: "land" }) && !deckAt(x, z);
  }

  return { update, interaction, dialogue, talk, blocked, reset };
}
