// Entry point: wires plain game state, input, UI, rendering, persistence into one rAF loop.
import * as content from "./game/content.js";
import { state, rng } from "./game/runtime.js";
import { advanceTime, timeBucket, bucketProgress } from "./game/time.js";
import { PLAYER_SPEED, PLAYER_RADIUS, isWalkable, nearestInteraction, regionName, biomeAt, surfaceAt, stepSurfaceAt } from "./game/world.js";
import { shapeOf } from "./game/npcCollide.js";
import { MINE_DOOR, mineOpen, fallsSolids } from "./game/mine.js";
import { driveVehicle, driveVehicleCar } from "./game/vehicles.js";
import * as terrain from "./game/terrain.js";
import * as fishing from "./game/fishing.js";
import * as casting from "./game/casting.js";
import * as baits from "./game/bait.js";
import * as rumours from "./game/rumours.js";
import * as leads from "./game/leads.js";
import * as economy from "./game/economy.js";
import * as skills from "./game/skills.js";
import * as orders from "./game/orders.js";
import * as projectsLogic from "./game/projects.js";
import * as projectPins from "./game/projectPins.js";
import * as wardrobe from "./game/wardrobe.js";
import { LIGHTHOUSE } from "./game/lighthouse.js";
import * as cellarLogic from "./game/cellar.js";
import * as weather from "./game/weather.js";
import * as tutorial from "./game/tutorial.js";
import { createLife } from "./game/life.js";
import * as secretsLogic from "./game/letters.js";
import * as clues from "./game/clues.js";
import { doneMilestones, milestoneEffects, claimMilestone } from "./game/collection.js";
import * as huntLogic from "./game/hunt.js";
import * as huntTour from "./game/huntTour.js";
import { npcPortrait } from "./render/npcPortraits.js";
import { createHeroPreview } from "./render/heroPreview.js";
import { createInput } from "./input/input.js";
import { createUI } from "./ui/ui.js";
import { createMapView, createMinimap } from "./ui/mapView.js";
import { ICONS } from "./ui/icons.js";
import { createGameMenu } from "./ui/gameMenu.js";
import { createIntro } from "./ui/intro.js";
import { mountMenuLeaves } from "./ui/ambient.js";
import { handleLetterKey } from "./ui/letterCard.js";
import { createRenderer } from "./render/scene.js";
import { createFlyovers } from "./render/flyovers.js";
import { createAudio } from "./audio/audio.js";
import { createSaves } from "./app/saves.js";
import { createTitleScene } from "./app/titleScene.js";
import { createDiscoveries } from "./app/discoveries.js";
import { createTours } from "./app/tours.js";
import { createCutscene } from "./app/cutscene.js";
import { createHuntSession } from "./app/huntSession.js";
import { installDebug } from "./app/debug.js";
import { createProbe, createGovernor } from "./app/perf.js";
import { createInteractions } from "./app/interactions.js";
import { createBoating } from "./app/boating.js";
import { BOAT_DRIVE } from "./game/boatDrive.js";
import { navField } from "./game/boat.js";
import { MAP } from "./game/map.js";
import { npcBoatDefs, findSpots } from "./game/seaLife.js";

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
  starting: false, // a game is starting behind the slideshow (the live title scene has stopped)
  autosaveMs: 0,
  charge: null, // { value 0..1, mouse, byMouse } while a cast is charging
  speedMult: 1, // walking speed factor (sneaking with a weapon)
  flashlight: false, // runtime only; deliberately omitted from saves
  hunt: null, // the hunting director and its animals (js/game/hunting.js), made on first use
  knock: 0, // seconds left of a bear's knock-down: input is ignored, the camera shakes
  pendingNote: null, // a sighting note waiting for the legend card to close
  bow: { aiming: false, aimTime: 0, reload: 0, x: 0, z: 0, mouse: false, blocked: false },
};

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

