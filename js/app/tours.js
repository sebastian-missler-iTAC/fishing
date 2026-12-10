// The two guided tours: Wren's new-game tour and Hugo's hunting tour after the first weapon. Step events, the tour dialogs,
// skip/finish/replay and the per-frame hunt-tour observer. Wired up by js/main.js.
import * as tutorial from "../game/tutorial.js";
import * as huntLogic from "../game/hunt.js";
import * as huntTour from "../game/huntTour.js";
import { state } from "../game/runtime.js";

export function createTours({ game, ui, audio, gameMenu, progressChanged, saveNow, queueToast }) {
  // --- Wren's new-game tour ------------------------------------------------------
  /** A tour step's event happened (any time, in any order). The objective card follows on the next frame. */
  function tourEvent(id) {
    const result = tutorial.completeStep(state, id);
    if (!result) return;
    progressChanged();
    if (result === "step") audio.play("chime");
    if (id === "lake") game.tourLost = false;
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
    if (step.id === "meet") ui.guide.intro({ orderClaimed: state.lakeOrder?.done === true, onFinish: () => { if (live()) tourEvent("meet"); }, onSkip });
    else if (step.id === "done") ui.guide.finish({ orderClaimed: state.lakeOrder?.done === true, onFinish: () => { if (live()) finishTour(); } });
    else ui.guide.talk(step, tourTip(step), { onSkip, orderClaimed: state.lakeOrder?.done === true });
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

  return { tourEvent, talkToGuide, askSkipTour, tourTip, gameCount, soldGame, huntTourEvent, showHuntIntro, huntTourTip, nearestAnimal, observeHuntTour };
}
