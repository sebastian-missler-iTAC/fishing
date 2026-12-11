// Ambient simulation. The game clock drives schedules, while each animal has its own seeded behavior stream.
import { DAY_LENGTH_MS } from "./content.js";
import { MAP } from "./map.js";
import { createRng } from "./rng.js";
import { deckAt, heightAt, isLandWalkable, standHeight, waterAt } from "./terrain.js";
import { timeBucket } from "./time.js";
import { frontStep, landLine, nearbyLand } from "./lifeRoutes.js";
import { dayWeathers, planActor, scheduledPose } from "./lifePlan.js";
import { NPCS, NPC_RADIUS, PLAYER_RADIUS, WORLD } from "./world.js";
import { blockedByShapes, shapeOf, shiftOutOfCircle } from "./npcCollide.js";
import { separate } from "./lifeSeparation.js";
import { talkTurn } from "./talk.js";
import { siteBucketOf, siteKeepOut, siteWork } from "./lifeSites.js";

const RANGE = 80;
const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const within = (a, b, r = RANGE) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= r * r;
const point = ([x, z]) => ({ x, z });
const daySeconds = DAY_LENGTH_MS / 1000;
/** What the screen may ever see (units per second): a walker never moves faster than this, a bike never faster than the bike cap. */
export const WALK_CAP = 2.2;
export const RIDE_CAP = 6.2;
const TURN_WALK = 6, TURN_RIDE = 3.2; // fastest turn of the body (radians per second)
const SNAP_GAP = 8; // a pose this far from where the person was drawn is a time skip, not a walk
const turnToward = (from, to, step) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + clamp(d, -step, step);
};

/**
 * The drawn pose follows the scheduled one without ever outrunning the speed cap or snapping its heading: a lagging walker
 * catches up at most at the cap, bodies turn at a bounded rate, and only a real time skip (sleeping, setTime) moves them at once.
 */
export function follow(actor, target, dt, cycling) {
  const cap = cycling ? RIDE_CAP : WALK_CAP;
  const seen = actor.shown;
  const out = { x: target.x, z: target.z, facing: target.facing, moving: target.moving, activity: target.activity, speed: target.speed };
  if (!seen || Math.hypot(target.x - seen.x, target.z - seen.z) > SNAP_GAP) {
    actor.shown = { x: out.x, z: out.z, facing: out.facing };
    return out;
  }
  const gap = Math.hypot(target.x - seen.x, target.z - seen.z);
  const reach = cap * dt;
  let heading = target.facing;
  if (gap > reach) {
    out.x = seen.x + (target.x - seen.x) * reach / gap;
    out.z = seen.z + (target.z - seen.z) * reach / gap;
    // Scheduled to stand but still catching up: it walks, facing where it goes.
    if (!target.moving && dt > 0) { out.moving = true; out.activity = cycling ? "ride" : "walk"; out.speed = cap; heading = Math.atan2(target.x - seen.x, target.z - seen.z); }
  }
  out.facing = turnToward(seen.facing, heading, (cycling ? TURN_RIDE : TURN_WALK) * dt);
  actor.shown = { x: out.x, z: out.z, facing: out.facing };
  return out;
}

