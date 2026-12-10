// Economy rules check on a fresh createState(): shop rates, permit chain, capacities, selling and the shared water rule.
// Pins what the game does today (itemRate in content.js, economy.js); it never changes prices.
// Usage: node tools/economy-check.mjs
import { createState } from "../js/game/state.js";
import { PERMITS, KIOSK_RATE, SHOP_BY_ID, SHOPS, itemRate, BAGS, VEHICLES, LOCATIONS, FREE_WATER, PROJECT_BY_ID, FISH, GAME_SPECIES } from "../js/game/content.js";
import { pay, handIn, autoHandIn, candidates, handedOf, projectDone, projectStatus, projectDecks, pierStand, castSite, archRects, stageOf, progressOf } from "../js/game/projects.js";
import { setExtraDecks, deckAt, standHeight, islandAt, waterAt, heightAt, isLandWalkable } from "../js/game/terrain.js";
import { fishTable } from "../js/game/fishing.js";
import { aimAt } from "../js/game/casting.js";
import { LIGHTHOUSE, onSkerry, inLitRing } from "../js/game/lighthouse.js";
import { regularAt } from "../js/game/content.js";
import { priceOf, priceAt, sellOne, sellAll, sellCooler, buyPermit, buyBag, bagCapacity, moveCoolerFish, waterOpen } from "../js/game/economy.js";
import { reachableLocations } from "../js/game/orders.js";
import { MAP } from "../js/game/map.js";
import { CELLAR, GEAR } from "../js/game/content.js";
import { buyCellar, deposit, withdraw, moveGroup, groupOf, cellarCapacity, cellarOwned, nextCellarTier } from "../js/game/cellar.js";

let failures = 0, checks = 0;
const check = (what, ok, detail) => { checks++; if (!ok) { failures++; console.log(`FAIL  ${what}${detail !== undefined ? `: ${detail}` : ""}`); } };
const eq = (what, got, want) => check(what, got === want, `got ${got}, want ${want}`);

let uid = 1;
const fish = (value = 200) => ({ uid: uid++, speciesId: "bluegill", rarity: "common", sizeCm: 20, value });
const game = (value = 300) => ({ uid: uid++, kind: "game", speciesId: "rabbit", value });
const fresh = () => createState(7);
const shop = id => SHOP_BY_ID[id];

// --- Shop rates ---------------------------------------------------------------------------------------------
const f = fish(), g = game();
eq("kiosk rate constant", KIOSK_RATE, 0.9);
for (const id of ["lodgeKiosk", "campKiosk", "hutKiosk", "beachKiosk"]) {
  eq(`${id} pays KIOSK_RATE for fish`, itemRate(shop(id), f), KIOSK_RATE);
  eq(`${id} pays KIOSK_RATE for game`, itemRate(shop(id), g), KIOSK_RATE);
}
eq("Mira pays full for fish", itemRate(shop("store"), f), 1);
eq("Mira pays 90% for game", itemRate(shop("store"), g), KIOSK_RATE);
// Hook & Reel has no market tab: the UI gates on shop.stock (ui.js), because itemRate() alone would still pay 1 for fish
// there (known gap, reported: shopBuys in content.js only knows the "game" shop). Pin the stock-level rule.
check("Hook & Reel stocks no fish or game market", !shop("tackle").stock.includes("fish") && !shop("tackle").stock.includes("game"));
check("Hook & Reel's rate is 0 for fish and game", itemRate(shop("tackle"), { kind: "fish", value: 10 }) === 0 && itemRate(shop("tackle"), { kind: "game", value: 10 }) === 0);
eq("Hugo pays 0 for fish", itemRate(shop("hunter"), f), 0);
eq("Hugo pays 100% for game", itemRate(shop("hunter"), g), 1);
{
  const s = fresh();
  s.inventory = [fish(200)];
  eq("priceAt kiosk = 90% of priceOf", priceAt(s, s.inventory[0], KIOSK_RATE), Math.round(priceOf(s, s.inventory[0]) * 0.9));
}

