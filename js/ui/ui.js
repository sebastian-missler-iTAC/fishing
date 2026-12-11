// HTML/CSS UI: HUD, fishing panel, catch card, shop, bag, wallboard, skills. Reads state; calls handlers for actions.
import {
  FISH, FISH_BY_ID, TIME_LABELS, DAY_LENGTH_MS, WEATHER, LOCATION_LABELS, RARITY_LABELS, GEAR, GEAR_SLOTS, GEAR_LABELS,
  BAGS, SKILLS, SKILLS_BY_ID, SKILL_BRANCHES, TIER_POINTS, STREAK, RUMOURS,
  LOCATIONS, COLLECTION, KINDS, KIND_LABELS, kindOf, MOON, MILESTONES, LAKE_ORDER, PERMITS, PERMIT_BY_ID, FREE_WATER, VEHICLES,
  SHOP_BY_ID, KIOSK_RATE, shopRate, itemRate, WEAPONS, GAME_BY_ID, GAME_QUALITY, GAME_SPECIES, HUNT_GROUNDS, speciesPlaces,
} from "../game/content.js";
import { hunterOpen, ownedTools, weaponBlock } from "../game/hunt.js";
import { priceOf, priceAt, inventoryWorth, bagCapacity, coolerCapacity, bagFull, streakBonus, permitStatus, coolerWorth, waterOpen } from "../game/economy.js";
import { BAITS, BAITS_BY_ID, DEFAULT_BAIT, MAX_BAIT_STOCK, baitsSoldAt, ownedBaits, baitCount } from "../game/bait.js";
import { baitIcon, baitStackBadge } from "./baitIcons.js";
import { activeOrders, orderText, canHandIn, orderReward } from "../game/orders.js";
import { mantelDeer, milestoneProgress, claimable } from "../game/collection.js";
import { keyForReward, isUnlocked, isNew, markSeen, optionTitle, unlockReason } from "../game/wardrobe.js";
import { moonPhase } from "../game/fishing.js";
import { availableRumours, dailyRumours, pinnedSpecies, rumourChecks, rumourForecast, rumourLimit, rumourSleepMs } from "../game/rumours.js";
import { sleepMs } from "../game/time.js";
import { levelInfo, pointsAllRanks, pointsFree, pointsSpent, rankOf, tierOpen, branchOpen, canLearn, respecCost, skillEffects, branchOf } from "../game/skills.js";
import { fishSvg, rarityIcon } from "./fishArt.js";
import { gameSvg } from "./gameArt.js";
import { keepsakeSvg } from "./keepsakeArt.js";
import { ICONS } from "./icons.js";
import { createGuide } from "./guide.js";
import { showLetter, renderLettersTab } from "./letterCard.js";
import { LETTERS, LETTER_BY_ID, SECRETS } from "../game/letters.js";
import { MAP } from "../game/map.js";
import { isHard, isGameSpecies, foundSpecies, speciesById, kindWord } from "../game/clues.js";
import { clueRowsHtml, clueChipsHtml, clueToastNode } from "./clueCard.js";
import { allLeads, unseenLeads } from "../game/leads.js";
import { createProjectsTab } from "./projects.js";
import { pinnedGoals, stockFor } from "../game/projectPins.js";
import { createCellarDialog } from "./cellar.js";
import { createCutsceneView } from "./cutscene.js";
import { createTyper } from "./typewriter.js";
import { NPC_LOOKS } from "../game/npcLooks.js";

const pct = v => `${Math.round(v * 100)}%`;
const mult = v => `${+v.toFixed(2)}×`;
const BAIT_TARGETS = { small: "small fish", predator: "large, active fish", night: "night-active fish", bottom: "bottom dwellers", saltwater: "saltwater fish" };
const BAIT_DETAILS = Object.fromEntries(BAITS.map(bait => {
  if (bait.id === DEFAULT_BAIT) return [bait.id, "Free, unlimited bait with standard bite and catch odds."];
  const { tagWeights, biteWaitMult, rarityMult, nightBonus } = bait.effects;
  const targets = Object.keys(tagWeights ?? {}).map(tag => BAIT_TARGETS[tag]).join(" and ");
  const waters = bait.locations.map(id => LOCATION_LABELS[id]).join(", ");
  return [bait.id, [
    `Favors ${targets}.`,
    biteWaitMult && `Bites come ${pct(1 - biteWaitMult)} sooner in ${waters}.`,
    rarityMult && `Better odds of higher-rarity catches in ${waters}${nightBonus ? ", especially at night" : ""}.`,
    bait.unlocks.length && "Required for certain species.",
  ].filter(Boolean).join("\n")];
}));
const STAT_DEFS = {
  rod: [{ icon: "width", label: "Catch zone width", get: i => `${+(i.zoneWidth * 100).toFixed(1)}%` }],
  reel: [{ icon: "speed", label: "Reel speed", get: i => mult(i.speed) }, { icon: "recovery", label: "Tension recovery", get: i => mult(i.recovery) }],
  line: [{ icon: "tension", label: "Tension limit", get: i => String(i.tensionLimit) }],
};

const $ = id => document.getElementById(id);
const BEHAVIOR_ICONS = { calm: "smooth", darting: "speed", zigzag: "zigzag", heavy: "weight", frenzy: "flame", boss: "star", ink: "ink", sting: "jelly", tentacle: "tentacle", jolt: "bolt", kraken: "tentacle" };
const BEHAVIOR_HINTS = {
  calm: "Calm fish", darting: "Darting fish", zigzag: "Zigzagging fish", heavy: "Heavy fish", frenzy: "Frenzied fish", boss: "Legendary giant",
  ink: "Inks when it bursts", sting: "Don't touch it while it glows", tentacle: "Grabs your line when it bursts", jolt: "Let go when it crackles", kraken: "The Kraken",
};
const KRAKEN_ROUNDS = ["Tentacles", "Ink", "Everything!"];
// Lane marker per body type (64 x 32, drawn facing left like the fish marker).
const LANE_ICONS = {
  fish: `<path d="M4 16c8-11 30-13 42-4l12-9v26l-12-9C34 29 12 27 4 16Z" fill="currentColor"/><path d="M22 8c4-5 12-6 16-3-5 1-9 3-11 6Z" fill="currentColor"/><circle cx="13" cy="14" r="2.2" fill="#fff" opacity="0.9"/>`,
  eel: `<path d="M3 16c4-6 10-6 15-3s10 5 16 1 12-6 18-2 7 5 10 4c-3 4-8 3-11 0s-9-1-14 2-12 5-18 1-9-6-16-3Z" fill="currentColor"/><circle cx="9" cy="14" r="2" fill="#fff" opacity="0.9"/>`,
  squid: `<path d="M4 16c2-3 6-6 10-6l2 2-2 8c-4 0-8-2-10-4Z" fill="currentColor"/><path d="M12 9c8-4 26-4 38 0l10-4-4 11 4 11-10-4c-12 4-30 4-38 0Z" fill="currentColor"/><circle cx="18" cy="14" r="2.4" fill="#fff" opacity="0.9"/>`,
  octopus: `<ellipse cx="34" cy="10" rx="14" ry="9" fill="currentColor"/><path d="M22 14c-6 4-10 10-16 9 4-2 7-6 10-10M28 16c-2 6-6 10-10 12M34 17c0 6-2 9-4 12M40 16c2 6 6 10 10 12M46 14c6 4 10 10 16 9-4-2-7-6-10-10" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="29" cy="11" r="2" fill="#fff" opacity="0.9"/>`,
  jelly: `<path d="M16 16c0-10 32-10 32 0-3 2-5-1-8 1s-5-1-8 1-5-1-8 1-5-1-8-3Z" fill="currentColor"/><path d="M22 18c-2 4 2 6 0 11M30 18c-2 4 2 6 0 11M38 18c-2 4 2 6 0 11M44 18c-2 4 2 6 0 11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="27" cy="11" r="1.8" fill="#fff" opacity="0.9"/><circle cx="37" cy="11" r="1.8" fill="#fff" opacity="0.9"/>`,
  crab: `<ellipse cx="32" cy="17" rx="15" ry="9" fill="currentColor"/><path d="M18 16l-8-3M17 21l-9 5M46 16l8-3M47 21l9 5M22 24l-4 6M42 24l4 6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="7" cy="11" r="4.5" fill="currentColor"/><circle cx="57" cy="11" r="4.5" fill="currentColor"/><circle cx="27" cy="12" r="1.8" fill="#fff" opacity="0.9"/><circle cx="37" cy="12" r="1.8" fill="#fff" opacity="0.9"/>`,
  ray: `<path d="M4 16c8-4 16-14 26-14-2 6 4 11 12 13l20-1-20 3c-8 2-14 7-12 13-10 0-18-10-26-14Z" fill="currentColor"/><circle cx="13" cy="13" r="1.8" fill="#fff" opacity="0.9"/><circle cx="13" cy="19" r="1.8" fill="#fff" opacity="0.9"/>`,
  turtle: `<path d="M16 21c0-10 8-16 18-16s16 6 16 16Z" fill="currentColor"/><ellipse cx="9" cy="18" rx="7" ry="5" fill="currentColor"/><path d="M20 22l-4 7M44 22l4 7M50 20l6 2" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><circle cx="7" cy="16.5" r="1.8" fill="#fff" opacity="0.9"/>`,
  whale: `<path d="M3 17c0-6 8-10 20-10 14 0 24 4 28 9 3-2 6-5 9-6-1 4-3 7-5 9 2 2 4 5 5 9-3-1-6-3-9-6-4 3-12 5-28 5C11 27 3 23 3 17Z" fill="currentColor"/><path d="M8 21c6 2 16 3 26 2" stroke="#fff" stroke-width="1.6" opacity="0.5" fill="none" stroke-linecap="round"/><circle cx="11" cy="15" r="2" fill="#fff" opacity="0.9"/>`,
};
const LANE_KIND = { whale: "whale", eel: "eel", serpent: "eel", squid: "squid", octopus: "octopus", kraken: "octopus", jelly: "jelly", crab: "crab", lobster: "crab", ray: "ray", turtle: "turtle" };
const laneFishHtml = kind => `<svg viewBox="0 0 64 32" aria-hidden="true">${LANE_ICONS[kind]}</svg><span class="fish-zzz">z</span><span class="fish-crown" aria-hidden="true">${rarityIcon("legendary", 18)}</span>`;