const VILLAGER_ROLES = {
  baker: {
    outfit: "pip", busy: 0.7, pause: [3, 7], radius: 5.5, shelter: "bakery", outings: { plaza: 2, market: 1, inn: 1.5, bench: 1, home: 1 },
    lines: { dawn: "The first loaves are still warm enough to fog my glasses.", day: "I left the bakery window open. The whole lane smells like rye.", dusk: "There's always a heel of bread left for the walk home.", rain: "A rainy morning calls for a second batch of cinnamon buns." },
  },
  innkeeper: {
    outfit: "martha", busy: 0.75, pause: [3, 9], radius: 5, shelter: "inn", outings: { plaza: 2, market: 2, bakery: 2, bench: 1, pond: 1, inn: 1 },
    lines: { dawn: "I aired the quilts before the gulls were awake.", day: "There's always a spare stool by the inn window.", dusk: "The kettle's on, and nobody needs to be in a hurry.", rain: "Leave your wet boots by the hearth. They'll be dry by supper." },
    clues: [
      { speciesId: "myth_sea_serpent", facts: ["time","need"], place: "the inn", text: "A sailor told me, over my soup, that some waves have a face. Late dusk, once you know every fish of the open sea." },
    ],
  },
  miller: {
    outfit: "otto", busy: 0.6, radius: 7, pause: [4, 11], outings: { bakery: 2, inn: 2.5, plaza: 1, market: 1, bench: 1 },
    lines: { dawn: "The sails usually catch their first breeze just after breakfast.", day: "You can tell how the wind is doing by listening to the millstone.", dusk: "That's another sack of flour on Pip's doorstep.", storm: "The sails have plenty to say when the wind blows like this." },
  },
  oldAbe: {
    outfit: "grandpaAbe", activity: "fish", facing: -0.75, busy: 0.45, radius: 2.5, pause: [30, 80], outings: { pier: 3, pond: 2, inn: 3, bench: 2, plaza: 1 },
    lines: { dawn: "The trick is to watch the water before you watch your float.", day: "I once caught a fish so old it remembered when this was a puddle.", dusk: "No bites today, but plenty of time to sit and think.", fog: "Listen for the rings on the water. Your ears will find them first." },
    clues: [
      { speciesId: "legend_old_whiskers", facts: ["time","gear"], place: "the Village Pond", text: "Late at night, when the lamps burn low, something ancient stirs under the pier. Bring a proper rod and a stout line, or it won't even consider you." },
    ],
  },
  juniper: {
    outfit: "juniper", activity: "water", facing: 0.75, busy: 0.65, radius: 4, outings: { plaza: 3, market: 1, bakery: 1.5, bench: 2, inn: 1 },
    lines: { dawn: "I water the flowerbeds while the village is still yawning.", day: "The bees like the little flowers best. I've started doing the same.", dusk: "I leave the last of the water in the saucers for the birds.", rain: "The clouds got to my flowerbeds before I did." },
  },
  toby: {
    outfit: "toby", activity: "hop", kid: true, lively: true, busy: 0.2, radius: 5, outings: { pond: 3, plaza: 1.5, well: 1.5, picnic: 1, market: 0.5 },
    lines: { dawn: "I heard two frogs before breakfast. I'm looking for the third!", day: "If you stand very still, a dragonfly might land right on your boot.", dusk: "Grandpa Abe says the best puddles are on the way home.", rain: "My boots are full, but I'm still looking for a bigger puddle." },
    clues: [
      { speciesId: "lake_tench", facts: ["weather"], place: "the Village Pond", text: "When it rains the tench at the Forest Lake come up to look at the raindrops! I think they like puddles too." },
      { speciesId: "lake_rain_dace", facts: ["weather"], place: "the Village Pond", text: "The little silver fish with raindrop spots only comes out in the rain. I counted, it was seven." },
      { speciesId: "myth_crystal_koi", facts: ["time","need"], place: "the Village Pond", text: "Grandpa Abe says a glass fish comes at first light, but only if you've met every fish in the pond. I have met five!" },
    ],
  },
  elsie: {
    outfit: "elsie", activity: "paint", facing: 0.2, busy: 0.6, radius: 2.5, pause: [30, 90], outings: { dunes: 2, pier: 2, plaza: 1.5, inn: 2, bench: 1, beach: 1.5 },
    lines: { dawn: "The sea was peach for six whole minutes. I counted.", day: "I brought three blues, and of course the sea is green today.", dusk: "If you like that color, wait until the sun drops a little farther.", fog: "Fog leaves out all the fussy parts of the picture." },
    clues: [
      { speciesId: "offshore_moonfish", facts: ["weather"], place: "the dune top", text: "Out past the boats, in the fog, I saw a round silver shape rise like a second moon. Only in the fog, mind." },
    ],
  },
  rowan: {
    outfit: "rowan", activity: "watch", facing: 2.1, busy: 0.7, radius: 4, pause: [20, 60], outings: { bench: 2, plaza: 1, inn: 2, pond: 2.5, dunes: 1 },
    lines: { dawn: "The woods sound different before the first footprints.", day: "The heron stands so still even the river seems to forget about it.", dusk: "I think that last call was a thrush. Tomorrow I'll bring my notebook.", fog: "Even in fog, you can tell a bird by where it chooses to sing." },
    clues: [
      { speciesId: "forest_river_rain_chub", facts: ["weather"], place: "the deer clearing", text: "Rain chub rise to watch the raindrops. Watch the creek when it's drizzling." },
      { speciesId: "river_grayling", facts: ["weather"], place: "the deer clearing", text: "In the fog, grayling come up the river like pale sails. It's the only weather they trust." },
      { speciesId: "game_ghost_goose", facts: ["ground", "weather"], place: "the deer clearing", text: "When fog lies on Westmoor Marsh there's a goose out there the colour of the fog itself. I've only heard its wings." },
      { speciesId: "game_golden_pheasant", facts: ["ground", "time"], place: "the deer clearing", text: "At first light a golden bird walks the reeds at Westmoor. I'm keeping its name out of my notebook until I see it twice." },
    ],
  },
  gus: {
    outfit: "gus", activity: "nets", facing: 0.45, busy: 0.6, radius: 2.5, outings: { pier: 3, inn: 3, beach: 2, bench: 1, market: 0.5 },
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
    outfit: "hazel", busy: 0.65, radius: 6, outings: { inn: 2, plaza: 1, bench: 1, market: 1.5, pond: 1 },
    lines: { dawn: "By the lake I can usually spot the first deer tracks before breakfast.", day: "Keep to the trail if you want to see the deer. They already know every inch of it.", dusk: "There's enough light for one last look back at the hills.", rain: "Rain makes the tracks sharper. It takes the sound out of your footsteps, too." },
    clues: [
      { speciesId: "legend_willow_warden", facts: ["water","time","gear"], place: "the lake trail", text: "The long leaves that swim upstream in the Forest River? In the second half of dusk, with a Quick Reel. Don't wave, it startles." },
      { speciesId: "forest_lake_mist_smelt", facts: ["weather"], place: "the lake trail", text: "Mist smelt show up only when fog settles on the lake. Pale as a breath on cold glass." },
      { speciesId: "game_white_stag", facts: ["ground", "time"], place: "the lake trail", text: "A white stag crosses the Far Bank Heath at dawn. I've found its tracks but never caught it standing still." },
      { speciesId: "game_silverhorn", facts: ["ground", "time"], place: "the lake trail", text: "Up on the Highland Slopes, in the middle of the day, a ram with silver horns keeps watch over the scree." },
    ],
  },
  maribel: {
    outfit: "maribel", activity: "hives", facing: -Math.PI / 2, busy: 0.65, radius: 2.5, outings: { market: 2, plaza: 2, bakery: 2, bench: 1, picnic: 1.5 },
    lines: { dawn: "I count the hives by sound before I open a lid.", day: "The clover's in flower. You can taste it in this week's honey.", dusk: "They're landing with their legs full. Another good day for the hives.", rain: "The bees stay inside in the rain. I patch the roofs while they wait." },
  },
  lark: {
    outfit: "lark", busy: 0.85, pause: [5, 18], outings: { bakery: 2, inn: 1.5, plaza: 1, market: 1.5 },
    lines: { dawn: "The bakery gets the first letter. I get the first bun.", day: "I can tell who's home by which gates the wind blows open.", dusk: "That was the last envelope. The sack is much lighter on the way home.", rain: "The letters are dry. Ask me about my socks some other day." },
  },
  silas: {
    outfit: "silas", activity: "carve", facing: -Math.PI / 2, busy: 0.7, radius: 2.5, outings: { inn: 3, plaza: 1, market: 1.5, bench: 1 },
    lines: { dawn: "I sharpen my tools before the lane fills up.", day: "The grain already knows which way the tail ought to curve.", dusk: "A few more curls of wood and this little trout can go home.", rain: "Wet cedar smells beautiful. I give it a day to dry before carving." },
  },
  kit: {
    outfit: "kid", activity: "hop", moving: "run", rest: 2, kid: true, lively: true, busy: 0.25, outings: { plaza: 2, pond: 2.5, well: 1.5, picnic: 1.5, market: 0.5 },
    lines: { day: "I can make the kite turn. I'm still working on making it come down." },
  },
  fern: {
    outfit: "kidAlt", activity: "hop", moving: "run", rest: 1.4, kid: true, lively: true, busy: 0.25, outings: { plaza: 2, pond: 1.5, well: 1.5, picnic: 2.5, market: 0.5 },
    lines: { day: "I nearly caught it with one hand that time!" },
  },
  iva: {
    outfit: "hiker", backtrack: true, rest: 3, fair: true,
    lines: { day: "The lake comes into view between the trees just up the trail." },
  },
  oren: {
    outfit: "hikerAlt", backtrack: true, rest: 3, fair: true,
    lines: { day: "I stop at each switchback. There's a different view every time." },
  },
  edda: {
    outfit: "angler", activity: "fish", facing: 0, radius: 3, pause: [25, 80],
    lines: { day: "You can have the rest of the bank. This little gap suits me fine." },
  },
  perry: {
    outfit: "anglerAlt", activity: "fish", facing: Math.PI / 2, radius: 3, pause: [25, 80],
    lines: { day: "It took me longer to walk up here than I plan to spend fishing." },
  },
  ash: {
    outfit: "forester", backtrack: true, rest: 3, fair: true,
    lines: { day: "I keep the fallen branches off the trail so the new growth can fill in around it." },
  },
  tess: {
    outfit: "cyclist", vehicle: "bike", speed: 4.2, fair: true,
    lines: { day: "I take the bends slowly. Someone's usually crossing by the flowerbeds." },
  },
};

