// Save robustness check: deserialize() must never throw, must drop invalid data and must be stable. It gets broken,
// old and randomly mutated saves (built from a rich, late-game save) and checks every result:
//   - no exception;
//   - every number in the loaded state is finite;
//   - loading is a fixed point: saving the loaded state and loading it again gives the same save;
//   - a few game rules hold (coins and XP >= 0, unique item uids, the permit chain, the cooler only with a truck,
//     sizes and weights inside their species' range, the trophy shelf size).
// Usage: node tools/save-check.mjs [mutated saves, default 4000]
import * as C from "../js/game/content.js";
import { createState, serialize, deserialize, SAVE_VERSION, TROPHY_SLOTS } from "../js/game/state.js";
import { createRng } from "../js/game/rng.js";
import { LETTERS, SECRETS } from "../js/game/letters.js";
import { addGame, makeGameItem } from "../js/game/hunt.js";
import { priceOf, sellOne } from "../js/game/economy.js";
import { stageOf as projectStage } from "../js/game/projects.js";
import { goalOf, MAX_PINS } from "../js/game/projectPins.js";
import { isWalkable } from "../js/game/world.js";
import { sanitizeLook, defaultLook, LOOK_ROWS, LOOK_KEYS, randomLook, fitLook, optionsFor } from "../js/game/look.js";
import { pointsFree, pointsTotal, pointsAtLevel, levelOf } from "../js/game/skills.js";
import { WARDROBE_KEYS, isUnlocked } from "../js/game/wardrobe.js";
import { LOCKED_OPTIONS } from "../js/game/look.js";

const CELLAR_BONUS_MAX = C.SKILLS_BY_ID.cellar_keeper.max * C.SKILLS_BY_ID.cellar_keeper.per;

const RUNS = Number(process.argv[2]) || 4000;
let failures = 0;
const fail = (what, detail) => { failures++; if (failures <= 25) console.log(`FAIL  ${what}${detail ? `: ${detail}` : ""}`); };

// --- A rich save: every system in use ------------------------------------------------------------------
function richSave() {
  const s = createState(1234);
  s.coins = 54321; s.xp = 250000; s.day = 41; s.ordersSeenDay = 40; s.timeMs = 1000;
  s.permits = C.PERMITS.map(p => p.id);
  s.boatOwned = s.trawlerSurveyed = s.trawlerOwned = s.harpoonOwned = true;
  s.boat = { x: -40, z: 170, heading: 1.2 }; s.seaFinds = ["bottle_west", "crate_bay"]; s.riding = "boat"; s.player = { x: -40, z: 170, facing: 0.5, area: "land" }; // sailing in the real sea
  for (const id of Object.keys(C.VEHICLES)) s.vehicles[id] = true;
  for (const slot of C.GEAR_SLOTS) s.gear[slot] = C.GEAR[slot].length - 1;
  s.bag = C.BAGS.length - 1;
  s.discovered = C.FISH.slice(0, 40).map(f => f.id);
  let uid = 1;
  const fish = (f, i) => ({ uid: uid++, speciesId: f.id, rarity: C.RARITIES[i % 3], sizeCm: f.sizeCm[0] + 1, value: 100 + i, ...(i % 4 ? {} : { streakBonus: 0.05 }) });
  const animal = sp => ({ uid: uid++, ...makeGameItem({ range: (_, hi) => hi, next: () => 0.99 }, sp.id, "clean") });
  s.inventory = [...C.FISH.slice(0, 6).map(fish), ...C.GAME_SPECIES.slice(0, 4).map(animal), animal(C.GAME_BY_ID.otter)];
  s.cooler = [...C.FISH.slice(10, 16).map(fish), animal(C.GAME_SPECIES[5])];
  s.trophies = [fish(C.FISH[20], 2), null, fish(C.FISH[21], 1)];
  s.cellar = { tier: 2, items: [...C.FISH.slice(30, 38).map(fish), animal(C.GAME_BY_ID.otter)] }; // home cold storage
  s.dropped = [animal(C.GAME_BY_ID.black_bear), fish(C.FISH[22], 0)].map((item, i) => ({ id: `drop${item.uid}`, x: 10 + i, z: -20, item })); // items a bear knocked out of the bag
  s.bundles = [{ id: "b1", x: 12.5, z: -30, speciesId: C.GAME_SPECIES[0].id, quality: "clean", left: 120.5 }, { id: "b2", x: -4, z: 8, speciesId: C.GAME_BY_ID.otter.id, quality: "good", left: 3 }]; // downed animals waiting on the ground
  for (const f of C.FISH.slice(0, 30)) s.records[f.id] = { rarity: "rare", sizeCm: f.sizeCm[1], value: 300, uid: null, sold: true, soldFor: 280, released: false };
  s.weapons = Object.keys(C.WEAPONS); s.tool = "rifle";
  for (const sp of C.GAME_SPECIES) {
    const record = s.inventory.find(item => item.kind === "game" && item.speciesId === sp.id);
    s.huntLog[sp.id] = { count: 3, bestKg: sp.weightKg[1], clean: 2,
      rarities: record ? { [record.rarity]: 1 } : {}, ...(record ? { record: { ...record } } : {}) };
  }
  s.legendSeen = Object.fromEntries(C.GAME_LEGENDS.map(sp => [sp.id, 40]));
  s.milestonesClaimed = C.MILESTONES.filter(m => m.need.game).map(m => m.id); // reached: every species is in the hunt log
  s.letters = LETTERS.slice(0, 10).map(l => l.id);
  s.placesSeen = ["lighthouse", "ternIsle"]; // the project places whose welcome message was shown
  s.secretsFound = [...SECRETS.slice(0, 3), ...SECRETS.filter(x => x.area === "mine" || x.project || x.id === "secret_tern_nest")].map(x => x.id); // plus both Old Mine treasures (the journal also hands out its letter)
  s.clues = { [C.GAME_LEGENDS[0].id]: ["ground", "time"] };
  s.leads = [{ n: 1, day: 2, speciesId: C.GAME_LEGENDS[0].id, keys: ["ground", "time"], src: "Hazel", kind: "person" }, { n: 2, day: 3, secretId: "secret_sunken_boat", letterId: "robin_rowboat_chart", src: "The Boat That Stayed", kind: "letter" }]; s.leadsSeen = 1;
  s.villagerTalk = { oldAbe: { days: [1, 2], count: 2, given: ["legend_old_whiskers:time+gear"], lastHint: 2, lastLine: 3 }, beachKiosk: { days: [2], count: 1, given: [], lastHint: -1, lastLine: 0 } };
  s.hero = "guy";
  s.look = { hero: "guy", skin: "brown", face: "beard", hair: "shag", hairColor: "teal", top: "jacket", topColor: "plum", bottom: "cargo", bottomColor: "pine", shoes: "deckBoots", shoeColor: "red", hat: "flatcap", hatColor: "sun", layer: "anglerVest", neck: "compass", wrist: "goldBangle", back: "none" };
  s.wardrobe = { unlocked: ["layer:anglerVest", "neck:compass", "wrist:goldBangle", "hat:minerHat", "hat:captainCap"], seen: ["neck:compass"] };
  s.nextFishUid = uid;
  s.projects = { forestPier: { paid: 6000, handed: Array(5).fill("forestLake"), stage: 3, done: true }, oldMine: { paid: 2000, handed: ["highland", "big"], stage: 1, done: false }, islandBridge: { paid: 400000, handed: ["legend"], stage: 3, done: true }, lighthouse: { paid: 80000, handed: ["sea", "sea", "sea", "offshore"], stage: 4, done: true } };
  s.projectPins = ["oldMine:coins", "oldMine:highland"]; // oldMine is open and unfinished here
  s.streak = 4; s.waypoint = { x: 10, z: -20 };
  return serialize(s, null);
}

