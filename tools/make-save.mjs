// Builds a fully unlocked test save and writes it as a ready-to-import file (Load Game > Import).
// Usage: node tools/make-save.mjs [outfile]   (default output/unlock-all-save.json; the folder is gitignored)
// Uses the game's own rules code (no DOM) and proves the result: deserialize() must hand back the same save, with no field dropped.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import * as C from "../js/game/content.js";
import { createState, serialize, deserialize, SAVE_VERSION } from "../js/game/state.js";
import { SAVE_FORMAT } from "../js/persistence/saveFile.js";
import { xpToNext, levelOf, pointsFree, pointsTotal } from "../js/game/skills.js";
import { BAITS, MAX_BAIT_STOCK } from "../js/game/bait.js";
import { MAX_CELLAR_TIER } from "../js/game/cellar.js";
import { defaultParking } from "../js/game/vehicles.js";
import { LETTERS, SECRETS } from "../js/game/letters.js";
import { conditionsFor } from "../js/game/clues.js";
import { gameValue } from "../js/game/hunt.js";
import { salePrice } from "../js/game/fishing.js";
import { defaultLook } from "../js/game/look.js";
import { milestoneDone } from "../js/game/collection.js";
import { grantAll, WARDROBE_KEYS } from "../js/game/wardrobe.js";

const t0 = Date.now();
const s = createState(20260101);