// --- Selling ------------------------------------------------------------------------------------------------
{
  const s = fresh();
  s.inventory = [fish(100), fish(150)];
  const before = s.coins;
  const noFish = it => itemRate(shop("hunter"), it) * (it.kind === "game" ? 0 : 1); // a shop that buys no fish
  eq("sellAll at a shop that buys no fish pays nothing", sellAll(s, noFish), 0);
  eq("sellAll keeps the fish in the bag", s.inventory.length, 2);
  eq("sellOne refuses a fish the shop doesn't buy", sellOne(s, s.inventory[0].uid, noFish), 0);
  eq("coins untouched when nothing sells", s.coins, before);
  // Hugo: fish stay, game sells.
  s.inventory.push(game(300));
  const total = sellAll(s, it => itemRate(shop("hunter"), it));
  eq("Hugo takes only the game", s.inventory.length, 2);
  check("Hugo paid something for the game", total > 0, total);
  // Everything at a kiosk, then odd inputs never give NaN or negative coins.
  s.inventory.push(game(1), fish(1), fish(0));
  const kiosk = sellAll(s, it => itemRate(shop("lodgeKiosk"), it));
  check("kiosk sale is a finite non-negative number", Number.isFinite(kiosk) && kiosk >= 0, kiosk);
  check("coins finite and >= 0 after selling", Number.isFinite(s.coins) && s.coins >= 0, s.coins);
  eq("bag empty after the kiosk sale", s.inventory.length, 0);
}

// --- Permit chain -------------------------------------------------------------------------------------------
const chain = [["forestLake", 300, null], ["river", 1000, "forestLake"], ["forestRiver", 6500, "river"], ["mountainLake", 12000, "forestRiver"], ["sea", 14000, "mountainLake"]];
eq("permit chain length", PERMITS.length, chain.length);
chain.forEach(([id, price, requires], i) => {
  const p = PERMITS[i];
  check(`permit ${i} is ${id} for ${price}, needs ${requires}`, p.id === id && p.price === price && p.requires === requires, JSON.stringify(p));
});
eq("the pond is free water", FREE_WATER, "lake");
{
  const s = fresh();
  s.coins = 100000;
  eq("buying river before forestLake fails", buyPermit(s, "river"), false);
  eq("buying sea first fails", buyPermit(s, "sea"), false);
  eq("no coins spent on failed buys", s.coins, 100000);
  let spent = 0;
  for (const [id, price] of chain) { const c = s.coins; eq(`buy ${id}`, buyPermit(s, id), true); spent += c - s.coins; eq(`${id} cost`, c - s.coins, price); }
  eq("whole chain cost", spent, 300 + 1000 + 6500 + 12000 + 14000);
  eq("buying an owned permit fails", buyPermit(s, "sea"), false);
  const poor = fresh(); poor.coins = 299;
  eq("299 coins do not buy the 300 permit", buyPermit(poor, "forestLake"), false);
}

// --- Capacities ---------------------------------------------------------------------------------------------
eq("bag sizes", BAGS.map(b => b.slots).join("/"), "8/14/20");
eq("truck cooler capacity", VEHICLES.truck.coolerSlots, 20);
{
  const s = fresh();
  s.coins = 100000;
  eq("fresh bag capacity", bagCapacity(s), 8);
  buyBag(s); eq("bag upgrade 1", bagCapacity(s), 14);
  buyBag(s); eq("bag upgrade 2", bagCapacity(s), 20);
  eq("no third bag", buyBag(s), false);
  s.vehicles.truck = true;
  s.inventory = Array.from({ length: 20 }, () => fish());
  for (const x of [...s.inventory]) moveCoolerFish(s, x.uid, true);
  eq("cooler fills to 20", s.cooler.length, 20);
  s.inventory.push(fish());
  eq("21st fish does not fit the cooler", moveCoolerFish(s, s.inventory[0].uid, true), false);
  eq("sellCooler without a truck pays nothing", (() => { const t = fresh(); t.cooler = [fish()]; return sellCooler(t); })(), 0);
}