// --- Checks on a loaded state ---------------------------------------------------------------------------
function finiteEverywhere(v, path = "state", seen = new Set()) {
  if (typeof v === "number") return Number.isFinite(v) ? null : `${path} = ${v}`;
  if (!v || typeof v !== "object" || seen.has(v)) return null;
  seen.add(v);
  for (const [k, x] of Object.entries(v)) { const bad = finiteEverywhere(x, `${path}.${k}`, seen); if (bad) return bad; }
  return null;
}

function rules(s) {
  const out = [];
  if (!Number.isInteger(s.coins) || s.coins < 0) out.push(`coins ${s.coins}`);
  if (!Number.isInteger(s.xp) || s.xp < 0) out.push(`xp ${s.xp}`);
  if (s.bundles.length > 12 || s.bundles.some(b => !C.GAME_BY_ID[b.speciesId] || !C.GAME_QUALITY[b.quality] || !Number.isFinite(b.x) || !Number.isFinite(b.z) || !(b.left > 0) || b.left > 180)) out.push("bad bundles");
  const uids = [...s.inventory, ...s.cooler, ...s.cellar.items, ...s.trophies.filter(Boolean), ...s.dropped.map(d => d.item)].map(f => f.uid);
  if (new Set(uids).size !== uids.length) out.push("duplicate item uids");
  if (uids.some(u => u >= s.nextFishUid)) out.push("nextFishUid not above every item uid");
  s.permits.forEach((id, i) => { const p = C.PERMITS.find(x => x.id === id); if (!p || (p.requires && !s.permits.slice(0, i).includes(p.requires))) out.push(`permit chain broken at ${id}`); });
  if (s.cooler.length && !s.vehicles.truck) out.push("cooler without a truck");
  if (![0, 1, 2].includes(s.cellar.tier) || s.cellar.items.length > C.CELLAR[s.cellar.tier].slots) out.push(`bad cellar tier ${s.cellar.tier} with ${s.cellar.items.length} items`);
  for (const [id, e] of Object.entries(s.projects)) {
    const pr = C.PROJECT_BY_ID[id];
    if (!pr || pr.later || !(e.paid >= 0 && e.paid <= pr.coins) || e.handed.some(h => !pr.reqs.some(r => r.id === h)) || pr.reqs.some(r => e.handed.filter(h => h === r.id).length > r.count)) out.push(`bad project ${id}`);
    else if (e.done && (e.paid < pr.coins || pr.reqs.some(r => e.handed.filter(h => h === r.id).length < r.count))) out.push(`project ${id} done but unpaid`);
    else if (e.stage !== projectStage(s, id)) out.push(`project ${id} stage ${e.stage}`);
  }
  if (!Array.isArray(s.projectPins) || s.projectPins.length > MAX_PINS || new Set(s.projectPins).size !== s.projectPins.length || s.projectPins.some(k => !goalOf(s, k))) out.push(`bad project pins ${JSON.stringify(s.projectPins)}`);
  if (s.trophies.length !== TROPHY_SLOTS) out.push(`trophy slots ${s.trophies.length}`);
  for (const f of [...s.inventory, ...s.cooler, ...s.cellar.items, ...s.trophies.filter(Boolean), ...s.dropped.map(d => d.item)]) {
    if (f.kind === "game") {
      const [lo, hi] = C.GAME_BY_ID[f.speciesId].weightKg;
      if (!(f.weightKg >= lo && f.weightKg <= hi)) out.push(`${f.speciesId} weight ${f.weightKg}`);
    } else {
      const [lo, hi] = C.FISH_BY_ID[f.speciesId].sizeCm;
      if (!(f.sizeCm > 0 && f.sizeCm <= hi * 3 && f.sizeCm >= lo / 3)) out.push(`${f.speciesId} size ${f.sizeCm}`);
    }
    if (!(f.value >= 1)) out.push(`${f.speciesId} value ${f.value}`);
  }
  for (const [id, r] of Object.entries(s.records)) {
    const [lo, hi] = C.FISH_BY_ID[id].sizeCm;
    if (!(r.sizeCm > 0 && r.sizeCm <= hi * 3 && r.sizeCm >= lo / 3)) out.push(`record ${id} size ${r.sizeCm}`);
  }
  if (!["rod", ...s.weapons].includes(s.tool)) out.push(`tool ${s.tool}`);
  if (!["girl", "guy"].includes(s.hero)) out.push(`hero ${s.hero}`);
  if (!s.wardrobe || s.wardrobe.unlocked.some(k => !WARDROBE_KEYS.includes(k)) || new Set(s.wardrobe.unlocked).size !== s.wardrobe.unlocked.length || s.wardrobe.seen.some(k => !s.wardrobe.unlocked.includes(k))) out.push(`bad wardrobe ${JSON.stringify(s.wardrobe)}`);
  for (const { key, row, option } of LOCKED_OPTIONS) if (s.look[row] === option.id && !s.wardrobe?.unlocked.includes(key)) out.push(`wearing the locked ${key}`);
  if (s.look.hero !== s.hero || LOOK_ROWS.some(r => !optionsFor(r.list, s.hero).some(o => o.id === s.look[r.key])) || Object.keys(s.look).length !== LOOK_KEYS.length) out.push(`look ${JSON.stringify(s.look)}`);
  return out;
}