/** Every villager clue line with its speaker: [{ villager, speciesId, facts, place, text }] (data for the collection board hints). */
export const VILLAGER_CLUES = Object.entries(VILLAGER_ROLES).flatMap(([villager, role]) => (role.clues ?? []).map(clue => ({ villager, ...clue })));

const VILLAGERS = MAP.npcs.filter(npc => Object.hasOwn(VILLAGER_ROLES, npc.id));
const talkDistance = 1.95;

/** Put a site villager (lifeSites.js) on the spot that fits how far its restoration project is: work, facing, bucket. */
export function applySite(actor, bucket) {
  actor.siteBucket = bucket;
  actor.keepOut = siteKeepOut(actor.id, bucket);
  const spot = siteWork(actor.id, bucket);
  if (!spot) return;
  actor.work = nearbyLand({ x: spot.x, z: spot.z });
  actor.workFacing = spot.facing;
}

/** A resident or visitor: static facts plus the current day plan (see lifePlan.js). */
function makeActor(npc, index, rng) {
  const role = VILLAGER_ROLES[npc.id];
  const work = nearbyLand(point(npc.work));
  const speed = role.speed ?? rng.range(1.16, 1.46);
  const stops = npc.route ? [work, ...npc.route.map(coords => nearbyLand(point(coords)))] : [];
  const home = npc.home ? frontStep(point(npc.home)) : null;
  const actor = {
    id: npc.id, name: npc.name, outfit: role.outfit, speed, role, work, home, homed: Boolean(home), stops, index,
    plan: null, nextPlan: null, clock: null, hold: 0, avoidance: 0, pose: { r: 0.52, vehicle: role.vehicle },
    laneSide: rng.range(0.4, 0.85), // this walker's own lane to the right of the road line (see makeLane)
  };
  applySite(actor, 0);
  return actor;
}

