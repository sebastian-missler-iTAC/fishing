// Hunting glue: weapons in hand, the reticle and shots, the hunt directors of the land and the Old Mine, hunt events (sounds,
// texts, bundles, bear knock-down), picking up downed animals and sighting notes. Rules live in js/game/hunting.js and hunt.js;
// this only connects them to the UI, audio, input and renderer. Wired up by js/main.js.
import * as content from "../game/content.js";
import { createRng } from "../game/rng.js";
import { state, rng } from "../game/runtime.js";
import { timeBucket } from "../game/time.js";
import { WORLD, isWalkable } from "../game/world.js";
import { MINE, ROOST, mineSolid, mineSightClear, minePillars, mineSpawnPoints, minePlaces, mineSafeAt } from "../game/mine.js";
import * as rumours from "../game/rumours.js";
import * as economy from "../game/economy.js";
import * as skills from "../game/skills.js";
import * as weather from "../game/weather.js";
import * as secretsLogic from "../game/letters.js";
import * as clues from "../game/clues.js";
import { createHunt, aimSpread, firstObstacle, shotHeight } from "../game/hunting.js";
import * as huntLogic from "../game/hunt.js";

export function createHuntSession({ game, ui, audio, input, renderer, afterChange, progressChanged, announceLevelUp, weatherNow, huntTourEvent, readLetter, showNote }) {
  // --- Hunting: weapons in hand, the reticle, shots, downed animals and picking them up --------------------------
  const TOUCH = () => document.body.classList.contains("touch");
  const AIM_LINE = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0 }));
  let huntObstacles = null;
  let mineObstacles = null;
  /** Trees, rocks, hides, hay bales and building walls catch shots (see huntLogic.fixedObstacles); in the mine, its pillars. */
  const obstacles = () => (state.player.area === "mine" ? (mineObstacles ??= minePillars()) : (huntObstacles ??= huntLogic.fixedObstacles()));
  const inMine = () => state.player.area === "mine";

  /** The active hunt: the land's, or the old mine's own (a separate director with its own animals; bundles keep their ids apart). */
  function ensureHunt() {
    if (inMine()) return (game.hunt = game.mineHunt ??= makeMineHunt());
    return (game.hunt = game.landHunt ??= makeLandHunt());
  }

  /** Legends need their time (and moon) and weather and come at most once per game day; they only show up for hunters with a weapon. */
  const legendEligible = hunt => sp => !sp.legend || (state.weapons.length > 0 && huntLogic.legendReady(sp, { bucket: hunt.bucket, weather: weatherNow(), day: state.day, seenDay: state.legendSeen[sp.id] }));

  function makeMineHunt() {
    const places = minePlaces();
    game.huntRng ??= createRng((state.rngSeed ^ 0x6a09e667) >>> 0);
    const hunt = createHunt(game.huntRng, {
      bounds: WORLD.mine, isWalkable: places.landOk, groundAt: huntLogic.groundAt, placeAt: places.placeAt, hotspots: huntLogic.HUNT_HOTSPOTS, swimOk: places.swimOk, wetAt: places.wetAt, shoreOf: places.shoreOf,
      groundTuning: Object.fromEntries(content.HUNT_GROUNDS.filter(g => g.tuning).map(g => [g.id, g.tuning])),
      species: content.GAME_BY_ID, tuning: { ...content.HUNT_TUNING, roost: { x: MINE.cx + ROOST.x, z: MINE.cz + ROOST.z } }, obstacles: minePillars(), bucket: timeBucket(state.timeMs),
      spawnOk: huntLogic.spawnOk, canHitAt: () => true, solidAt: mineSolid, sightClear: mineSightClear, spawnPoints: mineSpawnPoints(),
      eligible: sp => legendEligible(hunt)(sp),
    });
    hunt.nextId = 1e6; // its animals' ids never clash with the land's (downed animals become bundles under their ids)
    return hunt;
  }

  function makeLandHunt() {
    game.huntRng ??= createRng((state.rngSeed ^ 0x6a09e667) >>> 0); // its own stream: hunting never shifts the fishing rolls
    const places = huntLogic.huntPlaces((x, z) => isWalkable(x, z, "land"), (x, z) => !huntLogic.huntBlock(state, x, z)); // grounds, habitats, water and shores
    const hunt = createHunt(game.huntRng, {
      bounds: WORLD.bounds, isWalkable: places.landOk, groundAt: huntLogic.groundAt, placeAt: places.placeAt, swimOk: places.swimOk, wetAt: places.wetAt, shoreOf: places.shoreOf,
      groundTuning: Object.fromEntries(content.HUNT_GROUNDS.filter(g => g.tuning).map(g => [g.id, g.tuning])),
      species: content.GAME_BY_ID, tuning: content.HUNT_TUNING, obstacles: obstacles(), bucket: timeBucket(state.timeMs),
      // Legends need their time and weather and come at most once per game day; they only show up for hunters with a weapon.
      spawnOk: huntLogic.spawnOk,
      canHitAt: (x, z) => !huntLogic.huntBlock(state, x, z),
      eligible: sp => legendEligible(hunt)(sp),
    });
    return hunt;
  }

  /** A weapon is in hand and can be used here (on land, on foot). */
  const armedWeapon = () => (!state.riding && (state.player.area === "land" || state.player.area === "mine") ? huntLogic.weaponInHand(state) : null);

  /** Q cycles the owned tools, including the rod. */
  function cycleTool() {
    if (game.menu || game.session || game.charge) return;
    if (!state.weapons.length) {
      if (huntLogic.hunterOpen(state)) ui.toast("Hugo sells bows at the Hunter's Lodge on the mountain road.");
      return;
    }
    const tools = huntLogic.ownedTools(state);
    selectTool(tools[(tools.indexOf(state.tool) + 1) % tools.length]);
  }
  function selectTool(tool) {
    if (game.menu || game.session || game.charge || state.riding || state.tool === tool || !huntLogic.ownedTools(state).includes(tool)) return;
    state.tool = tool;
    game.bow.aiming = false;
    ui.toast(tool === "rod" ? "Rod in hand" : `${content.WEAPONS[tool].name} in hand · hold to aim, release to shoot · Shift sneaks`);
    audio.play("ui");
    progressChanged();
  }

  /** Wind for arrows: a direction that changes with the day and time of day, stronger in rain and storms. */
  function huntWind(wx, lifeFrame) {
    const ang = weather.windAngle(state.day, state.timeMs);
    const speed = (wx === "storm" ? 3 : wx === "rain" ? 1.4 : 0.8) * (0.6 + (lifeFrame?.wind ?? 0.3));
    return { dx: Math.cos(ang), dz: Math.sin(ang), speed };
  }

  /** Keyboard and touch: the reticle sits ahead and snaps to the closest animal inside a ~25 degree cone. */
  function snapReticle(w) {
    const p = state.player, b = game.bow, fx = Math.sin(p.facing), fz = Math.cos(p.facing), dist = Math.min(10, w.range * 0.8);
    let ax = p.x + fx * dist, az = p.z + fz * dist, best = Infinity;
    for (const a of game.hunt?.animals ?? []) {
      if (a.state === "down") continue;
      const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
      if (d < 1 || d > w.falloff + 4) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
      if (ang < 0.436 && ang * d < best && !huntLogic.huntBlock(state, a.x, a.z)) { best = ang * d; ax = a.x; az = a.z; }
    }
    b.x = ax; b.z = az;
  }

  /** Why the hunt is closed for the player's spot or the aim point ("closed" / missing permit id), or null. */
  const bowBlock = b => huntLogic.huntBlock(state, state.player.x, state.player.z) ?? huntLogic.huntBlock(state, b.x, b.z);

  /** The explaining toast and "denied" sound for a closed area, at most once per 2.5 s for the same reason. */
  function warnHuntBlock(why) {
    const b = game.bow, now = performance.now();
    if (b.warnWhy === why && now - (b.warnAt ?? -Infinity) < 2500) return;
    b.warnWhy = why; b.warnAt = now;
    ui.toast(why === "closed" ? "No hunting in Driftwood Village." : `You need the ${content.PERMIT_BY_ID[why]?.name ?? "area's"} permit to hunt here. Visit Agnes at the Permit Office.`);
    audio.play("denied");
  }

  /** Aim and shoot: hold Space, the shoot button or the mouse to steady the circle, release to shoot. */
  function updateBow(actions, dt, w) {
    const b = game.bow, p = state.player;
    b.reload = Math.max(0, b.reload - dt);
    const mouseTap = actions.taps.some(t => t.mouse && !t.pad);
    const wasBlocked = !!b.huntBlocked;
    if ((actions.cast.down || mouseTap) && b.reload <= 0 && !b.aiming) { b.aiming = true; b.aimTime = 0; game.moveTarget = null; b.noted = false; }
    if (actions.cast.cancel) b.aiming = false;
    b.mouse = !TOUCH() && performance.now() - actions.pointer.at < 4000;
    if (b.mouse) {
      const g = renderer.pickGround(actions.pointer.x, actions.pointer.y);
      if (g) { b.x = g.x; b.z = g.z; }
    } else snapReticle(w);
    if (b.aiming) p.facing = Math.atan2(b.x - p.x, b.z - p.z); // the body only turns to the reticle while aiming
    const blocked = bowBlock(b);
    b.huntBlocked = !!blocked; // the reticle turns red (aimView)
    if (b.aiming && blocked && (!b.noted || !wasBlocked)) { b.noted = true; warnHuntBlock(blocked); } // at aim start, and when the aim point crosses into a closed area
    if (b.aiming) b.aimTime = game.walking ? 0 : b.aimTime + dt * skills.skillEffects(state).aimSpeed; // Steady Aim
    if (b.aiming && !actions.cast.held && !actions.mouseHeld) {
      b.aiming = false;
      if (blocked) {
        warnHuntBlock(blocked);
        b.reload = 0.5;
      } else {
        ensureHunt().fire(w, { from: { x: p.x, z: p.z }, target: { x: b.x, z: b.z }, aimTime: b.aimTime, moving: game.walking });
        b.reload = w.reload * skills.skillEffects(state).reloadMult; // Quick Nock
      }
      b.aimTime = 0;
    }
  }

  /** What the renderer draws for the aim: the reticle (its size is the live spread) and, while aiming, the line of fire. */
  function aimView(w) {
    const b = game.bow, p = state.player;
    const dist = Math.hypot(b.x - p.x, b.z - p.z);
    const state0 = { aimTime: b.aiming ? b.aimTime : 0, moving: game.walking };
    const far = w.range * 1.3;   // visual only: the circle stops growing and fades out between range and 1.3 x range
    const spread = aimSpread(w, { ...state0, dist: Math.min(dist, far) });
    const fade = dist <= w.range ? 1 : Math.max(0, 1 - (dist - w.range) / (far - w.range));
    const over = game.hunt?.animalAt(b.x, b.z, 0.35);
    let line = null;
    b.blocked = false;
    if (b.aiming) {
      const probe = { flight: dist, dist }, height = u => shotHeight(probe, w, u);
      const block = firstObstacle(obstacles(), p.x, p.z, b.x, b.z, height);
      let rock = null; // the cave wall stops the line of fire too
      if (inMine()) for (let k = 1; k <= 40 && rock === null; k++) if (mineSolid(p.x + (b.x - p.x) * k / 40, p.z + (b.z - p.z) * k / 40)) rock = k / 40;
      b.blocked = !!block || rock !== null;
      const end = Math.min(block ? block.t : 1, rock ?? 1);
      AIM_LINE.forEach((pt, i) => {
        const u = (i / (AIM_LINE.length - 1)) * end;
        pt.x = p.x + (b.x - p.x) * u; pt.z = p.z + (b.z - p.z) * u; pt.y = height(u);
      });
      line = AIM_LINE;
    }
    return {
      x: b.x, z: b.z, spread, fade, from: { x: p.x, z: p.z }, range: w.range, line, blocked: b.blocked,
      color: b.huntBlocked ? "#e0392b" : over ? "#ff6a4a" : b.reload > 0 ? "#b5a98d" : "#fff7e0",
    };
  }

  const animalName = id => content.GAME_BY_ID[id].name.toLowerCase();
  /** Sounds, texts and bundles for this frame's hunt events. */
  function handleHuntEvents(events) {
    for (const e of events) {
      if (e.type === "spawn" && content.GAME_BY_ID[e.speciesId]?.legend && state.legendSeen[e.speciesId] !== state.day) {
        state.legendSeen[e.speciesId] = state.day;
        ui.toast("Something rare is moving nearby. Go quietly.");
        audio.play("chime");
      } else if (e.type === "shot") {
        audio.play(content.WEAPONS[e.weapon]?.kind === "bow" ? "bowshot" : "rifleshot");
        if (inMine() && content.WEAPONS[e.weapon]?.kind !== "bow") audio.play("rifleecho"); // the cave throws a rifle shot back
        huntTourEvent("shot");
        if (e.dist >= 20) huntTourEvent("long");
      }
      else if (e.type === "blocked") audio.play("thud");
      else if (e.type === "hit") {
        audio.play(e.weapon === "vehicle" ? "vehiclehit" : "thud");
        if (e.quality === "wounded" && e.weapon !== "vehicle" && !game.woundTip && !content.GAME_BY_ID[e.speciesId]?.danger) { game.woundTip = true; ui.toast("Wounded! It limps off slower. A second hit drops it."); }
      } else if (e.type === "down") { huntTourEvent("down"); ui.toast(e.drifting ? `${e.quality === "clean" ? "Clean shot! " : ""}The ${animalName(e.speciesId)} is drifting to the shore. Wait for it on the bank.` : e.by === "vehicle" ? `The ${animalName(e.speciesId)} did not get out of the way. Pick it up.` : `${e.quality === "clean" ? "Clean shot! " : ""}The ${animalName(e.speciesId)} is down. Pick it up.`); }
      else if (e.type === "despawn" && e.reason === "down") {
        state.bundles.push({ id: e.id, x: e.x, z: e.z, speciesId: e.speciesId, quality: e.quality, left: huntLogic.BUNDLE_S });
        if (e.drifted) ui.toast(`The ${animalName(e.speciesId)} has washed up on the bank. Pick it up.`);
      } else if (e.type === "charge") { // a bear rears up: the warning, then it runs at you
        audio.play("growl");
        ui.dangerPulse();
        ui.toast(`The ${animalName(e.speciesId)} charges!`);
      } else if (e.type === "maul") knockDown(e);
      else if (e.type === "despawn" && e.reason === "escaped") ui.toast(`The wounded ${animalName(e.speciesId)} got away.`);
      else if (e.type === "stalk") {
        if (!game.stalkTip) { game.stalkTip = true; ui.toast("Something is following you. Face it with the flashlight, and never turn your back for long."); }
      } else if (e.type === "stalkTell") { audio.play("stalk"); if (e.close) ui.dangerPulse(); }
      else if (e.type === "stalkRebuff") { audio.play("growl"); if (!game.rebuffTip) { game.rebuffTip = true; ui.toast("The light holds it back for now."); } }
      else if (e.type === "burst") audio.play("burst");
      else if (e.type === "flee" && e.cause) scareTip(e);
    }
  }

  /** The bear reached the player: knocked down (input off for a moment, camera shake), one random bag item left on the ground. */
  const KNOCK_S = 2;
  function knockDown(e) {
    const p = state.player;
    game.knock = KNOCK_S;
    game.moveTarget = null; game.charge = null; game.bow.aiming = false;
    input.releaseAll();
    audio.play("maul");
    ui.dangerPulse(true);
    const drop = huntLogic.dropBagItem(state, game.huntRng ?? rng, p.x, p.z, e.dirX, e.dirZ, (x, z) => isWalkable(x, z, state.player.area) && !huntLogic.attackSafe(x, z));
    ui.toast(drop ? `The ${animalName(e.speciesId)} knocked you down and ran off. Your ${droppedName(drop.item)} is on the ground.` : `The ${animalName(e.speciesId)} knocked you down and ran off.`);
    if (drop) afterChange();
  }
  const droppedName = item => (item.kind === "game" ? content.GAME_BY_ID[item.speciesId] : content.FISH_BY_ID[item.speciesId]).name.toLowerCase();
  /** Bundles on the ground: animals just downed (they wait BUNDLE_S seconds of play) and items a bear knocked out of the bag. Both are saved. */
  const allBundles = () => (state.dropped.length ? [...state.bundles, ...state.dropped] : state.bundles);
  const bundleLabel = b => `Pick up ${b.item ? "your" : "the"} ${b.item ? droppedName(b.item) : animalName(b.speciesId)}`;

  const SCARE_RANGE = 30, SCARE_GAP_S = 20, SCARE_RUN_S = 60;
  const withArticle = name => `${/^[aeiou]/.test(name) ? "An" : "A"} ${name}`;
  /**
   * A short hint when an animal in view bolted because of you (not because it was hit), with any tool in hand: at most one
   * every 20 s, and the same cause at most twice in a row within a minute. Sneaking only works with a weapon in hand.
   */
  function scareTip(e) {
    const t = game.scareTips, p = state.player;
    if (Math.hypot(e.x - p.x, e.z - p.z) > SCARE_RANGE || game.elapsed - t.last < SCARE_GAP_S) return;
    if (t.cause !== e.cause || game.elapsed - t.since >= SCARE_RUN_S) { t.cause = e.cause; t.since = game.elapsed; t.n = 0; }
    if (t.n >= 2) return;
    t.n++; t.last = game.elapsed;
    const who = withArticle(animalName(e.speciesId));
    const sneak = !armedWeapon() ? "Keep your distance." : document.body.classList.contains("touch") ? "Move slowly to get closer." : "Hold Shift to sneak closer.";
    ui.toast(e.cause === "scent" ? (inMine() ? `${who} smelled you. The air is still down here, so scent carries every way.` : `${who} caught your scent. Approach with the wind in your face.`)
      : e.cause === "light" ? `${who} saw your flashlight. Switch it off (F).`
      : `${who} heard you. ${sneak}`);
  }

  /** Run the hunt for this frame. Animals only live while the player owns a weapon and is out on land. */
  function stepHunt(dt, actions, wx, lifeFrame) {
    if (dt > 0 && state.bundles.length) { // aged with the hunt's own time: paused or in a dialog nothing expires
      for (const b of state.bundles) b.left -= dt;
      state.bundles = state.bundles.filter(b => b.left > 0);
    }
    const area = state.player.area;
    if (area !== "land" && area !== "mine") { // wild animals live on land (and in the old mine), with or without a weapon
      for (const h of [game.landHunt, game.mineHunt]) if (h && (h.animals.length || h.projectiles.length)) h.reset();
      return [];
    }
    const hunt = ensureHunt();
    for (const other of [game.landHunt, game.mineHunt]) if (other && other !== hunt && (other.animals.length || other.projectiles.length)) other.reset(); // the other place is empty while you are away
    // The reticle and projectile simulation share the obstacles. People stop shots without blocking animal paths.
    hunt.fixedCount ??= hunt.obstacles.length;
    hunt.obstacles.length = hunt.fixedCount;
    if (lifeFrame && area === "land") hunt.obstacles.push(...lifeFrame.villagers);
    hunt.setBucket(timeBucket(state.timeMs));
    const fx = skills.skillEffects(state);
    hunt.effects.notice = fx.noticeMult; // Light Step
    hunt.effects.vital = fx.vitalMult; // Clean Shot
    hunt.effects.scent = fx.scentMult; // Wind Reader
    hunt.effects.lamp = fx.lampMult; // Shaded Lantern
    hunt.effects.patience = fx.patienceMult; // Cave Calm
    hunt.effects.bigKill = fx.bigKillBonus; // Deadeye
    syncSought(hunt);
    const flashlightActive = game.flashlight && !state.riding && (area === "mine" || ["dusk", "night"].includes(timeBucket(state.timeMs)));
    const safe = !!state.riding || (area === "mine" ? mineSafeAt(state.player.x, state.player.z) : huntLogic.attackSafe(state.player.x, state.player.z));
    hunt.update(dt, { player: { x: state.player.x, z: state.player.z, facing: state.player.facing, moving: game.walking || (!!state.riding && Math.abs(game.ride.speed) > 0.5), vehicle: state.riding || null, speed: state.riding ? Math.abs(game.ride.speed) : 0, safe, sneak: !!armedWeapon() && actions.sneak, flashlight: flashlightActive }, wind: area === "mine" ? { dx: 0, dz: 0, speed: 0 } : huntWind(wx, lifeFrame) });
    if (dt > 0) handleHuntEvents(hunt.events);
    return dt > 0 ? hunt.events : [];
  }

  /** A game legend pinned on Nell's board is the hunt's sought species; its pity counter lives in state.rumour.misses. */
  function syncSought(hunt) {
    const pinned = rumours.pinnedSpecies(state);
    const id = clues.isGameSpecies(pinned) ? pinned.id : null;
    if (hunt.sought !== id) hunt.setSought(id, id ? state.rumour.misses : 0);
    else if (id && hunt.pity !== state.rumour.misses) {
      state.rumour.misses = Math.min(rumours.rumourLimit(pinned), hunt.pity);
      progressChanged();
    }
  }

  /** The closest bundle within reach (E picks it up; walking over it does too). */
  function bundleNear(reach) {
    const p = state.player;
    let best = null, bd = reach;
    for (const b of allBundles()) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd) { best = b; bd = d; }
    }
    return best;
  }

  function pickUpBundle(b) {
    if (b.item) { // an item a bear knocked out of the bag
      const item = huntLogic.pickUpDropped(state, b, economy.bagCapacity(state));
      if (!item) {
        if (!b.fullWarned) { ui.toast("Your bag is full. Your things wait here."); audio.play("denied"); }
        b.fullWarned = true;
        return;
      }
      audio.play("pickup");
      ui.toast(`You picked up your ${droppedName(item)} again.`);
      afterChange();
      return;
    }
    const item = huntLogic.makeGameItem(game.huntRng ?? rng, b.speciesId, b.quality);
    const res = huntLogic.addGame(state, item, economy.bagCapacity(state));
    if (!res) {
      if (!b.fullWarned) { ui.toast(`Your bag is full. The ${animalName(b.speciesId)} waits here a little while.`); audio.play("denied"); }
      b.fullWarned = true;
      return;
    }
    state.bundles.splice(state.bundles.indexOf(b), 1);
    const sp = content.GAME_BY_ID[b.speciesId];
    const xp = Math.round(sp.xp * (b.quality === "clean" ? 1.25 : 1) * (res.first ? 2 : 1));
    const levels = skills.addXp(state, xp);
    if (levels > 0) announceLevelUp(levels);
    audio.play("pickup");
    if (res.first) audio.play("discover");
    if (sp.legend && state.rumour?.speciesId === sp.id) rumours.unpinRumour(state);
    if (sp.legend) {
      // A legend gets the catch card; the first one is gold.
      input.releaseAll();
      game.moveTarget = null;
      ui.showGameCatch(sp, res.item, xp, { first: res.first });
      audio.play("record");
    } else {
      ui.toast(`${res.first ? "First " : ""}${sp.name} · ${content.RARITY_LABELS[res.item.rarity]} · ${res.item.weightKg} kg · ${content.GAME_QUALITY[b.quality].label} shot · +${xp} XP`);
    }
    rollNoteAt(b);
    afterChange();
    huntTourEvent("pickup");
  }

  /** After a picked-up animal: maybe a villager's sighting note was left nearby. Read now, or after the legend card. */
  function rollNoteAt(b) {
    const note = secretsLogic.rollNote(game.huntRng ?? rng, huntLogic.groundAt(b.x, b.z), state.letters);
    if (!note) return;
    state.letters.push(note.id);
    progressChanged();
    if (ui.catchVisible()) { game.pendingNote = note; return; }
    showNote(note);
  }

  return { TOUCH, inMine, huntWind, armedWeapon, cycleTool, selectTool, updateBow, aimView, stepHunt, bundleNear, pickUpBundle, allBundles, bundleLabel, KNOCK_S };
}
