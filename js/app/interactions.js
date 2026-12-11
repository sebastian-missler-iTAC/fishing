// World interactions glue: what E does at doors, docks, shops, boards, the garage and the bed, travel between areas,
// mounting vehicles, the cooler, permits and the boat / trawler / harpoon purchase dialogs. Wired up by js/main.js.
import * as content from "../game/content.js";
import { state, rng } from "../game/runtime.js";
import { advanceTime, timeBucket, sleepUntil } from "../game/time.js";
import { TRAVEL } from "../game/world.js";
import { MINE_DOOR, FALLS_DOOR, mineOpen } from "../game/mine.js";
import { findDismount } from "../game/vehicles.js";
import * as fishing from "../game/fishing.js";
import * as baits from "../game/bait.js";
import * as rumours from "../game/rumours.js";
import * as economy from "../game/economy.js";
import * as orders from "../game/orders.js";
import * as cellar from "../game/cellar.js";
import * as clues from "../game/clues.js";
import * as huntLogic from "../game/hunt.js";
import { claimable } from "../game/collection.js";
import { enforceLook } from "../game/wardrobe.js";
import { MAP } from "../game/map.js";
import { projectDone } from "../game/projects.js";
import { LIGHTHOUSE, atDoor, keeperTip } from "../game/lighthouse.js";
import { moonPhase } from "../game/fishing.js";

const KEEPER_LOG = "secret_keepers_log";

