// Economy rules check on a fresh createState(): shop rates, permit chain, capacities, selling and the shared water rule.
// Pins what the game does today (itemRate in content.js, economy.js); it never changes prices.
// Usage: node tools/economy-check.mjs
import { createState } from "../js/game/state.js";
import { PERMITS, KIOSK_RATE, SHOP_BY_ID, SHOPS, itemRate, BAGS, VEHICLES, LOCATIONS, FREE_WATER } from "../js/game/content.js";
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

console.log(failures ? `${failures} of ${checks} economy checks FAILED` : `OK  ${checks} economy checks passed (${SHOPS.length} shops, ${PERMITS.length} permits)`);
process.exit(failures ? 1 : 0);