// --- Shared water rule (waterOpen) ---------------------------------------------------------------------------
{
  const s = fresh();
  const open = () => LOCATIONS.filter(l => waterOpen(s, l)).join();
  eq("fresh game: only the pond", open(), "lake");
  s.permits = ["forestLake"];
  eq("forestLake permit opens forestLake", open(), "lake,forestLake");
  s.permits = ["forestLake", "river", "forestRiver", "mountainLake", "sea"];
  eq("all permits, no boat: no offshore/trench", open(), "lake,forestLake,river,forestRiver,mountainLake,sea");
  s.boatOwned = true; check("boat opens offshore", waterOpen(s, "offshore"));
  s.trawlerOwned = true; check("trawler opens the trench", waterOpen(s, "trench"));
  // reachableLocations stays at least as strict as waterOpen (the trench also needs gear).
  check("reachableLocations is a subset of waterOpen", reachableLocations(s).every(l => waterOpen(s, l)));
  check("trench is open but not reachable without the gear gate", waterOpen(s, "trench") && !reachableLocations(s).includes("trench"));
}

// --- Village projects (js/game/projects.js): prices, unlocks, paying, handing in, stages ------------------------
{
  const P = PROJECT_BY_ID;
  eq("Forest Lake Pier costs 6,000", P.forestPier.coins, 6000);
  eq("Old Mine costs 9,000", P.oldMine.coins, 9000);
  eq("Lighthouse costs 80,000", P.lighthouse.coins, 80000);
  eq("Island Bridge costs 400,000", P.islandBridge.coins, 400000);
  check("no project is a later project any more", !P.lighthouse.later && !P.islandBridge.later);
  eq("lighthouse has one stage name more than it has stages", P.lighthouse.stageNames.length, P.lighthouse.stages.length + 2);
  const s = fresh();
  eq("fresh game: pier locked", projectStatus(s, "forestPier"), "locked");
  eq("pay refused while locked", pay(s, "forestPier", 100), null);
  s.permits = ["forestLake"];
  eq("Forest Lake permit opens the pier", projectStatus(s, "forestPier"), "open");
  eq("mine still locked (permit + level)", projectStatus(s, "oldMine"), "locked");
  s.coins = 1000;
  eq("pay clamps to coins", pay(s, "forestPier", 99999).paid, 1000);
  eq("coins spent", s.coins, 0);
  eq("pay with no coins is refused", pay(s, "forestPier", 10), null);
  s.coins = 10000;
  eq("pay clamps to the remaining price", pay(s, "forestPier", 99999).paid, P.forestPier.coins - 1000);
  eq("leftover coins stay", s.coins, 10000 - (P.forestPier.coins - 1000));
  eq("coins alone do not finish it", projectDone(s, "forestPier"), false);
  const f = (id, location) => ({ uid: id, speciesId: PROJECT_FISH[location], rarity: "common", sizeCm: 20, value: 50 });
  const PROJECT_FISH = { forestLake: FISH.find(x => x.location === "forestLake").id, sea: FISH.find(x => x.location === "sea").id };
  s.inventory = [f(1, "sea"), f(2, "forestLake"), f(3, "forestLake"), f(4, "forestLake"), f(5, "forestLake"), f(6, "forestLake"), f(7, "forestLake")];
  eq("a sea fish does not fit the lake slot", handIn(s, "forestPier", "forestLake", 1), null);
  eq("an unknown uid is refused", handIn(s, "forestPier", "forestLake", 99), null);
  let last;
  for (const uid of [2, 3, 4, 5]) last = handIn(s, "forestPier", "forestLake", uid);
  eq("four handed in", handedOf(s, "forestPier", "forestLake"), 4);
  check("the stage rose along the way", s.projects.forestPier.stage >= 2, s.projects.forestPier.stage);
  eq("the half-built pier is already half a walkable deck", projectDecks(s).length, 1);
  last = handIn(s, "forestPier", "forestLake", 6);
  check("the fifth completes the pier", projectDone(s, "forestPier") && last.events.some(e => e.type === "done"));
  eq("final stage", s.projects.forestPier.stage, P.forestPier.stages.length + 1);
  eq("a sixth fish is refused", handIn(s, "forestPier", "forestLake", 7), null);
  eq("handed fish left the bag", s.inventory.length, 2);
  eq("the pier becomes two walkable decks (pier and end platform)", projectDecks(s).length, 2);
  eq("done projects are no longer payable", pay(s, "forestPier", 10), null);
  // The mine: level 10, the Mountain Lake permit; game requirements by ground and size.
  const m = fresh();
  m.permits = PERMITS.map(p => p.id).slice(0, 4);
  eq("mine locked below level 10", projectStatus(m, "oldMine"), "locked");
  m.xp = 400000;
  eq("mine opens with the permit and level", projectStatus(m, "oldMine"), "open");
  const hl = GAME_SPECIES.filter(x => x.grounds.includes("highlands")), bigOther = GAME_SPECIES.find(x => x.size === "big" && !x.grounds.includes("highlands") && !x.legend);
  const g = (uid, sp) => ({ uid, kind: "game", speciesId: sp.id, quality: "clean", weightKg: 1, rarity: "common", value: 100 });
  m.inventory = [g(1, hl[0]), g(2, hl[1]), g(3, bigOther), g(4, bigOther)];
  eq("a non-highland animal does not fit the highland slot", handIn(m, "oldMine", "highland", 3), null);
  check("highland animals fit", !!handIn(m, "oldMine", "highland", 1) && !!handIn(m, "oldMine", "highland", 2));
  eq("a third highland hand-in is refused", handIn(m, "oldMine", "highland", 4), null);
  check("any big animal fits the big slot", !!handIn(m, "oldMine", "big", 3));
  m.coins = P.oldMine.coins; pay(m, "oldMine", P.oldMine.coins);
  check("mine done once coins and catches are in", m.projects.oldMine.done === true && projectDone(m, "oldMine"));
  eq("lighthouse is locked without the boat", projectStatus(m, "lighthouse"), "locked");
  eq("lighthouse can not be paid without the boat", pay(m, "lighthouse", 100), null);
  // The lighthouse: opens with the boat, 3 sea fish + 1 offshore fish + coins, five stages, and lit water at night with its own species.
  {
    const l = fresh();
    l.permits = PERMITS.map(p => p.id);
    eq("lighthouse opens with the boat", (l.boatOwned = true, projectStatus(l, "lighthouse")), "open");
    eq("lighthouse asks 3 sea fish and 1 offshore fish", P.lighthouse.reqs.map(r => `${r.location}:${r.count}`).join(), "sea:3,offshore:1");
    const sea = FISH.find(x => x.location === "sea" && !x.pier), off = FISH.find(x => x.location === "offshore"), lake = FISH.find(x => x.location === "lake");
    const fi = (uid, sp) => ({ uid, speciesId: sp.id, rarity: "common", sizeCm: 30, value: 90 });
    l.inventory = [fi(1, lake), fi(2, sea), fi(3, sea), fi(4, sea), fi(5, sea), fi(6, off), fi(7, off)];
    eq("a lake fish fits neither slot", handIn(l, "lighthouse", "sea", 1), null);
    eq("an offshore fish does not fit the sea slot", handIn(l, "lighthouse", "sea", 6), null);
    check("three sea fish fit", [2, 3, 4].every(uid => !!handIn(l, "lighthouse", "sea", uid)));
    eq("a fourth sea fish is refused", handIn(l, "lighthouse", "sea", 5), null);
    eq("stage 0 before any coins (the stump)", stageOf(fresh(), "lighthouse"), 0);
    l.coins = 200000;
    pay(l, "lighthouse", P.lighthouse.coins / 2);
    check("half the coins and 3 of 4 catches show the tower rising or further", stageOf(l, "lighthouse") >= 2, stageOf(l, "lighthouse"));
    check("not done yet", !projectDone(l, "lighthouse") && castSite(l, LIGHTHOUSE.x + 9, LIGHTHOUSE.z, "sea") === null);
    check("an offshore fish completes the catches", !!handIn(l, "lighthouse", "offshore", 6));
    pay(l, "lighthouse", 99999);
    check("coins and catches finish the lighthouse", projectDone(l, "lighthouse"));
    eq("final stage is the fifth look", progressOf(l, "lighthouse").stage, 4);
    eq("coins spent: exactly the price", 200000 - l.coins, P.lighthouse.coins);
    // Lit water: a ring from the skerry's edge out to litR, on the sea only, only once finished.
    const ring = (r, a = 0) => [LIGHTHOUSE.x + Math.sin(a) * r, LIGHTHOUSE.z + Math.cos(a) * r];
    check("the skerry is rock, the ring starts at its edge", onSkerry(...ring(LIGHTHOUSE.rockR - 0.1)) && !onSkerry(...ring(LIGHTHOUSE.rockR + 0.1)) && inLitRing(...ring(LIGHTHOUSE.rockR + 0.1)));
    check("the lit water ends at litR", inLitRing(...ring(LIGHTHOUSE.litR - 0.1)) && !inLitRing(...ring(LIGHTHOUSE.litR + 0.1)));
    eq("finished: a cast into the ring belongs to the lighthouse", castSite(l, ...ring(10), "sea"), "lighthouse");
    eq("outside the ring: no site", castSite(l, ...ring(20), "sea"), null);
    eq("other water: no site", castSite(l, ...ring(10), "offshore"), null);
    eq("unfinished lighthouse: no site", castSite(fresh(), ...ring(10), "sea"), null);
    const lit = FISH.filter(x => x.pier === "lighthouse");
    eq("three lighthouse species", lit.length, 3);
    check("all three live in the Sea Shore", lit.every(x => x.location === "sea" && x.times.every(t => t === "dusk" || t === "night")));
    const ids = (bucket, site) => fishTable("sea", bucket, "clear", { rod: 4, reel: 4, line: 4 }, "rod", null, site).filter(x => x.pier === "lighthouse").length;
    eq("night with the site: all three can bite", ids("night", "lighthouse"), 3);
    eq("night without the site: none", ids("night", null), 0);
    eq("the pier does not open them", ids("night", "forestPier"), 0);
    eq("by day even the lit water has none", ids("day", "lighthouse"), 0);
    check("regular-fish lists skip them (orders, milestones)", regularAt("sea").every(x => !x.pier));
    check("the lit-water fish pay near the Sea Shore's own odds", lit.every(x => x.baseValue <= 480));
    // Casting: landing on the skerry is a cast onto rock; the ring on the sea water counts as the site.
    const caster = fresh();
    caster.permits = PERMITS.map(p => p.id); caster.projects = l.projects;
    Object.assign(caster.player, { x: LIGHTHOUSE.x, z: 94, area: "land" });
    const cast = (charge, pj = l) => {
      const c = fresh();
      c.permits = PERMITS.map(q => q.id); c.projects = pj.projects; c.gear.rod = 4;
      Object.assign(c.player, { x: LIGHTHOUSE.x, z: 94.5, area: "land" });
      return aimAt(c, 0, charge); // straight south from the beach toward the skerry
    };
    const toRock = cast(0.8), toRing = cast(0.115);
    eq("a cast onto the skerry lands on rock", toRock.kind, "land");
    eq("a short cast into the ring is water", toRing.kind, "water");
    eq("...that belongs to the finished lighthouse", toRing.pier, "lighthouse");
    eq("...but not before it is finished", cast(0.115, fresh()).pier, null);
  }
  // The cooler and trophies are never taken: only bag items are handed in.
  const t = fresh(); t.permits = ["forestLake"]; t.cooler = [f(9, "forestLake")]; t.vehicles.truck = true;
  eq("a cooler fish is not a hand-in", handIn(t, "forestPier", "forestLake", 9), null);
}


