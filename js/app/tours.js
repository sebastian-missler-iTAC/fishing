// The two guided tours: Wren's new-game tour and Hugo's hunting tour after the first weapon. Step events, the tour dialogs,
// skip/finish/replay and the per-frame hunt-tour observer. Wren's welcome (story cutscene, her walk-up talk, the gate on doors and
// shops until it happened) and the three short tour cutscenes (`BEATS`) run on js/app/cutscene.js. Wired up by js/main.js.
import * as tutorial from "../game/tutorial.js";
import * as huntLogic from "../game/hunt.js";
import * as huntTour from "../game/huntTour.js";
import { state } from "../game/runtime.js";

export function createTours({ game, ui, audio, gameMenu, progressChanged, saveNow, queueToast, cutscene }) {
  // --- Wren's new-game tour ------------------------------------------------------
  const beatsSeen = new Set(); // cutscene beats shown this session
  const beatQueue = [];
  let cutsceneBusy = false;    // the welcome or a beat is running
  const WREN = { name: tutorial.GUIDE.name, outfit: tutorial.GUIDE.outfit };
  const POND = { x: -30, z: 12 };

  /** A tour step's event happened (any time, in any order). The objective card follows on the next frame. */
  function tourEvent(id) {
    const result = tutorial.completeStep(state, id);
    if (!result) return;
    progressChanged();
    if (result === "step") audio.play("chime");
    if (id === "lake") game.tourLost = false;
    if (id === "permits" && !beatsSeen.has("lake")) { beatsSeen.add("lake"); beatQueue.push("lake"); } // the lake beyond, once the office is closed
  }

  function talkToGuide() {
    const step = tutorial.currentStep(state);
    const run = state;
    if (!step) {
      ui.guide.help(tutorial.tipsFor(state), { onReplay: () => { if (state === run && !game.menu && !state.tutorial) replayTour(); } });
      return;
    }
    const live = () => state === run && !game.menu && !!state.tutorial;
    const onSkip = () => { if (live()) skipTour(); };
    if (step.id === "meet") { if (tutorial.introPending(state)) welcome({ reason: null }); else meetAgain(); }
    else if (step.id === "done") playBeat("farewell", () => { if (live()) finishTour(); });
    else ui.guide.talk(step, tourTip(step), { onSkip, orderClaimed: state.lakeOrder?.done === true });
  }

  // --- Cutscenes: the welcome, the gate and the tour beats ---------------------------------------------------------
  /** Where Wren stops when she walks up to the player: a little way off, on the side she comes from. */
  function wrenSpot() {
    const p = state.player, from = game.guide ?? tutorial.GUIDE_HOME;
    const dx = from.x - p.x, dz = from.z - p.z, d = Math.hypot(dx, dz) || 1;
    const x = p.x + (dx / d) * 2.3, z = p.z + (dz / d) * 2.3;
    return { x, z, facing: Math.atan2(p.x - x, p.z - z) };
  }

  /** The camera settles between the two of them, a bit lower in the world so both stay above the talk box. */
  function talkCamera() {
    const p = state.player, w = game.guideCall ?? game.guide ?? p;
    cutscene.glide({ x: (p.x + w.x) / 2, z: (p.z + w.z) / 2, lift: -2.4 }, 900);
  }

  /** Wren walks over (at a natural pace, a jog when she is far) and stands next to the player. */
  async function wrenComes() {
    const spot = wrenSpot(), far = game.guide ? Math.hypot(game.guide.x - spot.x, game.guide.z - spot.z) > 22 : false;
    game.guideCall = { ...spot, pace: far ? 7 : 3.4 };
    const t0 = performance.now();
    await cutscene.wait(500);
    while (performance.now() - t0 < 25000) { // she always arrives; the cap only guards a stalled frame loop
      const g = game.guide;
      if (g && !g.walking && Math.hypot(g.x - spot.x, g.z - spot.z) < 0.8) break;
      await cutscene.wait(120);
    }
    talkCamera();
    await cutscene.wait(500);
  }

  /** Runs a cutscene script once at a time, and always leaves the game free again. */
  async function runCutscene(script) {
    if (cutsceneBusy) return;
    cutsceneBusy = true;
    const run = state;
    try { await script(() => { if (state !== run || game.menu) throw new Error("cutscene left"); }); }
    catch (err) { if (err.message !== "cutscene left") console.warn("Cutscene failed:", err); }
    finally {
      game.guideCall = null;
      cutscene.end();
      cutsceneBusy = false;
    }
  }

  /**
   * Wren's welcome talk. `cards` plays the opening story first (a New Game); `reason` is why she stops the player instead
   * ("home", "shop", "far"). Until it has happened doors and shops are gated; both answers end the gate.
   */
  function welcome({ reason = null, cards = false }) {
    if (cutsceneBusy || !tutorial.introPending(state)) return;
    runCutscene(async check => {
      await cutscene.start({ bars: cards ? "full" : "thin", black: cards });
      if (cards) {
        await cutscene.story(tutorial.STORY_CARDS);
        check();
        await cutscene.cutTo(() => { cutscene.place(cutscene.playerPoint()); cutscene.bars("thin"); });
      }
      await wrenComes();
      check();
      const lines = [...(reason ? tutorial.gateLines(reason) : []), ...tutorial.introLines()];
      const choice = await cutscene.say({ ...WREN, lines, choices: tutorial.INTRO_CHOICES });
      check();
      tutorial.completeIntro(state);
      progressChanged();
      await cutscene.say({ ...WREN, lines: choice === "tour" ? tutorial.TOUR_LINES : tutorial.LATER_LINES });
      cutscene.hideSay();
      cutscene.glide(cutscene.playerPoint(), 700);
      cutscene.bars("none");
      await cutscene.wait(700);
      cutscene.end();
      game.guideCall = null;
      if (choice === "tour") tourEvent("meet");
      saveTourChoice();
    });
  }

  /** The tour was postponed: Wren asks again when talked to. */
  function meetAgain() {
    runCutscene(async check => {
      await cutscene.start({ bars: "thin" });
      talkCamera();
      const choice = await cutscene.say({ ...WREN, lines: tutorial.MEET_AGAIN_LINES, choices: tutorial.MEET_CHOICES });
      check();
      if (choice === "tour") await cutscene.say({ ...WREN, lines: tutorial.TOUR_LINES });
      cutscene.hideSay();
      cutscene.glide(cutscene.playerPoint(), 600);
      cutscene.bars("none");
      await cutscene.wait(600);
      cutscene.end();
      if (choice === "tour") tourEvent("meet");
    });
  }

  /** A short tour cutscene: cut to the beat's view, Wren's lines, cut back. `after` runs once the player is free again. */
  function playBeat(id, after) {
    const def = tutorial.BEATS[id];
    if (!def || cutsceneBusy) return false;
    runCutscene(async check => {
      await cutscene.start({ bars: "thin" });
      await cutscene.cutTo(() => cutscene.place(def.shot));
      check();
      await cutscene.say({ ...WREN, lines: def.lines(document.body.classList.contains("touch")) });
      cutscene.hideSay();
      await cutscene.cutTo(() => { cutscene.place(cutscene.playerPoint()); cutscene.bars("none"); });
      cutscene.end();
      after?.();
    });
    return true;
  }

  /** The gate: the welcome talk is still owed, so a door or counter opens it instead. True when the interaction was held back. */
  function introGate(it) {
    const reason = tutorial.gateReason(state, it);
    if (!reason) return false;
    welcome({ reason });
    return true;
  }

  /** A game just started (after the slideshow): a New Game, or a save that was closed before the welcome, plays the story. */
  function beginGame() {
    if (tutorial.introPending(state)) welcome({ cards: true });
  }

  /** Per frame while playing: Wren calls out when the player strays before the welcome, and the queued beats play when it is quiet. */
  function observeTour(free) {
    if (cutsceneBusy || !free || game.menu || state.player.area !== "land" || state.riding) return;
    if (tutorial.leashed(state)) { welcome({ reason: "far" }); return; }
    const step = tutorial.currentStep(state);
    if (!step || tutorial.introPending(state)) return;
    const next = beatQueue.shift();
    if (next) { playBeat(next); return; }
    const p = state.player;
    if ((step.id === "hotbar" || step.id === "lake") && !beatsSeen.has("pond") && Math.hypot(p.x - POND.x, p.z - POND.z) < 8) {
      beatsSeen.add("pond");
      playBeat("pond");
    }
  }

  function askSkipTour() {
    if (!state.tutorial && state.huntTour && !game.menu && !game.session && !ui.anyDialogOpen() && !gameMenu.anyDialogOpen()) {
      const run = state;
      ui.guide.confirmHuntSkip({ onSkip: () => { if (state === run) skipHuntTourNow(); } });
      return;
    }
    if (!state.tutorial || game.menu || game.travelling || game.session || ui.anyDialogOpen() || gameMenu.anyDialogOpen()) return;
    const run = state;
    ui.guide.confirmSkip({ orderClaimed: state.lakeOrder?.done === true, onSkip: () => { if (state === run && !game.menu) skipTour(); } });
  }

  function skipTour() {
    if (!tutorial.skipTutorial(state)) return;
    progressChanged();
    ui.toast("Tour skipped. Find Wren on the lake path for tips.");
    saveTourChoice();
  }

  /** Skipping or finishing the tour is saved right away, so Wren never greets the player again after a quit. */
  function saveTourChoice() {
    saveNow().catch(err => console.warn("Could not save the tour state:", err));
  }

  function finishTour() {
    if (tutorial.completeStep(state, "done") !== "done") return;
    progressChanged();
    audio.play("levelup");
    ui.toast("Tour complete! Find Wren on the lake path for tips.");
    saveTourChoice();
  }

  function replayTour() {
    tutorial.replayTutorial(state);
    beatsSeen.delete("pond");
    game.tourLost = false;
    progressChanged();
    audio.play("chime");
  }

  function tourTip(step) {
    const s = game.session && !game.session.practice && game.session.phase !== "done" ? game.session : null;
    return tutorial.stepTip(step, { touch: document.body.classList.contains("touch"), phase: s?.phase, lost: game.tourLost, orderClaimed: state.lakeOrder?.done === true });
  }

  // --- Hugo's hunting tour (after buying a weapon) ---------------------------------------------------------------
  /** Game items in the bag and the cooler (selling one completes the tour's "sell" step). */
  const gameCount = () => state.inventory.filter(i => i.kind === "game").length + state.cooler.filter(i => i.kind === "game").length;
  function soldGame(before) { if (gameCount() < before) huntTourEvent("sell"); }

  function huntTourEvent(id) {
    const weapon = state.huntTour?.weapon;
    const result = huntTour.completeHuntStep(state, id);
    if (!result) return;
    progressChanged();
    if (result === "step") audio.play("chime");
    if (result === "done") {
      audio.play("levelup");
      queueToast(() => ui.guide.huntFinish(weapon));
      saveTourChoice();
    }
  }

  function showHuntIntro(weapon) {
    const run = state, step = huntTour.currentHuntStep(state);
    if (!step || state.huntTour?.weapon !== weapon) return;
    ui.guide.huntIntro(weapon, step, huntTourTip(step), { onSkip: () => { if (state === run) skipHuntTourNow(); } });
  }

  function skipHuntTourNow() {
    if (!huntTour.skipHuntTour(state)) return;
    progressChanged();
    ui.toast("Hunting tour skipped. The Whispering Woods are behind Hugo's lodge.");
    saveTourChoice();
  }

  const huntTourTip = step => huntTour.huntStepTip(step, {
    touch: document.body.classList.contains("touch"),
    wounded: !!game.hunt?.animals.some(a => a.hits > 0 && a.state !== "down"),
  });

  /** The closest living animal (for the beacon and the "spot" step). */
  function nearestAnimal() {
    const p = state.player;
    let best = null, bd = Infinity;
    for (const a of game.hunt?.animals ?? []) {
      if (a.state === "down" || huntLogic.huntBlock(state, a.x, a.z)) continue;
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d < bd) { best = a; bd = d; }
    }
    return best ? { animal: best, dist: bd } : null;
  }

  /** Per frame while the tour runs: spotting an animal, and a quick first animal in the woods. */
  function observeHuntTour() {
    const step = huntTour.currentHuntStep(state);
    if (!step || game.travelling) return;
    const near = nearestAnimal();
    if (step.id === "spot" && near && near.dist < 18) huntTourEvent("spot");
    // The first animal of the tour shouldn't take 45 s: the director spawns one soon after the player is in a ground.
    const hunt = game.hunt;
    if (hunt && hunt.ground && !near && (step.id === "spot" || step.id === "shot" || step.id === "down" || step.id === "long")) hunt.spawnTimer = Math.min(hunt.spawnTimer, 4);
  }

  return { tourEvent, talkToGuide, introGate, beginGame, observeTour, askSkipTour, tourTip, gameCount, soldGame, huntTourEvent, showHuntIntro, huntTourTip, nearestAnimal, observeHuntTour };
}