/** The cast of a save with no plans yet (the game builds them per day; tools/life-check.mjs calls this too). */
export const makeCast = seed => VILLAGERS.map((npc, i) => makeActor(npc, i, createRng(seed ^ Math.imul(i + 1, 0x85ebca6b))));

const habitats = [];
function habitat(id, kind, anchor, offsets = [[0, 0]], options = {}) {
  offsets.forEach(([dx, dz], index) => {
    habitats.push({ id: `${id}-${index + 1}`, kind, x: anchor.x + dx, z: anchor.z + dz, ...options });
  });
}

// Only tiny creatures are ambient (songbirds, frogs, dragonflies, jumping fish): every other wild animal is huntable
// game (js/game/hunt.js), so none roam here unshootable.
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
  frog: { scared: 2.8, stroll: 1.25, sprint: 2.4, radius: 4, idle: [3, 11] },
};

function makeAnimal(habitat, seed, index) {
  const rng = createRng(seed ^ Math.imul(index + 11, 0x9e3779b1));
  return { ...habitat, rng, phase: rng.range(0, TAU), delay: rng.range(1.5, 9),
    home: null, pose: { id: habitat.id, kind: habitat.kind }, target: null, timer: 0, behavior: "idle", cycle: -1 };
}

function activityIn(kind, bucket, weather) {
  if (kind === "frog" || kind === "dragonfly") return bucket === "day" && (kind === "frog" || weather !== "storm");
  if (kind === "songbirds") return bucket !== "night" && weather !== "storm";
  return bucket !== "night" || kind === "fishJump";
}