// Level cap with exactly the XP of that level; skills stay unspent so the player picks them.
s.xp = Array.from({ length: C.LEVEL_CAP - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);
s.skills = {};
s.coins = 2_000_000;

// Gear, bag, cellar, bait, boats, vehicles, weapons, permits.
for (const slot of C.GEAR_SLOTS) s.gear[slot] = C.GEAR[slot].length - 1;
s.bag = C.BAGS.length - 1;
s.cellar = { tier: MAX_CELLAR_TIER, items: [] };
for (const bait of BAITS) if (bait.id !== "worm") s.bait.stock[bait.id] = MAX_BAIT_STOCK;
s.bait.equipped = "worm";
s.permits = C.PERMITS.map(p => p.id);
s.boatOwned = s.trawlerSurveyed = s.trawlerOwned = s.harpoonOwned = true;
s.vehicles = { bike: true, truck: true };
for (const id of Object.keys(C.VEHICLES)) s.parked[id] = defaultParking(s, id);
s.weapons = Object.keys(C.WEAPONS);
s.tool = "rod";
s.hero = "girl";
s.look = defaultLook("girl");
s.tutorial = null;
s.huntTour = null;

// Day 30, in the morning (start of "day").
s.day = 30;
s.ordersSeenDay = 30;
s.timeMs = C.BUCKET_LENGTH_MS + 60_000;
s.lakeOrder = { progress: C.LAKE_ORDER.count, done: true };

// Restoration projects stay untouched (open, nothing paid): the player funds them from the stock below.

// Collection: every fish species with a plausible best catch (about 3/4 of the size range).
for (const f of C.FISH) {
  s.discovered.push(f.id);
  const [lo, hi] = f.sizeCm;
  const sizeCm = Math.round((lo + (hi - lo) * 0.75) * 10) / 10;
  const rarity = f.legendary ? "legendary" : "common";
  s.records[f.id] = { rarity, sizeCm, value: salePrice(f, rarity, sizeCm), uid: null, sold: false, released: true };
}

// Hunting log: every animal, a few kills each, the best specimen as the record.
let uid = 1;
for (const sp of C.GAME_SPECIES) {
  const [lo, hi] = sp.weightKg;
  const precision = hi < 1 ? 100 : 10;
  const weightKg = Math.round((lo + (hi - lo) * 0.7) * precision) / precision;
  const rarity = sp.legend ? "legendary" : "common";
  const count = sp.legend ? 1 : 5;
  const record = { uid: uid++, kind: "game", speciesId: sp.id, quality: "clean", weightKg, rarity, value: gameValue(sp.id, "clean", weightKg, rarity) };
  s.huntLog[sp.id] = { count, bestKg: weightKg, clean: count, rarities: { [rarity]: count }, record };
}

// Stock for the hand-ins: fish of every water, animals of every ground (small and big), legends (fish and animals).
const stock = [];
const sizeAt = (f, k) => { const [lo, hi] = f.sizeCm; return Math.round((lo + (hi - lo) * k) * 10) / 10; };
for (const loc of C.LOCATIONS) {
  const list = C.FISH.filter(f => f.location === loc && !f.legendary).slice(0, 5);
  for (const f of list) stock.push({ speciesId: f.id, rarity: "common", sizeCm: sizeAt(f, 0.5), value: salePrice(f, "common", sizeAt(f, 0.5)) });
}
for (const f of C.FISH.filter(f => f.legendary).slice(0, 2)) stock.push({ speciesId: f.id, rarity: "legendary", sizeCm: sizeAt(f, 0.5), value: salePrice(f, "legendary", sizeAt(f, 0.5)) });
const mkGame = (sp, rarity) => {
  const weightKg = sp.weightKg[0];
  return { kind: "game", speciesId: sp.id, quality: "clean", weightKg, rarity, value: gameValue(sp.id, "clean", weightKg, rarity) };
};
for (const g of C.HUNT_GROUNDS.map(x => x.id).concat("mine")) {
  const here = C.GAME_SPECIES.filter(sp => !sp.legend && sp.grounds.includes(g));
  const picks = [...here.filter(sp => sp.size === "big").slice(0, 2), ...here.filter(sp => sp.size !== "big").slice(0, 3)];
  for (const sp of picks) stock.push(mkGame(sp, "common"));
}
for (const sp of C.GAME_LEGENDS.slice(0, 2)) stock.push(mkGame(sp, "legendary"));
for (const item of stock) item.uid = uid++;
s.nextFishUid = uid;
// Cellar first (48), then the truck cooler (20), then the bag (leave room in it).
const cellarCap = C.CELLAR[MAX_CELLAR_TIER].slots, coolerCap = C.VEHICLES.truck.coolerSlots, bagCap = C.BAGS[s.bag].slots;
s.cellar.items = stock.splice(0, cellarCap);
s.cooler = stock.splice(0, coolerCap);
s.inventory = stock.splice(0, bagCap - 8);
if (stock.length) throw new Error(`stock does not fit: ${stock.length} left`);

// Secrets (land and mine), their letters and every non-free clue fact.
s.secretsFound = SECRETS.map(x => x.id);
s.letters = LETTERS.map(l => l.id);
for (const f of [...C.FISH, ...C.GAME_SPECIES]) {
  const keys = conditionsFor(f).filter(c => !c.free).map(c => c.key);
  if (keys.length) s.clues[f.id] = keys;
}

// Milestones: claim everything that is reached.
s.milestonesClaimed = C.MILESTONES.filter(m => milestoneDone(s, m)).map(m => m.id);

// Wardrobe: every outfit piece is owned (the projects stay open, so the unlock rules alone would not give the gold vest).
grantAll(s);

// ---- Wrap in the export format and prove the round trip ---------------------------------------------------------
const save = serialize(s, null);
const reloaded = serialize(deserialize(save), null);
const strip = a => ({ ...a, savedAt: 0 });
if (!isDeepStrictEqual(strip(save), strip(reloaded))) {
  for (const k of new Set([...Object.keys(save), ...Object.keys(reloaded)])) {
    if (!isDeepStrictEqual(save[k], reloaded[k])) console.error(`DIFF in "${k}"`, JSON.stringify(save[k])?.slice(0, 200), "=>", JSON.stringify(reloaded[k])?.slice(0, 200));
  }
  console.error("Round trip FAILED: deserialize changed the save.");
  process.exit(1);
}
const loaded = deserialize(save);
const checks = [
  [levelOf(loaded.xp) === C.LEVEL_CAP, "level at cap"],
  [pointsFree(loaded) === pointsTotal(loaded.xp) && pointsFree(loaded) > 0, "all skill points free"],
  [loaded.discovered.length === C.FISH.length, "all fish discovered"],
  [Object.keys(loaded.huntLog).length === C.GAME_SPECIES.length, "all animals logged"],
  [Object.keys(loaded.projects).length === 0, "projects untouched"],
  [loaded.cellar.items.length + loaded.cooler.length + loaded.inventory.length > 40, "stock kept"],
  [loaded.permits.length === C.PERMITS.length, "all permits"],
  [loaded.weapons.length === 3 && loaded.vehicles.truck && loaded.parked.truck && loaded.parked.bike, "weapons and parked vehicles"],
  [loaded.trawlerOwned && loaded.harpoonOwned && loaded.cellar.tier === MAX_CELLAR_TIER, "boats and cellar"],
  [loaded.secretsFound.length === SECRETS.length && loaded.letters.length === LETTERS.length, "secrets and letters"],
  [loaded.milestonesClaimed.length === C.MILESTONES.length, "all milestones claimed"],
  [loaded.wardrobe.unlocked.length === WARDROBE_KEYS.length && WARDROBE_KEYS.length > 20, "whole wardrobe owned"],
  [loaded.tutorial === null && loaded.day === 30, "tutorial done, day 30"],
];
for (const [ok, what] of checks) if (!ok) { console.error(`Check FAILED: ${what}`); process.exit(1); }

const wrapper = { format: SAVE_FORMAT, formatVersion: 1, saveVersion: SAVE_VERSION, name: "Unlock All", exportedAt: new Date().toISOString(), save };
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? `${root}/output/unlock-all-save.json`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(wrapper));
console.log(`Round trip OK: level ${levelOf(loaded.xp)}, ${pointsFree(loaded)} free skill points, ${loaded.discovered.length} fish, ${Object.keys(loaded.huntLog).length} animals, ${loaded.milestonesClaimed.length} milestones (${Date.now() - t0} ms).`);
console.log(`Wrote ${out}`);