const strip = save => { const { savedAt, ...rest } = save; return JSON.stringify(rest); };

function check(label, data) {
  let s;
  try { s = deserialize(data); } catch (err) { fail(`${label}: deserialize threw`, err.message); return; }
  const bad = finiteEverywhere(s);
  if (bad) fail(`${label}: not finite`, bad);
  const broken = rules(s);
  if (broken.length) fail(`${label}: rules`, broken.slice(0, 3).join(", "));
  try {
    const once = serialize(s, null), twice = serialize(deserialize(JSON.parse(JSON.stringify(once))), null);
    if (strip(once) !== strip(twice)) {
      const a = JSON.parse(strip(once)), b = JSON.parse(strip(twice));
      const key = Object.keys(a).find(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      fail(`${label}: not stable on reload`, `${key}: ${JSON.stringify(a[key])?.slice(0, 80)} -> ${JSON.stringify(b[key])?.slice(0, 80)}`);
    }
  } catch (err) { fail(`${label}: save/reload threw`, err.message); }
}

// --- 1. Garbage and old saves ---------------------------------------------------------------------------
const garbage = [undefined, null, 0, 1, "", "save", [], [1, 2], true, {}, { version: SAVE_VERSION }, { version: 11, coins: 999 },
  { version: "12" }, { version: SAVE_VERSION, coins: "lots" }, { version: Infinity }, { version: NaN }, JSON.parse('{"version":12,"__proto__":{"coins":5}}')];
garbage.forEach((g, i) => check(`garbage #${i}`, g));
const old = deserialize({ version: 11, coins: 999 });
if (old.coins === 999) fail("a v11 save was loaded", "old saves need a New Game");

// --- 2. The rich save loads unchanged -------------------------------------------------------------------
const rich = richSave();
check("rich save", rich);
{
  const s = deserialize(JSON.parse(JSON.stringify(rich)));
  // Letters may gain the ones the found secrets hand out; everything else must come back as it was.
  for (const id of rich.letters) if (!s.letters.includes(id)) fail("rich save lost a letter", id);
  const keep = ["placesSeen", "coins", "xp", "permits", "weapons", "tool", "huntLog", "legendSeen", "secretsFound", "milestonesClaimed", "discovered", "leads", "leadsSeen"];
  for (const k of keep) if (JSON.stringify(s[k]) !== JSON.stringify(rich[k])) fail(`rich save lost ${k}`, `${JSON.stringify(rich[k])?.slice(0, 60)} -> ${JSON.stringify(s[k])?.slice(0, 60)}`);
  if (s.inventory.length !== rich.inventory.length) fail("rich save lost bag items", `${rich.inventory.length} -> ${s.inventory.length}`);
  if (s.cooler.length !== rich.cooler.length) fail("rich save lost cooler items", `${rich.cooler.length} -> ${s.cooler.length}`);
  if (s.cellar.tier !== rich.cellar.tier || s.cellar.items.length !== rich.cellar.items.length) fail("rich save lost the cellar", `${rich.cellar.items.length} -> ${s.cellar.items.length}`);
  if (JSON.stringify(s.bundles.map(b => [b.x, b.z, b.speciesId, b.quality, b.left])) !== JSON.stringify(rich.bundles.map(b => [b.x, b.z, b.speciesId, b.quality, b.left]))) fail("rich save lost the downed animals on the ground");
  if (JSON.stringify(s.dropped.map(d => [d.x, d.z, d.item])) !== JSON.stringify(rich.dropped.map(d => [d.x, d.z, d.item]))) fail("rich save lost the items a bear knocked out of the bag");
}

// Seen project places: unknown ids and junk drop, a missing field is empty.
{
  const base = JSON.parse(JSON.stringify(rich));
  if (JSON.stringify(deserialize({ ...base, placesSeen: ["ternIsle", "x", 5, "ternIsle"] }).placesSeen) !== '["ternIsle"]') fail("placesSeen not cleaned");
  if (deserialize({ ...base, placesSeen: undefined }).placesSeen.length || deserialize({ ...base, placesSeen: "x" }).placesSeen.length) fail("placesSeen default not empty");
}

// Pinned project goals: invalid, duplicate, met, locked and surplus pins drop; valid ones survive a round trip.
{
  const base = JSON.parse(JSON.stringify(rich));
  const pins = ["oldMine:coins", "oldMine:highland", "oldMine:big", "oldMine:coins", "forestPier:forestLake", "lighthouse:sea", "nope:coins", 42, null, "oldMine:zzz"];
  const kept = deserialize({ ...base, projectPins: pins }).projectPins;
  if (JSON.stringify(kept) !== JSON.stringify(["oldMine:coins", "oldMine:highland"])) fail(`pins kept ${JSON.stringify(kept)}`);
  if (deserialize({ ...base, projectPins: "x" }).projectPins.length || deserialize({ ...base, projectPins: undefined }).projectPins.length) fail("pins default not empty");
  const four = deserialize({ ...base, projects: {}, permits: base.permits, projectPins: ["forestPier:coins", "forestPier:forestLake", "oldMine:coins", "oldMine:big"] }).projectPins;
  if (four.length > MAX_PINS) fail("pin cap broken");
}
// The Old Mine: a player inside is restored only when the mine is open (projects.oldMine.done), else put back at its door; mine bundles survive.
// (The open case carries the permit chain and level the project needs, or project validation rightly closes the mine.)
{
  const inside = { version: 13, player: { x: 6000, z: 10, facing: 1, area: "mine" }, bundles: [{ id: "m1", x: 5990, z: 4, speciesId: "cave_bat", quality: "clean", left: 60 }] };
  const open = deserialize({ ...inside, permits: ["forestLake", "river", "forestRiver", "mountainLake"], xp: 30000, projects: { oldMine: { paid: 9000, handed: ["highland", "highland", "big"], done: true } } });
  if (open.player.area !== "mine" || open.player.x !== 6000) fail("a player in an open mine must stay in the mine", JSON.stringify(open.player));
  if (open.bundles.length !== 1) fail("a bundle in the mine must be kept");
  const inFalls = { x: 6052, z: -21.3, facing: 0, area: "mine" }; // the Seep Chamber behind the falls
  const gate = { permits: ["forestLake", "river", "forestRiver", "mountainLake"], xp: 30000 }, mineDone = { oldMine: { paid: 9000, handed: ["highland", "highland", "big"], done: true } };
  const seep = deserialize({ ...inside, ...gate, player: inFalls, projects: mineDone });
  if (seep.player.area !== "mine" || seep.player.x !== 6052 || seep.player.z !== -21.3) fail("a player saved in the Seep Chamber must stay there when the mine is open", JSON.stringify(seep.player));
  const seepShut = deserialize({ ...inside, player: inFalls });
  if (seepShut.player.area !== "land" || !isWalkable(seepShut.player.x, seepShut.player.z, "land")) fail("a player saved in the Seep Chamber of a closed mine must be put back at the door", JSON.stringify(seepShut.player));
  const shut = deserialize(inside);
  if (shut.player.area !== "land" || !isWalkable(shut.player.x, shut.player.z, "land")) fail("a player in a closed mine must be put back on land at the door", JSON.stringify(shut.player));
  const bad = deserialize({ ...inside, player: { x: 1e9, z: -1e9, area: "mine" }, projects: { oldMine: { done: true } } });
  if (bad.player.area !== "land") fail("a bad spot in the mine must fall back to land", JSON.stringify(bad.player));
}

// Downed animals: old saves have none, bad entries (unknown species, bad numbers, no time left) are dropped, time is capped.
{
  if (deserialize({ version: 12 }).bundles.length !== 0) fail("a save without bundles must load with none");
  const good = { x: 1, z: 2, speciesId: C.GAME_SPECIES[0].id, quality: "clean" };
  const loaded = deserialize({ version: 12, bundles: [{ ...good, left: 50 }, { ...good, left: 9999 }, { ...good, left: 0 }, { ...good, left: -5 }, { ...good, left: "x" }, { ...good, speciesId: "nope", left: 5 }, { ...good, quality: "bad", left: 5 }, { ...good, x: null, left: 5 }, null, 4, ...Array(30).fill({ ...good, left: 10 })] }).bundles;
  if (loaded.length !== 4 || loaded[0].left !== 50 || loaded[1].left !== 180) fail("bundle sanitizing", JSON.stringify(loaded.slice(0, 3)));
  for (const bad of ["x", 5, {}, null]) if (deserialize({ version: 12, bundles: bad }).bundles.length !== 0) fail("broken bundles list must mean none");
}
// The cellar: a missing or broken one means no cellar; an unknown tier is clamped; items are validated and capped by the tier.
{
  if (deserialize({ version: 13 }).cellar.tier !== 0) fail("a save without a cellar must load without one");
  for (const bad of ["x", 5, [], null, { tier: "x" }, { tier: -3 }, { tier: 1.5 }, { items: "x" }]) {
    const c = deserialize({ version: 13, cellar: bad }).cellar;
    if (c.tier !== 0 || c.items.length) fail("broken cellar must mean none", JSON.stringify(bad));
  }
  const item = (uid, extra = {}) => ({ uid, speciesId: C.FISH[0].id, rarity: "common", sizeCm: C.FISH[0].sizeCm[0], value: 10, ...extra });
  const c = deserialize({ version: 13, cellar: { tier: 9, items: [item(1), item(1), { ...item(2), speciesId: "nope" }, null, 7, item(3), ...Array.from({ length: 60 }, (_, i) => item(10 + i))] } }).cellar;
  if (c.tier !== 2 || c.items.length !== C.CELLAR[2].slots + CELLAR_BONUS_MAX || c.items[0].uid !== 1 || c.items[1].uid !== 3) fail("cellar sanitizing", `${c.tier}/${c.items.length}`);
  if (deserialize({ version: 13, cellar: { tier: 0, items: [item(1)] } }).cellar.items.length) fail("a tier 0 cellar holds nothing");
  if (deserialize({ version: 13, cellar: { tier: 1, items: Array.from({ length: 60 }, (_, i) => item(i + 1)) } }).cellar.items.length !== C.CELLAR[1].slots + CELLAR_BONUS_MAX) fail("tier 1 capacity");
}
// Skills: removed or unknown skill ids are dropped (their points are free again, because points derive from XP), ranks are
// clamped, a capstone without its 10 branch points resets the tree, and the new tree is valid for a late save.
{
  const xp = 250000; // level 30+
  const a = deserialize({ version: 13, xp, skills: { steady_hands: 3, iron_grip: 3, removed_skill: 5, quick_reflexes: 9 } });
  if (a.skills.removed_skill || a.skills.quick_reflexes !== 2) fail("skills: unknown ids are dropped and ranks clamped", JSON.stringify(a.skills));
  if (pointsFree(a) !== pointsTotal(xp) - 8) fail("skills: points of dropped skills must be refunded", `${pointsFree(a)}`);
  const fat = {}; for (const sk of C.SKILLS) if (sk.branch === "angler") fat[sk.id] = sk.max;
  const b = deserialize({ version: 13, xp, skills: fat });
  if (!b.skills.hot_streak) fail("skills: a full angler branch loads", JSON.stringify(b.skills));
  const c = deserialize({ version: 13, xp, skills: { hot_streak: 2 } });
  if (Object.keys(c.skills).length) fail("skills: a capstone without branch points resets the tree", JSON.stringify(c.skills));
  const d = deserialize({ version: 13, xp: 800, skills: fat });
  if (Object.keys(d.skills).length) fail("skills: more ranks than points resets the tree", JSON.stringify(d.skills));
  if (pointsAtLevel(4) !== 3 || pointsAtLevel(5) !== 5 || pointsAtLevel(20) !== 23 || pointsAtLevel(C.LEVEL_CAP) !== 54) fail("skills: points per level", `${pointsAtLevel(20)}, ${pointsAtLevel(C.LEVEL_CAP)}`);
  if (levelOf(10 ** 9) !== C.LEVEL_CAP) fail("skills: level cap");
  for (const sk of C.SKILLS) {
    const below = C.SKILLS.filter(o => o.branch === sk.branch && o.tier < sk.tier).reduce((n, o) => n + o.max, 0);
    if (below < C.TIER_POINTS[sk.tier]) fail("skills: tier unreachable", sk.id);
  }
}
// The look: a rich one survives a round trip, a missing one is the default of the hero, unknown ids fall back, junk never throws.
{
  const back = deserialize(JSON.parse(JSON.stringify(rich)));
  if (JSON.stringify(back.look) !== JSON.stringify(rich.look)) fail("rich save lost its look", JSON.stringify(back.look));
  const guy = deserialize({ version: 13, hero: "guy" }), girl = deserialize({ version: 13 });
  if (JSON.stringify(guy.look) !== JSON.stringify(defaultLook("guy")) || guy.hero !== "guy") fail("an old guy save must get the guy default look", JSON.stringify(guy.look));
  if (JSON.stringify(girl.look) !== JSON.stringify(defaultLook("girl")) || girl.hero !== "girl") fail("an old save must get the girl default look");
  const odd = deserialize({ version: 13, hero: "guy", look: { hero: "girl", hair: "nope", hairColor: 5, skin: null, top: "smock", topColor: "tomato", bottom: {}, bottomColor: "pine", shoes: "red", extra: 1 } }).look;
  if (odd.hero !== "girl" || odd.hair !== defaultLook("girl").hair || odd.top !== "blouse" || odd.topColor !== "tomato" || odd.bottom !== defaultLook("girl").bottom || odd.shoes !== "boots" || odd.shoeColor !== "red" || "extra" in odd) fail("unknown look ids must fall back", JSON.stringify(odd));
  // Legacy shape and shoe IDs map to the closest new items while every dye stays intact.
  const older = deserialize({ version: 13, hero: "girl", look: { hero: "girl", hair: "bob", hairColor: "pink", skin: "tan", top: "smock", topColor: "plum", bottom: "overalls", bottomColor: "pine", shoes: "red" } }).look;
  if (older.hair !== "bob" || older.top !== "overalls" || older.bottom !== "culottes" || older.shoes !== "boots" || older.shoeColor !== "red" || older.hairColor !== "pink" || older.topColor !== "plum" || older.bottomColor !== "pine" || older.hat !== "none") fail("an older look must keep its fields and get no hat", JSON.stringify(older));
  const junkNew = deserialize({ version: 13, hero: "guy", look: { hero: "guy", face: "wings", hat: 7, hatColor: {} } }).look;
  if (junkNew.face !== "smile" || junkNew.hat !== "none" || junkNew.hatColor !== defaultLook("guy").hatColor) fail("unknown face and hat ids must fall back", JSON.stringify(junkNew));
  const oldGuy = deserialize({ version: 13, look: { hero: "guy", hair: "surfer", top: "flannel", bottom: "overalls", shoes: "navy", hat: "cap" } }).look;
  if (oldGuy.hair !== "shag" || oldGuy.top !== "overalls" || oldGuy.bottom !== "trousers" || oldGuy.shoeColor !== "navy" || oldGuy.hat !== "flatcap") fail("legacy guy wardrobe did not migrate", JSON.stringify(oldGuy));
  // Migration is idempotent (no version bump: new ids pass through), and every old catalogue id lands on a valid option of the saved body.
  for (const hero of ["girl", "guy"]) {
    for (let i = 0; i < 200; i++) {
      const r = randomLook(Math.random, hero);
      const once = deserialize({ version: 13, hero, look: r }).look;
      if (JSON.stringify(once) !== JSON.stringify(r)) fail("a current look must load unchanged", JSON.stringify(r) + " -> " + JSON.stringify(once));
    }
    const OLD = { hair: ["crop", "short", "side", "tousled", "curly", "surfer", "pixie", "bob", "long", "braid", "pigtails", "ponytail", "bun"], face: ["none", "freckles", "rosy", "glasses", "stubble", "moustache", "beard"],
      top: ["tee", "crop", "blouse", "cardigan", "dress", "henley", "flannel", "jacket", "vest", "sweater", "hoodie", "smock"], bottom: ["trousers", "cargo", "shorts", "skirt", "longskirt", "overalls"],
      shoes: ["leather", "black", "white", "red", "navy"], hat: ["straw", "cap", "beanie", "bucket", "souwester"] };
    for (const [key, ids] of Object.entries(OLD)) for (const id of ids) {
      const l = deserialize({ version: 13, hero, look: { hero, [key]: id } }).look;
      if (l.hero !== hero) fail("old look changed the body", `${hero} ${key} ${id}`);
      for (const { key: k, list } of LOOK_ROWS) if (!optionsFor(list, hero).some(o => o.id === l[k])) fail("old look id left an invalid option", `${hero} ${key}=${id} -> ${k}=${l[k]}`);
    }
  }
  // A body-specific option must name what it becomes on the other body; unisex options keep their id.
  for (const { key, list } of LOOK_ROWS.filter(({ key, list }) => key !== "hero" && !list[0].color)) {
    for (const o of list.filter(o => o.bodies)) {
      const other = o.bodies[0] === "girl" ? "guy" : "girl";
      if (!optionsFor(list, other).some(x => x.id === o.swap?.[other])) fail("a body-specific option has no valid swap", `${key} ${o.id}`);
    }
    if (optionsFor(list, "girl").length < 2 || optionsFor(list, "guy").length < 2) fail("too few options for a body", key);
  }
  // Body switching and the creator's helpers: every fitted look is valid for its body, random looks fit their body.
  for (const hero of ["girl", "guy"]) {
    const other = hero === "girl" ? "guy" : "girl";
    for (let i = 0; i < 200; i++) {
      const r = randomLook(Math.random, other), fitted = fitLook(r, hero);
      for (const { key, list } of LOOK_ROWS) {
        if (key === "hero") continue;
        if (!optionsFor(list, other).some(o => o.id === r[key])) fail("randomLook gave an option its body lacks", `${other} ${key} ${r[key]}`);
        if (!optionsFor(list, hero).some(o => o.id === fitted[key])) fail("fitLook left an option the body lacks", `${hero} ${key} ${fitted[key]}`);
      }
      if (fitted.hero !== hero || LOOK_ROWS.some(({ key, list }) => list[0].color && fitted[key] !== r[key])) fail("fitLook must keep colours", JSON.stringify(fitted));
    }
  }
  for (const bad of ["x", 5, [], null, true, { hero: 3 }]) {
    const look = sanitizeLook(bad); if (look.hero !== "girl" || Object.keys(look).length !== LOOK_KEYS.length) fail("a broken look must mean the default", JSON.stringify(bad));
  }
}
// Wardrobe: pieces are earned (secrets, projects, milestones ...); a look wearing a locked piece falls back to the default.
{
  const free = defaultLook("guy");
  const wearing = { ...free, hat: "goldHat", neck: "compass", wrist: "goldWatch", layer: "goldVest", shoes: "goldBoots", back: "cedarPack" };
  const locked = deserialize({ version: 14, hero: "guy", look: wearing });
  for (const key of ["hat", "neck", "wrist", "layer", "shoes", "back"]) if (locked.look[key] !== free[key]) fail("a locked piece in a save must fall back to the default", `${key}=${locked.look[key]}`);
  if (JSON.stringify(locked.wardrobe.unlocked) !== "[]") fail("an empty save must own nothing", JSON.stringify(locked.wardrobe));
  // The same look with the pieces granted is kept; only the unknown or still-locked ones go.
  const owned = deserialize({ version: 14, hero: "guy", look: wearing, wardrobe: { unlocked: ["hat:goldHat", "neck:compass", "hat:nope", 5, null, "hat:goldHat"], seen: ["hat:goldHat", "wrist:goldWatch", "x"] } });
  if (owned.look.hat !== "goldHat" || owned.look.neck !== "compass" || owned.look.wrist !== free.wrist || owned.look.layer !== free.layer) fail("owned pieces stay, locked ones go", JSON.stringify(owned.look));
  if (JSON.stringify(owned.wardrobe.unlocked) !== JSON.stringify(["hat:goldHat", "neck:compass"].sort((a, b) => WARDROBE_KEYS.indexOf(a) - WARDROBE_KEYS.indexOf(b)))) fail("unknown and duplicate wardrobe keys must be dropped", JSON.stringify(owned.wardrobe));
  if (JSON.stringify(owned.wardrobe.seen) !== JSON.stringify(["hat:goldHat"])) fail("seen keys must be owned keys", JSON.stringify(owned.wardrobe.seen));
  for (const bad of ["x", 5, [], null, true, { unlocked: 5 }, { unlocked: { a: 1 } }, { unlocked: [[]], seen: "x" }]) {
    const w = deserialize({ version: 14, wardrobe: bad }).wardrobe;
    if (w.unlocked.length || w.seen.length) fail("a broken wardrobe must mean nothing owned", JSON.stringify(bad));
  }
  // Old saves (no wardrobe field) get what they have already earned; the count is only a runtime hint for one toast.
  const earned = deserialize({ version: 13, hero: "girl", xp: 400000, secretsFound: ["secret_miners_journal", "secret_stone_circle", "secret_old_mine"], letters: LETTERS.slice(0, 10).map(l => l.id),
    projects: { forestPier: { paid: 6000, handed: Array(5).fill("forestLake"), stage: 3, done: true } }, permits: ["forestLake"] });
  const want = ["hat:minerHat", "neck:moonPendant", "wrist:fossilCuff", "hat:beret", "hat:bandana", "layer:anglerVest"];
  for (const key of want) if (!isUnlocked(earned, key)) fail("an old save must get what it earned", key);
  if (earned.wardrobe.retro !== earned.wardrobe.unlocked.length || !earned.wardrobe.retro) fail("retro must count the grants of a load", String(earned.wardrobe.retro));
  if ("retro" in serialize(earned, null).wardrobe || "retro" in JSON.parse(JSON.stringify(earned.wardrobe))) fail("retro must not be saved");
  if (deserialize(serialize(earned, null)).wardrobe.retro !== 0) fail("reloading a settled save grants nothing new");
  if (isUnlocked(earned, "hat:goldHat") || isUnlocked(earned, "wrist:goldWatch") === false && levelOf(earned.xp) >= 35) fail("gold must follow its rules");
  const fresh = deserialize({ version: 14, wardrobe: { unlocked: ["hat:goldHat"], seen: [] } });
  if (!fresh.wardrobe.unlocked.includes("hat:goldHat")) fail("an explicit grant must survive a load");
}
// An older tour (before the open-world steps): unknown or old step ids are dropped and the tour continues.
{
  const old = deserialize({ version: 12, tutorial: { done: ["meet", "home", "collection", "orders", "nope", 7] } });
  if (JSON.stringify(old.tutorial) !== JSON.stringify({ done: ["meet", "orders"] })) fail("old tour state did not migrate", JSON.stringify(old.tutorial));
  for (const bad of [{ done: "meet" }, { done: null }, 5, "x"]) if (deserialize({ version: 12, tutorial: bad }).tutorial !== null) fail("broken tour state must mean no tour", JSON.stringify(bad));
  // Wren's welcome talk is owed only to a fresh New Game (`intro: false`, no steps done); anything else never gets the gate.
  const owed = deserialize({ version: 12, tutorial: { done: [], intro: false } });
  if (JSON.stringify(owed.tutorial) !== JSON.stringify({ done: [], intro: false })) fail("a pending welcome talk must survive a save", JSON.stringify(owed.tutorial));
  if (JSON.stringify(deserialize(serialize(owed, null)).tutorial) !== JSON.stringify({ done: [], intro: false })) fail("a pending welcome talk must round-trip serialize");
  for (const t of [{ done: [] }, { done: ["meet"], intro: false }, { done: [], intro: true }, { done: [], intro: "yes" }, { done: [], intro: 0 }]) {
    if ("intro" in (deserialize({ version: 12, tutorial: t }).tutorial ?? {})) fail("only an untouched tour may owe the welcome talk", JSON.stringify(t));
  }
}

// v12 retained the heaviest weight and totals, but no specimen rarity or sale history.
{
  const legacy = deserialize({ version: 12, inventory: [{ uid: 3, kind: "game", speciesId: "roe", quality: "clean", weightKg: 15 }],
    huntLog: { roe: { bestKg: 30, count: 2, clean: 1 } } });
  if (legacy.huntLog.roe?.bestKg !== 30 || legacy.huntLog.roe.count !== 2 ||
      legacy.huntLog.roe.record || Object.keys(legacy.huntLog.roe.rarities).length) fail("v12 hunting history did not migrate");
  const oldItem = legacy.inventory[0];
  if (oldItem?.rarity !== "common" || priceOf(legacy, oldItem) !== 136 ||
      deserialize(serialize(legacy, null)).inventory[0].value !== 136) fail("v12 bag animal lost its original price");
  const item = roll => makeGameItem({ range: () => 24, next: () => roll }, "roe", "clean");
  const common = item(0), rare = item(0.98), legendary = item(0.998);
  const partial = deserialize({ version: 12, huntLog: { roe: { bestKg: 24, count: 1, clean: 1,
    record: { weightKg: 24, quality: "clean" } } } });
  const roundTrip = deserialize(serialize(partial, null));
  const oldRecord = roundTrip.huntLog.roe?.record;
  if (oldRecord?.weightKg !== 24 || oldRecord.quality !== "clean" || "rarity" in oldRecord || "value" in oldRecord ||
      Object.keys(roundTrip.huntLog.roe.rarities).length) fail("partial hunting record did not survive reloading");
  addGame(roundTrip, common, 8);
  if (roundTrip.huntLog.roe.record.rarity !== "common") fail("an equally heavy catch should complete a partial record");
  if (!(common.value < rare.value && rare.value < legendary.value &&
      common.rarity === "common" && rare.rarity === "rare" && legendary.rarity === "legendary")) fail("wildlife rarity must increase price");
  for (const specimen of [common, rare, legendary]) addGame(legacy, specimen, 8);
  const rec = legacy.huntLog.roe.record;
  if (rec.rarity !== "legendary" || legacy.huntLog.roe.bestKg !== 30 ||
      Object.values(legacy.huntLog.roe.rarities).some(count => count !== 1)) fail("hunting record or rarity counts were lost");
  const sale = sellOne(legacy, rec.uid, 0.9);
  const saved = deserialize(serialize(legacy, null));
  if (sale <= 0 || saved.huntLog.roe.record.soldFor !== sale || saved.inventory.some(item => item.uid === rec.uid)) fail("hunting sale record did not persist");
}

// --- 3. Random mutations of the rich save ---------------------------------------------------------------
const JUNK = [null, undefined, -1, 0, 1, 1e12, -1e12, 0.5, NaN, Infinity, -Infinity, "", "x", "12", true, false, [], [null], {}, { x: 1 }, "__proto__", "constructor"];
const rng = createRng(77);
const pick = list => list[Math.floor(rng.next() * list.length)];

/** Every path (array of keys) into an object tree. */
function paths(v, prefix = [], out = []) {
  out.push(prefix);
  if (v && typeof v === "object") for (const k of Object.keys(v)) paths(v[k], [...prefix, k], out);
  return out;
}
const allPaths = paths(rich).filter(p => p.length && p[0] !== "version");

function mutate(save) {
  const copy = structuredClone(save);
  const edits = 1 + Math.floor(rng.next() * 4);
  for (let i = 0; i < edits; i++) {
    const path = pick(allPaths);
    let parent = copy;
    for (const k of path.slice(0, -1)) { if (!parent || typeof parent !== "object") break; parent = parent[k]; }
    if (!parent || typeof parent !== "object") continue;
    const key = path[path.length - 1], roll = rng.next();
    if (roll < 0.15) delete parent[key];
    else if (roll < 0.25 && Array.isArray(parent[key]) && parent[key].length) parent[key].push(structuredClone(pick(parent[key]))); // duplicates
    else if (roll < 0.35 && typeof parent[key] === "number") parent[key] = -parent[key] || -1;
    else parent[key] = structuredClone(pick(JUNK));
  }
  return copy;
}

for (let i = 0; i < RUNS; i++) check(`mutation #${i}`, mutate(rich));

console.log(`${garbage.length} garbage saves, 1 rich save, ${RUNS} mutated saves (${allPaths.length} paths)`);
console.log(failures ? `\n${failures} failure(s)` : "\nAll saves load without errors, stay finite, keep the rules and are stable on reload.");
process.exit(failures ? 1 : 0);
