// The ?debug test hook: window.cozy exposes the live state and game objects, content and rules, and a few helpers for
// tests (setTime, teleport, setWeather, forceLetter, openMine, renderInfo ...). Installed by js/main.js only with ?debug.
import * as content from "../game/content.js";
import * as fishing from "../game/fishing.js";
import * as casting from "../game/casting.js";
import * as economy from "../game/economy.js";
import * as skills from "../game/skills.js";
import * as orders from "../game/orders.js";
import * as weather from "../game/weather.js";
import * as tutorial from "../game/tutorial.js";
import * as secretsLogic from "../game/letters.js";
import * as clues from "../game/clues.js";
import * as projectsLogic from "../game/projects.js";
import * as terrain from "../game/terrain.js";
import { isWalkable } from "../game/world.js";
import { MINE_DOOR } from "../game/mine.js";
import * as wardrobe from "../game/wardrobe.js";
import { state, rng } from "../game/runtime.js";

export function installDebug({ probe, governor, game, ui, flyovers, audio, renderer, life, saveNow, getGameId, syncProjects, startReveal, showNote, openMirror, wardrobeCheck }) {
  // Test/debug hook, only with ?debug in the URL.
  window.cozy = {
    get state() { return state; }, get game() { return game; }, get rng() { return rng; },
    ui, content, fishing, casting, economy, skills, orders, weather, tutorial, saveNow, get gameId() { return getGameId(); },
    setAutosaveElapsed(ms) { game.autosaveMs = Math.max(0, Number(ms) || 0); },
    /** Per-section JS ms of the frame loop (avg and p95 of the last 240 frames), draw stats and the auto-detail level. */
    perfReport() {
      const r = { ...probe.report(), detail: governor.level, auto: governor.enabled, render: renderer.renderer.info.render, memory: renderer.renderer.info.memory, programs: renderer.renderer.info.programs?.length, dom: document.getElementsByTagName("*").length, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
      console.table(r.ms); return r;
    },
    governor,
    /** Override the weather for tests (null = back to the forecast). */
    setWeather(id) { game.forcedWeather = id; }, setSceneryDetail: renderer.setSceneryDetail, audio, camera: renderer.camera, scene: renderer.scene, env: renderer.env, pickGround: renderer.pickGround,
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
    /** Starts an ambient fly-over by id right now (js/game/flyovers.js lists them); the layer only draws while the game is unpaused. */
    /** Outfit pieces: `wardrobe` is the rules module; openMirror() opens the creator as at the home mirror; wardrobeCheck() grants what is earned and toasts. */
    wardrobe, openMirror, wardrobeCheck,
    flyover: (id, at) => flyovers.trigger(id, at), flyovers,
    renderInfo: () => ({ ...renderer.renderer.info.render, geometries: renderer.renderer.info.memory.geometries }),
    setTime(ms) { state.timeMs = ms; },
    teleport(x, z, area = "land") { Object.assign(state.player, { x, z, area }); },
    /** Test hook: you own the boat (and the Sea Shore permit it needs). It lies at the dock berth; board it with E at the dock end. */
    giveBoat() { for (const p of content.PERMITS) if (!state.permits.includes(p.id)) state.permits.push(p.id); /* the sea permit needs the earlier ones to survive a reload */ state.boatOwned = true; renderer.setOwned(state); return true; },
    /** Test hook: put the boat (and the player aboard when `board`) at a spot in the real sea. */
    putBoat(x, z, heading = 0, board = true) {
      window.cozy.giveBoat();
      state.boat = { x, z, heading };
      if (board) { Object.assign(state.player, { x, z, area: "land", facing: heading }); state.riding = "boat"; game.ride = { speed: 0, side: 0, steer: 0, vx: 0, vz: 0, yaw: 0 }; }
      return state.boat;
    },
    /** Test hook: marks the Old Mine restored (the restoration project is another module's) and returns the spot outside the door. */
    openMine() { state.projects = { ...(state.projects ?? {}), oldMine: { paid: 6000, handed: ["highland", "highland", "big"], stage: 3, done: true } }; syncProjects(); return { x: MINE_DOOR.x, z: MINE_DOOR.z + 1.5 }; },
    /** Test hook: marks one restoration project finished (like openMine) and redraws it. `cozy.finishProject("lighthouse")`, then `cozy.teleport(37, 88)` to walk out. */
    finishProject(id) {
      const p = content.PROJECT_BY_ID[id];
      if (!p) return null;
      state.projects = { ...(state.projects ?? {}), [id]: { paid: p.coins, handed: p.reqs.flatMap(r => Array(r.count).fill(r.id)), stage: p.stages.length + 1, done: true } };
      syncProjects();
      return id;
    },
    terrain: { heightAt: terrain.heightAt, waterAt: terrain.waterAt, regionAt: terrain.regionAt, surfaceAt: terrain.surfaceAt, slopeAt: terrain.slopeAt, standHeight: terrain.standHeight },
    walkable(x, z, area = "land") { return isWalkable(x, z, area); },
  };
}
