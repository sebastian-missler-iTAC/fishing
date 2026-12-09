// Entry point: wires plain game state, input, UI, rendering, persistence into one rAF loop.
import * as content from "./game/content.js";
import { createRng } from "./game/rng.js";
import { state, rng, setRun } from "./game/runtime.js";
import { createState, serialize, deserialize, isCurrentSave } from "./game/state.js";
import { advanceTime, timeBucket, bucketProgress, sleepUntil } from "./game/time.js";
import { PLAYER_SPEED, WORLD, isWalkable, nearestInteraction, regionName, biomeAt, surfaceAt, TRAVEL } from "./game/world.js";
import { MINE, MINE_DOOR, ROOST, mineOpen, mineSolid, mineSightClear, minePillars, mineSpawnPoints, minePlaces, mineZoneAt } from "./game/mine.js";
import { driveVehicle, findDismount } from "./game/vehicles.js";
import * as terrain from "./game/terrain.js";
import * as fishing from "./game/fishing.js";
import * as casting from "./game/casting.js";
import * as baits from "./game/bait.js";
import * as rumours from "./game/rumours.js";
import * as economy from "./game/economy.js";
import * as skills from "./game/skills.js";
import * as orders from "./game/orders.js";
import * as projectsLogic from "./game/projects.js";
import * as weather from "./game/weather.js";
import * as tutorial from "./game/tutorial.js";
import { createLife } from "./game/life.js";
import * as secretsLogic from "./game/letters.js";
import * as clues from "./game/clues.js";
import { doneMilestones, milestoneEffects, claimable, claimMilestone } from "./game/collection.js";
import { createHunt, aimSpread, firstObstacle, shotHeight } from "./game/hunting.js";
import * as huntLogic from "./game/hunt.js";
import * as huntTour from "./game/huntTour.js";
import { npcPortrait } from "./render/npcPortraits.js";
import { createInput } from "./input/input.js";
import { createUI } from "./ui/ui.js";
import { createMapView, createMinimap } from "./ui/mapView.js";
import { ICONS } from "./ui/icons.js";
import { createGameMenu } from "./ui/gameMenu.js";
import { handleLetterKey } from "./ui/letterCard.js";
import { createRenderer } from "./render/scene.js";
import { exportSaveFile, downloadTextFile, parseSaveFile, IMPORT_MAX_BYTES } from "./persistence/saveFile.js";
import { loadGames, writeSave, createGame, renameGame, deleteGame, NAME_MAX } from "./persistence/save.js";
import { createAudio } from "./audio/audio.js";
import { createDiscoveries } from "./app/discoveries.js";
import { createTours } from "./app/tours.js";
import { createHuntSession } from "./app/huntSession.js";

const canvas = document.getElementById("world");
const params = new URLSearchParams(location.search);

const game = {
  session: null, // active fishing session (plain data)
  sessionResult: null,
  moveTarget: null,
  walking: false,
  ride: { speed: 0, steer: 0 },
  travelling: false,
  elapsed: 0,
  menu: !params.has("debug") || params.has("title"),
  menuBusy: false,
  autosaveMs: 0,
  charge: null, // { value 0..1, mouse, byMouse } while a cast is charging
  speedMult: 1, // walking speed factor (sneaking with a weapon)
  flashlight: false, // runtime only; deliberately omitted from saves
  hunt: null, // the hunting director and its animals (js/game/hunting.js), made on first use
  knock: 0, // seconds left of a bear's knock-down: input is ignored, the camera shakes
  pendingNote: null, // a sighting note waiting for the legend card to close
  bow: { aiming: false, aimTime: 0, reload: 0, x: 0, z: 0, mouse: false, blocked: false },
};

// --- Persistence -----------------------------------------------------------
const AUTOSAVE_MS = 10 * 60 * 1000;
let games = new Map(); // game number -> { save, name }
let gameId = 1; // the game being played
let saveWrites = Promise.resolve();
let revision = 0, savedRevision = 0;
let unsavedMs = 0; // active play since the last successful write
const LEAVE_SAVE_MS = 30 * 1000;
const progressChanged = () => { revision++; };
const gameEntry = id => games.get(id) ?? { save: null, name: "" };
const gameName = id => games.get(id)?.name || `Game ${id}`;

function saveNow() {
  const id = gameId;
  const snapshot = serialize(state, rng);
  const snapshotRevision = revision;
  const write = saveWrites.then(async () => {
    await writeSave(snapshot, id);
    games.set(id, { ...gameEntry(id), save: snapshot });
    savedRevision = snapshotRevision;
    unsavedMs = 0;
  });
  saveWrites = write.catch(() => {}); // A failed write must not stop the next save.
  return write;
}

/** Safety net when the tab or app goes away (phones kill background apps without warning). It saves only after
 * real progress, so peeking into a game doesn't change its save. */
function saveOnLeave() {
  if (game.menu || (revision === savedRevision && unsavedMs < LEAVE_SAVE_MS)) return Promise.resolve();
  return saveNow().catch(err => console.warn("Save on leave failed:", err));
}
// Desktop shell: the window's X button / Alt+F4 waits for this save before the app exits.
window.desktop?.onBeforeClose?.(() => saveOnLeave());

// --- Audio: starts on the first user gesture (browser autoplay rules) ----------
const audio = createAudio();
for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => audio.init(), { capture: true });

// --- Button feedback: a soft tick on hover everywhere, a wooden click in the menus (other buttons have own sounds).
const buttonAt = e => e.target instanceof Element ? e.target.closest("button:not(:disabled)") : null;
addEventListener("pointerover", e => {
  const button = e.pointerType === "mouse" && buttonAt(e);
  if (button && !button.contains(e.relatedTarget) && button.closest(".title-screen, dialog, .hud-buttons, .tour-card")) audio.play("hover");
});
addEventListener("click", e => {
  if (buttonAt(e)?.closest(".title-screen, .game-menu-dialog, #settings-dialog, #guide-dialog, #btn-game-menu, .tour-skip, .close")) audio.play("click");
}, { capture: true });
// The focus ring is for keyboard navigation only, not for the button a dialog focuses by itself.
addEventListener("keydown", e => { if (e.code === "Tab" && (isTextField(e.target) || !tabIsGameKey())) document.body.classList.add("keyboard-nav"); }, { capture: true });
addEventListener("pointerdown", () => document.body.classList.remove("keyboard-nav"), { capture: true });