const groundHeight = actor => standHeight(actor.pose.x, actor.pose.z);

function animalHome(actor) {
  const original = { x: actor.x, z: actor.z };
  return actor.kind === "dragonfly" ? original : nearbyLand(original);
}

function wakeAnimal(actor) {
  actor.home ??= animalHome(actor);
  const { x, z } = actor.home;
  Object.assign(actor.pose, { x, z, y: 0, facing: actor.phase, behavior: "idle" });
  actor.pose.y = groundHeight(actor);
  actor.behavior = "idle";
  actor.timer = actor.delay;
  actor.target = null;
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
    if (!landLine(actor.pose, p)) continue;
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

function landAnimal(actor, dt, player, vehicle) {
  const rules = animalRules[actor.kind], pose = actor.pose;
  const scareDistance = rules.scared * (vehicle ? 1.55 : 1);
  const startled = within(pose, player, scareDistance);
  actor.timer -= dt;
  if (startled && !["flee", "return"].includes(actor.behavior)) {
    actor.target = chooseGround(actor, 6, vehicle ? 17 : 12, player);
    if (!actor.target) actor.target = chooseGround(actor, 1.7, 5.8, player);
    if (actor.target) actor.behavior = "flee";
  }
  if (actor.behavior === "flee") {
    pose.behavior = "flee";
    const arrived = approach(pose, actor.target, dt * rules.sprint);
    pose.y = groundHeight(actor);
    if (arrived) {
      actor.behavior = "rest";
      actor.timer = actor.rng.range(5, 12);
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
  const a = seconds * 1.25 + actor.phase;
  pose.x = actor.x + Math.sin(a) * 1.7;
  pose.z = actor.z + Math.cos(a) * 1.7;
  pose.facing = Math.atan2(Math.cos(a), -Math.sin(a));
  pose.behavior = "fly";
  const surface = waterAt(pose.x, pose.z)?.surfaceY ?? heightAt(pose.x, pose.z);
  pose.y = surface + 0.34 + Math.sin(a * 1.4) * 0.19;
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
  // The day's four weathers (the current slot may be overridden, e.g. by the debug weather) and the plan key built from them.
  let weathers = ["clear", "clear", "clear", "clear"], weatherKey = "", planDay = -1, planSlot = -1, planWeather = "", plansBuilt = false, queuedDay = -1;
  const tomorrowQueue = [];
  const crowd = []; // this frame's visible villagers while the separation pass runs

  function refreshWeather(seed, day, slot, weather) {
    if (day === planDay && slot === planSlot && weather === planWeather) return;
    planDay = day; planSlot = slot; planWeather = weather;
    weathers = dayWeathers(seed, day);
    weathers[slot] = weather;
    weatherKey = weathers.join();
  }

  function ensurePlan(actor, day, seed) {
    if (actor.plan?.day === day && actor.plan.key === weatherKey) return true;
    if (actor.nextPlan?.day === day && actor.nextPlan.key === weatherKey) { actor.plan = actor.nextPlan; actor.nextPlan = null; return true; }
    planActor(actor, day, seed, weathers, villagers);
    return true;
  }

  // While it is night, the next day's plans are built one villager per frame, so the new day starts without a hitch.
  function prebuildTomorrow(seed, day) {
    if (!tomorrowQueue.length) return;
    const actor = tomorrowQueue.pop();
    const keep = actor.plan;
    planActor(actor, day + 1, seed, dayWeathers(seed, day + 1), villagers);
    actor.nextPlan = actor.plan;
    actor.plan = keep;
  }

  function reset() {
    gameState = null;
    lastSeconds = null;
    previouslyLand = false;
    frame.villagers.length = frame.wildlife.length = frame.events.length = 0;
  }

  function update(dt, state, { weather = "clear", vehicle = false, talkId = null, extraFixed = null } = {}) {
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
      plansBuilt = false;
      tomorrowQueue.length = 0;
      queuedDay = -1;
    }
    if (land && !villagers.length) {
      villagers = makeCast(seed);
    }
    if (timeJump) for (const actor of animals) { actor.active = false; actor.cycle = -1; }
    frame.villagers.length = frame.wildlife.length = frame.events.length = 0;
    const bucket = timeBucket(state.timeMs);
    const now = state.day * daySeconds + seconds;
    frame.wind = gust(now, weather);
    const slot = Math.floor(seconds / (daySeconds / 4));
    if (land) {
      refreshWeather(seed, state.day, slot, weather);
      // The first plans are all built at once; after that a few per frame, and a villager without one waits a moment.
      let budget = plansBuilt ? 4 : Infinity;
      plansBuilt = true;
      for (const actor of villagers) {
        const site = siteBucketOf(state, actor.id);
        if (site !== actor.siteBucket) { applySite(actor, site); actor.plan = actor.nextPlan = null; actor.clock = null; } // a deck was built: replan from the new spot
        if (!(actor.plan?.day === state.day && actor.plan.key === weatherKey)) {
          if (budget-- <= 0) { actor.clock = null; continue; }
          ensurePlan(actor, state.day, seed);
        }
        const inRange = scheduledPose(actor, seconds, desired) && within(player, desired, RANGE + 4);
        if (!inRange) { actor.clock = null; actor.shown = null; continue; }
        if (timeJump || !previouslyLand || actor.clock === null) {
          actor.clock = seconds;
          actor.hold = actor.avoidance = 0;
          actor.rate = 1;
        }
        actor.hold = Math.max(0, actor.hold - dt);
        // Give the player space. Pauses borrow time from the next stationary period.
        if (seconds < actor.clock) actor.clock = seconds;
        const cycling = Boolean(actor.role.vehicle);
        const slowing = cycling && within(player, actor.pose, 5);
        // A rider near the player eases down to a crawl and back up (the rate follows, it never jumps), and a lagging clock
        // catches up only a little faster than real time, so nobody ever visibly speeds up.
        const wanted = slowing && seconds - actor.clock < 6 ? 0.35 : 1.12;
        actor.rate = (actor.rate ?? 1) + (wanted - (actor.rate ?? 1)) * Math.min(1, dt * 1.6);
        const next = Math.min(seconds, actor.clock + timeDelta * actor.rate);
        const visible = scheduledPose(actor, next, current);
        if (!visible) { actor.shown = null; continue; }
        // The player is solid: a walker whose way is blocked waits a moment, then steers around (never the other way round).
        const lateral = Math.cos(current.facing) * (player.x - current.x) - Math.sin(current.facing) * (player.z - current.z);
        const along = Math.sin(current.facing) * (player.x - current.x) + Math.cos(current.facing) * (player.z - current.z);
        const inPath = land && current.moving && (cycling ? along > -1 && along < 4 && Math.abs(lateral) < 1.6 : along > -0.3 && along < 2 && Math.abs(lateral) < 1.15);
        actor.wait = inPath ? (actor.wait ?? 0) + dt : Math.max(0, (actor.wait ?? 0) - dt * 2);
        const talking = actor.id === talkId;
        if (talking) actor.hold = Math.max(actor.hold, 0.25); // the conversation partner stops while the dialog is open
        const waiting = !cycling && inPath && actor.wait < 0.9;
        const idle = current.moving && (waiting || actor.hold > 0);
        const speed = timeDelta && !idle ? (current.pace ?? actor.speed) * (next - actor.clock) / timeDelta : 0;
        if (!idle || (!talking && seconds - actor.clock > 7)) actor.clock = next;
        if (idle) scheduledPose(actor, actor.clock, current);
        // Steer: just far enough to clear the player's circle plus a hand's width, to the side the player is not on.
        const clearance = cycling ? 1.3 : 1.15;
        const steer = inPath && (cycling || actor.wait >= 0.9) && Math.abs(lateral) < clearance ? (lateral <= 0 ? 1 : -1) * (clearance - Math.abs(lateral)) : 0;
        actor.avoidance += (steer - actor.avoidance) * Math.min(1, dt * 4);
        let x = current.x + Math.cos(current.facing) * actor.avoidance, z = current.z - Math.sin(current.facing) * actor.avoidance;
        if (Math.abs(actor.avoidance) > 0.05 && !isLandWalkable(x, z)) { x = current.x; z = current.z; } // no room that side: it simply waits
        const pose = actor.pose;
        pose.id = actor.id; pose.name = actor.name; pose.outfit = actor.outfit;
        const standing = !current.moving || idle;
        const toPlayer = Math.atan2(player.x - current.x, player.z - current.z);
        const drawn = follow(actor, {
          x, z, facing: talking && standing ? toPlayer : current.facing,
          moving: current.moving && !idle, activity: idle ? "idle" : current.activity, speed: current.moving ? speed : 0,
        }, dt, cycling);
        if (talking && standing && drawn.activity === "idle") drawn.activity = "talk";
        pose.x = drawn.x;
        pose.z = drawn.z;
        pose.facing = drawn.facing;
        pose.moving = drawn.moving;
        pose.activity = drawn.activity;
        pose.speed = drawn.speed;
        actor.sep ??= { x: 0, z: 0 };
        crowd.push({ actor, x: pose.x, z: pose.z, facing: pose.facing, rider: cycling, sep: actor.sep });
      }
      // Nobody walks through anybody: a soft, continuous nudge of the drawn poses (keepers and the player are immovable).
      const fixed = [];
      if (land) {
        for (const npc of NPCS) if (within(player, npc, 12)) fixed.push({ x: npc.x, z: npc.z, r: NPC_RADIUS });
        if (!deckAt(player.x, player.z)) fixed.push({ x: player.x, z: player.z, r: PLAYER_RADIUS });
        if (extraFixed) fixed.push(...extraFixed);
      }
      separate(crowd, fixed, dt);
      for (const { actor, x, z, sep } of crowd) {
        const pose = actor.pose;
        pose.x = x + sep.x;
        pose.z = z + sep.z;
        // Hard guarantee: a body is never inside the player (the player cannot enter it either).
        if (!deckAt(player.x, player.z)) {
          const shift = shiftOutOfCircle(shapeOf(pose), player.x, player.z, PLAYER_RADIUS);
          if ((shift.x || shift.z) && isLandWalkable(pose.x + shift.x, pose.z + shift.z)) { pose.x += shift.x; pose.z += shift.z; }
        }
        pose.y = standHeight(pose.x, pose.z) + 0.02;
        if (within(player, pose)) frame.villagers.push(pose);
      }
      crowd.length = 0;
    }

    if (land && bucket === "night") {
      if (queuedDay !== state.day) { queuedDay = state.day; tomorrowQueue.push(...villagers); }
      prebuildTomorrow(seed, state.day);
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
        if (animalRules[actor.kind]) visible = landAnimal(actor, dt, player, vehicle);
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

  /** A conversation: { line, clue } (clue may be null). Small talk varies and the clues come one visit day at a time (talk.js). */
  function talk(id, state, weather) {
    const actor = villagers.find(a => a.id === id);
    if (!actor) return { line: "", clue: null };
    actor.hold = 4;
    const { line, clue } = talkTurn(state, id, weather, { roleLines: actor.role.lines, kid: !!actor.role.kid, clues: actor.role.clues });
    return { line, clue };
  }

  /**
   * Would a body of radius `r` at (x, z), stepping from (fromX, fromZ), run into a person? Villagers are solid circles, riders
   * short capsules (npcCollide.js); `extra` adds more shapes (Wren). A step that does not go deeper is allowed. Decks are
   * exempt so nobody can be walled in on a narrow pier.
   */
  function blocked(x, z, fromX, fromZ, r = PLAYER_RADIUS, extra = null) {
    if (deckAt(x, z)) return false;
    const shapes = frame.villagers.map(shapeOf);
    if (extra) shapes.push(...extra);
    return blockedByShapes(shapes, x, z, r, fromX, fromZ);
  }

  return { update, interaction, talk, blocked, reset };
}