/** Moon icon for a phase (0 = new, MOON.full = full): the lit part grows from the right, then shrinks to the left. */
function moonSvg(phase) {
  const f = phase / MOON.cycle, lit = 1 - Math.abs(1 - f * 2); // 0 new .. 1 full
  const r = 8, k = Math.cos(lit * Math.PI) * r, waxing = f <= 0.5;
  const d = lit <= 0 ? "" : lit >= 1 ? `M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16Z`
    : `M12 4a8 8 0 0 ${waxing ? 1 : 0} 0 16a${f1(Math.abs(k))} 8 0 0 ${(k > 0) === waxing ? 0 : 1} 0-16Z`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="${r}" fill="#4a4f6e" stroke="#2e3250" stroke-width="1.2"/>${d ? `<path d="${d}" fill="#f6ecc4"/>` : ""}</svg>`;
}
const f1 = n => Math.round(n * 10) / 10;
const coinHtml = n => `<span class="value"><span class="coin-icon" aria-hidden="true"></span>${typeof n === "number" ? n.toLocaleString("en") : n}</span>`;
const rarityHtml = (r, size) => rarityIcon(r, size);

/** Which villager model stands behind each counter (portrait in the shop header and line). */
const SHOP_OUTFITS = { store: "shopkeeper", tackle: "finn", lodgeKiosk: "birch", campKiosk: "tomas", hutKiosk: "ingrid", beachKiosk: "kai", hunter: "hugo" };

export function createUI(handlers) {
  const el = {
    moon: $("hud-moon"), coins: $("hud-coins"), time: $("hud-time"), day: $("hud-day"), timeChip: $("hud-time-chip"),
    region: $("hud-region"), lakeGoal: $("hud-lake-goal"), lakeText: $("hud-lake-text"), bagCount: $("bag-count"),
    action: $("action-btn"), actionLabel: $("action-label"),
    fishing: $("fishing"), status: $("fishing-status"), statusIco: $("fishing-status-ico"), statusText: $("fishing-status-text"), minigame: $("minigame"),
    mgBehavior: $("mg-behavior"), mgBehaviorIco: $("mg-behavior-ico"), mgPhase: $("mg-phase"), zone: $("mg-zone"), laneFish: $("mg-fish"),
    progressVal: $("mg-progress-val"), tensionVal: $("mg-tension-val"), catchOk: $("catch-ok"),
    progress: $("mg-progress"), tension: $("mg-tension"),
    catchCard: $("catch-card"), catchArt: $("catch-art"), catchTitle: $("catch-title"), catchDetails: $("catch-details"), catchNote: $("catch-note"),
    toasts: $("toasts"), fade: $("fade"),
    shop: $("shop-dialog"), shopCoins: $("shop-coins"), market: $("shop-market"), gear: $("shop-gear"), baitPanel: $("shop-bait"), shopTitle: $("shop-title"), shopLine: $("shop-line"),
    baitBtn: $("bait-btn"), baitPicker: $("bait-picker"), hotbar: $("hotbar"), hotbarTools: $("hotbar-tools"), coolerBtn: $("btn-cooler"),
    bag: $("bag-dialog"), bagBody: $("bag-body"),
    garage: $("garage-dialog"), garageBody: $("garage-body"), garageCoins: $("garage-coins"),
    cooler: $("cooler-dialog"), coolerBody: $("cooler-body"),
    cellar: $("cellar-dialog"), cellarBody: $("cellar-body"),
    board: $("board-dialog"), boardHint: $("board-hint"), boardBody: $("board-body"), boardTabs: $("board-tabs"),
    unlock: $("unlock-dialog"), unlockTitle: $("unlock-title"), unlockText: $("unlock-text"), unlockPrice: $("unlock-price"), unlockHave: $("unlock-have"), unlockPay: $("unlock-pay"),
    unlockJobs: $("unlock-jobs"), unlockCost: $("unlock-cost"), unlockExtra: $("unlock-extra"),
    catchExtra: $("catch-extra"), catchXp: $("catch-xp"),
    settings: $("settings-dialog"),
    level: $("hud-level"), levelChip: $("hud-level-chip"), xpBar: $("hud-xp-bar"), xpMeter: $("hud-xp"), skillPoints: $("skill-points"), finder: $("finder"),
    skills: $("skills-dialog"), skillsBody: $("skills-body"), skillsLevel: $("skills-level"), skillsXpFill: $("skills-xp-fill"), skillsXpText: $("skills-xp-text"),
    skillsPoints: $("skills-points"), skillsDetail: $("skills-detail"),
    trophy: $("trophy-dialog"), trophyBody: $("trophy-body"),
    orders: $("orders-dialog"), ordersBody: $("orders-body"), ordersDay: $("orders-day"),
    ordersHint: $("orders-hint"), rumoursBody: $("rumours-body"), rumourList: $("rumour-list"), pinnedRumour: $("pinned-rumour"), hudRumour: $("hud-rumour"), hudGoals: $("hud-goals"),
    legendBanner: $("legend-banner"), mgBoss: $("mg-boss"),
    hpGame: $("harpoon-game"), hpTarget: $("hp-target"), hpAim: $("hp-aim"), hpMark: $("hp-mark"), hpHits: $("hp-hits"), hpLeft: $("hp-left"),
    hpResult: $("hp-result"), hpName: $("hp-name"), hpTitle: $("hp-title"), hpExit: $("hp-exit"),
    streak: $("hud-streak"), streakText: $("hud-streak-text"), catchStreak: $("catch-streak"),
    sleep: $("sleep-dialog"), sleepBody: $("sleep-body"),
    permit: $("permit-dialog"), permitBody: $("permit-body"), permitCoins: $("permit-coins"),
    castBtn: $("cast-btn"), castMeter: $("cast-meter"), castFill: $("cast-fill"), castDist: $("cast-dist"), castState: $("cast-state"),
  };
  let trophyPick = null; // shelf slot whose bag-fish picker is open
  let bagSelection = null;
  let permitFresh = null; // permit id just stamped (its card plays the stamp animation once)
  let purchase = null;
  let coolerNearby = false;
  let shop = SHOP_BY_ID.store; // the shop whose dialog is open (decides tabs, prices and bait)
  const shopItemRate = item => itemRate(shop, item); // what the open shop pays for a bag item (0 = doesn't buy it)
  const last = {};
  const letterDialog = $("letter-dialog");
  let state = null;
  // Wren's new-game tour: HUD objective card + her talk dialog.
  const guide = createGuide({
    onOpened: () => { last.dialogOpenedAt = performance.now(); handlers.onDialogOpened?.(); },
    onClosed: () => handlers.onDialogClosed?.(),
    onSkipRequest: () => handlers.onTourSkip?.(),
    npcPortrait: handlers.npcPortrait,
  });
  // Cutscenes (the welcome story, Wren's talk, the tour beats): one modal dialog, scripted by js/app/cutscene.js.
  const cine = createCutsceneView({
    npcPortrait: handlers.npcPortrait,
    onOpened: () => { last.dialogOpenedAt = performance.now(); handlers.onDialogOpened?.(); },
    onClosed: () => handlers.onDialogClosed?.(),
    onAdvance: () => handlers.sound?.("ui"),
  });

  /** An NPC's 3D-model photo as an <img>, or "" when there is none (no WebGL). */
  const portraitHtml = outfit => { const src = outfit && handlers.npcPortrait?.(outfit); return src ? `<img src="${src}" alt="" draggable="false">` : ""; };
  /** Swap a header icon slot for the NPC's framed portrait and give the title the NPC's name plate; without a portrait the slot keeps its icon. */
  function setHeadPortrait(slot, outfit, icon) {
    const img = portraitHtml(outfit);
    slot.classList.toggle("dlg-portrait", !!img);
    slot.innerHTML = img || icon;
    const title = slot.parentElement.querySelector("h2");
    title.querySelector(".dlg-name")?.remove();
    const name = NPC_LOOKS[outfit]?.name;
    if (name) title.insertAdjacentHTML("beforeend", `<span class="dlg-name">${name}</span>`);
  }
  const typer = createTyper();

  // --- Dialog wiring ------------------------------------------------------
  const dialogs = [el.unlock, el.shop, el.bag, el.cooler, el.cellar, el.garage, el.board, el.settings, el.skills, el.trophy, el.orders, el.sleep, el.permit, $("speech-dialog"), $("reward-dialog")];
  document.querySelectorAll("[data-panel-icon]").forEach(node => { node.innerHTML = ICONS[node.dataset.panelIcon]; });
  document.querySelectorAll(".panel-head .close").forEach(button => { button.innerHTML = ICONS.close; });
  for (const d of dialogs) {
    d.addEventListener("click", e => {
      if (e.target === d || e.target.closest("[data-close]")) d.close();
    });
    d.addEventListener("close", () => handlers.onDialogClosed?.());
  }
  const shopTabs = [...el.shop.querySelectorAll(".tabs [data-tab]")];
  shopTabs.forEach(tab => tab.addEventListener("click", () => selectTab(tab.dataset.tab)));
  $("tab-market").insertAdjacentHTML("afterbegin", ICONS.fish);
  $("tab-bait").insertAdjacentHTML("afterbegin", baitIcon("cricket"));
  $("btn-bag").insertAdjacentHTML("afterbegin", ICONS.bag);
  $("btn-skills").insertAdjacentHTML("afterbegin", ICONS.sprout);
  $("btn-game-menu").innerHTML = ICONS.menu;
  $("cooler-title").insertAdjacentHTML("afterbegin", ICONS.crate);
  $("hud-streak-ico").innerHTML = ICONS.flame;
  $("hud").querySelectorAll("[data-hud-icon]").forEach(node => { node.innerHTML = ICONS[node.dataset.hudIcon]; });
  function selectTab(name) {
    shopTabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    el.market.hidden = name !== "market";
    el.gear.hidden = name !== "gear";
    el.baitPanel.hidden = name !== "bait";
  }

  el.market.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.sell) handlers.sellOne(Number(b.dataset.sell), shopItemRate);
    if (b.dataset.sellAll !== undefined) handlers.sellAll(shopItemRate);
    if (b.hasAttribute("data-sell-cooler")) handlers.sellCooler(shopItemRate);
  });
  el.baitPanel.addEventListener("click", e => {
    const b = e.target.closest("button[data-buy-bait]");
    if (b) handlers.buyBait(b.dataset.buyBait, shop.id);
  });
  el.bag.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.bagItem !== undefined) inspectBagItem(Number(b.dataset.bagItem));
    if (b.dataset.sell) handlers.sellOne(Number(b.dataset.sell));
    if (b.dataset.sellAll !== undefined) handlers.sellAll();
  });
  // Tab toggles the bag, so arrows move focus between its controls.
  el.bag.addEventListener("keydown", e => {
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!direction || e.altKey || e.ctrlKey || e.metaKey) return;
    const buttons = [...el.bag.querySelectorAll("button:not([hidden], :disabled)")];
    const index = buttons.indexOf(document.activeElement);
    const next = buttons[(index + direction + buttons.length) % buttons.length];
    e.preventDefault();
    next.focus();
    if (next.dataset.bagItem !== undefined) inspectBagItem(Number(next.dataset.bagItem));
  });
  el.gear.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.buyGear) handlers.buyGear(b.dataset.buyGear);
    if (b.dataset.buyBag !== undefined) handlers.buyBag();
    if (b.dataset.buyWeapon) handlers.buyWeapon(b.dataset.buyWeapon);
    if (b.dataset.respec !== undefined) handlers.respec();
  });
  el.garageBody.addEventListener("click", e => {
    const b = e.target.closest("button[data-vehicle]");
    if (!b) return;
    const id = b.dataset.vehicle, vehicle = VEHICLES[id];
    openPurchase(state, {
      title: vehicle.name, art: id, text: vehicleDetails(id), price: vehicle.price,
      blocked: state.permits.includes(vehicle.requires) ? null : permitRequirement(vehicle),
      confirmLabel: `Buy ${vehicle.name.toLowerCase()}`, onConfirm: () => handlers.buyVehicle(id),
    });
  });
  el.coolerBody.addEventListener("click", e => {
    const b = e.target.closest("button[data-transfer]");
    if (!b) return;
    const { transfer, destination } = b.dataset;
    const actions = `[data-destination="${destination}"]:enabled`;
    const index = [...el.coolerBody.querySelectorAll(actions)].indexOf(b);
    handlers.moveCoolerFish(Number(transfer), destination);
    if (!b.isConnected) {
      const remaining = el.coolerBody.querySelectorAll(actions);
      (remaining[Math.min(index, remaining.length - 1)] ?? el.cooler.querySelector("[data-close]")).focus();
    }
  });
  el.unlockPay.addEventListener("click", () => { purchase?.onConfirm(); el.unlock.close(); });
  el.unlockExtra.addEventListener("click", () => { purchase?.extraAction?.run(); el.unlock.close(); });
  el.hpExit.addEventListener("pointerdown", e => e.stopPropagation());
  el.hpExit.addEventListener("click", () => handlers.onAction());

  // Settings: icons, sliders and mute toggle
  el.settings.querySelectorAll("[data-icon]").forEach(n => { n.innerHTML = ICONS[n.dataset.icon]; });
  for (const name of ["music", "sfx", "ambience"]) {
    const input = $(`vol-${name}`), out = input.nextElementSibling;
    input.addEventListener("input", () => { out.value = `${input.value}%`; handlers.setPref(name, input.value / 100); });
  }
  const sizeSlider = $("ui-size");
  function updateUiSize(preference) {
    const size = Number.isFinite(preference) ? Math.min(140, Math.max(80, preference)) : 100;
    sizeSlider.value = size;
    sizeSlider.nextElementSibling.value = `${size}%`;
    document.documentElement.style.setProperty("--ui-scale", size / 100);
  }
  updateUiSize(handlers.getPrefs().uiSize);
  sizeSlider.addEventListener("input", () => {
    const size = sizeSlider.valueAsNumber;
    updateUiSize(size);
    handlers.setPref("uiSize", size);
  });
  // FPS meter: frames and the slowest frame of the last second (runtime pref "showFps").
  const fpsMeter = $("fps-meter"), fpsToggle = $("fps-toggle");
  let fpsOn = false, fpsFrames = 0, fpsWorst = 0, fpsLast = 0, fpsMark = 0;
  function fpsTick(now) {
    if (!fpsOn) return;
    if (fpsLast) fpsWorst = Math.max(fpsWorst, now - fpsLast);
    fpsLast = now; fpsFrames++;
    if (now - fpsMark >= 1000) {
      fpsMeter.textContent = `${Math.round(fpsFrames * 1000 / (now - fpsMark))} FPS  (worst ${Math.round(fpsWorst)} ms)`;
      fpsFrames = 0; fpsWorst = 0; fpsMark = now;
    }
    requestAnimationFrame(fpsTick);
  }
  function setFpsMeter(on) {
    fpsOn = !!on; fpsMeter.hidden = !fpsOn; fpsToggle.checked = fpsOn;
    if (fpsOn) { fpsLast = 0; fpsFrames = 0; fpsWorst = 0; fpsMark = performance.now(); requestAnimationFrame(fpsTick); }
  }
  setFpsMeter(handlers.getPrefs().showFps);
  fpsToggle.addEventListener("change", () => { setFpsMeter(fpsToggle.checked); handlers.setPref("showFps", fpsToggle.checked); });
  const sceneryDetail = $("scenery-detail");
  sceneryDetail.value = handlers.getPrefs().sceneryDetail ?? "auto";
  if (sceneryDetail.selectedIndex < 0) sceneryDetail.value = "auto";
  sceneryDetail.addEventListener("change", () => handlers.setPref("sceneryDetail", sceneryDetail.value));
  // Ambient fly-overs (birds, balloon, fireflies ...): on by default, saved as the pref "flyovers".
  const flyoverToggle = $("flyover-toggle");
  flyoverToggle.checked = handlers.getPrefs().flyovers !== false;
  flyoverToggle.addEventListener("change", () => handlers.setPref("flyovers", flyoverToggle.checked));
  // Vehicle controls: "car" (default; W/S throttle and brake along the heading, A/D steer) or "classic" (move in the pressed direction).
  const vehicleSteer = $("vehicle-steer");
  vehicleSteer.value = handlers.getPrefs().vehicleSteer === "classic" ? "classic" : "car";
  vehicleSteer.addEventListener("change", () => handlers.setPref("vehicleSteer", vehicleSteer.value));
  // Fullscreen toggle: desktop shell only (window.desktop comes from desktop/preload.js).
  const fullscreenToggle = $("fullscreen-toggle");
  if (window.desktop) {
    $("setting-fullscreen").hidden = false;
    fullscreenToggle.addEventListener("change", () => window.desktop.setFullscreen(fullscreenToggle.checked));
    window.desktop.onFullscreenChange(on => { fullscreenToggle.checked = on; });
    window.desktop.isFullscreen().then(on => { fullscreenToggle.checked = on; });
  }
  $("vol-mute").addEventListener("change", e => handlers.setPref("muted", e.target.checked));
  function openSettings() {
    const p = handlers.getPrefs();
    for (const name of ["music", "sfx", "ambience"]) {
      const input = $(`vol-${name}`);
      input.value = Math.round(p[name] * 100);
      input.nextElementSibling.value = `${input.value}%`;
    }
    $("vol-mute").checked = p.muted;
    showModal(el.settings);
  }
  function showModal(d) { d.showModal(); last.dialogOpenedAt = performance.now(); handlers.onDialogOpened?.(); }

  el.action.addEventListener("click", () => handlers.onAction());
  el.catchOk.addEventListener("click", () => handlers.onCatchContinue());
  el.catchCard.querySelectorAll("[data-icon]").forEach(n => { n.innerHTML = ICONS[n.dataset.icon]; });
  // Space/Enter are catching keys: never let them activate the Continue button.
  el.catchOk.addEventListener("keydown", e => { if (e.code === "Space" || e.code === "Enter") e.preventDefault(); });
  el.catchOk.addEventListener("keyup", e => { if (e.code === "Space" || e.code === "Enter") e.preventDefault(); });
  document.querySelectorAll("#fishing [data-icon]").forEach(n => { n.innerHTML = ICONS[n.dataset.icon]; });
  el.laneFish.innerHTML = laneFishHtml("fish");
  $("btn-bag").addEventListener("click", () => openBag());
  const cellarDialog = createCellarDialog({ dialog: el.cellar, body: el.cellarBody, getState: () => state, handlers, cell: bagCell });
  const projectsTab = createProjectsTab({ root: $("projects-body"), getState: () => state, handlers });
  el.ordersBody.addEventListener("click", e => { const b = e.target.closest("[data-hand-in]"); if (b && !b.disabled) handlers.handIn(b.dataset.handIn); });
  el.orders.querySelectorAll("[data-notice]").forEach(button => button.addEventListener("click", () => selectNotice(button.dataset.notice)));
  el.rumoursBody.addEventListener("click", e => {
    const button = e.target.closest("[data-pin-rumour]");
    if (!button) return;
    const { pinRumour } = button.dataset;
    handlers.toggleRumour(pinRumour);
    renderRumours();
    el.rumourList.querySelector(`[data-pin-rumour="${pinRumour}"]`)?.focus({ preventScroll: true });
  });
  el.hudGoals.addEventListener("click", e => {
    if (!e.target.closest("[data-goals-toggle]")) return;
    last.goalsCollapsed = !last.goalsCollapsed;
    last.goalsKey = null;
    updateGoals();
  });
  el.trophyBody.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.pick !== undefined) { trophyPick = trophyPick === Number(b.dataset.pick) ? null : Number(b.dataset.pick); renderTrophies(); }
    if (b.dataset.mount) { const slot = trophyPick; trophyPick = null; handlers.mountTrophy(Number(b.dataset.mount), slot); }
    if (b.dataset.unmount !== undefined) handlers.unmountTrophy(Number(b.dataset.unmount));
  });
  el.permitBody.addEventListener("click", e => { const b = e.target.closest("[data-buy-permit]"); if (b && !b.disabled) handlers.buyPermit(b.dataset.buyPermit); });
  $("permit-head-ico").innerHTML = ICONS.permit;
  $("cast-ico").innerHTML = ICONS.rod;
  $("cast-meter-ico").innerHTML = ICONS.rod;
  $("btn-skills").addEventListener("click", () => openSkills());
  el.sleepBody.addEventListener("click", e => { const b = e.target.closest("[data-sleep]"); if (b) { el.sleep.close(); handlers.sleep(b.dataset.sleep); } });
  el.sleep.addEventListener("keydown", e => {
    const i = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
    if (i >= 0) { e.preventDefault(); el.sleepBody.querySelectorAll("[data-sleep]")[i]?.click(); }
  });

  // Skill tree: click learns a rank; hover / focus explains the node.
  const SKILL_HINT = "Hover or focus a skill to see what it does · click to learn a rank (1 point)";
  el.skillsBody.addEventListener("click", e => { const n = e.target.closest("[data-learn]"); if (n) handlers.learnSkill(n.dataset.learn); });
  const onNode = e => { const n = e.target.closest("[data-learn]"); if (n) showSkillDetail(n.dataset.learn); };
  el.skillsBody.addEventListener("pointerover", onNode);
  el.skillsBody.addEventListener("focusin", onNode);
  el.skillsBody.addEventListener("pointerleave", () => { if (!el.skillsBody.contains(document.activeElement)) el.skillsDetail.textContent = SKILL_HINT; });
  function showSkillDetail(id) {
    const s = SKILLS_BY_ID[id], r = rankOf(state, id), b = branchOf(s.branch);
    const now = r ? s.text(r) : "Not learned";
    const change = r >= s.max ? `<span class="detail-max">Maxed</span>` : `<span class="arrow">→</span> <b>${s.text(r + 1)}</b>`;
    const lock = !branchOpen(state, s.branch) ? `<span class="detail-lock">${ICONS.lock} Buy a bow from Hugo at the Hunter's Lodge</span>`
      : tierOpen(state, s.branch, s.tier) ? "" : `<span class="detail-lock">${ICONS.lock} Opens after ${TIER_POINTS[s.tier]} points in ${b.name}</span>`;
    el.skillsDetail.innerHTML = `<strong>${ICONS[s.icon]} ${s.name} <span class="muted">${r} / ${s.max}</span></strong><span class="detail-text">${now} ${change}</span>${lock}`;
  }

  // --- Rendering helpers -----------------------------------------------
  function itemSlot(f, { sellable = false, action = "", rate = 1 }) {
    if (f.kind === "game") return gameSlot(f, { sellable, action, rate });
    const s = FISH_BY_ID[f.speciesId];
    return `<li class="ui-slot item-slot"><div class="item-art">${fishSvg(s, { size: 88 })}</div>
      <div><div class="name">${rarityHtml(f.rarity, 20)} ${s.name}</div><div class="meta">${f.sizeCm.toFixed(1)} cm · ${LOCATION_LABELS[s.location]}</div></div>
      ${coinHtml(priceAt(state, f, rate))}
      ${sellable ? `<button type="button" class="secondary" data-sell="${f.uid}">Sell</button>` : action}</li>`;
  }

  function gameSlot(g, { sellable = false, action = "", rate = 1 }) {
    const sp = GAME_BY_ID[g.speciesId];
    return `<li class="ui-slot item-slot"><span class="item-art">${gameSvg(sp, { size: 88 })}</span>
      <div><div class="name">${rarityHtml(g.rarity, 20)} ${sp.name}</div><div class="meta">${g.weightKg} kg · ${GAME_QUALITY[g.quality]?.label ?? ""} shot</div></div>
      ${coinHtml(priceAt(state, g, rate))}
      ${sellable ? `<button type="button" class="secondary" data-sell="${g.uid}">Sell</button>` : action}</li>`;
  }

  function renderMarket() {
    const rate = shopRate(shop);
    const inv = state.inventory.filter(f => shopItemRate(f) > 0);
    const kept = state.inventory.length - inv.length;
    const total = inventoryWorth(state, shopItemRate);
    const n = state.cooler.filter(f => shopItemRate(f) > 0).length;
    const what = shop.sells === "game" ? "animals" : "fish";
    el.market.innerHTML = inv.length
      ? `<div class="list-head"><span>${inv.length} to sell · total ${coinHtml(total)}</span>
          <button type="button" class="primary" data-sell-all>Sell all</button></div>
        <ul class="ui-slot-grid">${inv.map(f => itemSlot(f, { sellable: true, rate: shopItemRate })).join("")}</ul>`
      : `<p class="empty">${coolerNearby ? `No ${what} in your bag.` : shop.sells === "game" ? "No animals to sell yet." : "No fish to sell yet."}</p>`;
    if (kept) el.market.insertAdjacentHTML("beforeend", `<p class="bag-note">${shop.keeper} doesn't buy fish: ${kept} stay in your bag.</p>`);
    if (coolerNearby) {
      el.market.insertAdjacentHTML("afterbegin", `<div class="list-head cooler-sale">
          <span>${ICONS.truck} ${n} in the cooler · ${coinHtml(coolerWorth(state, shopItemRate))}</span>
          <button type="button" class="primary" data-sell-cooler ${n ? "" : "disabled"}>Sell cooler</button></div>`);
    }
    if (state.inventory.some(f => f.kind === "game") && shop.sells !== "game") {
      el.market.insertAdjacentHTML("afterbegin", `<p class="rate-note">${ICONS.paw}Animals pay <b>${pct(1 - KIOSK_RATE)} less</b> here than at ${SHOP_BY_ID.hunter.keeper}'s lodge.</p>`);
    }
    if (rate < 1) {
      el.market.insertAdjacentHTML("afterbegin", `<p class="rate-note">${ICONS.coin}This kiosk pays <b>${pct(1 - rate)} less</b> than ${SHOP_BY_ID.store.keeper}'s shop.</p>`);
    }
  }

  const permitRequirement = vehicle => `Needs the ${PERMIT_BY_ID[vehicle.requires].name} permit`;

  function vehicleDetails(id) {
    const vehicle = VEHICLES[id];
    return id === "bike" ? `Ride at ${mult(vehicle.speed)} walking speed.`
      : `Drive at ${mult(vehicle.speed)} walking speed, on and off the road. The cooler holds ${vehicle.coolerSlots} fish.`;
  }

  function renderGarage() {
    el.garageCoins.textContent = state.coins;
    el.garageBody.innerHTML = Object.entries(VEHICLES).map(([id, vehicle]) => {
      const owned = state.vehicles[id];
      return `<article class="ui-slot gear-card">
        <div class="gear-art">${ICONS[id]}</div>
        <div class="gear-main"><strong class="gear-title">${vehicle.name}</strong>
          <span class="next-name">${state.permits.includes(vehicle.requires) ? vehicleDetails(id) : permitRequirement(vehicle)}</span></div>
        ${owned ? `<span class="max-badge">Owned</span>`
          : `<button type="button" class="secondary" data-vehicle="${id}" aria-label="View ${vehicle.name} for ${vehicle.price} coins">${coinHtml(vehicle.price)}</button>`}
      </article>`;
    }).join("");
  }

  function renderCooler() {
    const bag = { label: "Bag", icon: "bag", fish: state.inventory, limit: bagCapacity(state), id: "bag" };
    const cooler = { label: "Cooler", icon: "crate", fish: state.cooler, limit: coolerCapacity(state), id: "cooler" };
    function section({ label, icon, fish, limit, id }, destination, actionLabel) {
      const full = destination.fish.length >= destination.limit;
      return `<section>
        <h3 class="section-title"><span class="bag-count">${ICONS[icon]} ${label} · ${fish.length} / ${limit}</span></h3>
        ${full && fish.length ? `<p class="bag-note">The ${destination.id} is full.</p>` : ""}
        ${fish.length ? `<ul class="ui-slot-grid">${fish.map(f => itemSlot(f, {
          action: `<button type="button" class="secondary" data-transfer="${f.uid}" data-destination="${destination.id}"
            aria-label="${actionLabel} ${(f.kind === "game" ? GAME_BY_ID : FISH_BY_ID)[f.speciesId].name}" ${full ? "disabled" : ""}>${ICONS[destination.icon]} ${actionLabel}</button>`,
        })).join("")}</ul>` : `<p class="empty">No fish in the ${id}.</p>`}
      </section>`;
    }
    el.coolerBody.innerHTML = section(cooler, bag, "Take") + section(bag, cooler, "Store");
  }

  function statHtml(def, cur, next) {
    const a = def.get(cur), b = next ? def.get(next) : null;
    return `<span class="stat" title="${def.label}">${ICONS[def.icon]}<span>${a}</span>${b !== null && b !== a ? `<span class="arrow">→</span><b>${b}</b>` : ""}</span>`;
  }

  function renderGear() {
    const stock = shop.stock;
    const cards = (stock.includes("gear") ? GEAR_SLOTS : []).map(slot => {
      const tier = state.gear[slot], cur = GEAR[slot][tier], next = GEAR[slot][tier + 1];
      const pips = GEAR[slot].map((_, i) => `<i class="${i <= tier ? "on" : ""}"></i>`).join("");
      const stats = STAT_DEFS[slot].filter(d => !d.optional || d.get(cur) !== "—" || (next && d.get(next) !== "—")).map(d => statHtml(d, cur, next)).join("");
      const action = next
        ? `<button type="button" class="buy" data-buy-gear="${slot}" ${state.coins < next.price ? "disabled" : ""} aria-label="Buy ${next.name} for ${next.price} coins" title="Upgrade to ${next.name}">${coinHtml(next.price)}</button>`
        : `<span class="max-badge" title="Fully upgraded">MAX</span>`;
      return `<article class="ui-slot gear-card" aria-label="${GEAR_LABELS[slot]}">
        <div class="gear-art" title="${GEAR_LABELS[slot]}">${ICONS[slot]}</div>
        <div class="gear-main"><div class="gear-title">${cur.name}<span class="pips" aria-label="Tier ${tier + 1} of ${GEAR[slot].length}">${pips}</span></div>
          <div class="stats">${stats}</div>${next ? `<div class="next-name">→ ${next.name}</div>` : ""}</div>
        ${action}</article>`;
    });
    if (stock.includes("bags")) {
      const tier = state.bag, cur = BAGS[tier], next = BAGS[tier + 1], bonus = skillEffects(state).bagBonus;
      const pips = BAGS.map((_, i) => `<i class="${i <= tier ? "on" : ""}"></i>`).join("");
      const stat = `<span class="stat" title="Bag slots${bonus ? ` (+${bonus} from Extra Pockets)` : ""}">${ICONS.fish}<span>${cur.slots + bonus}</span>${next ? `<span class="arrow">→</span><b>${next.slots + bonus}</b>` : ""} slots</span>`;
      const action = next
        ? `<button type="button" class="buy" data-buy-bag ${state.coins < next.price ? "disabled" : ""} aria-label="Buy ${next.name} for ${next.price} coins">${coinHtml(next.price)}</button>`
        : `<span class="max-badge">MAX</span>`;
      cards.push(`<article class="ui-slot gear-card" aria-label="Bag"><div class="gear-art" title="Bag">${ICONS.bag}</div>
        <div class="gear-main"><div class="gear-title">${cur.name}<span class="pips">${pips}</span></div><div class="stats">${stat}</div>${next ? `<div class="next-name">→ ${next.name}</div>` : ""}</div>${action}</article>`);
    }
    if (stock.includes("weapons")) {
      for (const w of Object.values(WEAPONS)) {
        if (w.forSale === false) continue;
        if (w.id === "bow" && state.weapons.includes("longbow") && !state.weapons.includes("bow")) continue; // no downgrade
        const owned = state.weapons.includes(w.id), block = weaponBlock(state, w.id);
        const stats = `<span class="stat" title="Good range">${ICONS.target}<span>${w.range} m</span></span><span class="stat" title="Steady aim after">${ICONS.timer}<span>${w.aimTime} s</span></span>`
          + (w.loud ? `<span class="stat" title="Loud: animals nearby flee and the area stays quiet for a minute">${ICONS.wx_storm ?? ""}<span>Loud</span></span>` : "");
        const action = owned ? `<span class="max-badge">Owned</span>`
          : block === "level" ? `<span class="max-badge" title="Reach level ${w.level} to buy it">${ICONS.star} Lv ${w.level}</span>`
          : `<button type="button" class="buy" data-buy-weapon="${w.id}" ${block ? "disabled" : ""} aria-label="Buy the ${w.name} for ${w.price} coins">${coinHtml(w.price)}</button>`;
        const note = owned ? (w.id === "bow" && state.weapons.includes("longbow") ? "Retired: the longbow took its place" : "Press Q to take it in hand")
          : w.id === "longbow" ? "Reaches farther and steadies faster than the bow, and replaces it in hand"
          : w.kind === "rifle" ? "Twice the reach of a bow, for wary animals on open slopes"
          : "Hold Space or the mouse to aim, release to shoot";
        cards.push(`<article class="ui-slot gear-card" aria-label="${w.name}"><div class="gear-art" title="${w.name}">${ICONS[w.kind] ?? ICONS.bow}</div>
          <div class="gear-main"><div class="gear-title">${w.name}</div><div class="stats">${stats}</div>
          <div class="next-name">${note}</div></div>${action}</article>`);
      }
    }
    const spent = pointsSpent(state), cost = respecCost(state);
    const respec = !stock.includes("refund") ? "" : `<article class="ui-slot gear-card respec-card" aria-label="Rethink skills"><div class="gear-art" title="Skills">${ICONS.sprout}</div>
      <div class="gear-main"><div class="gear-title">Rethink skills</div>
        <div class="next-name">${spent ? `Refund all ${spent} skill point${spent === 1 ? "" : "s"} to spend them again` : "No skill points spent yet"}</div></div>
      <button type="button" class="buy" data-respec ${!spent || state.coins < cost ? "disabled" : ""} aria-label="Refund skill points for ${cost} coins">${coinHtml(cost)}</button></article>`;
    el.gear.innerHTML = `<div class="ui-slot-grid gear-grid">${cards.join("")}</div>`
      + (respec ? `<h3 class="section-title">Skills <span class="muted">coins buy gear, XP buys technique</span></h3>${respec}` : "");
  }

  function renderBait() {
    const cards = baitsSoldAt(shop.id).map(bait => {
      const have = state.bait.stock[bait.id] ?? 0, full = have >= MAX_BAIT_STOCK;
      return `<article class="ui-slot gear-card bait-card" aria-label="${bait.name}">
        <div class="gear-art bait-art" title="${BAIT_DETAILS[bait.id]}">${baitIcon(bait.id)}</div>
        <div class="gear-main"><div class="gear-title">${bait.name}<span class="bait-owned" title="In your tackle box">${have ? `×${have}` : ""}</span></div>
          <div class="next-name">${bait.description}</div>
          <div class="next-name bait-effects">${BAIT_DETAILS[bait.id]}</div></div>
        ${full ? `<span class="max-badge">Full</span>`
          : `<button type="button" class="buy" data-buy-bait="${bait.id}" ${state.coins < bait.price ? "disabled" : ""} aria-label="Buy ${bait.stack} ${bait.name} for ${bait.price} coins" title="${bait.stack} per pack">${coinHtml(bait.price)}<span class="pack">×${bait.stack}</span></button>`}
      </article>`;
    });
    el.baitPanel.innerHTML = `<p class="bait-note">${baitIcon(DEFAULT_BAIT)}<span>Worms are free and never run out. Special bait is spent when a fish bites. Press <b>B</b> to switch.</span></p>
      <div class="ui-slot-grid gear-grid">${cards.join("")}</div>`;
  }

  function bagItemSpecies(item) {
    return (item.kind === "game" ? GAME_BY_ID : FISH_BY_ID)[item.speciesId];
  }

  /** A bag slot; the cellar dialog reuses it with its own data attribute (`attr`), a `hint` and a `disabled` flag. */
  function bagCell(item, { attr = item ? `data-bag-item="${item.uid}"` : "", hint = "", disabled = false } = {}) {
    if (!item) return '<li class="ui-slot bag-cell empty" aria-hidden="true"></li>';
    const species = bagItemSpecies(item);
    const game = item.kind === "game";
    const art = game ? gameSvg(species, { size: 72 }) : fishSvg(species, { size: 72 });
    const badge = item.rarity === "common" ? "" : `<span class="bag-rarity">${rarityHtml(item.rarity, 16)}</span>`;
    return `<li><button type="button" class="ui-slot bag-cell" ${attr} ${disabled ? "disabled" : ""}
      aria-label="${species.name}${hint ? `, ${hint}` : ""}" ${hint ? `title="${species.name} · ${hint}"` : ""} aria-pressed="false"><span class="bag-art" aria-hidden="true">${art}${badge}</span></button></li>`;
  }

  function inspectBagItem(uid) {
    const item = state.inventory.find(f => f.uid === uid);
    bagSelection = item?.uid ?? null;
    for (const cell of el.bagBody.querySelectorAll("[data-bag-item]")) {
      cell.setAttribute("aria-pressed", Number(cell.dataset.bagItem) === bagSelection);
    }
    const detail = $("bag-detail");
    const sell = $("bag-sell");
    if (sell) {
      sell.hidden = !item;
      if (item) sell.dataset.sell = item.uid;
    }
    if (!item) {
      detail.textContent = "Select a catch to inspect it.";
      return;
    }
    const meta = item.kind === "game"
      ? `${item.weightKg} kg · ${RARITY_LABELS[item.rarity]} · ${GAME_QUALITY[item.quality].label} shot`
      : `${item.sizeCm.toFixed(1)} cm · ${RARITY_LABELS[item.rarity]}`;
    detail.innerHTML = `<strong>${bagItemSpecies(item).name}</strong><span>${meta}</span>${coinHtml(priceOf(state, item))}`;
  }

  function renderBag() {
    const cap = bagCapacity(state), n = state.inventory.length, courier = skillEffects(state).fishCourier;
    const usage = $("bag-usage");
    usage.textContent = `${n} / ${cap}`;
    usage.classList.toggle("full", n >= cap);
    usage.setAttribute("aria-label", `${n} of ${cap} slots used${n >= cap ? ", bag full" : ""}`);
    const inspector = $("bag-inspector");
    const retainFocus = el.bagBody.contains(document.activeElement) || inspector.contains(document.activeElement);
    // A skill refund can shrink the bag while it still holds more than its capacity.
    const cells = Array.from({ length: Math.max(n, cap) }, (_, i) => bagCell(state.inventory[i]));
    el.bagBody.innerHTML = `<ul class="ui-slot-grid bag-grid" aria-label="Bag contents" role="list">${cells.join("")}</ul>`;
    inspector.hidden = !n;
    inspector.innerHTML = n ? `
        <div id="bag-detail" class="bag-detail" aria-live="polite"></div>
        ${courier ? `<div class="bag-actions">
          <button type="button" class="secondary small" id="bag-sell" hidden>Sell</button>
          <button type="button" class="primary small" data-sell-all title="Fish Courier">${ICONS.crate} Sell all</button>
        </div>` : ""}` : "";
    if (n) inspectBagItem(bagSelection);
    else bagSelection = null;
    if (retainFocus) {
      const target = el.bagBody.querySelector('[aria-pressed="true"]') ?? el.bagBody.querySelector("[data-bag-item]")
        ?? el.bag.querySelector("[data-close]");
      target.focus({ preventScroll: true });
    }
  }

  let boardTab = "fish";
  let exhibit = null;
  let boardScroll = 0;
  let boardOrigin = null;
  const boardTabHtml = (id, icon, label, count = "") => `<button type="button" class="ui-tab board-tab ${id === boardTab ? "active" : ""}" data-tab="${id}" aria-pressed="${id === boardTab}">
    ${ICONS[icon]} <span>${label}</span>${count ? `<span class="tab-count">${count}</span>` : ""}</button>`;

  /** The "wearable" tag of a board reward that hands out an outfit piece: hanger, name, and a state icon (lock / check / new dot). */
  function wearTagHtml(kind, id) {
    const key = keyForReward(kind, id);
    if (!key) return "";
    const open = isUnlocked(state, key), fresh = isNew(state, key);
    const name = optionTitle(key);
    const stateIcon = !open ? ICONS.lock : fresh ? '<i class="new-dot" aria-hidden="true"></i>' : ICONS.check;
    const label = open ? `Wear ${name} at the mirror${fresh ? " (new)" : ""}` : `${name} (locked): ${unlockReason(key)}`;
    return `<button type="button" class="wear-tag ${open ? (fresh ? "new" : "open") : "locked"}" data-wear="${key}" aria-label="${label}" title="${label}">${ICONS.hanger}<span>${name}</span>${stateIcon}</button>`;
  }

  // Keep the inspection open until the player goes back or chooses another section.
  el.boardBody.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.wear) {
      const key = button.dataset.wear;
      if (isUnlocked(state, key)) { el.board.close(); handlers.wearPiece?.(key); } // the mirror opens on the piece
      else toast(unlockReason(key));
    } else if (button.dataset.claim) {
      handlers.claimMilestone(button.dataset.claim);
      el.boardBody.querySelector("[data-claim]")?.focus({ preventScroll: true });
    } else if (button.dataset.secretLetter) {
      showLetter(LETTER_BY_ID.get(button.dataset.secretLetter));
    } else if (button.hasAttribute("data-gallery-back")) {
      exhibit = null;
      renderBoard();
      el.boardBody.scrollTop = boardScroll;
      el.boardBody.querySelectorAll(".board-slot")[boardOrigin]?.focus({ preventScroll: true });
    } else if (button.matches(".board-slot")) {
      boardScroll = el.boardBody.scrollTop;
      boardOrigin = [...el.boardBody.querySelectorAll(".board-slot")].indexOf(button);
      exhibit = { ...button.dataset };
      renderBoard();
      el.boardBody.scrollTop = 0;
      el.boardBody.querySelector("h3").focus({ preventScroll: true });
    }
  });

  const exhibitStat = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

  const specimenMeasure = record => record.kind === "game" ? `${record.weightKg} kg` : `${record.sizeCm.toFixed(1)} cm`;

  const collectionRecord = species => isGameSpecies(species) ? state.huntLog[species.id]?.record : state.records[species.id];

  function specimenStats(record, measureLabel, speciesId) {
    const sold = record.sold || record.soldFor != null;
    const rarity = RARITY_LABELS[record.rarity];
    const quality = record.kind === "game" ? GAME_QUALITY[record.quality]?.label : null;
    const matches = item => record.uid != null && item?.uid === record.uid;
    const trophy = state.trophies.find(matches);
    const bag = state.inventory.find(matches);
    const cooler = state.cooler.find(matches);
    const cellar = state.cellar.items.find(matches);
    const dropped = state.dropped.find(drop => matches(drop.item))?.item;
    const specimen = trophy ?? bag ?? cooler ?? cellar ?? dropped ?? { ...record, speciesId };
    const price = sold ? record.soldFor ?? record.value
      : specimen.value != null ? priceOf(state, specimen) : null;
    const location = record.released ? "Released" : trophy ? "On the trophy wall"
      : bag ? "In your bag" : cooler ? "In the truck cooler" : cellar ? "In the cellar" : dropped ? "Dropped outdoors" : "";
    return `<dl class="exhibit-stats">${exhibitStat(measureLabel, specimenMeasure(record))}
      ${rarity ? exhibitStat("Rarity", `${rarityHtml(record.rarity, 20)} ${rarity}`) : ""}
      ${price != null ? exhibitStat(sold ? "Sold for" : "Value", coinHtml(price)) : ""}
      ${location && !sold ? exhibitStat("Location", location) : ""}
      ${quality ? exhibitStat("Shot quality", quality) : ""}
      </dl>`;
  }

  function exhibitHtml() {
    const fish = FISH_BY_ID[exhibit.species];
    const game = GAME_BY_ID[exhibit.game];
    const species = fish ?? game;
    const known = foundSpecies(state, species);
    const name = known ? species.name : game && !game.legend ? "Unrecorded wildlife" : "Undiscovered";
    const art = (fish ? fishSvg : gameSvg)(species, { size: 360, silhouette: !known });
    const log = game && state.huntLog[game.id];
    const record = collectionRecord(species);
    const hasHeavierLegacyWeight = record?.weightKg < log?.bestKg;
    const measureLabel = fish ? "Best length" : hasHeavierLegacyWeight ? "Recorded weight" : "Best weight";
    let detail = "";
    if (known && record) {
      // Keep the historical maximum separate from the documented specimen and its stats.
      const legacyBest = hasHeavierLegacyWeight
        ? `<dl class="exhibit-stats">${exhibitStat("Best weight", `${log.bestKg} kg`)}</dl>` : "";
      detail = legacyBest + specimenStats(record, measureLabel, species.id);
    } else if (known && fish) detail = "<p>Catch another one to record its length.</p>";
    else if (known) detail = `<dl class="exhibit-stats">${exhibitStat("Best weight", `${log.bestKg} kg`)}</dl>`;
    const clues = (fish && (!known || isHard(fish))) || game?.legend ? clueRowsHtml(state, species) : "";
    const place = known && fish ? LOCATION_LABELS[fish.location] : game && (known || !game.legend) ? speciesPlaces(game).join(" · ") : "";
    return `<button type="button" class="secondary small gallery-back" data-gallery-back>‹ Back to ${fish ? "fishing" : "hunting"}</button>
      <article class="gallery-exhibit">
        <div class="exhibit-art" aria-hidden="true">${art}</div>
        <div class="exhibit-caption">
          <h3 tabindex="-1">${name}</h3>
          ${place ? `<p class="muted">${place}</p>` : ""}
          ${detail}
          ${known && species.flavor ? `<p><em>${species.flavor}</em></p>` : ""}
          ${clues}
        </div>
      </article>`;
  }

  function keepsakesHtml() {
    const found = SECRETS.filter(secret => state.secretsFound.includes(secret.id));
    if (!found.length) return `<p class="empty cabinet-empty">${ICONS.gem} Hidden places you discover around the cove will be recorded here.</p>`;
    return `<ul class="cabinet-list">${found.map(({ id, reward }) => {
      const place = MAP.pois.find(poi => poi.id === id)?.label ?? SECRETS.find(secret => secret.id === id).place;
      const letter = LETTER_BY_ID.get(reward.letterId);
      return `<li class="cabinet-entry">
        <span class="cabinet-emblem" aria-hidden="true">${reward.cosmetic ? keepsakeSvg(reward.cosmetic.id) : ICONS[letter ? "letter" : "coin"]}</span>
        <div><h3>${reward.cosmetic?.name ?? place}</h3>
          ${reward.cosmetic ? `<p class="muted">${place}</p>` : ""}<p>${reward.text}</p>${wearTagHtml("secret", id)}
          ${reward.coins ? `<p class="cabinet-coins">Found ${coinHtml(reward.coins)}</p>` : ""}
          ${letter ? `<button type="button" class="secondary small" data-secret-letter="${letter.id}">${ICONS.letter} Read ${letter.title}</button>` : ""}
        </div>
      </li>`;
    }).join("")}</ul>`;
  }

  function renderBoard() {
    const ready = claimable(state).length;
    const gameN = GAME_SPECIES.filter(sp => state.huntLog[sp.id]).length;
    el.boardTabs.innerHTML = boardTabHtml("fish", "fish", "Fishing", `${state.discovered.length}/${FISH.length}`)
      + boardTabHtml("game", "paw", "Hunting", `${gameN}/${GAME_SPECIES.length}`)
      + boardTabHtml("keepsakes", "gem", "Keepsakes", `${state.secretsFound.length}/${SECRETS.length}`)
      + boardTabHtml("letters", "letter", "Letters", `${state.letters.length}/${LETTERS.length}`)
      + boardTabHtml("milestones", "trophy", "Milestones", ready ? `${ready} ready` : "");
    if (exhibit) { el.boardBody.innerHTML = exhibitHtml(); return; }
    if (boardTab === "keepsakes") { el.boardBody.innerHTML = keepsakesHtml(); return; }
    if (boardTab === "milestones") { el.boardBody.innerHTML = milestonesHtml(); return; }
    if (boardTab === "letters") { renderLettersTab(el.boardBody, state.letters); return; }
    if (boardTab === "game") { el.boardBody.innerHTML = gameBoardHtml(); return; }
    // Fish: every water on one scrolling page, grouped by water, compact slots in collection order.
    el.boardBody.innerHTML = LOCATIONS.map(loc => {
      const list = COLLECTION.filter(f => f.location === loc), n = list.filter(f => state.discovered.includes(f.id)).length;
      const open = waterOpen(state, loc) || n > 0;
      return `<section class="board-water ${open ? "" : "locked"}"><h3 class="board-section">${open ? ICONS.fish : ICONS.lock} ${LOCATION_LABELS[loc]} <span class="muted">${n} / ${list.length}</span></h3>
        <div class="board-grid">${list.map(boardSlotHtml).join("")}</div></section>`;
    }).join("");
  }

  /** Game: every species per hunting ground, a silhouette until it was picked up once, then its recorded specimen. */
  function gameBoardHtml() {
    const deer = GAME_BY_ID[mantelDeer(state.huntLog)];
    const featured = deer ? `<button type="button" class="board-slot mantel-record" data-game="${deer.id}">
      ${ICONS.paw}<span><b>${deer.name} antlers</b><small>Inspect the mantel trophy</small></span></button>` : "";
    const hunting = state.weapons.length > 0;
    const intro = hunting ? "" : `<p class="bag-note">${ICONS.bow} Hugo at the Hunter's Lodge sells bows once you hold the Forest Lake permit.</p>`;
    // The four grounds, then wildlife that only lives at lakes, rivers, banks, the beach and the mountain rocks.
    const groups = [...HUNT_GROUNDS.map(g => ({ name: g.name, list: GAME_SPECIES.filter(sp => !sp.legend && sp.grounds.includes(g.id)) })),
      { name: "Waters, Shores and Rocks", list: GAME_SPECIES.filter(sp => !sp.legend && !sp.grounds.length) }];
    return featured + intro + groups.map(g => {
      const list = g.list;
      const n = list.filter(sp => state.huntLog[sp.id]).length;
      return `<section class="board-water"><h3 class="board-section">${ICONS.paw} ${g.name} <span class="muted">${n} / ${list.length}</span></h3>
        <div class="board-grid">${list.map(boardSlotHtml).join("")}</div></section>`;
    }).join("") + legendsBoardHtml();
  }

  function boardSlotHtml(species) {
    const animal = isGameSpecies(species);
    const found = foundSpecies(state, species);
    const record = found ? collectionRecord(species) : null;
    const legend = animal ? species.legend : species.legendary;
    const key = animal ? "game" : "species";
    const art = (animal ? gameSvg : fishSvg)(species, { silhouette: !found });
    const unknownLabel = animal ? legend ? "Show clues for an unknown legend" : "Not hunted yet"
      : "Show clues for an undiscovered creature";
    const measure = record ? specimenMeasure(record) : animal && found ? `${state.huntLog[species.id].bestKg} kg` : "";
    const rarity = record?.rarity;
    return `<button type="button" class="ui-slot board-slot ${found ? "found" : ""} ${legend ? "legend" : ""}" data-${key}="${species.id}"${found ? "" : ` aria-label="${unknownLabel}"`}>
      <span class="slot-portrait" aria-hidden="true">${art}</span>
      <span class="name">${found ? species.name : "???"}</span>
      ${measure ? `<span class="slot-measure">${rarity ? rarityHtml(rarity, 14) : ""}${measure}</span>` : ""}</button>`;
  }

  /** The five game legends in their own row: silhouettes with clue cards until hunted. */
  function legendsBoardHtml() {
    const list = GAME_SPECIES.filter(sp => sp.legend);
    const n = list.filter(sp => state.huntLog[sp.id]).length;
    return `<section class="board-water"><h3 class="board-section">${ICONS.star} Legends <span class="muted">${n} / ${list.length}</span></h3>
      <div class="board-grid">${list.map(boardSlotHtml).join("")}</div></section>`;
  }

  // Milestones tab: cosmetic rewards, claimed here once reached.
  function milestonesHtml() {
    return `<div class="milestones">${MILESTONES.map(m => {
      const p = milestoneProgress(state, m), done = p.have >= p.need, claimed = state.milestonesClaimed.includes(m.id);
      const end = claimed ? `<span class="ms-count">${ICONS.check}</span>`
        : done ? `<button type="button" class="ms-claim" data-claim="${m.id}" aria-label="Claim ${m.name}">${ICONS.gift} Claim</button>`
          : `<span class="ms-count">${p.have}/${p.need}</span>`;
      return `<div class="milestone ${claimed ? "done" : done ? "ready" : ""}" title="${m.reward}">${ICONS[m.icon]}<div><b>${m.name}</b><span>${m.reward}</span>${wearTagHtml("milestone", m.id)}</div>${end}</div>`;
    }).join("")}</div>`;
  }
  el.boardTabs.addEventListener("click", e => {
    const tab = e.target.closest("[data-tab]");
    if (!tab) return;
    boardTab = tab.dataset.tab;
    exhibit = null;
    renderBoard();
    el.boardBody.scrollTop = 0;
    el.boardTabs.querySelector('[aria-pressed="true"]').focus();
  });

  /** Harpoon round: the giant surfacing along the lane, the swinging aim, where the last harpoon landed and the count. */
  function updateHarpoon(session) {
    const h = session.harpoon;
    const species = FISH_BY_ID[session.encounter?.speciesId];
    const target = species?.id ?? "practice";
    if (last.hpSpecies !== target) {
      last.hpSpecies = target;
      el.hpTarget.querySelector(".hp-back").innerHTML = session.practice ? ICONS.bobber : `<svg viewBox="0 0 64 32" aria-hidden="true">${LANE_ICONS.whale}</svg>`;
      el.hpGame.dataset.rarity = session.encounter?.rarity ?? "";
      el.hpTitle.textContent = session.practice ? "Harpoon practice" : state.discovered.includes(species.id) ? species.name : species.legendary ? "Something enormous…" : "A giant!";
      el.hpName.hidden = !species?.legendary;
      el.hpName.textContent = species?.legendary ? "Legendary" : "";
      el.hpExit.hidden = !session.practice;
    }
    el.hpTarget.style.width = `${h.width * 100}%`;
    el.hpTarget.style.left = `${(h.pos - h.width / 2) * 100}%`;
    el.hpTarget.classList.toggle("dived", !h.surfaced);
    const dir = h.pos - (last.hpPos ?? h.pos);
    last.hpPos = h.pos;
    if (Math.abs(dir) > 0.0005) el.hpTarget.classList.toggle("right", dir > 0);
    el.hpAim.style.left = `${h.aim * 100}%`;
    el.hpAim.classList.toggle("on", h.onTarget);
    const showMark = !!h.flight || (h.resultAt >= 0 && h.t - h.resultAt < 0.8);
    el.hpMark.hidden = !showMark;
    if (showMark) {
      el.hpMark.style.left = `${(h.flight ? h.flight.at : h.resultPos) * 100}%`;
      el.hpMark.className = `hp-mark ${h.flight ? "flying" : h.result}`;
    }
    const key = `${session.practice}/${h.hits}/${h.need}/${h.left}`;
    if (last.hpCount !== key) {
      last.hpCount = key;
      el.hpHits.innerHTML = Array.from({ length: h.need }, (_, i) => `<span class="hp-pip ${i < h.hits ? "hit" : ""}">${session.practice ? ICONS.bobber : ICONS.whale}</span>`).join("");
      el.hpLeft.innerHTML = `<span class="hp-pip">${ICONS.harpoon}</span><strong>${h.left}</strong>`;
      el.hpLeft.setAttribute("aria-label", `${h.left} harpoons left`);
    }
    const result = h.onTarget ? "ready" : h.resultAt >= 0 && h.t - h.resultAt < 1.1 ? h.result : !h.surfaced ? "dive" : null;
    if (last.hpResult !== result) {
      last.hpResult = result;
      el.hpResult.hidden = !result;
      el.hpResult.className = `mg-phase ${result === "hit" || result === "ready" ? "secondwind" : result === "miss" ? "burst" : "exhausted"}`;
      el.hpResult.innerHTML = result === "ready" ? `${ICONS.harpoon} Throw now` : result === "hit" ? `${ICONS.check} Hit!` : result === "miss" ? `${ICONS.alert} Missed!` : result === "dive" ? `${ICONS.sleep} Wait for it to surface` : "";
    }
  }

  // --- Bait picker above the hotbar ---------------------------------------------------------------
  let baitPeekTimer = 0;
  const BAIT_PEEK_MS = 1800;
  function closeBaitPicker() {
    clearTimeout(baitPeekTimer);
    if (el.baitPicker.hidden) return;
    el.baitPicker.hidden = true;
    el.baitPicker.classList.remove("peek");
    el.baitBtn.setAttribute("aria-expanded", "false");
  }
  function renderBaitPicker() {
    el.baitPicker.innerHTML = ownedBaits(state.bait).map(id => {
      const bait = BAITS_BY_ID[id];
      const details = BAIT_DETAILS[id];
      return `<button type="button" role="menuitemradio" aria-checked="${id === state.bait.equipped}" data-bait="${id}" title="${details}" aria-description="${details}">
        ${baitIcon(id)}<span class="bait-name">${bait.name}</span>${baitStackBadge(baitCount(state.bait, id))}
        <span class="bait-effects" aria-hidden="true">${details}</span>
      </button>`;
    }).join("");
  }
  function toggleBaitPicker() {
    if (!el.baitPicker.hidden && !el.baitPicker.classList.contains("peek")) { closeBaitPicker(); return; }
    closeBaitPicker();
    renderBaitPicker();
    el.baitPicker.hidden = false;
    el.baitBtn.setAttribute("aria-expanded", "true");
    el.baitPicker.querySelector("[aria-checked=true]")?.focus({ preventScroll: true });
  }
  /** Non-modal preview after B / the bait key: the options with the equipped one and its tooltip, gone after a moment. */
  function peekBaitPicker() {
    if (!el.baitPicker.hidden && !el.baitPicker.classList.contains("peek")) return; // the full picker is open
    renderBaitPicker();
    el.baitPicker.classList.add("peek");
    el.baitPicker.hidden = false;
    clearTimeout(baitPeekTimer);
    baitPeekTimer = setTimeout(closeBaitPicker, BAIT_PEEK_MS);
  }
  el.baitBtn.addEventListener("click", toggleBaitPicker);
  el.hotbarTools.addEventListener("click", e => {
    const button = e.target.closest("button[data-tool]");
    if (button) handlers.selectTool(button.dataset.tool);
  });
  el.baitPicker.addEventListener("keydown", e => {
    if (e.code === "Escape") {
      e.preventDefault();
      closeBaitPicker();
      el.baitBtn.focus({ preventScroll: true });
      return;
    }
    const direction = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    const options = [...el.baitPicker.querySelectorAll("button")];
    const current = options.indexOf(document.activeElement);
    options[(current + direction + options.length) % options.length].focus();
  });
  el.baitPicker.addEventListener("click", e => {
    const b = e.target.closest("button[data-bait]");
    if (!b) return;
    closeBaitPicker();
    handlers.equipBait(b.dataset.bait);
    el.baitBtn.focus({ preventScroll: true });
  });
  addEventListener("pointerdown", e => { if (!el.baitPicker.hidden && !e.target.closest("#bait-picker, #bait-btn")) closeBaitPicker(); });

  function refreshOpenPanels() {
    if (el.shop.open) { el.shopCoins.textContent = state.coins; renderMarket(); renderGear(); renderBait(); }
    if (el.bag.open) renderBag();
    if (el.garage.open) renderGarage();
    if (el.cooler.open) renderCooler();
    if (el.cellar.open) cellarDialog.render();
    if (el.board.open) renderBoard();
    if (el.skills.open) renderSkills();
    if (el.trophy.open) renderTrophies();
    updateLeadDot();
    if (el.orders.open) { renderOrders(); if (!el.rumoursBody.hidden) renderRumours(); if (!$("projects-body").hidden) projectsTab.render(); }
    if (el.permit.open) renderPermits();
  }

  /** One card per water: the free pond first, then the permits in the order they are bought. */
  function renderPermits() {
    el.permitCoins.textContent = state.coins;
    const cards = [{ id: FREE_WATER, name: LOCATION_LABELS[FREE_WATER], price: 0, icon: "pond", requires: null }, ...PERMITS];
    el.permitBody.innerHTML = cards.map(p => {
      const free = p.id === FREE_WATER;
      const status = free ? "owned" : permitStatus(state, p.id);
      const affordable = state.coins >= p.price;
      const before = p.requires ? LOCATION_LABELS[p.requires] : "";
      const foot = status === "owned" ? `<span class="permit-owned">${ICONS.check} ${free ? "Free for everyone" : "Permit stamped"}</span>`
        : status === "locked" ? `<span class="permit-locked">${ICONS.lock} Needs the ${before} permit</span>`
        : `<button type="button" class="primary permit-buy" data-buy-permit="${p.id}" ${affordable ? "" : "disabled"}>${ICONS.permit} Buy permit</button>`;
      const stamp = status === "owned" && !free ? `<span class="permit-stamp ${permitFresh === p.id ? "fresh" : ""}" aria-hidden="true">${ICONS.stamp}<b>Approved</b></span>` : "";
      return `<article class="permit-card" data-status="${status}">
        <div class="permit-art">${ICONS[p.icon]}</div>
        <h3>${p.name}</h3>
        <p class="permit-price">${free ? "Free" : coinHtml(p.price.toLocaleString("en"))}</p>
        ${foot}${stamp}
      </article>`;
    }).join("");
  }

  function orderArt(o) {
    const n = o.need;
    if (n.speciesId) return fishSvg(FISH_BY_ID[n.speciesId], { silhouette: !state.discovered.includes(n.speciesId), size: 84 });
    if (n.bucket) return `<span class="order-glyph time-chip" data-bucket="${n.bucket}"><span class="time-icon" aria-hidden="true"></span></span>`;
    return `<span class="order-glyph">${n.rarity ? ICONS.gem : ICONS.fish}</span>`;
  }

  function renderOrders() {
    el.ordersDay.textContent = `Day ${state.day + 1}`;
    el.ordersBody.innerHTML = `<div class="orders-list">${activeOrders(state).map(o => {
      const starter = o.id === LAKE_ORDER.id;
      const status = o.done ? `<span class="order-done">${ICONS.check} Done</span>`
        : `<button type="button" class="primary small" data-hand-in="${o.id}" ${canHandIn(state, o) ? "" : "disabled"}>Claim</button>`;
      const hint = o.done ? "Thank you!" : `${o.progress} / ${o.count} caught`;
      return `<article class="order-card ${o.done ? "done" : ""} ${canHandIn(state, o) ? "ready" : ""}">
        <div class="order-art">${orderArt(o)}</div>
        <div class="order-main"><strong>${orderText(o)}</strong>
          ${starter ? '<span class="meta">Nell’s welcome order</span>' : ""}
          <div class="order-progress"><i style="width:${Math.min(100, (o.progress / o.count) * 100)}%"></i></div>
          <span class="meta">${hint}</span></div>
        <div class="order-reward">${coinHtml(orderReward(state, o).coins)}<span class="order-xp">+${orderReward(state, o).xp} XP</span></div>
        ${status}</article>`;
    }).join("")}</div>`;
  }


  function selectNotice(which) {
    const showRumours = which === "rumours", showProjects = which === "projects";
    el.orders.querySelectorAll("[data-notice]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.notice === which)));
    el.ordersBody.hidden = el.ordersHint.hidden = showRumours || showProjects;
    el.rumoursBody.hidden = !showRumours;
    $("projects-body").hidden = !showProjects;
    if (showProjects) { projectsTab.closePicker(); projectsTab.render(); }
    if (showRumours) { renderRumours(); handlers.readRumours?.(availableRumours(state)); } // render first: the new dots show once
    updateLeadDot();
  }

  /** A small dot on the Rumours tab while there are leads the tab has not shown yet. */
  function updateLeadDot() {
    const tab = el.orders.querySelector('[data-notice="rumours"]');
    tab?.classList.toggle("has-new", unseenLeads(state) > 0 && el.rumoursBody.hidden);
  }

  function forecastText(forecast, game = false) {
    if (forecast.blocked?.length) return `Needs ${forecast.blocked.map(c => c.label).join(", ")}`;
    if (!forecast.bucket) return `No matching forecast in the next ${RUMOURS.forecastDays} days`;
    const span = forecast.start === 0 && forecast.end === 1 ? "" : ` · ${Math.round(forecast.start * 100)}–${pct(forecast.end)} of the time bar`;
    const when = forecast.open ? (game ? "Out now" : "Biting now") : `Day ${forecast.day + 1}`;
    return `${when} · ${TIME_LABELS[forecast.bucket]}${span} · ${WEATHER[forecast.weather].label}`;
  }

  function rumourPlace(f) {
    if (isGameSpecies(f)) return speciesPlaces(f).join(" · ");
    return LOCATION_LABELS[f.location] + (f.harpoon ? " · Bow" : "");
  }
  function rumourArt(f, found) {
    return (isGameSpecies(f) ? gameSvg : fishSvg)(f, { silhouette: !found });
  }

  const remember = { leads: true, found: false }; // the Found section stays collapsed until opened; both are remembered for the session
  function renderRumours() {
    const species = availableRumours(state);
    const opened = new Set([...el.rumourList.querySelectorAll("details[open]")].map(d => d.dataset.group));
    const firstRender = !el.rumourList.childElementCount;
    const row = f => {
      const caught = foundSpecies(state, f);
      const pinned = !caught && state.rumour?.speciesId === f.id;
      const checks = rumourChecks(state, f).map(c =>
        `<span class="rumor-gear ${c.ok ? "ok" : c.advice ? "advice" : ""}">${ICONS[c.icon] ?? ""} ${c.label} ${c.ok ? ICONS.check : c.advice ? "" : "✗"}</span>`).join("");
      const times = (f.hunt ? [f.hunt.bucket] : f.times).map(id => TIME_LABELS[id]).join(" / ");
      const note = f.hunt?.clue ?? f.flavor;
      const action = caught ? `<span class="order-done">${ICONS.check} Found</span>`
        : `<button type="button" class="secondary small" data-pin-rumour="${f.id}" aria-label="${pinned ? "Unpin" : "Pin"} ${f.name}" aria-pressed="${pinned}">${pinned ? "Unpin" : "Pin"}</button>`;
      return `<article class="rumor ${caught ? "caught" : ""} ${pinned ? "pinned" : ""} ${f.mythic ? "myth" : ""}">
        <div class="rumor-art">${rumourArt(f, caught)}</div>
        <div class="rumor-main">
          <div class="rumor-title"><strong>${f.name}</strong>${action}</div>
          <span class="muted">${rumourPlace(f)} · ${times}</span>
          <span class="rumor-clue">“${note}”</span><div class="rumor-gears">${checks}</div>
        </div></article>`;
    };
    const today = dailyRumours(state);
    const leads = allLeads(state, new Set(species.map(f => f.id)));
    const openLeads = leads.filter(l => !l.found), foundLeads = leads.filter(l => l.found);
    const leadCard = l => {
      const f = l.speciesId ? speciesById(l.speciesId) : null;
      const art = f ? rumourArt(f, l.found) : `<span class="lead-place">${l.found ? ICONS.check : ICONS.map}</span>`;
      const kind = f ? kindWord(f) : "a hidden place";
      const title = f ? (l.found ? f.name : kind[0].toUpperCase() + kind.slice(1)) : "A hidden place";
      const body = f ? clueChipsHtml(f.id, l.keys) : `<span class="rumor-clue">“${l.hint}”</span>`;
      const who = l.kind === "letter" ? `${ICONS.letter} Letter: ${l.src}` : `${ICONS.whisper} ${l.src}`;
      const isNew = l.n > (state.leadsSeen ?? 0);
      return `<article class="rumor lead ${l.found ? "caught" : ""} ${f?.mythic ? "myth" : ""}" data-lead="${l.n}">
        <div class="rumor-art">${art}</div>
        <div class="rumor-main">
          <div class="rumor-title"><strong>${title}${isNew ? ' <i class="new-dot" title="New" aria-label="New"></i>' : ""}</strong>${l.found ? `<span class="order-done">${ICONS.check} Found</span>` : ""}</div>
          <div class="lead-chips">${body}</div>
          <span class="muted lead-source">${who}${l.day != null ? ` · day ${l.day + 1}` : ""}</span>
        </div></article>`;
    };
    // Nell's rows only list creatures still to find; found ones wait in the Found section.
    const leadSpecies = new Set(foundLeads.map(l => l.speciesId));
    const nellFound = species.filter(f => foundSpecies(state, f) && !leadSpecies.has(f.id));
    const groups = [
      ["today", `Talk of day ${state.day + 1}`, today],
      ["legends", "Legends", species.filter(f => f.legendary && !f.mythic)],
      ["myths", "Myths", species.filter(f => f.mythic)],
      ["game", "Legendary animals", species.filter(isGameSpecies)],
      ...LOCATIONS.map(loc => [loc, `${LOCATION_LABELS[loc]} sightings`, species.filter(f => !f.legendary && f.location === loc)]),
    ];
    const group = (id, label, count, rows, isOpen) => `<details class="rumour-group" data-group="${id}" ${isOpen ? "open" : ""}>
        <summary>${label} <span class="muted">${count}</span></summary><div class="rumors">${rows}</div></details>`;
    const leadGroup = openLeads.length ? group("leads", "Leads you heard", openLeads.length, openLeads.map(leadCard).join(""), remember.leads) : "";
    const nellGroups = groups.filter(([, , list]) => list.some(f => !foundSpecies(state, f))).map(([id, label, list]) => {
      const isOpen = opened.has(id) || (firstRender && id === (today.length ? "today" : "legends") && !openLeads.length);
      return group(id, label, `${list.filter(f => foundSpecies(state, f)).length} / ${list.length}`, list.filter(f => !foundSpecies(state, f)).map(row).join(""), isOpen);
    }).join("");
    const foundCount = foundLeads.length + nellFound.length;
    const foundGroup = foundCount ? group("found", `${ICONS.check} Found`, foundCount, foundLeads.map(leadCard).join("") + nellFound.map(row).join(""), remember.found) : "";
    el.rumourList.innerHTML = leadGroup + nellGroups + foundGroup;
    for (const id of ["leads", "found"]) el.rumourList.querySelector(`[data-group="${id}"]`)?.addEventListener("toggle", e => { remember[id] = e.target.open; });
  }

  function renderTrophies() {
    const full = bagFull(state);
    const bagFish = state.inventory.filter(f => f.kind !== "game");
    const plaques = state.trophies.map((t, i) => {
      if (!t) {
        return `<article class="trophy-plaque empty"><div class="trophy-art">${ICONS.star}</div><strong>Empty spot</strong>
          <button type="button" class="primary small" data-pick="${i}" ${bagFish.length ? "" : "disabled"}>Mount a fish</button></article>`;
      }
      const f = FISH_BY_ID[t.speciesId];
      return `<article class="trophy-plaque ${t.rarity}"><div class="trophy-art">${fishSvg(f, { size: 120 })}</div>
        <strong>${rarityHtml(t.rarity, 20)} ${f.name}</strong><span class="meta">${LOCATION_LABELS[f.location]}</span><span class="meta">${t.sizeCm.toFixed(1)} cm · worth ${coinHtml(priceOf(state, t))}</span>
        <div class="trophy-actions">
          <button type="button" class="secondary small" data-pick="${i}" ${bagFish.length ? "" : "disabled"}>Swap</button>
          <button type="button" class="secondary small" data-unmount="${i}" ${full ? "disabled title=\"Your bag is full\"" : ""}>Take down</button>
        </div></article>`;
    }).join("");
    const pick = trophyPick === null ? "" : bagFish.length
      ? `<h3 class="section-title">Pick a fish from your bag <span class="muted">for spot ${trophyPick + 1}</span></h3>
        <ul class="fish-list trophy-pick">${bagFish.map(f => `<li class="fish-row">${fishSvg(FISH_BY_ID[f.speciesId], { size: 64 })}
          <div><div class="name">${rarityHtml(f.rarity, 20)} ${FISH_BY_ID[f.speciesId].name}</div><div class="meta">${f.sizeCm.toFixed(1)} cm</div></div>
          ${coinHtml(priceOf(state, f))}<button type="button" class="primary small" data-mount="${f.uid}">Mount</button></li>`).join("")}</ul>`
      : "";
    const note = full ? `<p class="bag-note"><b>Your bag is full</b> — make room before taking a trophy down.</p>` : !bagFish.length ? `<p class="bag-note">Catch some fish first: trophies come from your bag.</p>` : "";
    el.trophyBody.innerHTML = `<div class="trophy-shelf">${plaques}</div>${note}${pick}`;
  }

  function renderSkills() {
    const info = levelInfo(state.xp), free = pointsFree(state);
    el.skillsLevel.textContent = `Level ${info.level}${info.maxed ? " · max" : ""}`;
    el.skillsXpFill.style.width = info.maxed ? "100%" : pct(info.into / info.needed);
    el.skillsXpText.textContent = info.maxed ? `${state.xp} XP` : `${info.into} / ${info.needed} XP`;
    const spentAll = pointsSpent(state), mastered = spentAll >= pointsAllRanks;
    el.skillsPoints.innerHTML = mastered ? `<b>All skills mastered</b> · ${spentAll} / ${pointsAllRanks}`
      : `<b>${free}</b> skill point${free === 1 ? "" : "s"} to spend · ${spentAll} / ${pointsAllRanks} learned`;
    el.skillsPoints.classList.toggle("has", free > 0 && !mastered);
    el.skillsPoints.classList.toggle("mastered", mastered);
    const focused = el.skillsBody.contains(document.activeElement) ? document.activeElement.dataset.learn : null;
    el.skillsBody.innerHTML = SKILL_BRANCHES.map(b => {
      const tiers = TIER_POINTS.map((need, tier) => {
        const open = tierOpen(state, b.id, tier);
        const list = SKILLS.filter(s => s.branch === b.id && s.tier === tier);
        if (!list.length) return ""; // not every branch has a capstone row
        const nodes = list.map(s => skillNode(s, open)).join("");
        const label = open ? `<span class="tier-label">${["Tier I", "Tier II", "Tier III", "Capstone"][tier]}</span>`
          : !branchOpen(state, b.id) ? (tier === 0 ? `<span class="tier-label lock">${ICONS.lock} Buy a bow from Hugo</span>` : "")
            : `<span class="tier-label lock">${ICONS.lock} ${need} points in ${b.name}</span>`;
        return `<div class="skill-tier ${open ? "open" : "locked"}">${label}<div class="skill-nodes">${nodes}</div></div>`;
      }).join("");
      return `<section class="skill-branch ${branchOpen(state, b.id) ? "" : "closed"}" style="--branch: ${b.color}" aria-label="${b.name}">
        <header class="branch-head"><span class="branch-ico">${ICONS[b.icon]}</span><span class="branch-name"><b>${b.name}</b><small>${b.about}</small></span>
          <span class="branch-spent" title="Points spent in ${b.name}">${pointsSpent(state, b.id)} / ${SKILLS.filter(k => k.branch === b.id).reduce((n, k) => n + k.max, 0)}</span></header>${tiers}</section>`;
    }).join("");
    if (focused) {
      el.skillsBody.querySelector(`[data-learn="${focused}"]`)?.focus();
      showSkillDetail(focused);
    }
  }

  function skillNode(s, open) {
    const r = rankOf(state, s.id), can = canLearn(state, s.id);
    const st = !open ? "locked" : r >= s.max ? "maxed" : can ? "can" : "idle";
    const pips = Array.from({ length: s.max }, (_, i) => `<i class="${i < r ? "on" : ""}"></i>`).join("");
    return `<button type="button" class="skill-node ${st} ${r ? "learned" : ""}" data-learn="${s.id}" aria-disabled="${!can}" aria-label="${s.name}, rank ${r} of ${s.max}">
      <span class="node-ico">${ICONS[s.icon]}</span><span class="node-name">${s.name}</span><span class="node-pips" aria-hidden="true">${pips}</span></button>`;
  }

  /** The keeper's line is opt-in: the header badge toggles a small bubble above the tabs (never over the goods). */
  let shopTalk = null, shopLineCache = null;
  function setShopBubble(open) {
    const chip = $("shop-clue"), bubble = $("shop-bubble");
    if (open) {
      shopLineCache ??= shopTalk?.get() ?? { text: "Nothing new today.", clue: null };
      typer.type(el.shopLine, shopLineCache.text ?? "");
      const fact = $("shop-fact");
      fact.hidden = !shopLineCache.clue;
      fact.textContent = shopLineCache.clue ?? "";
      chip.querySelector(".clue-dot")?.remove();
    }
    bubble.hidden = !open;
    chip.setAttribute("aria-expanded", String(open));
    chip.setAttribute("aria-pressed", String(open));
  }
  function setShopTalk(talk) {
    shopTalk = talk ?? null;
    shopLineCache = null;
    const chip = $("shop-clue"), ready = !!shopTalk?.ready;
    chip.hidden = !shopTalk;
    chip.innerHTML = shopTalk ? `${ready ? ICONS.eye : ICONS.chat}<span>${ready ? "Clue" : "Chat"}</span>${ready ? '<i class="clue-dot" aria-hidden="true"></i>' : ""}` : "";
    chip.setAttribute("aria-label", shopTalk ? `Talk to ${shop.keeper}${ready ? ", something new to tell" : ""}` : "");
    $("shop-keeper-face").innerHTML = portraitHtml(SHOP_OUTFITS[shop.id]) || ICONS.chat;
    $("shop-keeper-name").textContent = shop.keeper;
    setShopBubble(false);
  }
  $("shop-clue").addEventListener("click", () => setShopBubble($("shop-bubble").hidden));

  /** First tab to show: the sell tab, unless it is empty (or the hunter's lodge before a first weapon) and a buy tab has goods. */
  function defaultShopTab(tabs, weapons) {
    const order = Object.keys(tabs).filter(k => tabs[k]);
    if (order[0] !== "market" || order.length < 2) return order[0];
    const nothingToSell = !state.inventory.some(f => shopItemRate(f) > 0) && !(coolerNearby && state.cooler.some(f => shopItemRate(f) > 0));
    const firstWeapon = weapons && state.weapons.length === 0;
    return nothingToSell || firstWeapon ? order[1] : "market";
  }

  function openShop(s, options = {}) {
    state = s;
    shop = SHOP_BY_ID[options.shop] ?? SHOP_BY_ID.store;
    coolerNearby = (options.coolerNearby ?? false) && (shop.stock.includes("fish") || shop.stock.includes("game"));
    el.shopCoins.textContent = s.coins;
    el.shopTitle.textContent = shop.name;
    setHeadPortrait(el.shop.querySelector(".panel-icon"), SHOP_OUTFITS[shop.id], ICONS.bag);
    setShopTalk(options.talk);
    const tabs = { market: shop.stock.includes("fish") || shop.stock.includes("game"), gear: shop.stock.some(x => ["gear", "bags", "refund", "weapons"].includes(x)), bait: shop.stock.includes("bait") };
    shopTabs.forEach(t => { t.hidden = !tabs[t.dataset.tab]; });
    const tackle = shop.stock.includes("gear"), weapons = shop.stock.includes("weapons");
    $("tab-gear-label").textContent = tackle ? "Tackle" : weapons ? "Weapons" : "Goods";
    const gearTab = $("tab-gear");
    gearTab.querySelector(".ico")?.remove();
    gearTab.insertAdjacentHTML("afterbegin", tackle ? ICONS.rod : weapons ? ICONS.bow : ICONS.bag);
    renderMarket();
    renderGear();
    renderBait();
    selectTab(defaultShopTab(tabs, weapons));
    showModal(el.shop);
  }
  /** Villager talk: the shared talk box, the line typed in. E / Space / a click finishes the typing first, then closes. */
  function openSpeech(name, line, outfit) {
    const dialog = $("speech-dialog");
    $("speech-portrait").innerHTML = portraitHtml(outfit) || ICONS.chat;
    $("speech-title").textContent = name;
    showModal(dialog);
    typer.type($("speech-text"), line);
    $("speech-more").focus({ preventScroll: true });
  }
  function advanceSpeech() { if (!typer.finish()) $("speech-dialog").close(); }
  $("speech-more").addEventListener("click", advanceSpeech);
  $("speech-dialog").addEventListener("click", e => { if (e.target.closest(".dlg-main, .dlg-portrait")) advanceSpeech(); });
  $("speech-dialog").addEventListener("close", () => typer.finish());

  function openReward(result, onClose) {
    const dialog = $("reward-dialog");
    const { coins, cosmetic, letter, newLetter, text } = result;
    $("reward-text").textContent = text;
    const keepsakeArt = {
      golden_lure: "bobber", ship_in_bottle: "bottle", cedar_crate: "crate", moon_pebble: "moon",
      fossil_fish: "fossil", old_compass: "compass", glowcap_lantern: "lantern", gold_nugget: "gem", miners_hat: "lantern",
    };
    const reward = (icon, name, where) => `<li class="ui-slot item-slot">${icon}<strong>${name}</strong><span class="meta">${where}</span></li>`;
    $("reward-items").innerHTML =
      (coins ? reward(ICONS.coin, `+${coins} coins`, "Added to your balance") : "")
      + (cosmetic ? reward(ICONS[keepsakeArt[cosmetic.id]] ?? ICONS.gift, cosmetic.name, "On your shelf at home") : "")
      + (letter ? reward(ICONS.letter, letter.title, newLetter ? "Added to the Letters tab on the collection board" : "Already in the Letters tab on the collection board") : "");
    if (onClose) dialog.addEventListener("close", onClose, { once: true });
    showModal(dialog);
  }
  function openBag() { bagSelection = null; renderBag(); showModal(el.bag); }
  function openGarage(s) { state = s; setHeadPortrait($("garage-dialog").querySelector(".panel-icon"), "rosa", ICONS.truck); renderGarage(); showModal(el.garage); }
  function openCooler(s) { state = s; renderCooler(); showModal(el.cooler); }
  el.cellar.addEventListener("close", () => handlers.sound?.("hatchClose"));
  function openCellar(s) { state = s; cellarDialog.render(); showModal(el.cellar); }
  function openBoard(section = "fish") {
    el.boardHint.innerHTML = `${ICONS.hanger} Some rewards can be worn at the mirror`;
    boardTab = section;
    exhibit = null;
    renderBoard();
    el.boardBody.scrollTop = 0;
    showModal(el.board);
  }
  function openOrders(which = "orders") { setHeadPortrait($("orders-dialog").querySelector(".panel-icon"), "courier", ICONS.pin); renderOrders(); selectNotice(which); showModal(el.orders); }
  function openTrophies() { trophyPick = null; renderTrophies(); showModal(el.trophy); }
  function openSkills() { renderSkills(); el.skillsDetail.textContent = SKILL_HINT; showModal(el.skills); }
  /** The bed: wake up at the start of any time of day (later today or tomorrow). */
  function openPermits(s) { state = s; permitFresh = null; setHeadPortrait($("permit-head-ico"), "agnes", ICONS.permit); renderPermits(); showModal(el.permit); }
  function openSleep(s) {
    state = s;
    el.sleepBody.innerHTML = Object.keys(TIME_LABELS).map((b, i) => {
      const ms = sleepMs(s.timeMs, b), tomorrow = s.timeMs + ms >= DAY_LENGTH_MS;
      const hours = Math.max(1, Math.round((ms / DAY_LENGTH_MS) * 24));
      return `<button type="button" class="sleep-option time-chip" data-bucket="${b}" data-sleep="${b}"><span class="time-icon" aria-hidden="true"></span>
        <span><b>${TIME_LABELS[b]}</b><small>${tomorrow ? "Tomorrow" : "Today"} · ~${hours} h</small></span><span class="key">${i + 1}</span></button>`;
    }).join("");
    const pinned = pinnedSpecies(s);
    if (pinned && rumourSleepMs(s)) {
      el.sleepBody.insertAdjacentHTML("beforeend", `<button type="button" class="sleep-option sleep-rumour" data-sleep="rumour">
        ${ICONS.whisper}<span><b>Sleep near the rumour window</b><small>${pinned.name} · ${forecastText(rumourForecast(s, pinned), isGameSpecies(pinned))}</small></span></button>`);
    }
    showModal(el.sleep);
  }

  /** Generic confirm-purchase dialog: fishing rights, the boat at the dock. */
  function openPurchase(s, { title, art, outfit, text, price, confirmLabel, onConfirm, blocked, jobs, extraAction }) {
    state = s;
    purchase = { onConfirm, extraAction };
    el.unlockTitle.textContent = title;
    // The seller speaks: framed portrait and name plate in the shared talk-box look; the item's own icon stays above.
    const face = portraitHtml(outfit);
    $("unlock-art").innerHTML = ICONS[art] ?? "";
    $("unlock-face").innerHTML = face;
    $("unlock-face").hidden = !face;
    $("unlock-name").textContent = face ? NPC_LOOKS[outfit]?.name ?? "" : "";
    $("unlock-name").hidden = !$("unlock-name").textContent;
    el.unlockText.textContent = text;
    el.unlockJobs.hidden = !jobs;
    el.unlockJobs.replaceChildren(...(jobs ?? []).map(({ icon, label, done }) => {
      const item = document.createElement("li");
      item.classList.toggle("done", done);
      item.innerHTML = ICONS[done ? "check" : icon];
      const caption = document.createElement("span");
      caption.textContent = done ? `${label} · done` : label;
      item.append(caption);
      return item;
    }));
    el.unlockCost.hidden = price === undefined && !blocked;
    el.unlockCost.classList.toggle("no-price", price === undefined);
    el.unlockPrice.parentElement.hidden = price === undefined;
    el.unlockPrice.textContent = price ?? "";
    el.unlockHave.textContent = price === undefined ? "" : s.coins >= price ? `(you have ${s.coins})` : `(you have ${s.coins} — keep fishing!)`;
    el.unlockPay.innerHTML = `${confirmLabel} <span class="key">E</span>`;
    el.unlockPay.disabled = (price !== undefined && s.coins < price) || !!blocked;
    el.unlockExtra.hidden = !extraAction;
    el.unlockExtra.textContent = extraAction?.label ?? "";
    if (blocked) el.unlockHave.textContent = blocked;
    last.dialogOpenedAt = performance.now();
    showModal(el.unlock);
  }

  function toastNode(t, ms = 2900) {
    el.toasts.append(t);
    setTimeout(() => t.remove(), ms);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
  }
  /** A red pulse at the screen's edge (a bear rears up, a bear strikes). Never blocks input. */
  function dangerPulse(strong = false) {
    let node = document.getElementById("danger-pulse");
    if (!node) { node = document.createElement("div"); node.id = "danger-pulse"; node.className = "danger-pulse"; node.setAttribute("aria-hidden", "true"); document.body.append(node); }
    node.classList.remove("on", "strong");
    void node.offsetWidth; // restart the animation
    node.classList.add("on");
    node.classList.toggle("strong", strong);
  }
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    toastNode(t);
  }

  const setText = (node, key, value) => { if (last[key] !== value) { last[key] = value; node.textContent = value; } };

  /** HUD tracker of pinned project goals: icon, progress and where to hand in; collapsible, hidden while the hotbar is. */
  function updateGoals() {
    const goals = !last.goalsShow || !state ? [] : pinnedGoals(state);
    const collapsed = !!last.goalsCollapsed;
    const rows = goals.map(g => ({ g, stock: g.req ? stockFor(state, g.req) : null }));
    const key = `${collapsed}|${rows.map(({ g, stock }) => `${g.key}:${g.have}:${stock ? `${stock.cellar},${stock.cooler},${stock.bag}` : state.coins >= 1}`).join(";")}`;
    if (last.goalsKey === key) return;
    last.goalsKey = key;
    el.hudGoals.hidden = !goals.length;
    if (!goals.length) { el.hudGoals.innerHTML = ""; return; }
    const STORES = [["cellar", "cellar", "Cellar"], ["cooler", "crate", "Truck cooler"], ["bag", "bag", "Bag"]];
    const where = stock => {
      if (!stock) return "Pay at Nell's board";
      const have = STORES.filter(([id]) => stock[id] > 0);
      return have.length ? `${have.map(([id, ico, label]) => `<span class="goal-have" title="${stock[id]} in the ${label.toLowerCase()}">${ICONS[ico]}${stock[id]}</span>`).join("")} ready, hand in at Nell's board` : "Hand in at Nell's board";
    };
    const body = collapsed ? "" : rows.map(({ g, stock }) => `<div class="goal-row"><span class="goal-ico" aria-hidden="true">${ICONS[g.icon]}</span>
      <div class="goal-main"><strong>${g.text}</strong>
        <div class="ui-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${g.need}" aria-valuenow="${g.have}" aria-label="${g.text}"><span style="width:${Math.min(100, g.have / g.need * 100)}%"></span></div>
        <span class="goal-where">${where(stock)}</span></div>
      <span class="goal-count">${g.req ? `${g.have}/${g.need}` : `${Math.round(g.have / g.need * 100)}%`}</span></div>`).join("");
    el.hudGoals.innerHTML = `<button type="button" class="goals-toggle" data-goals-toggle aria-expanded="${!collapsed}" title="${collapsed ? "Show" : "Hide"} pinned goals">${ICONS.flag}<b>Pinned goals</b><span class="goals-n">${goals.length}</span><span class="goals-chev" aria-hidden="true">${collapsed ? "&#9656;" : "&#9662;"}</span></button>${body}`;
  }

  return {
    updateGoals,
    bind(s) { state = s; },
    /** Which key-toggled panel (bag, skills, orders, cooler) is open, for the I/K/O/C/Tab keys that also close it. */
    keyPanelOpen: () => ["bag", "skills", "orders", "cooler"].find(name => el[name].open) ?? null,
    closeCellar() { if (el.cellar.open) el.cellar.close(); },
    closeKeyPanel() { for (const name of ["bag", "skills", "orders", "cooler"]) if (el[name].open) el[name].close(); },
    anyDialogOpen: () => dialogs.some(dialog => dialog.open) || guide.dialogOpen() || cine.dialogOpen() || letterDialog.open,
    guide,
    cine,
    /** Opens the letter paper (E or Esc closes it, see handleLetterKey in letterCard.js). */
    openLetter(letter, onClose) { handlers.onDialogOpened?.(); return showLetter(letter, { onClose: () => { handlers.onDialogClosed?.(); onClose?.(); } }); },
    /** A toast with the creature's silhouette: a clue was learned. */
    toastClue(species, text, facts) { toastNode(clueToastNode(species, text, facts), 4700); },
    openSpeech, openReward, openShop, openBag, openGarage, openCooler, openCellar, openBoard, openSkills, openTrophies, openOrders, openPurchase, openSettings, openSleep, openPermits, toast, dangerPulse, refreshOpenPanels,
    /** The permit just bought gets its "Approved" stamp animation. */
    permitStamped(id) { permitFresh = id; if (el.permit.open) renderPermits(); },

    /** The cast button (hold Space or the button on touch) is shown while the player may cast. */
    setCastButton(show, tool = "rod") {
      el.castBtn.hidden = !show;
      if (last.castTool === tool) return;
      last.castTool = tool;
      const icon = ICONS[tool === "rod" ? "rod" : WEAPONS[tool]?.kind ?? "bow"];
      $("cast-ico").innerHTML = icon;
      $("cast-meter-ico").innerHTML = icon;
      el.castBtn.setAttribute("aria-label", tool === "rod" ? "Hold to cast" : "Hold to aim, release to shoot");
    },
    /** Closes the picker or the peek; returns true if one was showing. */
    closeBaitPicker() {
      if (el.baitPicker.hidden) return false;
      const full = !el.baitPicker.classList.contains("peek");
      closeBaitPicker();
      if (full && !el.hotbar.hidden) el.baitBtn.focus({ preventScroll: true });
      return true;
    },
    /** True while the full (clickable) picker is open, not just the peek. */
    baitPickerOpen() { return !el.baitPicker.hidden && !el.baitPicker.classList.contains("peek"); },
    peekBait: peekBaitPicker,
    activateSlot(index) {
      if (el.hotbar.hidden || el.hotbar.inert) return false;
      const slot = el.hotbar.querySelector(`[data-shortcut="${index}"]:not(:disabled)`);
      if (!slot) return false;
      if (slot === el.baitBtn) handlers.cycleBait(); // the key cycles, a mouse click opens the picker
      else slot.click();
      return true;
    },
    setHotbar({ show, goals = show, land, riding, busy, cooler }) {
      last.goalsShow = goals;
      el.hotbar.hidden = !show;
      el.hotbar.inert = busy;
      el.hotbar.classList.toggle("is-riding", riding);
      document.body.classList.toggle("has-hotbar", show);
      if (!show || busy || riding) closeBaitPicker();
      const tools = land ? ownedTools(state) : ["rod"];
      const mountedTool = land ? state.tool : "rod";
      const toolList = tools.join("|");
      if (last.hotbarTools !== toolList) {
        last.hotbarTools = toolList;
        el.hotbarTools.innerHTML = tools.map(id => {
          const label = id === "rod" ? "Fishing rod" : WEAPONS[id].name;
          return `<button type="button" class="ui-slot ui-icon-btn" aria-label="${label}" title="${label}" data-slot data-tool="${id}" aria-pressed="false">${ICONS[id] ?? ICONS[WEAPONS[id]?.kind]}</button>`;
        }).join("");
      }
      const shortcutKey = `${toolList}|${riding}|${cooler}|${mountedTool}`;
      if (last.slotShortcut !== shortcutKey) {
        last.slotShortcut = shortcutKey;
        el.coolerBtn.hidden = !cooler;
        const slots = [...el.hotbar.querySelectorAll("[data-slot]")];
        let number = 0;
        for (const slot of slots) {
          const id = slot.dataset.tool;
          if (id) slot.setAttribute("aria-pressed", String(id === mountedTool));
          slot.disabled = riding && (id !== undefined || slot === el.baitBtn);
          const shortcut = slot.hidden ? "" : String(++number);
          slot.dataset.shortcut = shortcut;
          slot.setAttribute("aria-keyshortcuts", shortcut);
        }
      }
      const bait = state.bait, id = bait.equipped, count = baitCount(bait, id), key = `${id}|${count}`;
      if (last.baitKey !== key) {
        last.baitKey = key;
        el.baitBtn.innerHTML = `${baitIcon(id)}<span class="ui-count">${count === Infinity ? "∞" : count}</span>`;
        const label = `Bait: ${BAITS_BY_ID[id].name}${count === Infinity ? "" : `, ${count} left`}`;
        el.baitBtn.setAttribute("aria-label", label);
        el.baitBtn.setAttribute("aria-description", BAIT_DETAILS[id]);
        el.baitBtn.title = `${label} (B)\n${BAIT_DETAILS[id]}`;
      }
    },
    setWind(wind) {
      const row = $("hud-wind");
      row.hidden = !wind;
      if (!wind) return;
      row.style.setProperty("--wind-direction", `${Math.atan2(wind.dx, -wind.dz)}rad`);
      const strength = wind.speed.toFixed(1), label = `Wind ${strength} · north is up`;
      if (last.wind !== strength) {
        last.wind = strength;
        row.title = label;
        row.setAttribute("aria-label", label);
        row.querySelector(".wind-speed").textContent = strength;
      }
    },
    /** Charge meter while holding: { value 0..1, distance, kind } or null. */
    setCharge(charge) {
      el.castMeter.hidden = !charge;
      if (!charge) return;
      el.castFill.style.width = pct(charge.value);
      el.castMeter.setAttribute("aria-valuenow", String(Math.round(charge.value * 100)));
      el.castMeter.dataset.kind = charge.kind;
      setText(el.castDist, "castDist", `${Math.round(charge.distance)} m`);
      const icon = charge.kind === "locked" ? "lock" : charge.kind === "water" ? "fish" : "";
      if (last.castIcon !== icon) { last.castIcon = icon; el.castState.innerHTML = icon ? ICONS[icon] : ""; }
    },

    updateHud(s, bucket, region) {
      state = s;
      setText(el.coins, "coins", String(s.coins));
      setText(el.time, "time", TIME_LABELS[bucket]);
      setText(el.day, "day", `Day ${s.day + 1}`);
      if (last.bucket !== bucket) { last.bucket = bucket; el.timeChip.dataset.bucket = bucket; }
      const angle = Math.round(s.timeMs * 360 / DAY_LENGTH_MS);
      if (last.clockAngle !== angle) {
        last.clockAngle = angle;
        el.timeChip.style.setProperty("--day-angle", `${angle}deg`);
      }
      const phase = moonPhase(s.day);
      if (last.moon !== phase) {
        last.moon = phase;
        el.moon.innerHTML = moonSvg(phase);
        el.moon.title = MOON.names[phase];
      }
      setText(el.region, "region", region);
      el.lakeGoal.hidden = s.permits.includes("forestLake");
      if (!el.lakeGoal.hidden) {
        const { done, progress } = s.lakeOrder;
        const cost = PERMIT_BY_ID.forestLake.price;
        const goal = done ? (s.coins >= cost ? "Forest Lake permit funded · visit the Permit Office" : `Forest Lake permit · ${s.coins} / ${cost} coins`)
          : progress >= LAKE_ORDER.count ? `Collect ${LAKE_ORDER.coins} coins from Nell at the notice board`
          : `Catch ${LAKE_ORDER.count} lake fish for Nell · ${progress} / ${LAKE_ORDER.count}`;
        setText(el.lakeText, "lakeGoal", goal);
      }
      const cap = bagCapacity(s);
      setText(el.bagCount, "bag", `${s.inventory.length}/${cap}`);
      el.bagCount.classList.toggle("full", s.inventory.length >= cap);
      el.streak.hidden = s.streak < 1;
      setText(el.streakText, "streak", `×${s.streak} · +${Math.round(streakBonus(s.streak, skillEffects(s).streakMult) * 100)}%`);
      el.streak.classList.toggle("max", s.streak >= STREAK.maxFish);
      const info = levelInfo(s.xp), free = pointsFree(s);
      setText(el.level, "level", `Lv ${info.level}`);
      if (last.xp !== s.xp) {
        last.xp = s.xp;
        el.xpBar.style.width = info.maxed ? "100%" : pct(info.into / info.needed);
        el.xpMeter.setAttribute("aria-valuemax", info.maxed ? 1 : info.needed);
        el.xpMeter.setAttribute("aria-valuenow", info.maxed ? 1 : info.into);
        el.levelChip.title = info.maxed ? `Level ${info.level} (max)` : `Level ${info.level} · ${info.into} / ${info.needed} XP`;
      }
      setText(el.skillPoints, "points", String(free));
      el.skillPoints.hidden = free <= 0;
    },

    updateRumour(weather) {
      const pinned = pinnedSpecies(state);
      const key = pinned ? `${pinned.id}|${state.rumour.misses}|${state.day}|${Math.floor(state.timeMs / 1000)}|${weather}` : "";
      if (last.rumourKey === key) return;
      last.rumourKey = key;
      el.hudRumour.hidden = !pinned;
      el.pinnedRumour.hidden = !pinned;
      if (!pinned) return;
      const forecast = rumourForecast(state, pinned, weather);
      const limit = rumourLimit(pinned);
      const misses = state.rumour.misses;
      const progress = isGameSpecies(pinned)
        ? (misses >= limit ? "Guaranteed with the next animal while it can show" : `${misses} / ${limit} animals met while it could show`)
        : misses >= limit ? "Guaranteed on the next eligible cast" : `${misses} / ${limit} eligible casts without a sighting`;
      const html = `<strong>${pinned.name}</strong><span>${rumourPlace(pinned)} · ${forecastText(forecast, isGameSpecies(pinned))}</span><span>${progress}</span>`;
      if (last.rumourHtml !== html) {
        last.rumourHtml = html;
        el.hudRumour.innerHTML = `${ICONS.whisper}<div>${html}</div>`;
        el.pinnedRumour.innerHTML = `${ICONS.whisper}<div>${html}</div>`;
      }
    },

    /** HUD weather chip: current weather, its fishing effect and the next time of day's forecast. */
    setWeather(id, next) {
      const key = `${id}>${next}`;
      if (last.weather === key) return;
      last.weather = key;
      const wx = WEATHER[id];
      $("hud-weather-ico").innerHTML = ICONS[`wx_${id}`];
      const forecast = `${wx.label}${wx.hint ? ` · ${wx.hint}` : ""}. Later: ${WEATHER[next].label}`;
      el.timeChip.title = forecast;
      el.timeChip.setAttribute("aria-description", forecast);
    },

    levelUp() {
      el.levelChip.classList.remove("glow");
      void el.levelChip.offsetWidth; // restart the animation
      el.levelChip.classList.add("glow");
    },

    /** Fish Finder strip above the action button: species that can bite here right now. */
    setFinder(species, discovered, hunt = null) {
      const key = species ? species.map(f => f.id + (discovered.includes(f.id) ? "+" : "")).join() + (hunt ? `|${hunt.id}` : "") : "";
      if (last.finder === key) return;
      last.finder = key;
      el.finder.hidden = !species;
      if (!species) return;
      el.finder.innerHTML = `<span class="finder-label">${ICONS.eye}</span>` + species.map(f => {
        const found = discovered.includes(f.id);
        return `<span class="finder-fish ${found ? "found" : ""}" title="${found ? f.name : "Undiscovered"}">${fishSvg(f, { silhouette: !found, size: 44 })}<span>${found ? f.name : "?"}</span></span>`;
      }).join("") + (hunt ? `<span class="finder-fish legend" title="Something legendary is about">${fishSvg(hunt, { silhouette: true, size: 44 })}<span>?</span></span>` : "");
    },

    setAction(label, locked = false) {
      if (!label) { el.action.hidden = true; last.action = null; return; }
      el.action.hidden = false;
      if (last.action !== label) { last.action = label; el.actionLabel.textContent = label; }
      el.action.classList.toggle("locked", locked);
    },

    updateFishing(session) {
      const show = !!session && session.phase !== "done";
      el.fishing.hidden = !show;
      document.body.classList.toggle("fishing", !!session);
      const legend = show && !!FISH_BY_ID[session.encounter?.speciesId]?.legendary && ["bite", "harpoon", "fight"].includes(session.phase);
      if (last.legend !== legend) {
        last.legend = legend;
        el.fishing.classList.toggle("boss", legend);
        el.legendBanner.hidden = !legend;
        document.body.classList.toggle("boss-fight", legend);
      }
      if (!show) return;
      const phase = session.phase;
      el.minigame.hidden = phase !== "fight";
      el.hpGame.hidden = phase !== "harpoon";
      if (last.fishPhaseUi !== phase) {
        last.fishPhaseUi = phase;
        el.fishing.dataset.phase = phase;
        const bow = session.mode === "harpoon";
        const [ico, text] = bow
          ? (phase === "cast" || phase === "wait" ? ["eye", "Watching the waves for a spout…"] : phase === "bite" ? ["alert", "Thar she blows! Click or press Space!"] : phase === "harpoon" ? ["harpoon", "Harpoon it!"] : ["check", "Harpooned! Reel it in!"])
          : phase === "cast" ? ["rod", "Casting…"] : phase === "wait" ? ["bobber", "Waiting for a bite…"] : phase === "bite" ? ["alert", "Bite! Click or press Space!"] : [session.hookQuality === "perfect" ? "star" : "check", session.hookQuality === "perfect" ? "Perfect hook!" : "Hooked!"];
        el.statusIco.innerHTML = ICONS[ico];
        el.statusText.textContent = text;
      }
      el.minigame.classList.toggle("deep", session.location === "trench");
      if (phase === "harpoon") { updateHarpoon(session); return; }
      if (phase !== "fight") return;
      const f = session.fight;
      const laneKind = LANE_KIND[FISH_BY_ID[session.encounter.speciesId].art.shape] ?? "fish";
      if (last.laneKind !== laneKind) { last.laneKind = laneKind; el.laneFish.innerHTML = laneFishHtml(laneKind); }
      if (last.behavior !== f.behavior) {
        last.behavior = f.behavior;
        el.mgBehavior.textContent = BEHAVIOR_HINTS[f.behavior];
        el.mgBehaviorIco.innerHTML = ICONS[BEHAVIOR_ICONS[f.behavior]];
        el.minigame.dataset.rarity = f.rarity;
      }
      if (f.boss) setText(el.mgBoss, "mgBoss", `${FISH_BY_ID[session.encounter.speciesId].name} · round ${f.rage + 1} / 3${f.mech === "kraken" ? ` · ${KRAKEN_ROUNDS[Math.min(f.rage, 2)]}` : ""}`);
      el.mgBoss.hidden = !f.boss;
      // Mechanics first: they are what the player must react to right now.
      const mechLabel = f.jolt === "charge" ? "charge" : f.jolt === "zap" ? "zap" : f.pulseLeft > 0 ? "glow" : f.grabLeft > 0 ? "grab" : f.inkLeft > 0 ? "ink" : f.swellLeft > 0 ? "swell" : null;
      const label = f.secondWindAt !== undefined && f.elapsed - f.secondWindAt < 1.6 ? "secondwind" : mechLabel ?? (f.enraged ? "rage" : f.fishPhase);
      if (f.inkLeft > 0 && !el.minigame.classList.contains("inked")) el.minigame.style.setProperty("--ink-x", `${f.fishPos * 100}%`);
      el.minigame.classList.toggle("inked", f.inkLeft > 0);
      el.minigame.classList.toggle("zapping", f.jolt === "zap");
      el.zone.classList.toggle("grabbed", f.grabLeft > 0 || f.swellLeft > 0);
      el.laneFish.classList.toggle("glowing", f.pulseLeft > 0);
      el.laneFish.classList.toggle("charging", f.jolt === "charge");
      if (last.mgPhase !== label) {
        last.mgPhase = label;
        el.mgPhase.hidden = label === "normal";
        const MECH_LABELS = { charge: `${ICONS.bolt} It crackles — let go!`, zap: `${ICONS.bolt} Zap!`, glow: `${ICONS.jelly} Glowing — keep clear!`, grab: `${ICONS.tentacle} Grabbed!`, ink: `${ICONS.ink} Ink!`, swell: `${ICONS.smooth} ${session.spotVariant === "bend" ? "Current pulls right!" : "Big wave!"}` };
        el.mgPhase.innerHTML = MECH_LABELS[label] ?? (label === "secondwind" ? `${ICONS.recovery} Second wind!` : label === "rage" ? `${ICONS.flame} Enraged!` : label === "burst" ? `${ICONS.burst} Burst!` : `${ICONS.sleep} Tired`);
        el.mgPhase.className = `mg-phase ${label}`;
        el.laneFish.dataset.phase = f.enraged ? "burst" : f.fishPhase;
      }
      // Fish faces the way it swims.
      const dir = f.fishPos - (last.fishPos ?? f.fishPos);
      last.fishPos = f.fishPos;
      if (Math.abs(dir) > 0.0005) el.laneFish.classList.toggle("right", dir > 0);
      el.zone.style.width = `${f.zoneWidth * 100}%`;
      el.zone.style.left = `${(f.zonePos - f.zoneWidth / 2) * 100}%`;
      el.zone.classList.toggle("inside", f.inside);
      el.zone.classList.toggle("reeling", !!session.reelHeld);
      el.laneFish.style.left = `${f.fishPos * 100}%`;
      el.progress.style.width = `${f.progress * 100}%`;
      setText(el.progressVal, "progressVal", `${Math.round(f.progress * 100)}%`);
      const tf = Math.min(1, f.tension / f.tensionLimit);
      el.tension.style.width = `${tf * 100}%`;
      el.tension.style.setProperty("--hue", String(Math.round(110 - 110 * tf)));
      setText(el.tensionVal, "tensionVal", `${Math.round(tf * 100)}%`);
      el.minigame.classList.toggle("danger", tf > 0.78);
    },

    showCatchResult(session, result, xp = 0) {
      const species = FISH_BY_ID[session.encounter.speciesId];
      const enc = session.encounter;
      const outcomes = {
        caught: null,
        missed: ["It got away…", "You missed the hook window."],
        early: ["Reeled in", "Nothing on the line yet."],
        spooked: ["Too soon! It swam off", "That was only a nibble. Wait for the real bite."],
        broke: ["Snap! The line broke", "Too much tension — the fish escaped."],
        escaped: ["The fish escaped", "It slipped off the hook."],
      };
      if (session.outcome !== "caught") {
        const [title, detail] = outcomes[session.outcome];
        el.catchArt.innerHTML = "";
        el.catchTitle.textContent = title;
        el.catchDetails.textContent = detail;
        el.catchNote.textContent = "";
        el.catchExtra.textContent = "";
        el.catchXp.textContent = "";
        el.catchStreak.textContent = "";
      } else {
        el.catchArt.innerHTML = fishSvg(species, { size: 160 });
        el.catchTitle.innerHTML = `${rarityHtml(enc.rarity, 28)} ${species.name}`;
        const price = priceOf(state, enc);
        el.catchDetails.innerHTML = `${RARITY_LABELS[enc.rarity]} · ${enc.sizeCm.toFixed(1)} cm · value ${coinHtml(price)}`;
        el.catchXp.textContent = xp ? `+${xp} XP` : "";
        el.catchStreak.innerHTML = enc.streakBonus ? `${ICONS.flame} Streak ${state.streak} · +${Math.round(enc.streakBonus * 100)}% value` : "";
        const cap = bagCapacity(state);
        el.catchNote.textContent = result.released
          ? `Released. Your bag is full (${state.inventory.length}/${cap}).`
          : `Added to your bag (${state.inventory.length}/${cap}).`;
        if (result.discovered) {
          el.catchExtra.innerHTML = `${ICONS.board} Collection updated · ${state.discovered.length}/${FISH.length}`;
        } else {
          el.catchExtra.innerHTML = result.newRecord ? `${ICONS.star} New personal best!` : "";
        }
      }
      el.catchNote.classList.toggle("warn", !!result?.released);
      el.catchCard.classList.toggle("golden", !!result?.discovered);
      el.catchCard.hidden = false;
      // Brief guard so a reeling tap/click can't land on a button by accident.
      el.catchOk.disabled = true;
      clearTimeout(last.catchGuard);
      last.catchGuard = setTimeout(() => { el.catchOk.disabled = false; }, 700);
    },
    /** A legend picked up: the catch card with its portrait (gold the first time). Closed like the fishing card. */
    showGameCatch(sp, item, xp, { first = false } = {}) {
      el.catchArt.innerHTML = gameSvg(sp, { size: 200 });
      el.catchTitle.innerHTML = `${rarityHtml(item.rarity, 28)} ${sp.name}`;
      el.catchDetails.innerHTML = `${RARITY_LABELS[item.rarity]} · ${item.weightKg} kg · ${GAME_QUALITY[item.quality].label} shot · value ${coinHtml(priceOf(state, item))}`;
      el.catchNote.textContent = `Added to your bag (${state.inventory.length}/${bagCapacity(state)}).`;
      el.catchNote.classList.remove("warn");
      el.catchExtra.innerHTML = first ? `${ICONS.board} Collection updated · Legends ${GAME_SPECIES.filter(s => s.legend && state.huntLog[s.id]).length}/${GAME_SPECIES.filter(s => s.legend).length}` : "";
      el.catchXp.textContent = xp ? `+${xp} XP` : "";
      el.catchStreak.textContent = "";
      el.catchCard.classList.toggle("golden", first);
      el.catchCard.hidden = false;
      el.catchOk.disabled = true;
      clearTimeout(last.catchGuard);
      last.catchGuard = setTimeout(() => { el.catchOk.disabled = false; }, 700);
    },
    hideCatchResult() { el.catchCard.hidden = true; },
    catchReady: () => !el.catchOk.disabled,
    /** E inside a dialog: confirm a purchase (after a short guard), otherwise close the dialog. */
    dialogPrimary() {
      if (cine.dialogOpen()) { cine.primary(); return; }
      if (guide.dialogOpen()) { guide.primary(); return; }
      const open = dialogs.find(d => d.open);
      if (!open) return;
      if (performance.now() - (last.dialogOpenedAt ?? 0) < 350) return;
      if (open === el.unlock && !el.unlockPay.disabled) el.unlockPay.click();
      else if (open.id === "speech-dialog") advanceSpeech();
      else open.close();
    },
    catchVisible: () => !el.catchCard.hidden,

    fade(on) { el.fade.classList.toggle("on", on); },
  };
}