function buyBoat() {
  if (!economy.buyBoat(state)) return;
  ui.toast("The boat is yours! Sail offshore or survey the wreck at the old pier.");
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

// --- UI handlers ------------------------------------------------------------
const ui = createUI({
  onAction: () => input.queueInteract(),
  // A closed dialog hands focus back to the button that opened it. The canvas is not
  // focusable, so drop that focus unless the player got there by tabbing (keyboard a11y).
  onDialogClosed: () => {
    const a = document.activeElement;
    if (a instanceof HTMLElement && a !== document.body && !a.closest("dialog[open]") && !a.matches(":focus-visible")) a.blur();
    flushQueuedToasts();
  },
  readRumours: species => {
    const learned = clues.learnFromRumour(state, species, false);
    if (!learned.length) return;
    progressChanged();
    queueToast(() => ui.toast(`Nell's rumours taught you something about ${learned.length} creature${learned.length > 1 ? "s" : ""}. Check the collection board.`));
  },
  sellOne(uid, rate = 1) {
    const game0 = gameCount();
    const v = economy.sellOne(state, uid, rate);
    if (v) { ui.toast(`Sold for ${v} coins`); audio.play("coin"); afterChange(); tourEvent("shop"); soldGame(game0); }
  },
  sellAll(rate = 1) {
    const game0 = gameCount();
    const v = economy.sellAll(state, rate);
    if (v) { ui.toast(`Sold everything for ${v} coins`); audio.play("coin"); setTimeout(() => audio.play("coin"), 140); afterChange(); tourEvent("shop"); soldGame(game0); }
  },
  buyVehicle(id) {
    if (!economy.buyVehicle(state, id)) { audio.play("denied"); return; }
    ui.toast(`${content.VEHICLES[id].name} ready in the garage yard`);
    audio.play("buy");
    afterChange();
  },
  moveCoolerFish(uid, destination) {
    if (!truckWithin(2.8) || !economy.moveCoolerFish(state, uid, destination === "cooler")) return;
    audio.play("ui");
    afterChange();
  },
  sellCooler(rate = 1) {
    if (!truckCanSell()) return;
    const game0 = gameCount();
    const value = economy.sellCooler(state, rate);
    if (value) { ui.toast(`Cooler sold for ${value} coins`); audio.play("coin"); afterChange(); tourEvent("shop"); soldGame(game0); }
  },
  onTourSkip: () => askSkipTour(),
  buyBait(id, shopId) {
    const bait = baits.BAITS_BY_ID[id];
    if (!economy.buyBait(state, id, shopId)) { audio.play("denied"); return; }
    ui.toast(`${bait.stack} ${bait.name} added${state.bait.equipped === id ? " and equipped" : ""}`);
    audio.play("buy"); afterChange();
  },
  cycleBait,
  equipBait(id) {
    if (!baits.equipBait(state.bait, id)) return;
    ui.toast(`${baits.BAITS_BY_ID[id].name} on the hook`);
    audio.play("ui"); afterChange();
  },
  buyGear(slot) {
    if (economy.buyGear(state, slot)) {
      ui.toast(`Equipped ${content.GEAR[slot][state.gear[slot]].name}`);
      audio.play("buy"); afterChange();
    }
  },
  buyBag() {
    if (economy.buyBag(state)) { ui.toast(`${content.BAGS[state.bag].name}: ${economy.bagCapacity(state)} slots`); audio.play("buy"); afterChange(); }
  },
  claimMilestone(id) {
    if (!claimMilestone(state, id)) { audio.play("denied"); return; }
    const m = content.MILESTONES.find(x => x.id === id);
    ui.toast(`${m.name} claimed! ${m.reward}`);
    audio.play("levelup");
    renderer.setMilestones(milestoneEffects(state));
    afterChange();
  },
  mountTrophy(uid, slot) {
    const fish = state.inventory.find(f => f.uid === uid);
    if (!fish || !economy.mountTrophy(state, uid, slot)) { audio.play("denied"); return; }
    ui.toast(`${content.FISH_BY_ID[fish.speciesId].name} is on the trophy shelf`);
    audio.play("record"); afterChange();
  },
  unmountTrophy(slot) {
    if (!economy.unmountTrophy(state, slot)) { ui.toast("Your bag is full — make room first"); audio.play("denied"); return; }
    ui.toast("Trophy back in your bag"); audio.play("ui"); afterChange();
  },
  handIn(id) {
    const order = orders.activeOrders(state).find(o => o.id === id);
    const res = orders.handIn(state, id);
    if (!res) { audio.play("denied"); return; }
    ui.toast(`Order done: ${orders.orderText(order)} · +${res.coins} coins, +${res.xp} XP`);
    audio.play("coin"); setTimeout(() => audio.play("coin"), 140);
    if (res.levels > 0) announceLevelUp(res.levels);
    afterChange();
  },
  payProject(id, amount) {
    const res = projectsLogic.pay(state, id, amount);
    if (!res) { audio.play("denied"); return; }
    ui.toast(`${content.PROJECT_BY_ID[id].name}: ${res.paid.toLocaleString("en-US")} coins paid in`);
    audio.play("coin");
    projectEvents(res.events);
    afterChange();
  },
  handInProject(id, reqId, uid) {
    const res = projectsLogic.handIn(state, id, reqId, uid);
    if (!res) { audio.play("denied"); return; }
    const item = res.item, name = (item.kind === "game" ? content.GAME_BY_ID : content.FISH_BY_ID)[item.speciesId]?.name ?? "catch";
    ui.toast(`${content.PROJECT_BY_ID[id].name}: ${name} handed in`);
    audio.play("pickup");
    projectEvents(res.events);
    afterChange();
  },
  toggleRumour(id) {
    const changed = state.rumour?.speciesId === id ? rumours.unpinRumour(state) : rumours.pinRumour(state, id);
    if (changed) { audio.play("ui"); progressChanged(); }
    if (changed && state.rumour?.speciesId === id) learnClue(clues.speciesById(id), clues.PIN_FACTS, { queue: true });
  },
  learnSkill(id) {
    if (!skills.learn(state, id)) { audio.play("denied"); return; }
    const s = content.SKILLS_BY_ID[id];
    ui.toast(`${s.name} ${skills.rankOf(state, id)} / ${s.max}`);
    audio.play("buy"); afterChange();
  },
  respec() {
    const cost = skills.respecCost(state);
    if (skills.respec(state)) { ui.toast(`Skills refunded for ${cost} coins — spend your points again (press K)`); audio.play("unlock"); afterChange(); }
  },
  getPrefs: () => audio.prefs,
  setPref: (name, value) => audio.setPref(name, value),
  onDialogOpened: () => audio.play("open"),
  sleep: goToSleep,
  buyPermit,
  onCatchContinue: closeCatchCard,
  buyWeapon(id) {
    if (!huntLogic.buyWeapon(state, id)) { audio.play("denied"); return; }
    audio.play("buy");
    state.huntTour = huntTour.startHuntTour(id) ?? state.huntTour; // Hugo walks every new hunter through a first hunt
    if (state.huntTour?.weapon === id) queueToast(() => showHuntIntro(id));
    else ui.toast(`The ${content.WEAPONS[id].name} is yours and in your hands!`);
    afterChange();
  },
  selectTool: (...args) => selectTool(...args),
  npcPortrait,
});

function closeCatchCard() {
  if (!ui.catchVisible()) return;
  if (!ui.catchReady()) { game.closeCatchWhenReady = true; return; } // E during the short guard still counts, once the card is ready
  game.closeCatchWhenReady = false;
  ui.hideCatchResult();
  game.session = null;
  audio.play("ui");
  if (game.pendingLetter) { startReveal(game.pendingLetter); game.pendingLetter = null; }
  if (game.pendingNote) { showNote(game.pendingNote); game.pendingNote = null; }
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

/** Toast newly reached collection milestones and update their rewards in the world. */
function checkMilestones() {
  const key = `${state.discovered.length}/${Object.keys(state.huntLog).length}`; // fish discovered, game species hunted
  if (game.milestoneKey === key) return;
  const done = doneMilestones(state).map(m => m.id);
  if (game.milestoneKey !== undefined) {
    for (const m of doneMilestones(state)) if (!game.milestonesDone.includes(m.id)) {
      setTimeout(() => { ui.toast(`Milestone reached: ${m.name}! Claim it at the collection board at home.`); audio.play("record"); }, 1200);
    }
  }
  game.milestoneKey = key;
  game.milestonesDone = done;
  renderer.setMilestones(milestoneEffects(state));
  renderer.setWallboard(state.discovered);
  ui.refreshOpenPanels();
}

/** Stage-ups and the finish of a village project (js/game/projects.js): a toast and a sound each. */
function projectEvents(events) {
  for (const ev of events) {
    const project = content.PROJECT_BY_ID[ev.id];
    if (ev.type === "stage" && !events.some(e => e.type === "done")) { ui.toast(`${project.name}: ${ev.name}`); setTimeout(() => audio.play("chime"), 160); }
    if (ev.type === "done") {
      ui.toast(`${project.name} is finished! The village thanks you.`);
      audio.play("unlock"); setTimeout(() => audio.play("levelup"), 300);
    }
  }
}
/** World effects of projects: finished piers become walkable decks, and the stage visuals are redrawn. */
function syncProjects() {
  terrain.setExtraDecks(projectsLogic.projectDecks(state));
  renderer.setProjects(state);
}

function afterChange() {
  syncProjects();
  ui.refreshOpenPanels();
  renderer.setWallboard(state.discovered);
  renderer.setTrophies(state.trophies);
  renderer.setHuntExhibit(state.huntLog);
  progressChanged();
}

const input = createInput({
  canvas,
  joystick: document.getElementById("joystick"),
  knob: document.getElementById("joystick-knob"),
  reelPad: document.getElementById("fishing"),
  castButton: document.getElementById("cast-btn"),
});
const renderer = createRenderer(canvas);
const life = createLife(); // villager rounds and wildlife behaviour (drawn by render/life.js)
const { queueToast, flushQueuedToasts, clearQueuedToasts, learnClue, readLetter, rollLetterCatch, startReveal, endReveal, openSecret, keeperLine, showNote } = createDiscoveries({ game, ui, audio, input, renderer, afterChange, progressChanged });
addEventListener("resize", () => renderer.resize());

const markTouch = () => document.body.classList.add("touch");
// Phones: play full-screen (no status bar) and in landscape. The installed app already launches full-screen
// (manifest display); in a browser tab, a tap asks for it again whenever the player has left full-screen.
function goFullscreen() {
  if (!document.body.classList.contains("touch") || document.fullscreenElement || matchMedia("(display-mode: fullscreen)").matches) return;
  document.documentElement.requestFullscreen?.({ navigationUI: "hide" })
    .then(() => screen.orientation?.lock?.("landscape"))
    .catch(() => {});
}
addEventListener("click", goFullscreen, { capture: true });
addEventListener("touchend", goFullscreen, { capture: true, passive: true });
addEventListener("pointerdown", () => { screen.orientation?.lock?.("landscape").catch(() => {}); }, { once: true });
if (matchMedia("(pointer: coarse)").matches || params.has("touch")) markTouch();
addEventListener("touchstart", markTouch, { once: true, passive: true });

// --- Main and pause menus --------------------------------------------------
const gameMenu = createGameMenu({
  onNewGame: newGame,
  onRequestLoad: showLoad,
  onLoad: loadGame,
  onExport: exportGameFile,
  onImport: importGameFile,
  onRename: editGameName,
  onDelete: removeGame,
  onSettings: () => ui.openSettings(),
  onPause: pauseGame,
  onResume: () => input.releaseAll(),
  onSave: saveManually,
  onMainMenu: returnToTitle,
  onQuit: quitGame,
});

const { tourEvent, talkToGuide, askSkipTour, tourTip, gameCount, soldGame, huntTourEvent, showHuntIntro, huntTourTip, nearestAnimal, observeHuntTour } = createTours({ game, ui, audio, gameMenu, progressChanged, saveNow, queueToast });

// --- Map and minimap -------------------------------------------------------
const permitsFor = s => [content.FREE_WATER, ...s.permits];

const WAYPOINT_REACHED = 4;
const mapView = createMapView(document.getElementById("map-dialog"), {
  onSetWaypoint: ({ x, z }) => { state.waypoint = { x, z }; progressChanged(); mapView.render(mapViewData()); },
  onClearWaypoint: () => { state.waypoint = null; progressChanged(); mapView.render(mapViewData()); },
});
const minimapEl = document.getElementById("minimap");
const minimap = createMinimap(minimapEl);
document.getElementById("btn-map").insertAdjacentHTML("afterbegin", ICONS.map);
document.getElementById("btn-map").addEventListener("click", () => { if (canOpenMap()) openMap(); });
const flashlightButton = document.getElementById("btn-flashlight");
flashlightButton.insertAdjacentHTML("afterbegin", ICONS.flashlight);
flashlightButton.addEventListener("click", toggleFlashlight);
document.getElementById("btn-orders").insertAdjacentHTML("afterbegin", ICONS.board);
document.getElementById("btn-orders").addEventListener("click", openOrders);

/** Village orders and rumours (key O or the HUD button), same as reading Nell's notice board. */
function openOrders() {
  if (game.menu || game.session || gameMenu.anyDialogOpen() || ui.anyDialogOpen() || mapView.isOpen()) return;
  orders.ensureOrders(state);
  state.ordersSeenDay = state.day;
  ui.openOrders();
  tourEvent("orders"); // the O key and HUD button read the same board as Nell
}

function toggleFlashlight() {
  if (game.menu || game.travelling || gameMenu.anyDialogOpen() || ui.anyDialogOpen() || mapView.isOpen()) return;
  if (state.player.area !== "mine" && !["dusk", "night"].includes(timeBucket(state.timeMs))) {
    ui.toast("It's bright enough.");
    return;
  }
  if (state.riding || state.player.area === "home") {
    if (game.flashlight) game.flashlight = false;
    else ui.toast(state.riding ? "Dismount to use the flashlight." : "Not indoors.");
  } else game.flashlight = !game.flashlight;
  flashlightButton.setAttribute("aria-pressed", String(game.flashlight));
}
const canOpenMap = () => state.player.area !== "mine" && !game.menu && !game.travelling && !game.session && !gameMenu.anyDialogOpen() && !ui.anyDialogOpen();
function mapViewData() {
  const p = state.player;
  const vehicles = Object.keys(content.VEHICLES).flatMap(kind => {
    const pose = state.riding === kind ? p : state.parked[kind];
    return pose ? [{ kind, x: pose.x, z: pose.z, facing: pose.facing }] : [];
  });
  return { player: { x: p.x, z: p.z, facing: p.facing }, vehicles, waypoint: state.waypoint, permits: permitsFor(state), secretsFound: state.secretsFound, rumour: rumours.pinnedSpecies(state),
    mine: mineOpen(state) ? { x: MINE_DOOR.x, z: MINE_DOOR.z } : null }; // the Old Mine's door, marked once the project opens it
}
document.getElementById("hotbar").addEventListener("click", () => tourEvent("hotbar")); // any quick slot counts for the tour
function openMap() { input.releaseAll(); mapView.render(mapViewData()); mapView.open(); tourEvent("map"); }
function updateMinimap() {
  const show = !game.menu && !game.session && state.player.area === "land";
  if (minimapEl.hidden === show) minimap.setVisible(show);
  if (show) minimap.render(mapViewData());
}
/** Clears the pin once the player walks up to it. */
function checkWaypoint() {
  const w = state.waypoint, p = state.player;
  if (!w || p.area !== "land" || Math.hypot(w.x - p.x, w.z - p.z) > WAYPOINT_REACHED) return;
  state.waypoint = null;
  progressChanged();
  audio.play("chime");
}

function setGameState(data) {
  const next = data ? deserialize(data) : createState();
  setRun(next, createRng(next.rngSeed));
  revision = savedRevision = unsavedMs = 0;
  Object.assign(game, {
    session: null, sessionResult: null, moveTarget: null, walking: false, travelling: false, charge: null,
    ride: { speed: 0, steer: 0 }, autosaveMs: 0, ordersSeen: false, milestoneKey: undefined, weather: null, tourLost: false,
    pendingLetter: null, closeCatchWhenReady: false, reveal: null, secretBusy: false,
    hunt: null, landHunt: null, mineHunt: null, huntRng: null, pendingNote: null, stalkTip: false, rebuffTip: false, knock: 0, bow: { aiming: false, aimTime: 0, reload: 0, x: 0, z: 0, mouse: false, blocked: false }, speedMult: 1, flashlight: false, woundTip: false, scareTips: { n: 0, last: -Infinity, cause: null, since: -Infinity },
  });
  document.getElementById("btn-flashlight")?.setAttribute("aria-pressed", "false");
  clearQueuedToasts();
  ui.bind(state);
  ui.hideCatchResult();
  renderer.setWallboard(state.discovered);
  renderer.setTrophies(state.trophies);
  renderer.setHuntExhibit(state.huntLog);
  renderer.setOwned(state);
  syncProjects();
  renderer.setMilestones(milestoneEffects(state));
  renderer.setKeepsakes(secretsLogic.keepsakes(state));
  input.releaseAll();
}

function startGame(data) {
  setGameState(data);
  game.menu = false;
  gameMenu.closeLoad();
  gameMenu.hideTitle();
  audio.play("open");
}

async function newGame() {
  if (!game.menu || game.menuBusy) return;
  game.menuBusy = true;
  gameMenu.setBusy(true);
  try {
    await saveWrites;
    // Written right away under its own number, so Load Game finds it before the first autosave.
    const fresh = createState();
    fresh.tutorial = tutorial.startTutorial(); // only a New Game gets Wren's tour
    const snapshot = serialize(fresh, null);
    let saved = true;
    try {
      gameId = await createGame(snapshot);
      games.set(gameId, { save: snapshot, name: "" });
    } catch (err) {
      console.warn("Could not save the new game:", err);
      gameId = Date.now(); // a number no existing game uses, should storage start working again
      saved = false;
    }
    startGame(snapshot);
    if (!saved) ui.toast("Saving is not working right now.");
  } finally {
    game.menuBusy = false;
    gameMenu.setBusy(false);
  }
}

/** Every saved game, the most recently saved first. */
function savedGames() {
  return [...games].map(([id, { save }]) => ({ id, save, savedAt: Number(save.savedAt) || 0, old: !isCurrentSave(save) }))
    .sort((a, b) => b.savedAt - a.savedAt);
}

/** Saves from before the open world are listed but cannot be loaded (they stay in storage untouched). */
function loadMenuGames() {
  return savedGames().map(({ id, save, savedAt, old }) => {
    if (old) return { id, name: gameName(id), savedAt, old: true };
    const preview = deserialize(save);
    return { id, name: gameName(id), savedAt, level: skills.levelOf(preview.xp), location: regionName(preview.player) };
  });
}

function showLoad() {
  if (game.menu && !game.menuBusy) gameMenu.openLoad(loadMenuGames());
}

function loadGame(id) {
  const data = games.get(id)?.save;
  if (!game.menu || game.menuBusy || !data || !isCurrentSave(data)) return;
  gameId = id;
  startGame(data);
}

/** Download the stored (last saved) data of a game; the title screen is the only place it is reachable. */
function exportGameFile(id) {
  const save = games.get(id)?.save;
  if (!game.menu || game.menuBusy || !save) return;
  try {
    const { filename, text } = exportSaveFile({ id, save, name: games.get(id).name });
    downloadTextFile(filename, text);
    gameMenu.setLoadStatus(`Exported ${gameName(id)} as a file.`);
  } catch (err) {
    console.warn("Could not export the game:", err);
    gameMenu.setLoadStatus("Could not export the game. Try again.", true);
  }
}

/** Always adds a new game (never overwrites one) from a picked save file. */
async function importGameFile(file) {
  if (!game.menu || game.menuBusy) return;
  game.menuBusy = true;
  gameMenu.setBusy(true);
  try {
    const parsed = file.size > IMPORT_MAX_BYTES ? { ok: false, error: "That file is too big to be a save (5 MB at most)." } : parseSaveFile(await file.text());
    if (!parsed.ok) { gameMenu.setLoadStatus(parsed.error, true); return; }
    const save = Number.isFinite(parsed.save.savedAt) ? parsed.save : { ...parsed.save, savedAt: Date.now() };
    await saveWrites;
    const id = await createGame(save);
    const name = parsed.name ? await renameGame(id, parsed.name) : "";
    games.set(id, { save, name });
    gameMenu.setHasSaves(true);
    gameMenu.setBusy(false);
    gameMenu.openLoad(loadMenuGames(), id, "load-game");
    gameMenu.setLoadStatus(`Imported ${gameName(id)}.`);
  } catch (err) {
    console.warn("Could not import the game:", err);
    gameMenu.setLoadStatus("Could not import that file. Try again.", true);
  } finally {
    game.menuBusy = false;
    gameMenu.setBusy(false);
  }
}

async function editGameName(id) {
  if (!game.menu || game.menuBusy || !games.has(id)) return;
  game.menuBusy = true;
  try {
    const name = await gameMenu.askName({ value: gameName(id), placeholder: `Game ${id}`, maxLength: NAME_MAX });
    if (name === null) return;
    gameMenu.setBusy(true);
    await saveWrites;
    // The prefilled default is not a custom name.
    const stored = await renameGame(id, name.trim() === `Game ${id}` ? "" : name);
    games.set(id, { ...gameEntry(id), name: stored });
    gameMenu.setBusy(false);
    gameMenu.openLoad(loadMenuGames(), id);
  } catch (err) {
    console.warn("Could not rename the game:", err);
    gameMenu.setLoadStatus("Could not rename the game. Try again.", true);
  } finally {
    game.menuBusy = false;
    gameMenu.setBusy(false);
  }
}

async function removeGame(id) {
  if (!game.menu || game.menuBusy || !games.has(id)) return;
  game.menuBusy = true;
  try {
    const confirmed = await gameMenu.confirm({
      title: `Delete ${gameName(id)}?`,
      message: "Its save is removed for good. Other games are kept.",
      confirmLabel: "Delete",
    });
    if (!confirmed) return;
    gameMenu.setBusy(true);
    await saveWrites;
    await deleteGame(id);
    games.delete(id);
    gameMenu.setBusy(false);
    gameMenu.setHasSaves(games.size > 0);
    gameMenu.openLoad(loadMenuGames()); // stays open when empty: Import is still there
  } catch (err) {
    console.warn("Could not delete the game:", err);
    gameMenu.setLoadStatus("Could not delete the game. Try again.", true);
  } finally {
    game.menuBusy = false;
    gameMenu.setBusy(false);
  }
}

function pauseGame() {
  if (game.menu || game.menuBusy || game.travelling || ui.anyDialogOpen() || gameMenu.anyDialogOpen()) return;
  input.releaseAll();
  gameMenu.setSaveStatus("");
  gameMenu.openPause();
  audio.play("open");
}

async function saveManually() {
  if (game.menu || game.menuBusy || !gameMenu.pauseOpen()) return;
  game.menuBusy = true;
  gameMenu.setBusy(true);
  gameMenu.setSaveStatus("Saving…");
  try {
    await saveNow();
    gameMenu.setSaveStatus("Game saved.");
    audio.play("record");
    return true;
  } catch (err) {
    console.warn("Manual save failed:", err);
    gameMenu.setSaveStatus("Could not save the game. Try again.", true);
    return false;
  } finally {
    game.menuBusy = false;
    gameMenu.setBusy(false);
  }
}

/** Desktop shell only: from the pause menu save first, from the title screen just quit. */
async function quitGame() {
  if (!window.desktop || game.menuBusy) return;
  if (gameMenu.pauseOpen() && !(await saveManually())) return;
  window.desktop.quit();
}

async function returnToTitle() {
  if (game.menu || game.menuBusy || !gameMenu.pauseOpen()) return;
  game.menuBusy = true;
  try {
    await saveWrites;
    if (revision !== savedRevision) {
      const confirmed = await gameMenu.confirm({
        title: "Return to the main menu?",
        message: "Progress since your last save will be lost.",
        confirmLabel: "Return to Main Menu",
      });
      if (!confirmed) return;
    }
    game.menu = true;
    gameMenu.closePause();
    setGameState();
    gameMenu.showTitle({ hasSaves: games.size > 0 });
  } finally {
    game.menuBusy = false;
  }
}

addEventListener("keydown", e => {
  const consume = () => { e.stopImmediatePropagation(); e.preventDefault(); input.cancelInteract(); };
  if (e.target instanceof HTMLInputElement && e.target.type === "text") return; // typing a save name
  if (handleLetterKey(e)) { e.stopImmediatePropagation(); input.cancelInteract(); return; } // E or Esc puts a letter away
  if (!e.repeat && mapView.handleKey(e)) { consume(); return; }
  if (mapView.isOpen()) return; // the map owns the keyboard while open
  if (gameMenu.anyDialogOpen() && !ui.anyDialogOpen()) {
    if (e.code === "KeyE" && !e.repeat) { consume(); gameMenu.activateDialog(); }
    return;
  }
  if (game.menu && !ui.anyDialogOpen()) {
    if (e.code === "KeyE" && !e.repeat) { consume(); gameMenu.activateTitle(); }
    else e.stopImmediatePropagation(); // Focused title buttons retain normal Enter and Space activation.
    return;
  }
  if (e.code === "KeyE" && !e.repeat && (ui.catchVisible() || ui.anyDialogOpen())) {
    if (ui.catchVisible()) closeCatchCard();
    else ui.dialogPrimary();
    consume();
    return;
  }
  if (e.code !== "Escape" || e.repeat || ui.anyDialogOpen()) return;
  if (ui.closeBaitPicker()) { consume(); return; }
  if (ui.catchVisible()) closeCatchCard();
  else if (game.session?.practice) game.session = null;
  else { pauseGame(); }
  consume();
}, { capture: true });

// Panel keys toggle: the key that opens a panel also closes it (like Esc). With another panel open, its key swaps to it.
const isTextField = t => t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && /^(text|search|number|email|url|password)$/.test(t.type));
const PANEL_KEYS = { KeyI: () => ui.openBag(), Tab: () => ui.openBag(), KeyK: () => ui.openSkills(), KeyO: openOrders, KeyC: openCooler, KeyM: () => { if (canOpenMap()) openMap(); } };
/** Tab belongs to the game only while playing with no dialog, except the bag, which Tab closes again. */
const tabIsGameKey = () => !game.menu && !gameMenu.anyDialogOpen() && !mapView.isOpen() && (!ui.anyDialogOpen() || ui.keyPanelOpen() === "bag");
addEventListener("keydown", e => {
  if (e.code !== "Tab" || e.ctrlKey || e.altKey || e.metaKey || isTextField(e.target) || !tabIsGameKey()) return;
  e.preventDefault(); // no browser focus-cycling over the HUD while playing
}, { capture: true });
addEventListener("keydown", e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || mapView.isOpen() || game.menu || gameMenu.anyDialogOpen() || game.session || isTextField(e.target)) return;
  const open = ui.keyPanelOpen();
  if (open && PANEL_KEYS[e.code]) {
    // An unavailable cooler shortcut must leave the panel already open untouched.
    if (e.code === "KeyC" && open !== "cooler" && !truckWithin(2.8)) return;
    if (e.code === "Tab" && open !== "bag") return; // Tab keeps cycling focus inside the other panels
    e.preventDefault();
    ui.closeKeyPanel();
    const ownKeys = { bag: ["KeyI", "Tab"], skills: ["KeyK"], orders: ["KeyO"], cooler: ["KeyC"] }[open];
    if (!ownKeys.includes(e.code)) PANEL_KEYS[e.code]();
    return;
  }
  if (ui.anyDialogOpen()) return;
  if (e.code === "KeyI" || e.code === "Tab" || e.code === "KeyB") tourEvent("hotbar");
  if (/^Digit[1-6]$/.test(e.code) && ui.activateSlot(Number(e.code.at(-1)))) { e.preventDefault(); return; }
  if (PANEL_KEYS[e.code]) { PANEL_KEYS[e.code](); return; }
  if (e.code === "KeyB" && ui.baitPickerOpen()) { ui.closeBaitPicker(); return; } // B closes the picker the HUD button opened (a peek just cycles)
  if (e.code === "KeyB" && !game.travelling && !state.riding && state.player.area !== "home") cycleBait();
  if (e.code === "KeyQ" && !game.travelling && !state.riding) cycleTool();
  if (e.code === "KeyH" && state.riding && !game.travelling) {
    audio.vehicleCue(state.riding, state.riding === "bike" ? "bell" : "horn");
  }
});

