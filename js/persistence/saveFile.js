// Saved games as files: export wraps the stored save, import validates one. Rules only, no IndexedDB.
import { SAVE_VERSION, isCurrentSave } from "../game/state.js";
import { NAME_MAX } from "./save.js";

export const SAVE_FORMAT = "driftwood-cove-save";
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

const slug = text => text.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().toLowerCase().replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "");

/** { filename, text } for a stored save; `name` is the player's name for the game ("" for the default). */
export function exportSaveFile({ id, save, name }, now = new Date()) {
  const wrapper = {
    format: SAVE_FORMAT,
    formatVersion: 1,
    saveVersion: save.version,
    name: name || "",
    exportedAt: now.toISOString(),
    save,
  };
  return {
    filename: `driftwood-cove-${slug(name || "").slice(0, 40) || `game-${id}`}-${now.toISOString().slice(0, 10)}.json`,
    text: JSON.stringify(wrapper),
  };
}

/** Save the text as a file through a temporary link (works in browsers, the TWA and Electron). */
export function downloadTextFile(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const fail = error => ({ ok: false, error });

/** Check a picked file's text. Resolves { ok: true, save, name } or { ok: false, error } with a friendly message. */
export function parseSaveFile(text) {
  if (typeof text !== "string" || text.length > IMPORT_MAX_BYTES) return fail("That file is too big to be a save (5 MB at most).");
  let data;
  try { data = JSON.parse(text); } catch { return fail("That file is not a Driftwood Cove save."); }
  const wrapped = data && typeof data === "object" && data.format === SAVE_FORMAT;
  const save = wrapped ? data.save : data;
  if (!save || typeof save !== "object" || Array.isArray(save) || !Number.isFinite(save.version)
    || typeof save.coins !== "number" || !save.gear || typeof save.gear !== "object") {
    return fail("That file is not a Driftwood Cove save.");
  }
  if (save.version > SAVE_VERSION) return fail("That save was made with a newer version of the game. Update the game and try again.");
  if (!isCurrentSave(save)) return fail("That save is from an old version and cannot be loaded.");
  const name = wrapped && typeof data.name === "string" ? data.name.trim().slice(0, NAME_MAX).trim() : "";
  return { ok: true, save, name };
}