// --- UI handlers ------------------------------------------------------------
const ui = createUI({
  sound: name => audio.play(name),
  onAction: () => input.queueInteract(),
  // A closed dialog hands focus back to the button that opened it. The canvas is not
  // focusable, so drop that focus unless the player got there by tabbing (keyboard a11y).
  onDialogClosed: () => {
    const a = document.activeElement;
    if (a instanceof HTMLElement && a !== document.body && !a.closest("dialog[open]") && !a.matches(":focus-visible")) a.blur();
    flushQueuedToasts();
  },
  readRumours: species => {
    leads.markLeadsSeen(state);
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
  cycleBait: (...args) => cycleBait(...args),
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
  /** A wearable tag on the home board: the mirror opens on that piece. */
  wearPiece(key) { openMirror(key); },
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
  /** Where project hand-ins may draw from: the cellar always, the truck cooler only while the truck is parked near. */
  projectSources: () => ({ cooler: truckCanSell() }),
  handInProject(id, reqId, uid) {
    const res = projectsLogic.handIn(state, id, reqId, uid, { cooler: truckCanSell() });
    if (!res) { audio.play("denied"); return; }
    const item = res.item, name = (item.kind === "game" ? content.GAME_BY_ID : content.FISH_BY_ID)[item.speciesId]?.name ?? "catch";
    ui.toast(`${content.PROJECT_BY_ID[id].name}: ${name} handed in from the ${HAND_SOURCE[res.source]}`);
    audio.play("projectHandIn");
    projectEvents(res.events);
    afterChange();
  },
  fillProject(id, reqId) {
    const res = projectsLogic.autoHandIn(state, id, reqId, { cooler: truckCanSell() });
    if (!res) { audio.play("denied"); return; }
    const from = [...new Set(res.items.map(x => HAND_SOURCE[x.source]))].join(", ");
    ui.toast(`${content.PROJECT_BY_ID[id].name}: ${res.items.length} handed in (${from})`);
    audio.play("projectHandIn");
    projectEvents(res.events);
    afterChange();
  },
  togglePin(key) {
    const res = projectPins.togglePin(state, key);
    if (!res) { audio.play("denied"); return; }
    if (res === "full") { ui.toast(`Only ${projectPins.MAX_PINS} goals can be pinned. Unpin one first.`); audio.play("denied"); return; }
    audio.play(res === "pinned" ? "pin" : "unpin");
    progressChanged();
    ui.refreshOpenPanels();
  },
  moveCellar(uid, toCellar) {
    if (!(toCellar ? cellarLogic.deposit(state, uid) : cellarLogic.withdraw(state, uid))) { audio.play("denied"); return; }
    audio.play("cellarMove");
    afterChange();
  },
  moveCellarGroup(group, toCellar) {
    if (!cellarLogic.moveGroup(state, group, toCellar)) { audio.play("denied"); return; }
    audio.play("cellarMove");
    afterChange();
  },
  upgradeCellar() { ui.closeCellar(); offerCellar(); },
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
  setPref: (name, value) => { audio.setPref(name, value); if (name === "flyovers") flyovers.setEnabled(value); if (name === "sceneryDetail") setDetailPref(value); },
  onDialogOpened: () => audio.play("open"),
  sleep: (...args) => goToSleep(...args),
  buyPermit: (...args) => buyPermit(...args),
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
const HAND_SOURCE = { cellar: "cellar", cooler: "truck cooler", bag: "bag" };
function projectEvents(events) {
  for (const ev of events) {
    const project = content.PROJECT_BY_ID[ev.id];
    if (ev.type === "stage" && !events.some(e => e.type === "done")) { ui.toast(`${project.name}: ${ev.name}`); setTimeout(() => audio.play("chime"), 160); }
    if (ev.type === "done") {
      ui.toast(`${project.name} is finished! The village thanks you.`);
      audio.play("projectDone");
      // Say what it opened: the first two payoffs as toasts a moment apart, the whole list stays on its card in the Projects tab.
      wardrobe.projectRewards(ev.id).slice(0, 2).forEach((line, i) => setTimeout(() => ui.toast(line), 1100 * (i + 1)));
      setTimeout(() => ui.toast("All rewards: Projects tab of the notice board (O)"), 3300);
    }
  }
}
/** World effects of projects: finished piers become walkable decks, and the stage visuals are redrawn. */
function syncProjects() {
  terrain.setExtraDecks(projectsLogic.projectDecks(state));
  terrain.setDynamicSolids(fallsSolids(state));
  renderer.setProjects(state);
}

/** Hand out outfit pieces the state has earned; one toast and a mirror chime for the batch (an earned piece is never announced twice). */
function wardrobeCheck() {
  const fresh = wardrobe.checkUnlocks(state);
  if (!fresh.length) return;
  progressChanged();
  ui.toast(wardrobe.toastText(fresh));
  audio.play("creatorConfirm");
}

function afterChange() {
  projectPins.prunePins(state); // a goal that is met drops off the tracker
  wardrobeCheck();
  syncProjects();
  ui.refreshOpenPanels();
  renderer.setWallboard(state.discovered);
  renderer.setTrophies(state.trophies);
  renderer.setCellar(state.cellar.tier);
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
// "Auto" scenery detail follows the real frame rate (js/app/perf.js); a manual choice is never touched.
const probe = createProbe();
const governor = createGovernor({
  start: matchMedia("(hover: none) and (pointer: coarse)").matches ? "low" : "high",
  apply: level => renderer.setSceneryDetail(level),
  onLower: () => ui.toast("Graphics lowered for smoother play. Change it under Settings, Scenery detail."),
});
function setDetailPref(value) {
  const auto = value !== "high" && value !== "low" && value !== "off";
  renderer.setSceneryDetail(auto ? "auto" : value); // "auto" resolves to the device default
  governor.setEnabled(auto);
}
setDetailPref(audio.prefs.sceneryDetail);
const flyovers = createFlyovers({ axes: renderer.screenAxes() }); // rare decorative screen-space events (js/render/flyovers.js)
flyovers.setEnabled(audio.prefs.flyovers !== false);
const flyFrame = { paused: true, bucket: "day", weather: "clear", area: "land", biome: "village", px: 0, pz: 0, day: 0, timeMs: 0 };
const life = createLife(); // villager rounds and wildlife behaviour (drawn by render/life.js)
const titleScene = createTitleScene({ game, renderer, syncProjects }); // the live world behind the title screen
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
const intro = createIntro();
mountMenuLeaves();
intro.progress(0.25, "Loading…"); // scripts parsed and wired
const gameMenu = createGameMenu({
  npcPortrait,
  heroPreview: createHeroPreview,
  sound: name => audio.play(name),
  onNewGame: (...args) => newGame(...args),
  onRequestLoad: (...args) => showLoad(...args),
  onLoad: (...args) => loadGame(...args),
  onExport: (...args) => exportGameFile(...args),
  onImport: (...args) => importGameFile(...args),
  onRename: (...args) => editGameName(...args),
  onDelete: (...args) => removeGame(...args),
  onSettings: () => ui.openSettings(),
  onPause: (...args) => pauseGame(...args),
  onResume: () => input.releaseAll(),
  onSave: (...args) => saveManually(...args),
  onMainMenu: (...args) => returnToTitle(...args),
  onQuit: (...args) => quitGame(...args),
});

const { AUTOSAVE_MS, progressChanged, saveNow, saveOnLeave, addPlayMs, setGameState, newGame, showLoad, loadGame, exportGameFile, importGameFile, editGameName, removeGame, pauseGame, saveManually, quitGame, returnToTitle,
  loadSavedGames, hasSaves, latestGame, getGameId } = createSaves({ game, ui, audio, input, renderer, gameMenu, intro, syncProjects, titleScene, clearQueuedToasts: () => clearQueuedToasts(), onStarted: () => beginGame() });
const { queueToast, flushQueuedToasts, clearQueuedToasts, learnClue, readLetter, rollLetterCatch, startReveal, endReveal, openSecret, keeperLine, keeperHintDue, showNote } = createDiscoveries({ game, ui, audio, input, renderer, afterChange, progressChanged, weatherNow: () => weatherNow() });

const cutscene = createCutscene({ view: ui.cine });
const { tourEvent, talkToGuide, introGate, beginGame, observeTour, askSkipTour, tourTip, gameCount, soldGame, huntTourEvent, showHuntIntro, huntTourTip, nearestAnimal, observeHuntTour } = createTours({ game, ui, audio, gameMenu, progressChanged, saveNow, queueToast, cutscene });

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
const recallButton = document.getElementById("btn-recall");
recallButton.insertAdjacentHTML("afterbegin", ICONS.anchor);
recallButton.addEventListener("click", () => { if (boating.aboard()) boating.recall({ confirmed: true }); });
flashlightButton.insertAdjacentHTML("afterbegin", ICONS.flashlight);
flashlightButton.addEventListener("click", toggleFlashlight);
document.getElementById("btn-orders").insertAdjacentHTML("afterbegin", ICONS.board);
document.getElementById("btn-orders").addEventListener("click", openOrders);

/** Village orders and rumours (key O or the HUD button), same as reading Nell's notice board. */
function openOrders() {
  if (game.menu || game.session || gameMenu.anyDialogOpen() || ui.anyDialogOpen() || mapView.isOpen()) return;
  if (introGate({ type: "quests" })) return; // Wren's welcome comes first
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
  if (state.boatOwned) { // the boat: beyond the map art (z > 140) the marker sits on the edge of the atlas
    const b = boating.poseOf();
    vehicles.push({ kind: "boat", x: Math.max(-158, Math.min(158, b.x)), z: Math.min(b.z, MAP.bounds.maxZ - 3), facing: b.heading });
  }
  return { player: { x: p.x, z: p.z, facing: p.facing }, vehicles, waypoint: state.waypoint, permits: permitsFor(state), secretsFound: state.secretsFound, rumour: rumours.pinnedSpecies(state),
    mine: mineOpen(state) ? { x: MINE_DOOR.x, z: MINE_DOOR.z } : null, // the Old Mine's door, marked once the project opens it
    pins: projectPins.pinSpots(state), // pinned project goals: the waters, grounds and sites to mark
    decks: projectsLogic.projectDecks(state) }; // the built (or half-built) project piers, drawn as jetties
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
const PANEL_KEYS = { KeyI: () => ui.openBag(), Tab: () => ui.openBag(), KeyK: () => ui.openSkills(), KeyO: openOrders, KeyC: () => openCooler(), KeyM: () => { if (canOpenMap()) openMap(); } };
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
  if (e.code === "KeyB" && !game.travelling && (!state.riding || boating.aboard()) && state.player.area !== "home") cycleBait();
  if (e.code === "KeyQ" && !game.travelling && !state.riding) cycleTool();
  if (e.code === "KeyH" && state.riding && !game.travelling) {
    audio.vehicleCue(state.riding, state.riding === "bike" ? "bell" : "horn");
  }
  if (e.code === "KeyR" && boating.aboard() && !game.travelling) boating.recall();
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
/** Waters a weather tip may talk about: the area you are in (boat, trawler, mine), or any permitted land water. */
function newsLocations() {
  const area = state.player.area;
  if (area === "offshore" || area === "trench" || area === "mine") return [area];
  return content.LOCATIONS.filter(id => !["offshore", "trench", "mine"].includes(id) && economy.hasPermit(state, id));
}
function announceWeather(wx) { ui.toast(weather.weatherNews(wx, newsLocations())); }

const { TOUCH, inMine, huntWind, armedWeapon, cycleTool, selectTool, updateBow, aimView, stepHunt, bundleNear, pickUpBundle, allBundles, bundleLabel, KNOCK_S } = createHuntSession({ game, ui, audio, input, renderer, afterChange, progressChanged, announceLevelUp, weatherNow, huntTourEvent, readLetter, showNote });

const boating = createBoating({ game, ui, audio, progressChanged, afterChange, readLetter, flashlightButton, life });

const { truckWithin, truckCanSell, cycleBait, openCooler, nearbyVehicle, mountVehicle, dismountVehicle, interact, mineDoorInteraction, fallsDoorInteraction, lighthouseInteraction, ternInteraction, actionLabelFor, goToSleep, buyPermit, offerCellar, openMirror } = createInteractions({
  game, ui, audio, input, renderer, life, gameMenu, mapView, flashlightButton, afterChange, progressChanged,
  tourEvent, talkToGuide, introGate, learnClue, keeperLine, keeperHintDue, openSecret, pickUpBundle, startHarpoon, openOrders, weatherNow, boating,
});

// --- Interactions ------------------------------------------------------------
const coolerButton = document.getElementById("btn-cooler");
coolerButton.innerHTML = ICONS.crate;
coolerButton.addEventListener("click", openCooler);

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
  if (aim.location === "offshore" && !game.offshoreHinted) { game.offshoreHinted = true; ui.toast("Offshore waters: deeper fish bite from the boat"); }
  if (aim.pier === "lighthouse" && !game.litHinted) { // the first cast into the lit ring says why it is special
    game.litHinted = true;
    ui.toast(timeBucket(state.timeMs) === "dusk" || timeBucket(state.timeMs) === "night" ? "Lit water: the lamp-fish rise here" : "Lit water. The lamp-fish bite here at dusk and night");
  }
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
  const points = skills.pointsAtLevel(level) - skills.pointsAtLevel(level - levels); // bonus points: every fifth level, two per level from 23
  const run = state;
  setTimeout(() => {
    if (state !== run || game.menu) return;
    ui.toast(`Level ${level}! +${points} skill point${points > 1 ? "s" : ""} (press K)`);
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

/** A real bite uses up one bait (Thrifty Angler sometimes saves it). A worm never runs out; an empty stack drops back to worms with a toast. */
function spendBait(s) {
  if (s.mode !== "rod" || s.practice || s.bait === baits.DEFAULT_BAIT) return;
  if (rng.next() < skills.skillEffects(state).baitSaveChance) return; // Thrifty Angler: this bite costs no bait
  state.bait.stock = baits.consumeOnBite(state.bait.stock, s.bait);
  if ((state.bait.stock[s.bait] ?? 0) > 0) return;
  if (state.bait.equipped === s.bait) state.bait.equipped = baits.DEFAULT_BAIT;
  ui.toast(`Out of ${baits.BAITS_BY_ID[s.bait].name}: back to worms`);
}

const SLIDE_ANGLES = [0, 0.6, -0.6, 1.2, -1.2];

/** People are solid: walking, the bike and the truck stop against villagers, riders and Wren (nobody is ever pushed). */
function peopleAt(x, z, fromX, fromZ, r = PLAYER_RADIUS) {
  if (state.player.area !== "land") return false;
  const g = game.guide;
  return life.blocked(x, z, fromX, fromZ, r, g?.visible ? [shapeOf({ x: g.x, z: g.z })] : null);
}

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
  if (state.riding === "boat") { boating.drive(actions, dt, mx, mz); return; } // the boat: same keys as the car, with water in it (js/game/boatDrive.js)
  if (state.riding) {
    // Car-style (default): W/S throttle and brake along the heading, A/D steer (js/game/vehicleDrive.js). "classic" = old direct control.
    if (audio.prefs.vehicleSteer !== "classic") {
      if (driveVehicleCar(state, game.ride, { throttle: actions.move.y, steer: -actions.move.x }, dt, game.moveTarget, peopleAt)) game.moveTarget = null;
      return;
    }
    if (driveVehicle(state, game.ride, mx, mz, dt, targetDistance, peopleAt)) game.moveTarget = null;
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
    if (isWalkable(nx, nz, p.area) && !peopleAt(nx, nz, ox, oz)) { p.x = nx; p.z = nz; break; }
  }
  if (p.x === ox && p.z === oz) { game.moveTarget = null; return; }
  p.facing = Math.atan2(mx, mz);
  game.walking = true;
}

// --- Main loop -------------------------------------------------------------
let lastT = performance.now();
let wasActive = false;
// Coming back from another tab or window: forget the stall, so the first frames neither jump nor count as slow.
const resumed = () => { wasActive = false; lastT = performance.now(); governor.resume(); renderer.resize(); };
addEventListener("focus", resumed);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resumed();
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

/** 0..1 loudness of the lighthouse bell: only once it is relit, only on land, fading out over 25 units. */
function lighthouseHearing() {
  const p = state.player;
  if (p.area !== "land" || !projectsLogic.projectDone(state, "lighthouse")) return 0;
  const d = Math.hypot(p.x - LIGHTHOUSE.x, p.z - LIGHTHOUSE.z);
  return d < 25 ? (1 - d / 25) ** 2 : 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const titleLive = titleScene.live();
  if (titleLive && now - lastT < 32) return; // the live title runs at about 30 fps
  probe.begin();
  const elapsedMs = Math.max(0, now - lastT);
  const dt = Math.min(0.05, elapsedMs / 1000);
  lastT = now;
  game.elapsed += dt;
  const titleCam = titleLive ? titleScene.frame(dt, game.elapsed) : null; // the title's drifting camera (null in the game)
  const cineCam = cutscene.camera(dt); // a cutscene's scripted camera (null when none runs)
  if (cineCam) renderer.setTitleView(cineCam.zoom);
  else if (!titleLive) titleScene.leave();

  const actions = input.poll();
  if (game.closeCatchWhenReady && (!ui.catchVisible() || ui.catchReady())) {
    if (ui.catchVisible()) closeCatchCard(); else game.closeCatchWhenReady = false;
  }
  const active = !game.menu && !gameMenu.pauseOpen() && !document.hidden;
  const dialogOpen = ui.anyDialogOpen() || gameMenu.anyDialogOpen() || mapView.isOpen() || !active;
  boating.update(dt, active && !dialogOpen && !game.menu);
  if (active) {
    advanceTime(state, dt * 1000);
    if (wasActive) { game.autosaveMs += elapsedMs; addPlayMs(elapsedMs); }
    if (orders.ensureOrders(state)) ui.refreshOpenPanels();
    // Catches, levels and letters do not all pass afterChange: look for new outfit pieces every couple of seconds as well.
    if (state.wardrobe.retro) { // an older save was given what it had already earned when it loaded: one summary
      ui.toast(`You have ${state.wardrobe.retro} new outfit${state.wardrobe.retro > 1 ? "s" : ""} at the mirror`);
      state.wardrobe.retro = 0;
    } else if ((game.wardrobeMs = (game.wardrobeMs ?? 0) + dt * 1000) > 2000) { game.wardrobeMs = 0; wardrobeCheck(); }
    // A new day puts up new orders and rumours: one gentle toast per day (Nell's marker stays until the board is opened).
    if (game.ordersSeen && state.ordersSeenDay < state.day && game.ordersToastDay !== state.day) {
      game.ordersToastDay = state.day;
      ui.toast("New orders and rumours on the notice board");
    }
    game.ordersSeen = true;
    const place = projectsLogic.placeAt(state); // first steps onto a finished project's place: one message that says what is there
    if (place && !state.placesSeen.includes(place)) {
      state.placesSeen.push(place);
      ui.toast(projectsLogic.PLACES[place].toast);
      audio.play("chime");
    }
    if (state.huntTour) observeHuntTour();
  }
  if (active && !titleLive && !game.menu) governor.sample(elapsedMs);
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
  const wx = titleCam ? "clear" : weatherNow();
  if (game.weather !== wx) {
    if (game.weather && state.player.area !== "home") announceWeather(wx);
    game.weather = wx;
  }
  let finder = null, finderHunt = null, aim = null;
  const weapon = armedWeapon();
  // With the rod a mouse click on the world is a cast (like the bow's aim), not a walk target.
  const rodMouse = !weapon && (!state.riding || boating.aboard()) && state.player.area !== "home";
  const rodClick = rodMouse && actions.taps.some(t => t.mouse && !t.pad);
  if (!weapon) game.bow.aiming = false;
  const knocked = game.knock > 0;
  if (knocked && active && !dialogOpen) game.knock = Math.max(0, game.knock - dt);
  if (game.travelling || dialogOpen || game.reveal || game.secretBusy || knocked) {
    game.walking = false;
    game.charge = null;
    game.bow.aiming = false;
    game.ride.speed = game.ride.steer = game.ride.vx = game.ride.vz = 0;
    ui.setAction(null);
  } else if (game.session) {
    game.walking = false;
    game.charge = null;
    ui.setAction(null);
    if (boating.aboard()) boating.hold(dt); // the anchor is down while a line is out
    updateSession(actions, dt * 1000);
  } else {
    if (state.riding && !boating.aboard()) {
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
      if (boating.aboard()) boating.hold(dt); // charging a cast: the boat coasts to a stop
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
        ?? mineDoorInteraction() ?? fallsDoorInteraction() ?? lighthouseInteraction() ?? ternInteraction() ?? (bundle ? { type: "bundle", bundle, label: bundleLabel(bundle) } : null);
      if (boating.aboard()) {
        // At sea E searches the wreck when it is in reach, else gets off (a dock or the shore only; R sends the boat home).
        const wreck = worldInteraction?.type === "secret" ? worldInteraction : null;
        ui.setAction(wreck ? wreck.label : "Get off the boat");
        if (actions.interact) { if (wreck) interact(wreck); else boating.dismount(); }
      } else if (state.riding) {
        const needsDismount = worldInteraction && ["enter", "dock", "trawler", "harpoon", "enterMine", "enterFalls"].includes(worldInteraction.type);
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
        } else if (boating.nearBoat()) {
          ui.setAction("Board the boat");
          if (actions.interact) boating.board();
        } else ui.setAction(null);
      }
    }
  }
  const free = !game.travelling && !game.session && !dialogOpen;
  if (active && !game.travelling) observeTour(free && !ui.anyDialogOpen() && !mapView.isOpen()); // fresh check: this frame's E may just have opened a dialog // Wren's welcome gate and the tour's cutscene beats
  const charging = !!game.charge || game.bow.aiming;
  ui.setHotbar({ show: free && state.player.area !== "home" && !game.secretBusy, goals: free && !game.secretBusy,
    land: state.player.area === "land" || state.player.area === "mine", riding: !!state.riding && !boating.aboard(), busy: charging, cooler: truckWithin(2.8) });
  recallButton.hidden = !(boating.aboard() && free);
  ui.setCastButton(free && (!state.riding || boating.aboard()) && state.player.area !== "home", weapon ? state.tool : "rod");
  const cursorTool = free && (!state.riding || boating.aboard()) && state.player.area !== "home" ? (weapon ? "weapon" : "rod") : "";
  document.body.classList.toggle("cursor-weapon", cursorTool === "weapon");
  document.body.classList.toggle("cursor-rod", cursorTool === "rod");
  ui.setWind(free && weapon?.kind === "bow" && !inMine() ? huntWind(wx, game.lastLifeFrame) : null);
  probe.lap("logic");
  const huntEvents = active && !dialogOpen && !game.travelling ? stepHunt(dt, actions, wx, game.lastLifeFrame) : stepHunt(0, actions, wx, null);
  const bowAim = weapon && free ? aimView(weapon) : null;
  if (game.charge) ui.setCharge({ value: game.charge.value, distance: aim.distance, kind: aim.kind });
  else if (game.bow.aiming && bowAim) {
    const p = state.player;
    ui.setCharge({ value: Math.min(1, game.bow.aimTime / weapon.aimTime), distance: Math.hypot(game.bow.x - p.x, game.bow.z - p.z), kind: game.bow.blocked ? "locked" : "aim" });
  } else ui.setCharge(null);
  ui.setFinder(game.session ? null : finder, state.discovered, finderHunt);
  if (active && !game.travelling) checkWaypoint();
  probe.lap("hunt");
  updateMinimap();
  if (mapView.isOpen()) mapView.render(mapViewData());

  ui.updateHud(state, bucket, regionName(state.player));
  ui.setWeather(wx, weather.nextWeather(state));
  ui.updateRumour(wx);
  ui.updateGoals();
  ui.updateFishing(game.session);
  const result = ui.catchVisible() && game.session ? (game.session.outcome === "caught" ? "caught" : "lost") : null;
  const questReady = (!state.lakeOrder.done && state.lakeOrder.progress >= content.LAKE_ORDER.count)
    || !!state.orders?.list.some(o => orders.canHandIn(state, o));
  const ordersNew = !questReady && state.ordersSeenDay < state.day;
  const tourStep = game.menu ? null : tutorial.currentStep(state);
  const huntStep = game.menu || tourStep ? null : huntTour.currentHuntStep(state); // Wren's tour goes first
  probe.lap("ui");
  ui.guide.updateCard(tourStep ? { step: tourStep, tip: tourTip(tourStep) }
    : huntStep ? { step: huntStep, tip: huntTourTip(huntStep), label: "Hunting", n: huntTour.stepsOf(state).indexOf(huntStep) + 1, total: huntTour.stepsOf(state).length } : null);
  // Outside the tour Wren walks home to the lake path (no marker).
  const waypointTarget = state.waypoint && state.player.area === "land" ? state.waypoint : null;
  const tour = game.menu ? null : { spot: game.guideCall ?? tutorial.guideSpot(state), target: game.session || game.travelling || game.guideCall || cineCam ? null : tutorial.guideTarget(state) ?? (huntStep ? huntTour.huntTourTarget(state, { animal: nearestAnimal()?.animal, bundle: bundleNear(Infinity) }) : null) ?? waypointTarget };
  // The village lives on behind every dialog, shop, panel and cutscene: the world clock runs there, so the drawn villagers must keep
  // walking too (a frozen drawn pose would snap forward when the dialog closes). It stops only with the clock: pause menu, title, travel.
  // The person you are talking to stops and turns to you.
  if (!ui.anyDialogOpen()) game.talkWith = null;
  const wren = game.guide?.visible && state.player.area === "land" ? [{ x: game.guide.x, z: game.guide.z, r: PLAYER_RADIUS }] : null;
  const lifeFrame = game.menu && !titleCam ? null : life.update(titleCam || (active && !game.travelling) ? dt : 0, state, { weather: wx, vehicle: !!state.riding, talkId: game.talkWith ?? null, extraFixed: wren });
  game.lastLifeFrame = lifeFrame;
  probe.lap("life");
  const hunting = game.menu ? null : {
    hunt: game.hunt, events: huntEvents, bundles: allBundles(), aim: bowAim, tool: state.tool,
    pose: weapon && game.bow.aiming ? (weapon.arc ? "aim" : "aim-rifle") : null, moving: game.walking, sneak: !!weapon && actions.sneak,
  };
  // Rod in hand outdoors: a calm ring under the mouse before the button is pressed (mouse only, hidden when it rests or leaves).
  const hoverOn = free && !weapon && (!state.riding || boating.aboard()) && state.player.area !== "home" && !game.charge && !game.reveal && !TOUCH()
    && actions.pointer.over && performance.now() - actions.pointer.at < 2500 && document.body.classList.contains("cursor-rod");
  const hover = hoverOn ? actions.pointer : null;
  probe.lap("prep");
  let view;
  try {
    view = renderer.render({ title: titleCam, life: lifeFrame, state, sea: game.menu ? null : boating.view(), flashlightOn: game.flashlight, session: game.session?.practice ? null : game.session, walking: game.walking, ride: game.ride, dt, elapsed: game.elapsed, result: game.reveal ? "caught" : result, reveal: game.reveal, questReady, ordersNew, weather: wx, tour, cine: cineCam, aim: game.charge ? { ...aim, charge: game.charge.value } : null, hover, hunting, shake: knocked ? Math.min(1, game.knock / (KNOCK_S * 0.6)) : 0 });
  } catch (err) {
    if (!titleCam) throw err;
    titleScene.fail(err); // the painted still stays
    return;
  }
  probe.lap("render");
  if (titleCam) titleScene.drawn();
  game.guide = view.guide; // where Wren is on screen (the cutscenes wait for her to arrive)
  flyFrame.paused = !!titleCam || !!cineCam || !free || !!game.reveal || game.secretBusy || knocked; flyFrame.bucket = bucket; flyFrame.weather = wx; flyFrame.area = state.player.area;
  flyFrame.biome = biomeAt(state.player); flyFrame.px = state.player.x; flyFrame.pz = state.player.z; flyFrame.day = state.day; flyFrame.timeMs = state.timeMs;
  flyovers.update(dt, flyFrame);
  if (view.lightning) audio.play("thunder");
  // Footsteps follow the legs (one per foot fall, so the cadence matches the pace and stops with the walk); never on a vehicle.
  if (view.footstep && !state.riding) audio.play("step", stepSurfaceAt(state.player.x, state.player.z, state.player.area), { speed: game.speedMult, sneak: !!hunting?.sneak });
  if (view.lifeEvents.length) cueLife(view.lifeEvents);
  const fight = game.session?.phase === "fight" ? game.session.fight : null;
  const vehicle = free ? state.riding : null;
  const vehicleSpeed = vehicle ? Math.abs(game.ride.speed) / (vehicle === "boat" ? BOAT_DRIVE.top : PLAYER_SPEED * content.VEHICLES[vehicle].speed) : 0;
  const ground = vehicle === "bike" ? surfaceAt(state.player.x, state.player.z, "land") : null;
  audio.update({
    menu: game.menu, bucket, weather: wx, wind: lifeFrame ? lifeFrame.wind : 0.25, area: state.player.area, biome: biomeAt(state.player), x: state.player.x, z: state.player.z,
    fightHeld: !!(active && fight && game.session.reelHeld), tension: fight ? fight.tension / fight.tensionLimit : 0,
    lighthouse: lighthouseHearing(), vehicle, vehicleSpeed, vehicleSurface: ground === "wood" || ground === "grass" ? ground : "gravel",
  });

  probe.lap("audio+fx");
  probe.end();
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
  intro.progress(0.4, "Shaping the land…");
  terrain.buildTerrain(); // height grid, trees and walk grid up front (about 150 ms), not in the first frame
  navField(); npcBoatDefs(); findSpots(); // the boats' navigation field (about 70 ms) up front, not in the first sea frame
  intro.progress(0.6, "Reading saved games…");
  if (game.menu) gameMenu.showTitle({ loading: true });
  const error = await loadSavedGames();
  if (game.menu) {
    setGameState();
    titleScene.prepare();
    gameMenu.showTitle({ hasSaves: hasSaves() });
    if (error) gameMenu.setTitleStatus(error, true);
  } else {
    const latest = latestGame(); // debug boot: continue the most recently saved game
    setGameState(latest?.save);
  }
  intro.progress(0.85, "Setting up the cove…");
  requestAnimationFrame(frame);
  intro.progress(1, "Ready"); // the first frame is queued: renderer, world and menus are up
  setTimeout(() => intro.hideLoading(), 500); // the loading art gives way to the title (or the game)

  // Test/debug hook, only with ?debug in the URL.
  if (params.has("debug")) installDebug({ probe, governor, game, ui, flyovers, audio, renderer, life, saveNow, getGameId, syncProjects, startReveal, showNote, openMirror, wardrobeCheck });
}
boot();