addEventListener("keydown", e => {
  if (e.code !== "KeyF" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || isTextField(e.target)) return;
  if (game.menu || gameMenu.anyDialogOpen() || ui.anyDialogOpen() || ui.catchVisible() || mapView.isOpen()) return; // world keys wait for the catch card
  e.preventDefault();
  toggleFlashlight();
});

// Cheat: press X three times within a second for coins.
const cheatTaps = [];
addEventListener("keydown", e => {
  if (e.code !== "KeyX" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || game.menu || gameMenu.anyDialogOpen()) return;
  const now = performance.now();
  cheatTaps.push(now);
  while (cheatTaps.length && now - cheatTaps[0] > 1000) cheatTaps.shift();
  if (cheatTaps.length < 3) return;
  cheatTaps.length = 0;
  state.coins += content.CHEAT_COINS;
  ui.toast(`Cheat: +${content.CHEAT_COINS} coins`);
  audio.play("coin");
  afterChange();
});

// --- Weather -----------------------------------------------------------------
const weatherNow = () => game.forcedWeather ?? weather.currentWeather(state);
const WEATHER_NEWS = {
  clear: "The skies clear up.",
  rain: "Rain is falling — fish bite faster, and tench are about!",
  fog: "Fog rolls in — rare fish rise, grayling and moonfish too.",
  storm: "A storm! Wild fights, rare fish — garfish and great whites hunt.",
};
function announceWeather(wx) { ui.toast(WEATHER_NEWS[wx]); }

