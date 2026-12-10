// Clues, letters and secrets (Phase 8) glue: queued toasts that wait for a closing dialog, learning clues, reading letters,
// the bottle reveal after a catch, hidden places (openSecret) and the kiosk keeper's gossip. Wired up by js/main.js.
import * as secretsLogic from "../game/letters.js";
import * as clues from "../game/clues.js";
import * as leads from "../game/leads.js";
import * as fishing from "../game/fishing.js";
import { talkTurn, hintDue } from "../game/talk.js";
import { SHOP_BY_ID } from "../game/content.js";
import { state, rng } from "../game/runtime.js";

export function createDiscoveries({ game, ui, audio, input, renderer, afterChange, progressChanged, weatherNow }) {
  // Toasts that arrive while a dialog is open wait until it closes (the dialog would cover them).
  const queuedToasts = [];
  const clearQueuedToasts = () => { queuedToasts.length = 0; };
  function queueToast(show) {
    if (ui.anyDialogOpen()) queuedToasts.push(show);
    else show();
  }
  function flushQueuedToasts() {
    if (ui.anyDialogOpen()) return;
    queuedToasts.splice(0).forEach((show, i) => setTimeout(show, 250 + i * 700));
  }

  /** Learn facts about a species; shows the "clue learned" toast with its silhouette when something was new. */
  function learnClue(fish, facts, { queue = false, source = null } = {}) {
    const fresh = clues.learnClues(state, fish.id, facts);
    if (!fresh.length) return fresh;
    leads.recordLead(state, fish.id, fresh, source); // who told you (Rumours tab); Nell's own rows need no lead
    progressChanged();
    const show = () => { ui.toastClue(fish, `About ${clues.kindWord(fish)}`, clues.describeFacts(fish.id, fresh)); audio.play("chime"); };
    if (queue) queueToast(show); else show();
    return fresh;
  }

  function learnFromLetter(letter) {
    const source = { kind: "letter", name: letter.title };
    for (const clue of letter.clues ?? []) learnClue(clues.speciesById(clue.speciesId), clue.facts, { queue: true, source });
    if (letter.treasure) { leads.recordPlaceLead(state, letter); progressChanged(); }
  }

  /** Read a letter: its clues are learned and their toasts wait until the paper is put away. */
  function readLetter(letter, { fresh = false } = {}) {
    input.releaseAll();
    game.moveTarget = null;
    ui.openLetter(letter, () => {
      if (fresh && state.letters.length === 1) ui.toast("Letters are kept in the Letters tab of the collection board at home.");
    });
    learnFromLetter(letter); // after the paper is open, so the clue toasts wait for it to close
  }

  /** After a landed catch: maybe a message in a bottle (or an ancient tube in the cold deep) came up with it. */
  function rollLetterCatch(s) {
    if (s.mode !== "rod" || s.practice || !s.cast) return;
    const letter = secretsLogic.rollLetter(rng, s.location, state, fishing.getStats(state, s.bucket));
    if (!letter) return;
    state.letters.push(letter.id);
    progressChanged();
    game.pendingLetter = { letter, kind: letter.kind, location: s.location, x: s.cast.x, y: s.cast.y, z: s.cast.z };
  }

  const REVEAL_S = 2.4;
  function startReveal(pending) {
    game.reveal = { ...pending, t: 0, dur: REVEAL_S };
    audio.play("discover");
  }
  function endReveal() {
    const { letter } = game.reveal;
    game.reveal = null;
    readLetter(letter, { fresh: true });
  }

  /** E on a hiding place. Dig spots wait for their treasure letter; everything else opens with a short animation. */
  function openSecret(it) {
    if (it.status === "blocked") { ui.toast(secretsLogic.DIG_HINT); audio.play("denied"); return; }
    const result = secretsLogic.claimSecret(state, it.id);
    if (!result) return;
    const run = state;
    game.secretBusy = true;
    game.moveTarget = null;
    game.charge = null;
    audio.play(result.secret.type === "dig" ? "plop" : "unlock");
    progressChanged();
    renderer.secrets.play(result.secret.id, () => {
      if (state !== run || game.menu) return;
      game.secretBusy = false;
      ui.openReward(result, () => {
        if (state === run && !game.menu && result.letter && result.newLetter) readLetter(result.letter, { fresh: true });
      });
      if (result.coins) audio.play("coin");
      renderer.setKeepsakes(secretsLogic.keepsakes(state));
      audio.play("record");
      afterChange();
    });
  }

  /** Whether the keeper has a new hint today (the dot on the shop's Clue badge). */
  const keeperHintDue = shopId => hintDue(state, shopId, { clues: clues.KEEPER_CLUES[shopId] });

  /** The keeper's chat, only when the player taps the badge in the shop: small talk, plus the next clue when one is due (one every day or two, talk.js). */
  function keeperLine(shopId) {
    const turn = talkTurn(state, shopId, weatherNow(), { clues: clues.KEEPER_CLUES[shopId] });
    if (!turn.line) return null;
    if (!turn.clue) return { text: turn.line, clue: null };
    const fish = clues.speciesById(turn.clue.speciesId);
    const fresh = learnClue(fish, turn.clue.facts, { queue: true, source: { kind: "person", name: SHOP_BY_ID[shopId]?.keeper ? `${SHOP_BY_ID[shopId].keeper} at ${SHOP_BY_ID[shopId].name}` : "Shopkeeper" } });
    return { text: turn.line, clue: clues.describeFacts(fish.id, fresh.length ? fresh : turn.clue.facts) };
  }


  function showNote(note) {
    ui.toast("Someone left a folded note pinned to a branch nearby.");
    setTimeout(() => { if (!game.menu && !ui.anyDialogOpen()) readLetter(note, { fresh: true }); }, 900);
  }

  return { queueToast, flushQueuedToasts, clearQueuedToasts, learnClue, readLetter, rollLetterCatch, startReveal, endReveal, openSecret, keeperLine, keeperHintDue, showNote };
}
