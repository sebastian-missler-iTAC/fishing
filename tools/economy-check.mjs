// Economy rules check on a fresh createState(): shop rates, permit chain, capacities, selling and the shared water rule.
// Pins what the game does today (itemRate in content.js, economy.js); it never changes prices.
// Usage: node tools/economy-check.mjs
import { createState } from "../js/game/state.js";
import { PERMITS, KIOSK_RATE, SHOP_BY_ID, SHOPS, itemRate, BAGS, VEHICLES, LOCATIONS, FREE_WATER, PROJECT_BY_ID, FISH, GAME_SPECIES } from "../js/game/content.js";
import { pay, handIn, handedOf, projectDone, projectStatus, projectDecks } from "../js/game/projects.js";
import { priceOf, priceAt, sellOne, sellAll, sellCooler, buyPermit, buyBag, bagCapacity, moveCoolerFish, waterOpen } from "../js/game/economy.js";
import { reachableLocations } from "../js/game/orders.js";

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
const chain = [["forestLake", 300, null], ["river", 500, "forestLake"], ["forestRiver", 1150, "river"], ["mountainLake", 2000, "forestRiver"], ["sea", 4800, "mountainLake"]];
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
  eq("whole chain cost", spent, 300 + 500 + 1150 + 2000 + 4800);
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
  eq("Forest Lake Pier costs 1,500", P.forestPier.coins, 1500);
  eq("Old Mine costs 6,000", P.oldMine.coins, 6000);
  eq("Lighthouse costs 12,000", P.lighthouse.coins, 12000);
  eq("Island Bridge costs 25,000", P.islandBridge.coins, 25000);
  check("lighthouse and bridge are visible but not fundable yet", P.lighthouse.later && P.islandBridge.later);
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
  s.coins = 5000;
  eq("pay clamps to the remaining price", pay(s, "forestPier", 99999).paid, 500);
  eq("leftover coins stay", s.coins, 4500);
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
  m.coins = 6000; pay(m, "oldMine", 6000);
  check("mine done once coins and catches are in", m.projects.oldMine.done === true && projectDone(m, "oldMine"));
  eq("lighthouse can not be paid", pay(m, "lighthouse", 100), null);
  // The cooler and trophies are never taken: only bag items are handed in.
  const t = fresh(); t.permits = ["forestLake"]; t.cooler = [f(9, "forestLake")]; t.vehicles.truck = true;
  eq("a cooler fish is not a hand-in", handIn(t, "forestPier", "forestLake", 9), null);
}

console.log(failures ? `${failures} of ${checks} economy checks FAILED` : `OK  ${checks} economy checks passed (${SHOPS.length} shops, ${PERMITS.length} permits)`);
process.exit(failures ? 1 : 0);