const { TOUCH, inMine, huntWind, armedWeapon, cycleTool, selectTool, updateBow, aimView, stepHunt, bundleNear, pickUpBundle, allBundles, bundleLabel, KNOCK_S } = createHuntSession({ game, ui, audio, input, renderer, afterChange, progressChanged, announceLevelUp, weatherNow, huntTourEvent, readLetter, showNote });

// --- Interactions ------------------------------------------------------------
const coolerButton = document.getElementById("btn-cooler");
coolerButton.innerHTML = ICONS.crate;
coolerButton.addEventListener("click", openCooler);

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
  else audio.play("ui");
  progressChanged();
}

function dismountVehicle() {
  const { player, riding } = state;
  const spot = findDismount(state);
  if (!spot) { ui.toast("Move to open ground to get off"); return; }
  state.parked[riding] = { x: player.x, z: player.z, facing: player.facing };
  Object.assign(player, spot);
  state.riding = null;
  game.moveTarget = null;
  game.ride = { speed: 0, steer: 0 };
  if (riding === "truck") audio.vehicleCue(riding, "door");
  else audio.play("ui");
  progressChanged();
}

function travel(to) {
  if (state.riding) { ui.toast("Get off first"); return; }
  game.travelling = true;
  audio.play(["home", "mine"].includes(to.area) || ["home", "mine"].includes(state.player.area) ? "door" : "boat");
  ui.fade(true);
  setTimeout(() => {
    state.player.x = to.x; state.player.z = to.z; state.player.area = to.area;
    state.player.facing = to.facing ?? (to.area === "offshore" ? 0 : Math.PI);
    if (to.area === "trench") ui.toast("The Deep Trench. Hold on tight: the sea is rough out here.");
    if (to.area === "mine") ui.toast("The Old Mine. It is dark and still down here. A flashlight helps (F).");
    game.moveTarget = null;
    progressChanged();
    setTimeout(() => { ui.fade(false); game.travelling = false; }, 250);
  }, 500);
}