// --- The Island Bridge: unlock, hand-in, the arched deck, Tern Isle and the island fish --------------------------
{
  const P = PROJECT_BY_ID.islandBridge;
  const s = fresh();
  eq("bridge locked without the trawler", projectStatus(s, "islandBridge"), "locked");
  s.trawlerOwned = true;
  eq("the trawler opens the bridge", projectStatus(s, "islandBridge"), "open");
  eq("no deck before it is started", projectDecks(s).filter(d => d.id.startsWith("islandSpan")).length, 0);
  s.coins = P.coins + 5000;
  pay(s, "islandBridge", P.coins);
  eq("paid in full", s.projects.islandBridge.paid, P.coins);
  check("coins alone do not finish it", !projectDone(s, "islandBridge"));
  s.inventory = [{ uid: 1, speciesId: "bluegill", rarity: "common", sizeCm: 20, value: 50 }, { uid: 2, speciesId: "legend_coral_queen", rarity: "legendary", sizeCm: 60, value: 1600 }];
  eq("a common catch is not a legend", handIn(s, "islandBridge", "legend", 1), null);
  const last = handIn(s, "islandBridge", "legend", 2);
  check("a legendary catch completes the bridge", projectDone(s, "islandBridge") && last.events.some(e => e.type === "done"));
  eq("final stage", s.projects.islandBridge.stage, P.stages.length + 1);
  const rects = archRects(P.deck);
  eq("the finished bridge is one ramp per span", projectDecks(s).filter(d => d.id.startsWith("islandSpan")).length, P.deck.spans);
  eq("the half-built bridge is half the spans", archRects(P.deck, { fraction: 0.5 }).length, P.deck.spans / 2);
  check("ramps meet end to end (heights match where spans overlap)", rects.every((r, i) => !i || Math.abs(r.y0 - rects[i - 1].y1) < 0.2), rects.map(r => `${r.y0.toFixed(2)}-${r.y1.toFixed(2)}`).join(" "));
  check("the arch rises above its ends", Math.max(...rects.map(r => Math.max(r.y0, r.y1))) > P.deck.y0 + P.deck.rise * 0.8);

  // The world: deck heights, the islet and who may cast for the island fish.
  setExtraDecks(projectDecks(s));
  const [x0, z0] = P.deck.from, [x1, z1] = P.deck.to, mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  check("the beach end is a deck", !!deckAt(x0, z0 + 0.5) && Math.abs(deckAt(x0, z0 + 0.5).y - P.deck.y0) < 0.4);
  check("the middle is higher than the ends", standHeight(...mid) > standHeight(x0, z0 + 0.5) + 0.6, standHeight(...mid));
  check("the island end is a deck", !!deckAt(x1, z1 - 0.5));
  check("the deck is walkable out over the sea", isLandWalkable(...mid) && !!waterAt(...mid), `walkable ${isLandWalkable(...mid)}`);
  const isle = MAP_ISLE();
  check("Tern Isle is dry land (no water at its crown)", islandAt(isle.x, isle.z) === isle && !waterAt(isle.x, isle.z) && heightAt(isle.x, isle.z) > 1);
  check("the sea starts beyond its shore", islandAt(isle.x, isle.z + isle.r * 1.5) === null && waterAt(isle.x, isle.z + isle.r * 1.5)?.location === "sea");
  check("the isle is walkable", isLandWalkable(isle.x - 1, isle.z + 3));
  const stand = (x, z, extra = {}) => { s.player = { x, z, area: "land", ...extra }; return pierStand(s); };
  eq("standing on the bridge gives the island fish", stand(...mid), "islandBridge");
  eq("standing on Tern Isle gives the island fish", stand(isle.x, isle.z + 3), "islandBridge");
  eq("the beach is not the island", stand(x0, z0 - 6), null);
  eq("riding gives nothing", (s.riding = true, stand(...mid)), null);
  s.riding = false;
  const half = fresh(); half.trawlerOwned = true; half.coins = P.coins + 5000; pay(half, "islandBridge", P.coins);
  half.player = { x: isle.x, z: isle.z + 3, area: "land" };
  eq("the islet is not the island before the bridge is done", pierStand(half), null);
  setExtraDecks([]);

  const sea = loc => fishTable("sea", "day", "clear", s.gear, "rod", null, loc).map(f => f.id);
  const island = ["sea_bluefin_trevally", "sea_rainbow_parrotfish", "sea_lionfish"];
  check("the three island species carry pier: islandBridge", island.every(id => FISH.find(f => f.id === id)?.pier === "islandBridge"));
  for (const id of island) check(`${id} bites when casting from the isle`, ["dawn", "day", "dusk", "night"].some(b => fishTable("sea", b, "clear", s.gear, "rod", null, "islandBridge").some(f => f.id === id)));
  check("they are never in the table from the shore", !island.some(id => sea(null).includes(id)));
  check("the Forest Lake pier does not unlock them", !island.some(id => sea("forestPier").includes(id)));
  check("they never count as regular fish", !island.some(id => regularAt("sea").some(f => f.id === id)));
}
function MAP_ISLE() { return MAP.islands.find(i => i.id === "ternIsle"); }