export function createInteractions({ game, ui, audio, input, renderer, life, gameMenu, mapView, flashlightButton, afterChange, progressChanged, boating,
  tourEvent, talkToGuide, introGate, learnClue, keeperLine, keeperHintDue, openSecret, pickUpBundle, startHarpoon, openOrders, weatherNow }) {
  function buyBoat() {
    if (!economy.buyBoat(state)) return;
    renderer.setOwned(state); // the boat for sale becomes yours (the sea boat, js/render/boatWorld.js)
    ui.toast("The boat is yours! Board it at the end of the dock (E), then W, S, A and D to sail.");
    audio.play("buy");
    afterChange();
  }
  function buyTrawler() {
    if (!economy.buyTrawler(state)) return;
    ui.toast("The shipwrights patched up the Ironhull Trawler! Board it at the end of the old pier to sail to the Deep Trench.");
    audio.play("buy");
    renderer.setOwned(state);
    afterChange();
  }
  function buyHarpoon() {
    if (!economy.buyHarpoon(state)) return;
    ui.toast("The Whaler's Harpoon is yours! Watch for giants at the trawler's bow.");
    audio.play("buy");
    renderer.setOwned(state);
    afterChange();
  }

  function buyCellarTier() {
    if (!cellar.buyCellar(state)) { audio.play("denied"); return; }
    const tier = content.CELLAR[state.cellar.tier];
    ui.toast(state.cellar.tier === 1 ? `The hatch is open: a ${tier.name} with ${tier.slots} slots.` : `The ${tier.name} now holds ${tier.slots} catches.`);
    audio.play("cellarBuy");
    renderer.setCellar(state.cellar.tier);
    afterChange();
    setTimeout(() => ui.openCellar(state), 0); // after the purchase dialog has closed
  }

  /** The upgrade offer for the next cellar tier (the first one digs the cellar out under the nailed-shut hatch). */
  function offerCellar() {
    const next = cellar.nextCellarTier(state);
    if (!next) return;
    ui.openPurchase(state, {
      title: next.name, art: "cellar", price: next.price, confirmLabel: next.tier === 1 ? "Dig the cellar" : "Deepen the cellar", onConfirm: buyCellarTier,
      text: next.tier === 1
        ? `Pull up the nailed boards and dig a cold cellar under the house: ${next.slots} slots for fish and animals. Catches keep down there, count for village projects and never get sold by accident.`
        : `Dig the cellar deeper: room for ${next.slots} catches instead of ${content.CELLAR[next.tier - 1].slots}.`,
    });
  }

  function openCellar() {
    if (cellar.cellarOwned(state)) { ui.openCellar(state); audio.play("hatchOpen"); }
    else offerCellar();
  }

  function startHarpoonPractice() {
    if (!economy.canPracticeHarpoon(state)) return;
    game.session = fishing.startHarpoonPractice(rng, timeBucket(state.timeMs));
    game.moveTarget = null;
    audio.play("ui");
  }

  function openTrawlerJobs() {
    if (!state.boatOwned) {
      ui.toast("Buy the small boat at the sea dock to start the trawler jobs.");
      return;
    }
    const { TRAWLER } = content;
    const trial = economy.offshoreTrial(state);
    const surveyed = state.trawlerSurveyed;
    let step;
    if (!surveyed) {
      step = {
        text: "Survey the hull at the old pier. The shipwrights will lend you a practice harpoon after the survey.",
        confirmLabel: "Survey the hull",
        onConfirm: () => {
          if (!economy.surveyTrawler(state)) return;
          ui.toast("Hull surveyed. Harpoon practice is open at the rack along this pier.");
          audio.play("unlock");
          afterChange();
        },
      };
    } else if (!trial.done) {
      step = {
        text: `For the sea trial, log ${TRAWLER.speciesGoal} different regular offshore fish or land the Abyssal King. It bites offshore in the first half of the night with a Master Rod, Pro Reel and Heavy Line or better.`,
        confirmLabel: "Track the Abyssal King",
        blocked: state.rumour?.speciesId === TRAWLER.hunt ? "Abyssal King is already tracked." : null,
        onConfirm: () => {
          if (!rumours.pinRumour(state, TRAWLER.hunt)) return;
          learnClue(content.FISH_BY_ID[TRAWLER.hunt], clues.PIN_FACTS, { queue: true });
          ui.toast("Tracking the Abyssal King.");
          afterChange();
        },
      };
    } else {
      step = {
        text: "The shipwrights have seen what you can handle offshore. Fund the repairs to sail to the Deep Trench.",
        confirmLabel: "Pay for the repairs",
        onConfirm: buyTrawler,
        price: TRAWLER.price,
      };
    }
    ui.openPurchase(state, {
      ...step,
      title: `Repair the ${TRAWLER.name}`,
      art: "trawler",
      jobs: [
        { icon: "eye", label: "Survey the wreck", done: surveyed },
        { icon: "fish", label: trial.legend ? "Land the Abyssal King" : `Sea trial · ${Math.min(trial.found, TRAWLER.speciesGoal)} / ${TRAWLER.speciesGoal} offshore fish`, done: trial.done },
        { icon: "coin", label: "Fund the hull repairs", done: false },
      ],
    });
  }

  function openHarpoonRack() {
    const { HARPOON } = content;
    const canBuy = state.trawlerOwned && !state.harpoonOwned;
    ui.openPurchase(state, {
      title: canBuy ? HARPOON.name : "Harpoon rack",
      art: "harpoon",
      text: canBuy ? "Buy a harpoon for the trawler’s bow to go after giants. You can practice on a buoy here anytime."
        : "Land two hits on a practice buoy. Throw when the aim turns green.",
      price: canBuy ? HARPOON.price : undefined,
      blocked: economy.canPracticeHarpoon(state) ? null : "Survey the wreck at the end of the pier to practice.",
      confirmLabel: canBuy ? "Buy the harpoon" : "Practice throws",
      onConfirm: canBuy ? buyHarpoon : startHarpoonPractice,
      extraAction: canBuy ? { label: "Practice throws", run: startHarpoonPractice } : null,
    });
  }

  /** The mirror at home: the character creator on the current look, free of charge. Confirming puts the new look on the hero. */
  async function openMirror(select = null) {
    if (gameMenu.creatorOpen()) return;
    input.releaseAll();
    audio.play("mirrorOpen");
    const look = await gameMenu.openCreator({ look: state.look, mode: "mirror", state, select }); // the creator marks the pieces it showed as seen
    input.releaseAll();
    if (!look) return;
    state.look = enforceLook(look, state); // a locked piece never reaches the hero
    state.hero = state.look.hero;
    progressChanged();
    ui.toast("A fresh look.");
  }

  /** The bed: fade out, skip ahead to the chosen time of day, fade back in. */
  function goToSleep(bucket) {
    const tracked = bucket === "rumour";
    if (tracked && !rumours.rumourSleepMs(state)) return;
    game.travelling = true;
    audio.play("door");
    ui.fade(true);
    setTimeout(() => {
      const day = state.day;
      if (tracked) advanceTime(state, rumours.rumourSleepMs(state));
      else sleepUntil(state, bucket);
      const wakingBucket = timeBucket(state.timeMs);
      const newDay = state.day > day;
      orders.ensureOrders(state);
      if (newDay) game.ordersToastDay = state.day; // the morning toast below already says it
      progressChanged();
      setTimeout(() => {
        ui.fade(false);
        game.travelling = false;
        ui.toast(`${newDay ? `Good morning! Day ${state.day + 1} · new village orders` : "What a nap"} · it's ${content.TIME_LABELS[wakingBucket]} now`);
      }, 700);
    }, 600);
  }

  /** Agnes' counter: one card per water. Opening it counts for the tour's Permit Office step. */
  function openPermitOffice() {
    ui.openPermits(state);
    tourEvent("permits");
  }

  function buyPermit(id) {
    if (!economy.buyPermit(state, id)) { audio.play("denied"); return; }
    ui.toast(`${content.PERMIT_BY_ID[id].name} permit stamped! Cast into its waters.`);
    audio.play("unlock");
    ui.permitStamped(id);
    afterChange();
  }

  function truckWithin(radius) {
    const { player, parked, riding } = state;
    if (player.area !== "land") return false;
    if (riding === "truck") return true;
    return !!parked.truck && Math.hypot(player.x - parked.truck.x, player.z - parked.truck.z) <= radius;
  }

  function truckCanSell() {
    return state.riding === null && truckWithin(15);
  }

  /** Key B / the bait slot key: next bait you own, with a short peek of the options (the HUD button click opens the picker instead). */
  function cycleBait() {
    const owned = baits.ownedBaits(state.bait);
    if (owned.length < 2) { ui.toast("Only worms in the tin. Buy bait at Hook & Reel or a kiosk."); return; }
    baits.cycleBait(state.bait);
    ui.peekBait(); // the peek names the new bait: no toast, so quick presses don't stack them
    audio.play("ui");
    afterChange();
  }

  function openCooler() {
    if (game.menu || game.travelling || game.session || gameMenu.anyDialogOpen() || ui.anyDialogOpen() || mapView.isOpen() || !truckWithin(2.8)) return;
    game.moveTarget = null;
    game.charge = null;
    input.releaseAll();
    ui.openCooler(state);
  }

  function nearbyVehicle() {
    const { player, parked } = state;
    if (player.area !== "land") return null;
    let nearest = null, reach = 2.2;
    for (const [id, pose] of Object.entries(parked)) {
      if (!pose) continue;
      const distance = Math.hypot(player.x - pose.x, player.z - pose.z);
      if (distance <= reach) { nearest = id; reach = distance; }
    }
    return nearest;
  }

  function mountVehicle(id) {
    Object.assign(state.player, state.parked[id]);
    state.parked[id] = null;
    state.riding = id;
    game.flashlight = false;
    flashlightButton.setAttribute("aria-pressed", "false");
    game.walking = false;
    game.moveTarget = null;
    game.charge = null;
    if (id === "truck") audio.vehicleCue(id, "door");
    else audio.play("mount");
    if (audio.prefs.vehicleSteer !== "classic") ui.toast(document.body.classList.contains("touch") ? "Joystick: up drives, down brakes, left and right steer" : "W drives, S brakes and reverses, A and D steer");
    progressChanged();
  }

  function dismountVehicle() {
    const { player, riding } = state;
    const spot = findDismount(state, (x, z, fx, fz, r) => life.blocked(x, z, fx, fz, r));
    if (!spot) { ui.toast("Move to open ground to get off"); return; }
    state.parked[riding] = { x: player.x, z: player.z, facing: player.facing };
    Object.assign(player, spot);
    state.riding = null;
    game.moveTarget = null;
    game.ride = { speed: 0, steer: 0 };
    if (riding === "truck") audio.vehicleCue(riding, "door");
    else audio.play("mount");
    progressChanged();
  }

  function travel(to) {
    if (state.riding) { ui.toast("Get off first"); return; }
    game.travelling = true;
    const fromMine = state.player.area === "mine"; // the welcome toast is for coming in from outside
    audio.play(["home", "mine"].includes(to.area) || ["home", "mine"].includes(state.player.area) ? "door" : "boat");
    ui.fade(true);
    setTimeout(() => {
      state.player.x = to.x; state.player.z = to.z; state.player.area = to.area;
      state.player.facing = to.facing ?? (to.area === "offshore" ? 0 : Math.PI);
      if (to.area === "trench") ui.toast("The Deep Trench. Hold on tight: the sea is rough out here.");
      if (to.area === "mine" && !fromMine) ui.toast("The Old Mine. It is dark and still down here. A flashlight helps (F).");
      game.moveTarget = null;
      progressChanged();
      setTimeout(() => { ui.fade(false); game.travelling = false; }, 250);
    }, 500);
  }

  function interact(it) {
    if (introGate(it)) return; // before Wren's welcome talk doors and shops open that talk instead
    switch (it.type) {
      case "fish": // the harpoon spot at the trawler's bow (rod fishing is free casting)
        if (!fishing.locationOpen(state, it.location)) ui.toast(content.LOCATION_GATES[it.location].hint);
        else if (!state.harpoonOwned) ui.toast(`Giants need a harpoon. The ${content.HARPOON.name} hangs on the rack at the old pier.`);
        else startHarpoon(it);
        break;
      case "garage": ui.openGarage(state); tourEvent("garage"); break;
      case "permits": openPermitOffice(); break;
      case "shop":
        if (it.shop === "hunter" && !huntLogic.hunterOpen(state)) {
          ui.openSpeech("Hugo", `Hunting grounds start past the Forest Lake. Come back once Agnes has stamped your ${content.PERMIT_BY_ID[content.HUNTER_UNLOCK].name} permit.`, "hugo");
          audio.play("ui");
          break;
        }
        ui.openShop(state, { shop: it.shop, coolerNearby: truckCanSell(), talk: { ready: keeperHintDue(it.shop), get: () => keeperLine(it.shop) } });
        if (it.shop.endsWith("Kiosk")) tourEvent("kiosk");
        if (!state.inventory.length && it.shop === "store") tourEvent("shop"); // nothing to sell: seeing the shop is enough
        break;
      case "board": ui.openBoard(it.section); break;
      case "trophies": ui.openTrophies(); break;
      case "cellar": openCellar(); break;
      case "mirror": openMirror(); break;
      case "bed": ui.openSleep(state); break;
      case "quests": openOrders(); tourEvent("orders"); break;
      case "guide": talkToGuide(); break;
      case "villager": {
        const { line, clue } = life.talk(it.id, state, weatherNow());
        game.talkWith = line ? it.id : null; // the villager stops and faces you while the dialog is open
        if (line) ui.openSpeech(it.name, line, it.outfit);
        if (clue) learnClue(clues.speciesById(clue.speciesId), clue.facts, { queue: true, source: { kind: "person", name: it.name } });
        break;
      }
      case "secret": openSecret(it); break;
      case "lighthouse": // the finished lighthouse's door: the keeper's log (first time a letter and clues, then a night-fishing tip a day)
        if (!state.secretsFound.includes(KEEPER_LOG)) openSecret({ id: KEEPER_LOG, status: "open" });
        else ui.openSpeech("Keeper's log", keeperTip(state.day, weatherNow(), moonPhase(state.day)).text, null);
        audio.play("ui");
        break;
      case "tern": openTernSpot(it.spot); break;
      case "bundle": pickUpBundle(it.bundle); break;
      case "enter": travel(TRAVEL.toHome); break;
      case "exit": travel(TRAVEL.fromHome); break;
      case "dock":
        if (state.boatOwned) boating.dockAction();
        else ui.openPurchase(state, {
          blocked: state.permits.includes("sea") ? null : "Buy the Sea Shore permit at the Permit Office first.",
          title: "Small Fishing Boat", art: "boat", outfit: "sailor", price: content.BOAT_PRICE, confirmLabel: "Buy the boat", onConfirm: buyBoat,
          text: "A sturdy little fishing boat, moored and ready. Own it for good and drive it out into the open sea for tuna, marlin and sharks.",
        });
        break;
      case "trawler":
        if (state.trawlerOwned) travel(TRAVEL.toTrench);
        else openTrawlerJobs();
        break;
      case "harpoon": openHarpoonRack(); break;
      case "return": travel(state.player.area === "trench" ? TRAVEL.fromTrench : TRAVEL.toShore); break;
      case "enterMine":
        if (mineOpen(state)) travel(TRAVEL.toMine);
        else { ui.toast("The old mine door is boarded up. Maybe the village can restore it. Ask Nell at the notice board."); audio.play("denied"); }
        break;
      case "exitMine": travel(TRAVEL.fromMine); break;
      case "enterFalls": travel(TRAVEL.toFalls); break;
      case "exitFalls": travel(TRAVEL.fromFalls); break;
    }
  }

  /** The boarded door of the old mine in the mountains (a dynamic interaction: it only exists on land, next to the door). */
  function mineDoorInteraction() {
    const p = state.player;
    if (p.area !== "land" || state.riding || Math.hypot(p.x - MINE_DOOR.x, p.z - MINE_DOOR.z) > MINE_DOOR.reach) return null;
    return { id: "enter_mine", type: "enterMine", area: "land", x: MINE_DOOR.x, z: MINE_DOOR.z, r: MINE_DOOR.reach, label: mineOpen(state) ? "Enter the Old Mine" : "Boarded-up mine door" };
  }

  /** The opening behind Skyfall Falls: only exists once the Old Mine is open (a dynamic interaction on land; the way back is `exit_falls` in world.js). */
  function fallsDoorInteraction() {
    const p = state.player;
    if (p.area !== "land" || !mineOpen(state) || Math.hypot(p.x - FALLS_DOOR.x, p.z - FALLS_DOOR.z) > FALLS_DOOR.reach) return null;
    return { id: "enter_falls", type: "enterFalls", area: "land", x: FALLS_DOOR.x, z: FALLS_DOOR.z, r: FALLS_DOOR.reach, label: "Climb into the old workings" };
  }

  /** The finished lighthouse's door (a dynamic interaction: on land, on the steps under the door). */
  function lighthouseInteraction() {
    const p = state.player;
    if (p.area !== "land" || state.riding || !projectDone(state, "lighthouse") || !atDoor(p.x, p.z)) return null;
    const { door } = LIGHTHOUSE;
    return { id: "lighthouse_door", type: "lighthouse", area: "land", x: door.x, z: door.z, r: door.reach, label: state.secretsFound.includes(KEEPER_LOG) ? "Read the keeper's log" : "Open the keeper's log" };
  }

  const TERN_LABELS = { sign: "Read the island notice", hut: "Look at the fisher's hut", bench: "Sit on the bench and look out" };
  /** What E reaches on Tern Isle once the Island Bridge is finished: the notice, the shut hut and the lookout bench (MAP.islands spots). */
  function ternInteraction() {
    const p = state.player;
    if (p.area !== "land" || state.riding || !projectDone(state, "islandBridge")) return null;
    const spots = MAP.islands.find(i => i.id === "ternIsle")?.spots ?? {};
    for (const [spot, s] of Object.entries(spots)) {
      if (Math.hypot(p.x - s.x, p.z - s.z) <= s.r) return { id: `tern_${spot}`, type: "tern", spot, area: "land", x: s.x, z: s.z, r: s.r, label: TERN_LABELS[spot] };
    }
    return null;
  }

  /** Short readings on the island: they say what the place is for. */
  function openTernSpot(spot) {
    const bucket = timeBucket(state.timeMs);
    if (spot === "sign") ui.openSpeech("Notice", "TERN ISLE. Crested terns nest on this shore, so keep to the sand and leave the eggs be. The old hut is shut for the season. Fishing off the island is welcome: the shallows here hold fish the beach never sees. There is a bench at the lookout and something tucked in the driftwood, if you are quiet.", null);
    else if (spot === "hut") ui.openSpeech("Fisher's hut", "A fisher's hut, its door painted shut and its shutters pegged. It is a ruin of a kind: nobody has lived here since the bridge fell down. Someone still keeps the lantern on its post filled.", null);
    else ui.openSpeech("The lookout", { dawn: "The sea is the colour of apricots and the terns are just waking. The bridge looks very small from here.", day: "The whole bay lies open: the village, the lighthouse on its skerry and the long line of the bridge. Nothing needs doing for a minute.", dusk: "The lamps come on one by one along the shore, and the lighthouse waits for its turn. A good time to cast off the island.", night: "Dark water, a few stars and the sweep of the lighthouse beam. The bench is still warm." }[bucket] ?? "You sit and look out for a while.", null);
    audio.play("ui");
  }

  function actionLabelFor(it) {
    if (it.type === "dock" && !state.boatOwned) return { label: state.permits.includes("sea") ? `Buy the boat — ${content.BOAT_PRICE.toLocaleString("en")} coins` : "Small boat — needs the Sea Shore permit", locked: !state.permits.includes("sea") || state.coins < content.BOAT_PRICE };
    if (it.type === "dock") return { label: boating.nearBoat() ? "Board the boat" : "Call the boat to the dock", locked: false };
    if (it.type === "trawler" && !state.trawlerOwned) return { label: `${state.trawlerSurveyed ? "View trawler repair jobs" : "Survey the trawler wreck"}${state.boatOwned ? "" : " · needs the small boat"}`, locked: !state.boatOwned };
    if (it.type === "harpoon" && state.trawlerOwned && !state.harpoonOwned) return { label: "Harpoon rack · buy or practice", locked: false };
    if (it.type === "harpoon") return { label: "Harpoon practice", locked: !economy.canPracticeHarpoon(state) };
    if (it.type === "cellar" && !cellar.cellarOwned(state)) return { label: `Cellar hatch, nailed shut · dig it out for ${content.CELLAR[1].price} coins`, locked: state.coins < content.CELLAR[1].price };
    if ((it.type === "board" || it.type === "enter") && claimable(state).length) return { label: `${it.label} · rewards to claim`, locked: false };
    if (it.type === "fish" && !fishing.locationOpen(state, it.location)) return { label: `${it.label} — needs ${fishing.missingGear(state, it.location).map(g => g.item.name).join(", ")}`, locked: true };
    if (it.type === "fish" && !state.harpoonOwned) return { label: `${it.label} — needs the ${content.HARPOON.name}`, locked: true };
    return { label: it.label, locked: false };
  }

  return { truckWithin, truckCanSell, cycleBait, openCooler, nearbyVehicle, mountVehicle, dismountVehicle, interact, mineDoorInteraction, fallsDoorInteraction, actionLabelFor, goToSleep, buyPermit, offerCellar, openMirror, lighthouseInteraction, ternInteraction };
}
