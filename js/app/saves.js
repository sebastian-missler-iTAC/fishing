// Saved games and the main / pause menu flow: the save engine (manual, autosave and on-leave writes), the list of saved games,
// starting, loading, importing, exporting, renaming and deleting games, pausing and returning to the title. Wired up by js/main.js.
import { createState, serialize, deserialize, isCurrentSave } from "../game/state.js";
import { createRng } from "../game/rng.js";
import { defaultLook } from "../game/look.js";
import { setRun, state, rng } from "../game/runtime.js";
import { regionName } from "../game/world.js";
import { milestoneEffects } from "../game/collection.js";
import * as tutorial from "../game/tutorial.js";
import * as skills from "../game/skills.js";
import * as secretsLogic from "../game/letters.js";
import { exportSaveFile, downloadTextFile, parseSaveFile, IMPORT_MAX_BYTES } from "../persistence/saveFile.js";
import { loadGames, writeSave, createGame, renameGame, deleteGame, NAME_MAX } from "../persistence/save.js";

export function createSaves({ game, ui, audio, input, renderer, gameMenu, intro, syncProjects, titleScene, clearQueuedToasts, onStarted }) {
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
    renderer.setCellar(state.cellar.tier);
    renderer.setHuntExhibit(state.huntLog);
    renderer.setOwned(state);
    syncProjects();
    renderer.setMilestones(milestoneEffects(state));
    renderer.setKeepsakes(secretsLogic.keepsakes(state));
    input.releaseAll();
  }

  function startGame(data) {
    setGameState(data);
    gameMenu.closeLoad();
    gameMenu.hideTitle();
    audio.play("open");
    game.starting = true; // the live title scene stops drawing; the slideshow covers the handover
    intro.play().then(() => { game.menu = false; game.starting = false; onStarted?.(); }); // the start-of-game slideshow; the game waits behind it (skippable)
  }

  async function newGame() {
    if (!game.menu || game.menuBusy) return;
    const look = await gameMenu.openCreator({ look: defaultLook("girl"), mode: "new" }); // the character creator; null = back to the title
    if (!look || !game.menu || game.menuBusy) return;
    game.menuBusy = true;
    gameMenu.setBusy(true);
    try {
      await saveWrites;
      // Written right away under its own number, so Load Game finds it before the first autosave.
      const fresh = createState();
      fresh.look = look;
      fresh.hero = look.hero;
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
      titleScene.prepare();
      gameMenu.showTitle({ hasSaves: games.size > 0 });
    } finally {
      game.menuBusy = false;
    }
  }

  /** Boot: read every stored game. Returns an error text when the saves could not be read. */
  async function loadSavedGames() {
    try {
      games = await loadGames();
      return null;
    } catch (err) {
      console.warn("Could not read saves:", err);
      return "Could not read your saves.";
    }
  }
  const hasSaves = () => games.size > 0;
  /** Debug boot: the most recently saved game (it becomes the game being played). */
  function latestGame() {
    const latest = savedGames().find(g => !g.old);
    if (latest) gameId = latest.id;
    return latest;
  }
  const getGameId = () => gameId;
  /** Active play since the last save (the on-leave save waits for 30 s of it). */
  const addPlayMs = ms => { unsavedMs += ms; };

  return { AUTOSAVE_MS, progressChanged, saveNow, saveOnLeave, addPlayMs, setGameState, newGame, showLoad, loadGame, exportGameFile, importGameFile, editGameName, removeGame,
    pauseGame, saveManually, quitGame, returnToTitle, loadSavedGames, hasSaves, latestGame, getGameId };
}