// --- The home cellar: tiers, capacity, deposit / withdraw, never sold, and hand-ins from cellar, cooler and bag ----
{
  const s = fresh();
  eq("a new game has no cellar", s.cellar.tier, 0);
  check("tier 0 holds nothing", !cellarOwned(s) && cellarCapacity(s) === 0);
  s.inventory = [fish(50)];
  eq("depositing without a cellar is refused", deposit(s, s.inventory[0].uid), false);
  check("the cellar is cheap: well below the master rod and the big bag", CELLAR[2].price < GEAR.rod[3].price && CELLAR[2].price < BAGS[2].price && CELLAR[1].price < BAGS[1].price);
  eq("tier 1 price", nextCellarTier(s).price, 400);
  s.coins = 399;
  eq("399 coins do not dig it", buyCellar(s), false);
  s.coins = 2000;
  check("tier 1 is bought", buyCellar(s) && s.cellar.tier === 1 && s.coins === 1600);
  eq("tier 1 slots", cellarCapacity(s), 24);
  s.coins = 1499;
  eq("1,499 coins do not deepen it", buyCellar(s), false);
  s.coins = 1500;
  check("tier 2 is bought", buyCellar(s) && s.cellar.tier === 2 && s.coins === 0);
  eq("tier 2 slots", cellarCapacity(s), 48);
  eq("no tier 3", nextCellarTier(s), null);
  s.coins = 99999;
  eq("no purchase past the last tier", buyCellar(s), false);

  // Deposit / withdraw round trip, capacity on both sides.
  const c = fresh(); c.cellar.tier = 1; c.bag = 0;
  const a = fish(70), b = game(90);
  c.inventory = [a, b];
  check("deposit fish and animal", deposit(c, a.uid) && deposit(c, b.uid) && c.cellar.items.length === 2 && c.inventory.length === 0);
  eq("an unknown uid is refused", deposit(c, 12345), false);
  check("withdraw brings them back to the bag", withdraw(c, a.uid) && c.inventory.length === 1 && c.cellar.items.length === 1);
  c.inventory = Array.from({ length: bagCapacity(c) }, () => fish(10));
  eq("a full bag blocks withdrawal", withdraw(c, b.uid), false);
  eq("...and nothing was lost", c.cellar.items.length, 1);
  c.inventory = []; c.cellar.items = Array.from({ length: 24 }, () => fish(10));
  const extra = fish(10); c.inventory = [extra];
  eq("a full cellar blocks deposits", deposit(c, extra.uid), false);
  eq("...and the fish stays in the bag", c.inventory.length, 1);
  // Group moves respect room and group.
  const m = fresh(); m.cellar.tier = 1; m.bag = 2;
  const lake = FISH.find(x => x.location === "forestLake").id, sea = FISH.find(x => x.location === "sea").id;
  m.inventory = [{ ...fish(10), speciesId: lake }, { ...fish(10), speciesId: lake }, { ...fish(10), speciesId: sea }, game(10)];
  eq("group key by water", groupOf(m.inventory[0]), "fish:forestLake");
  eq("moving one water moves only that water", moveGroup(m, "fish:forestLake", true), 2);
  eq("the rest stays in the bag", m.inventory.length, 2);
  eq("moving everything", moveGroup(m, null, true), 2);
  eq("take everything back", moveGroup(m, null, false), 4);

  // Selling never touches the cellar.
  const v = fresh(); v.cellar.tier = 1; v.cellar.items = [fish(500), fish(600)];
  eq("selling everything sells nothing from the cellar", sellAll(v, 1), 0);
  eq("selling one by uid ignores the cellar", sellOne(v, v.cellar.items[0].uid, 1), 0);
  eq("the cellar still holds both", v.cellar.items.length, 2);
  eq("coins unchanged", v.coins, fresh().coins);

  // Hand-ins: cellar first, then the cooler (only when the truck is near), then the bag; never trophies.
  const lakeFish = (uidn, value) => ({ uid: uidn, speciesId: lake, rarity: "common", sizeCm: 20, value });
  const mk = () => {
    const t = fresh(); t.permits = ["forestLake"]; t.cellar.tier = 1; t.vehicles.truck = true; t.coins = 50000;
    t.cellar.items = [lakeFish(101, 90), lakeFish(102, 40)];
    t.cooler = [lakeFish(201, 30), { ...lakeFish(202, 5), speciesId: sea }];
    t.inventory = [lakeFish(301, 20), lakeFish(302, 70)];
    t.trophies = [lakeFish(401, 10), null, null];
    return t;
  };
  let t = mk();
  const req = PROJECT_BY_ID.forestPier.reqs[0];
  eq("candidates without the truck skip the cooler", candidates(t, req, { cooler: false }).filter(c => c.source === "cooler").length, 0);
  eq("candidates with the truck include the cooler fish that fit", candidates(t, req, { cooler: true }).filter(c => c.source === "cooler").length, 1);
  check("candidates lead with the cellar, cheapest first", candidates(t, req, { cooler: true }).map(c => c.item.uid).join() === "102,101,201,301,302");
  eq("a cellar fish can be handed in anywhere", handIn(t, "forestPier", "forestLake", 101).source, "cellar");
  eq("a cooler fish needs the truck near", handIn(t, "forestPier", "forestLake", 201), null);
  eq("...and works with it", handIn(t, "forestPier", "forestLake", 201, { cooler: true }).source, "cooler");
  eq("a bag fish still works", handIn(t, "forestPier", "forestLake", 302).source, "bag");
  eq("handed items leave their source", t.cellar.items.length + t.cooler.length + t.inventory.length, 3);
  eq("a trophy is never handed in", handIn(t, "forestPier", "forestLake", 401, { cooler: true }), null);
  t = mk();
  const auto = autoHandIn(t, "forestPier", "forestLake", { cooler: true });
  eq("auto-fill hands in up to the requirement", auto.items.length, 5);
  eq("...cellar first", auto.items.slice(0, 2).map(x => x.source).join(), "cellar,cellar");
  eq("...then the cooler", auto.items[2].source, "cooler");
  eq("...then the bag", auto.items.slice(3).map(x => x.source).join(), "bag,bag");
  check("the requirement is met", handedOf(t, "forestPier", "forestLake") === 5);
  check("the wrong-water cooler fish and the trophy stay", t.cooler.length === 1 && t.cooler[0].uid === 202 && t.trophies[0]?.uid === 401);
  t = mk();
  const noTruck = autoHandIn(t, "forestPier", "forestLake", { cooler: false });
  eq("without the truck the cooler stays untouched", t.cooler.length, 2);
  eq("auto-fill then reaches the bag", noTruck.items.map(x => x.source).join(), "cellar,cellar,bag,bag");
  eq("auto-fill with nothing fitting does nothing", autoHandIn(fresh(), "forestPier", "forestLake"), null);
  // The projects still complete properly through mixed sources (the pier needs 5 lake fish and its coins).
  t = mk(); pay(t, "forestPier", PROJECT_BY_ID.forestPier.coins);
  autoHandIn(t, "forestPier", "forestLake", { cooler: true });
  check("coins plus mixed-source hand-ins finish the project", projectDone(t, "forestPier"));
  t = mk(); t.vehicles.truck = false; t.cooler = [];
  check("no truck means no cooler candidates", candidates(t, req, { cooler: true }).every(c => c.source !== "cooler"));
}

console.log(failures ? `${failures} of ${checks} economy checks FAILED` : `OK  ${checks} economy checks passed (${SHOPS.length} shops, ${PERMITS.length} permits)`);
process.exit(failures ? 1 : 0);