function interact(it) {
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
      ui.openShop(state, { shop: it.shop, coolerNearby: truckCanSell(), line: keeperLine(it.shop) });
      if (it.shop.endsWith("Kiosk")) tourEvent("kiosk");
      if (!state.inventory.length && it.shop === "store") tourEvent("shop"); // nothing to sell: seeing the shop is enough
      break;
    case "board": ui.openBoard(it.section); break;
    case "trophies": ui.openTrophies(); break;
    case "bed": ui.openSleep(state); break;
    case "quests": openOrders(); tourEvent("orders"); break;
    case "guide": talkToGuide(); break;
    case "villager": {
      const { line, clue } = life.talk(it.id, state, weatherNow());
      if (line) ui.openSpeech(it.name, line, it.outfit);
      if (clue) learnClue(clues.speciesById(clue.speciesId), clue.facts, { queue: true });
      break;
    }
    case "secret": openSecret(it); break;
    case "bundle": pickUpBundle(it.bundle); break;
    case "enter": travel(TRAVEL.toHome); break;
    case "exit": travel(TRAVEL.fromHome); break;
    case "dock":
      if (state.boatOwned) travel(TRAVEL.toOffshore);
      else ui.openPurchase(state, {
        blocked: state.permits.includes("sea") ? null : "Buy the Sea Shore permit at the Permit Office first.",
        title: "Small Fishing Boat", art: "boat", outfit: "sailor", price: content.BOAT_PRICE, confirmLabel: "Buy the boat", onConfirm: buyBoat,
        text: "A sturdy little sailboat, moored and ready. Own it for good and sail offshore for tuna, marlin and sharks.",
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
  }
}

/** The boarded door of the old mine in the mountains (a dynamic interaction: it only exists on land, next to the door). */
function mineDoorInteraction() {
  const p = state.player;
  if (p.area !== "land" || state.riding || Math.hypot(p.x - MINE_DOOR.x, p.z - MINE_DOOR.z) > MINE_DOOR.reach) return null;
  return { id: "enter_mine", type: "enterMine", area: "land", x: MINE_DOOR.x, z: MINE_DOOR.z, r: MINE_DOOR.reach, label: mineOpen(state) ? "Enter the Old Mine" : "Boarded-up mine door" };
}

function actionLabelFor(it) {
  if (it.type === "dock" && !state.boatOwned) return { label: state.permits.includes("sea") ? `Buy the boat — ${content.BOAT_PRICE} coins` : "Small boat — needs the Sea Shore permit", locked: !state.permits.includes("sea") || state.coins < content.BOAT_PRICE };
  if (it.type === "trawler" && !state.trawlerOwned) return { label: `${state.trawlerSurveyed ? "View trawler repair jobs" : "Survey the trawler wreck"}${state.boatOwned ? "" : " · needs the small boat"}`, locked: !state.boatOwned };
  if (it.type === "harpoon" && state.trawlerOwned && !state.harpoonOwned) return { label: "Harpoon rack · buy or practice", locked: false };
  if (it.type === "harpoon") return { label: "Harpoon practice", locked: !economy.canPracticeHarpoon(state) };
  if ((it.type === "board" || it.type === "enter") && claimable(state).length) return { label: `${it.label} · rewards to claim`, locked: false };
  if (it.type === "fish" && !fishing.locationOpen(state, it.location)) return { label: `${it.label} — needs ${fishing.missingGear(state, it.location).map(g => g.item.name).join(", ")}`, locked: true };
  if (it.type === "fish" && !state.harpoonOwned) return { label: `${it.label} — needs the ${content.HARPOON.name}`, locked: true };
  return { label: it.label, locked: false };
}

/** Roll a rumour, hunt and encounter for a cast into `location`; returns the session and its rumour target. */
function beginSession(location, mode, options = {}) {
  if (economy.bagFull(state)) ui.toast(`Bag full (${state.inventory.length}/${economy.bagCapacity(state)}) — catches will be released. Sell fish to make room.`);
  const bucket = timeBucket(state.timeMs);
  const wx = weatherNow();
  const bait = mode === "rod" ? state.bait.equipped : baits.DEFAULT_BAIT; // the harpoon takes no bait
  const stats = baits.applyBait(fishing.getStats(state, bucket, wx), bait, { location, bucket });
  const progress = bucketProgress(state.timeMs);
  const target = rumours.rumourAt(state, location, bucket, progress, wx, mode);
  const hunt = target?.legendary ? target : fishing.huntAt(state, location, bucket, progress, wx, mode);
  const guaranteed = target && state.rumour.misses >= rumours.rumourLimit(target) ? target : null;
  const session = fishing.startCast(rng, location, bucket, stats, hunt, mode, { ...options, guaranteed, bait });
  session.bait = bait; // spent when a fish bites (see updateSession); also the model on the hook
  session.rumourTarget = target?.id;
  session.weather = wx;
  game.session = session;
  game.moveTarget = null;
  game.tourLost = false;
  game.charge = null;
  return session;
}

/** A free cast that landed on water the player may fish: the session hangs on the landing point. */
function startFishing(aim) {
  const session = beginSession(aim.location, "rod", { spot: aim.zone, depth: aim.depth, pier: aim.pier });
  session.cast = { x: aim.x, z: aim.z, y: aim.y, facing: aim.facing, ox: aim.ox, oz: aim.oz };
  state.player.facing = aim.facing;
  audio.play("cast");
}

/** The harpoon spot at the trawler's bow: the player steps to it and the giants come to the bow. */
function startHarpoon(spot) {
  const session = beginSession(spot.location, "harpoon");
  session.spot = spot;
  state.player.x = spot.x; state.player.z = spot.z; state.player.facing = spot.facing;
  audio.play("ui");
}

// --- Free casting: the mouse aims, hold the mouse button / Space (or the cast button) to charge, release to cast --------------------------------
const SAME_AREA_TOAST = { land: "Aim at the water", offshore: "Aim off the boat, at the water", trench: "Aim off the boat, at the water" };

/** Released: a tap does nothing; land plops; water without a permit is a soft no; fishable water starts the session. */
function releaseCast(charge) {
  const p = state.player;
  if (charge < content.CAST.tapCharge) return;
  const aim = casting.aimAt(state, p.facing, charge);
  if (aim.kind === "land") {
    renderer.plop(aim);
    audio.play("plop");
    ui.toast(SAME_AREA_TOAST[p.area] ?? "Aim at the water");
  } else if (aim.kind === "locked") {
    ui.toast(`You need a fishing permit for ${aim.name} — visit the Permit Office`);
    audio.play("denied");
  } else if (!fishing.locationOpen(state, aim.location)) {
    ui.toast(content.LOCATION_GATES[aim.location].hint);
    audio.play("denied");
  } else startFishing(aim);
}

/** Mouse casting: the player faces the ground point under the mouse; the charge only sets the distance. */
function aimRodAtMouse(actions) {
  const p = state.player, g = renderer.pickGround(actions.pointer.x, actions.pointer.y);
  if (g && Math.hypot(g.x - p.x, g.z - p.z) > 0.4) p.facing = Math.atan2(g.x - p.x, g.z - p.z);
}

/** Turn on the spot while charging: movement input only changes the facing. */
function turnWhileCharging(actions) {
  if (!actions.move.x && !actions.move.y) return;
  const ax = renderer.screenAxes();
  const mx = ax.right.x * actions.move.x + ax.up.x * actions.move.y;
  const mz = ax.right.z * actions.move.x + ax.up.z * actions.move.y;
  state.player.facing = Math.atan2(mx, mz);
}

/** XP for a landed fish; level-ups earn a skill point each. */
function awardCatchXp(s) {
  const species = content.FISH_BY_ID[s.encounter.speciesId];
  const xp = skills.catchXp(species, s.encounter.rarity, s.encounter.sizeCm, {
    first: economy.isFirstCatch(state, s.encounter), perfect: s.hookQuality === "perfect", mult: fishing.getStats(state, s.bucket).xpMult,
  });
  const levels = skills.addXp(state, xp);
  if (levels > 0) announceLevelUp(levels);
  return xp;
}

function announceLevelUp(levels) {
  const level = skills.levelOf(state.xp);
  const run = state;
  setTimeout(() => {
    if (state !== run || game.menu) return;
    ui.toast(`Level ${level}! +${levels} skill point${levels > 1 ? "s" : ""} (press K)`);
    ui.levelUp();
    audio.play("levelup");
  }, 650);
}

function finishSession() {
  const s = game.session;
  let xp = 0;
  const lost = economy.updateStreak(state, s.outcome, s.encounter);
  if (lost) progressChanged();
  if (lost >= 2) setTimeout(() => ui.toast(`Streak of ${lost} lost`), 400);
  if (s.outcome === "caught") {
    xp = awardCatchXp(s);
    game.sessionResult = economy.addCatch(state, s.encounter);
    const readyOrders = () => orders.activeOrders(state).filter(o => orders.canHandIn(state, o)).length;
    const readyBefore = readyOrders();
    orders.recordCatch(state, s.encounter, s.location, s.bucket);
    rollLetterCatch(s);
    if (readyOrders() > readyBefore) setTimeout(() => ui.toast("Order complete! Claim it at the notice board."), 900);
    progressChanged();
    tourEvent("lake");
    audio.play(content.FISH_BY_ID[s.encounter.speciesId].legendary ? "legendcatch" : "catch");
    if (game.sessionResult.discovered) audio.play("discover");
    else if (game.sessionResult.newRecord) audio.play("record");
  } else {
    game.sessionResult = null;
    if (s.outcome !== "early") game.tourLost = true;
    if (s.outcome === "broke") audio.play("snap");
    else if (s.outcome !== "early") audio.play("lose");
  }
  if (s.outcome === "early") { ui.toast("Reeled in — nothing on the line yet."); game.session = null; return; }
  ui.showCatchResult(s, game.sessionResult, xp);
}

function updateSession(actions, dtMs) {
  const s = game.session;
  const stats = fishing.getStats(state, s.bucket, s.weather);
  if (ui.catchVisible()) return; // closed only by its Continue button or Esc
  if (s.practice && actions.interact) { game.session = null; return; }
  const reelIn = actions.interact && (s.phase === "cast" || s.phase === "wait");
  // Striking while waiting reels in an empty line, or spooks the fish if it was only nibbling.
  const hook = actions.hook && (s.phase === "bite" || s.phase === "harpoon" || (s.phase === "wait" && s.mode !== "harpoon"));
  if (reelIn || hook) {
    const ev = fishing.pressAction(s, rng, stats);
    if (ev === "hooked") audio.play("hook", s.hookQuality === "perfect");
    if (ev === "aim") audio.play("spout");
    if (ev === "throw") audio.play("throw");
    if (ev === "early" || ev === "spooked") { finishSession(); return; }
  }
  s.reelHeld = actions.reel && s.phase === "fight";
  const before = s.phase;
  const ev = fishing.updateFishing(s, dtMs, { reelHeld: s.reelHeld }, rng, stats);
  if (before === "cast" && s.phase === "wait") audio.play("plop");
  if (ev === "nibble") audio.play("nibble");
  if (ev === "secondwind") { audio.play("secondwind"); ui.toast("Second wind! The line holds."); }
  if (ev === "rage") audio.play("rage");
  if (["ink", "grab", "glow", "charge", "jolt"].includes(ev)) audio.play(ev);
  if (ev === "hit") audio.play("harpoonhit");
  if (ev === "swell") audio.play("splash");
  if (ev === "miss") audio.play("splash");
  if (s.practice && s.phase === "done") {
    if (ev === "practiced") {
      audio.play("harpoonhit");
      ui.toast("Practice complete. Two hits!");
    } else ui.toast("Out of harpoons. Try again at the rack.");
    game.session = null;
    return;
  }
  if (ev === "harpooned") { audio.play("hook", true); ui.toast("Harpooned! Now reel it in!"); }
  if (ev === "bite") {
    spendBait(s);
    if (rumours.recordRumourBite(state, s.rumourTarget, s.encounter.speciesId)) progressChanged();
    audio.play(content.FISH_BY_ID[s.encounter.speciesId].legendary ? "legendbite" : "bite");
    if (document.body.classList.contains("touch") && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(80);
  }
  if (s.phase === "done") {
    if (s.outcome === "caught" && s.encounter.speciesId === state.rumour?.speciesId) rumours.unpinRumour(state);
    finishSession();
  }
}

/** A real bite uses up one bait. A worm never runs out; an empty stack drops back to worms with a toast. */
function spendBait(s) {
  if (s.mode !== "rod" || s.practice || s.bait === baits.DEFAULT_BAIT) return;
  state.bait.stock = baits.consumeOnBite(state.bait.stock, s.bait);
  if ((state.bait.stock[s.bait] ?? 0) > 0) return;
  if (state.bait.equipped === s.bait) state.bait.equipped = baits.DEFAULT_BAIT;
  ui.toast(`Out of ${baits.BAITS_BY_ID[s.bait].name}: back to worms`);
}

const SLIDE_ANGLES = [0, 0.6, -0.6, 1.2, -1.2];

function updateMovement(actions, dt) {
  const p = state.player;
  let mx = 0, mz = 0, targetDistance = Infinity;
  if (actions.move.x || actions.move.y) {
    const ax = renderer.screenAxes();
    mx = ax.right.x * actions.move.x + ax.up.x * actions.move.y;
    mz = ax.right.z * actions.move.x + ax.up.z * actions.move.y;
    game.moveTarget = null;
  } else if (game.moveTarget) {
    const dx = game.moveTarget.x - p.x, dz = game.moveTarget.z - p.z;
    targetDistance = Math.hypot(dx, dz);
    if (targetDistance < 0.2) game.moveTarget = null;
    else { mx = dx / targetDistance; mz = dz / targetDistance; }
  }
  game.walking = false;
  if (state.riding) {
    if (driveVehicle(state, game.ride, mx, mz, dt, targetDistance)) game.moveTarget = null;
    return;
  }
  const len = Math.hypot(mx, mz);
  if (len < 0.01) return;
  const step = PLAYER_SPEED * game.speedMult * Math.min(1, len) * dt;
  const ux = mx / len, uz = mz / len;
  const ox = p.x, oz = p.z;
  // Try the wanted direction, then deflected ones so the player slides around corners and edges.
  for (const a of SLIDE_ANGLES) {
    const c = Math.cos(a), s = Math.sin(a);
    const nx = ox + (ux * c - uz * s) * step, nz = oz + (ux * s + uz * c) * step;
    if (isWalkable(nx, nz, p.area) && !(p.area === "land" && life.blocked(nx, nz, ox, oz))) { p.x = nx; p.z = nz; break; }
  }
  if (p.x === ox && p.z === oz) { game.moveTarget = null; return; }
  p.facing = Math.atan2(mx, mz);
  game.walking = true;
}

// --- Main loop -------------------------------------------------------------
let lastT = performance.now();
let wasActive = false;
document.addEventListener("visibilitychange", () => {
  wasActive = false;
  if (document.hidden) saveOnLeave();
});
addEventListener("pagehide", saveOnLeave);

/** Marmot whistles and jumping fish near the player become positional sounds. */
function cueLife(events) {
  const p = state.player, ax = renderer.screenAxes();
  for (const e of events) {
    const dx = e.x - p.x, dz = e.z - p.z;
    audio.wildlifeCue(e.type === "whistle" ? "marmot" : "splashJump", { distance: Math.hypot(dx, dz), pan: Math.max(-1, Math.min(1, (ax.right.x * dx + ax.right.z * dz) / 22)) });
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsedMs = Math.max(0, now - lastT);
  const dt = Math.min(0.05, elapsedMs / 1000);
  lastT = now;
  game.elapsed += dt;

  const actions = input.poll();
  if (game.closeCatchWhenReady && (!ui.catchVisible() || ui.catchReady())) {
    if (ui.catchVisible()) closeCatchCard(); else game.closeCatchWhenReady = false;
  }
  const active = !game.menu && !gameMenu.pauseOpen() && !document.hidden;
  const dialogOpen = ui.anyDialogOpen() || gameMenu.anyDialogOpen() || mapView.isOpen() || !active;
  if (active) {
    advanceTime(state, dt * 1000);
    if (wasActive) { game.autosaveMs += elapsedMs; unsavedMs += elapsedMs; }
    if (orders.ensureOrders(state)) ui.refreshOpenPanels();
    // A new day puts up new orders and rumours: one gentle toast per day (Nell's marker stays until the board is opened).
    if (game.ordersSeen && state.ordersSeenDay < state.day && game.ordersToastDay !== state.day) {
      game.ordersToastDay = state.day;
      ui.toast("New orders and rumours on the notice board");
    }
    game.ordersSeen = true;
    if (state.huntTour) observeHuntTour();
  }
  wasActive = active;
  checkMilestones();
  if (state.player.area === "home") renderer.setKeepsakes(secretsLogic.keepsakes(state)); // cheap: only rebuilt when the list changes

  if (game.reveal && active) {
    game.reveal.t += dt;
    if (game.reveal.t >= game.reveal.dur) endReveal();
  }
  const bucket = timeBucket(state.timeMs);
  if ((!(["dusk", "night"].includes(bucket) || state.player.area === "mine") || state.player.area === "home" || state.riding) && game.flashlight) {
    game.flashlight = false;
    flashlightButton.setAttribute("aria-pressed", "false");
  }
  const wx = weatherNow();
  if (game.weather !== wx) {
    if (game.weather && state.player.area !== "home") announceWeather(wx);
    game.weather = wx;
  }
  let finder = null, finderHunt = null, aim = null;
  const weapon = armedWeapon();
  // With the rod a mouse click on the world is a cast (like the bow's aim), not a walk target.
  const rodMouse = !weapon && !state.riding && state.player.area !== "home";
  const rodClick = rodMouse && actions.taps.some(t => t.mouse && !t.pad);
  if (!weapon) game.bow.aiming = false;
  const knocked = game.knock > 0;
  if (knocked && active && !dialogOpen) game.knock = Math.max(0, game.knock - dt);
  if (game.travelling || dialogOpen || game.reveal || game.secretBusy || knocked) {
    game.walking = false;
    game.charge = null;
    game.bow.aiming = false;
    game.ride.speed = game.ride.steer = 0;
    ui.setAction(null);
  } else if (game.session) {
    game.walking = false;
    game.charge = null;
    ui.setAction(null);
    updateSession(actions, dt * 1000);
  } else {
    if (state.riding) {
      game.charge = null;
      if (actions.cast.down) ui.toast("Get off first");
    } else if (actions.cast.cancel) game.charge = null;
    else if (!game.charge && !weapon && (actions.cast.down || rodClick)) {
      // The mouse sets the direction (a click-and-hold or Space while the mouse is active); the button and touch cast straight ahead.
      const mouse = !TOUCH() && !actions.cast.viaButton && (rodClick || performance.now() - actions.pointer.at < 4000);
      game.charge = { value: 0, mouse, byMouse: rodClick && !actions.cast.down };
      game.moveTarget = null;
    }
    if (game.charge) {
      game.walking = false;
      game.charge.value = Math.min(1, game.charge.value + dt * 1000 / content.CAST.chargeMs);
      if (game.charge.mouse) aimRodAtMouse(actions); else turnWhileCharging(actions);
      aim = casting.aimAt(state, state.player.facing, game.charge.value);
      if (!(actions.cast.held || (game.charge.byMouse && actions.mouseHeld))) { const value = game.charge.value; game.charge = null; aim = null; releaseCast(value); }
    }
    if (game.charge) {
      ui.setAction(null);
      if (aim.kind === "water" && skills.skillEffects(state).fishFinder) {
        finder = fishing.fishTable(aim.location, bucket, wx, state.gear, "rod", state.bait.equipped, aim.pier);
        const progress = bucketProgress(state.timeMs);
        const target = rumours.rumourAt(state, aim.location, bucket, progress, wx);
        finderHunt = target?.legendary ? target : fishing.huntAt(state, aim.location, bucket, progress, wx);
      }
    } else if (!game.session) {
      const tap = actions.taps.find(t => !t.pad && !t.mouse); // tap-to-walk is touch only; a mouse click never walks (it casts, aims or hooks)
      if (tap) game.moveTarget = renderer.pickGround(tap.x, tap.y);
      game.speedMult = weapon && actions.sneak ? 0.55 : 1;
      updateMovement(actions, dt);
      if (weapon) updateBow(actions, dt, weapon);
      const walkedOver = !state.riding && bundleNear(1.1);
      if (walkedOver && !walkedOver.fullWarned) pickUpBundle(walkedOver);
      const bundle = !state.riding && (state.player.area === "land" || state.player.area === "mine") ? bundleNear(2.4) : null;
      const worldInteraction = nearestInteraction(state.player) ?? life.interaction(state.player) ?? secretsLogic.secretInteraction(state)
        ?? mineDoorInteraction() ?? (bundle ? { type: "bundle", bundle, label: bundleLabel(bundle) } : null);
      if (state.riding) {
        const needsDismount = worldInteraction && ["enter", "dock", "trawler", "harpoon", "enterMine"].includes(worldInteraction.type);
        ui.setAction(needsDismount ? "Get off first" : `Get off the ${state.riding}`);
        if (actions.interact) dismountVehicle();
      } else {
        const vehicle = nearbyVehicle();
        const it = worldInteraction ?? (vehicle ? null : tutorial.guideInteraction(state));
        if (it) {
          const { label, locked } = actionLabelFor(it);
          ui.setAction(label, locked);
          if (it.type === "fish" && skills.skillEffects(state).fishFinder) {
            finder = fishing.fishTable(it.location, bucket, wx, state.gear, it.mode, it.mode === "harpoon" ? null : state.bait.equipped);
            const progress = bucketProgress(state.timeMs);
            const target = rumours.rumourAt(state, it.location, bucket, progress, wx, it.mode);
            finderHunt = target?.legendary ? target : fishing.huntAt(state, it.location, bucket, progress, wx, it.mode);
          }
          if (actions.interact) interact(it);
        } else if (vehicle) {
          ui.setAction(`Ride the ${vehicle}`);
          if (actions.interact) mountVehicle(vehicle);
        } else ui.setAction(null);
      }
    }
  }
  const free = !game.travelling && !game.session && !dialogOpen;
  const charging = !!game.charge || game.bow.aiming;
  ui.setHotbar({ show: free && state.player.area !== "home" && !game.secretBusy,
    land: state.player.area === "land" || state.player.area === "mine", riding: !!state.riding, busy: charging, cooler: truckWithin(2.8) });
  ui.setCastButton(free && !state.riding && state.player.area !== "home", weapon ? state.tool : "rod");
  const cursorTool = free && !state.riding && state.player.area !== "home" ? (weapon ? "weapon" : "rod") : "";
  document.body.classList.toggle("cursor-weapon", cursorTool === "weapon");
  document.body.classList.toggle("cursor-rod", cursorTool === "rod");
  ui.setWind(free && weapon?.kind === "bow" && !inMine() ? huntWind(wx, game.lastLifeFrame) : null);
  const huntEvents = active && !dialogOpen && !game.travelling ? stepHunt(dt, actions, wx, game.lastLifeFrame) : stepHunt(0, actions, wx, null);
  const bowAim = weapon && free ? aimView(weapon) : null;
  if (game.charge) ui.setCharge({ value: game.charge.value, distance: aim.distance, kind: aim.kind });
  else if (game.bow.aiming && bowAim) {
    const p = state.player;
    ui.setCharge({ value: Math.min(1, game.bow.aimTime / weapon.aimTime), distance: Math.hypot(game.bow.x - p.x, game.bow.z - p.z), kind: game.bow.blocked ? "locked" : "aim" });
  } else ui.setCharge(null);
  ui.setFinder(game.session ? null : finder, state.discovered, finderHunt);
  if (active && !game.travelling) checkWaypoint();
  updateMinimap();
  if (mapView.isOpen()) mapView.render(mapViewData());

  ui.updateHud(state, bucket, regionName(state.player));
  ui.setWeather(wx, weather.nextWeather(state));
  ui.updateRumour(wx);
  ui.updateFishing(game.session);
  const result = ui.catchVisible() && game.session ? (game.session.outcome === "caught" ? "caught" : "lost") : null;
  const questReady = (!state.lakeOrder.done && state.lakeOrder.progress >= content.LAKE_ORDER.count)
    || !!state.orders?.list.some(o => orders.canHandIn(state, o));
  const ordersNew = !questReady && state.ordersSeenDay < state.day;
  const tourStep = game.menu ? null : tutorial.currentStep(state);
  const huntStep = game.menu || tourStep ? null : huntTour.currentHuntStep(state); // Wren's tour goes first
  ui.guide.updateCard(tourStep ? { step: tourStep, tip: tourTip(tourStep) }
    : huntStep ? { step: huntStep, tip: huntTourTip(huntStep), label: "Hunting", n: huntTour.stepsOf(state).indexOf(huntStep) + 1, total: huntTour.stepsOf(state).length } : null);
  // Outside the tour Wren walks home to the lake path (no marker).
  const waypointTarget = state.waypoint && state.player.area === "land" ? state.waypoint : null;
  const tour = game.menu ? null : { spot: tutorial.guideSpot(state), target: game.session || game.travelling ? null : tutorial.guideTarget(state) ?? (huntStep ? huntTour.huntTourTarget(state, { animal: nearestAnimal()?.animal, bundle: bundleNear(Infinity) }) : null) ?? waypointTarget };
  // Villagers and animals stand still while a dialog or the menu is open.
  const lifeFrame = game.menu ? null : life.update(active && !dialogOpen && !game.travelling ? dt : 0, state, { weather: wx, vehicle: !!state.riding });
  game.lastLifeFrame = lifeFrame;
  const hunting = game.menu ? null : {
    hunt: game.hunt, events: huntEvents, bundles: allBundles(), aim: bowAim, tool: state.tool,
    pose: weapon && game.bow.aiming ? (weapon.arc ? "aim" : "aim-rifle") : null, moving: game.walking, sneak: !!weapon && actions.sneak,
  };
  // Rod in hand outdoors: a calm ring under the mouse before the button is pressed (mouse only, hidden when it rests or leaves).
  const hoverOn = free && !weapon && !state.riding && state.player.area !== "home" && !game.charge && !game.reveal && !TOUCH()
    && actions.pointer.over && performance.now() - actions.pointer.at < 2500 && document.body.classList.contains("cursor-rod");
  const hover = hoverOn ? actions.pointer : null;
  const view = renderer.render({ life: lifeFrame, state, flashlightOn: game.flashlight, session: game.session?.practice ? null : game.session, walking: game.walking, ride: game.ride, dt, elapsed: game.elapsed, result: game.reveal ? "caught" : result, reveal: game.reveal, questReady, ordersNew, weather: wx, tour, aim: game.charge ? { ...aim, charge: game.charge.value } : null, hover, hunting, shake: knocked ? Math.min(1, game.knock / (KNOCK_S * 0.6)) : 0 });
  if (view.lightning) audio.play("thunder");
  if (view.footstep) audio.play("step", surfaceAt(state.player.x, state.player.z, state.player.area));
  if (view.lifeEvents.length) cueLife(view.lifeEvents);
  const fight = game.session?.phase === "fight" ? game.session.fight : null;
  const vehicle = free ? state.riding : null;
  const vehicleSpeed = vehicle ? game.ride.speed / (PLAYER_SPEED * content.VEHICLES[vehicle].speed) : 0;
  const ground = vehicle === "bike" ? surfaceAt(state.player.x, state.player.z, "land") : null;
  audio.update({
    menu: game.menu, bucket, weather: wx, wind: lifeFrame ? lifeFrame.wind : 0.25, area: state.player.area, biome: biomeAt(state.player), x: state.player.x, z: state.player.z,
    fightHeld: !!(active && fight && game.session.reelHeld), tension: fight ? fight.tension / fight.tensionLimit : 0,
    vehicle, vehicleSpeed, vehicleSurface: ground === "wood" || ground === "grass" ? ground : "gravel",
  });

  if (active && game.autosaveMs >= AUTOSAVE_MS) {
    game.autosaveMs %= AUTOSAVE_MS;
    saveNow().then(() => {
      if (!game.menu) ui.toast("Autosaved.");
    }).catch(err => {
      console.warn("Autosave failed:", err);
      if (!game.menu) ui.toast("Autosave failed. You can try Save Game from the menu.");
    });
  }
}

async function boot() {
  terrain.buildTerrain(); // height grid, trees and walk grid up front (about 150 ms), not in the first frame
  if (game.menu) gameMenu.showTitle({ loading: true });
  let error = null;
  try {
    games = await loadGames();
  } catch (err) {
    console.warn("Could not read saves:", err);
    error = "Could not read your saves.";
  }
  if (game.menu) {
    setGameState();
    gameMenu.showTitle({ hasSaves: games.size > 0 });
    if (error) gameMenu.setTitleStatus(error, true);
  } else {
    const latest = savedGames().find(g => !g.old); // debug boot: continue the most recently saved game
    if (latest) gameId = latest.id;
    setGameState(latest?.save);
  }
  requestAnimationFrame(frame);

  // Test/debug hook, only with ?debug in the URL.
  if (params.has("debug")) {
    window.cozy = {
      get state() { return state; }, get game() { return game; }, get rng() { return rng; },
      ui, content, fishing, casting, economy, skills, orders, weather, tutorial, saveNow, get gameId() { return gameId; },
      setAutosaveElapsed(ms) { game.autosaveMs = Math.max(0, Number(ms) || 0); },
      /** Override the weather for tests (null = back to the forecast). */
      setWeather(id) { game.forcedWeather = id; }, audio, camera: renderer.camera, scene: renderer.scene, env: renderer.env, pickGround: renderer.pickGround,
      life, lifeView: renderer.lifeView, letters: secretsLogic, clues, secrets: renderer.secrets,
      projects: projectsLogic, syncProjects: () => { syncProjects(); ui.refreshOpenPanels(); },
      /** Fish up a letter now (by id, or the next unfound one of the water): plays the bottle reveal, then opens it. */
      forceLetter(id, location = "lake") {
        const letter = secretsLogic.LETTER_BY_ID.get(id) ?? secretsLogic.pickLetter(rng, location, state.letters)
          ?? secretsLogic.LETTERS.find(l => !state.letters.includes(l.id));
        if (!letter) return null;
        if (!state.letters.includes(letter.id)) state.letters.push(letter.id);
        if (letter.kind === "note") { showNote(letter); return letter.id; } // notes are read in place, no bottle rising
        const p = state.player, x = p.x + Math.sin(p.facing) * 3, z = p.z + Math.cos(p.facing) * 3;
        startReveal({ letter, kind: letter.kind, location: letter.location, x, z, y: terrain.heightAt(x, z) });
        return letter.id;
      },
      renderInfo: () => ({ ...renderer.renderer.info.render, geometries: renderer.renderer.info.memory.geometries }),
      setTime(ms) { state.timeMs = ms; },
      teleport(x, z, area = "land") { Object.assign(state.player, { x, z, area }); },
      /** Test hook: marks the Old Mine restored (the restoration project is another module's) and returns the spot outside the door. */
      openMine() { state.projects = { ...(state.projects ?? {}), oldMine: { paid: 6000, handed: ["highland", "highland", "big"], stage: 3, done: true } }; syncProjects(); return { x: MINE_DOOR.x, z: MINE_DOOR.z + 1.5 }; },
      terrain: { heightAt: terrain.heightAt, waterAt: terrain.waterAt, regionAt: terrain.regionAt, surfaceAt: terrain.surfaceAt, slopeAt: terrain.slopeAt, standHeight: terrain.standHeight },
      walkable(x, z, area = "land") { return isWalkable(x, z, area); },
    };
  }
}
boot();
