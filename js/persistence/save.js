// IndexedDB saves: one per game. Game 1 keeps the legacy key.
const DB_NAME = "cozy-fishing";
const STORE = "saves";
export const NAME_MAX = 24;

let dbPromise = null;

function openDb() {
  if (!("indexedDB" in self)) return Promise.reject(new Error("IndexedDB unavailable"));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch(err => { dbPromise = null; throw err; });
  return dbPromise;
}

function tx(mode, run) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    transaction.onabort = () => reject(transaction.error ?? new Error("Save transaction aborted"));
    try {
      const readResult = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(readResult?.());
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  }));
}

// Games once had a second "auto" save under its own key. It is still read, and removed on the next write.
const saveKey = game => {
  if (!Number.isSafeInteger(game) || game < 1) throw new RangeError(`Unknown game: ${game}`);
  return game === 1 ? "slot1" : `game${game}-manual`;
};
const oldAutoKey = game => (game === 1 ? "auto" : `game${game}-auto`);

// A name has its own key, so saving never overwrites it.
const nameKey = game => `game${game}-name`;
const cleanName = name => (typeof name === "string" ? name.trim().slice(0, NAME_MAX).trim() : "");

function parseKey(key) {
  if (key === "slot1" || key === "auto") return { game: 1, kind: "save" };
  const match = /^game(\d+)-(manual|auto|name)$/.exec(key);
  return match && { game: Number(match[1]), kind: match[2] === "name" ? "name" : "save" };
}

/** All saved games as a Map of game number to { save, name } (no name is ""). */
export function loadGames() {
  return tx("readonly", store => {
    const keys = store.getAllKeys();
    const values = store.getAll(); // same key order as getAllKeys
    return () => {
      const games = new Map();
      keys.result.forEach((key, i) => {
        const parsed = parseKey(key), value = values.result[i];
        if (!parsed || !value) return;
        const entry = games.get(parsed.game) ?? { save: null, name: "" };
        if (parsed.kind === "name") entry.name = cleanName(value);
        else if (!entry.save || (Number(value.savedAt) || 0) > (Number(entry.save.savedAt) || 0)) entry.save = value;
        games.set(parsed.game, entry);
      });
      for (const [id, entry] of games) if (!entry.save) games.delete(id); // a name alone is not a saved game
      return games;
    };
  });
}

// Ask the browser once not to evict our storage under pressure (the result is irrelevant; never throws).
let persistAsked = false;
function askPersist() {
  if (persistAsked) return;
  persistAsked = true;
  try { Promise.resolve(globalThis.navigator?.storage?.persist?.()).catch(() => {}); } catch { /* unsupported */ }
}

export function writeSave(data, game) {
  return tx("readwrite", store => {
    store.put(data, saveKey(game));
    store.delete(oldAutoKey(game));
  }).then(result => { askPersist(); return result; });
}

/** Store a new game under the next free number, in one transaction so existing games can't be overwritten. */
export function createGame(data) {
  return tx("readwrite", store => {
    let game;
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      game = 1 + Math.max(0, ...keys.result.map(key => parseKey(key)?.game ?? 0));
      store.put(data, saveKey(game));
    };
    return () => game;
  });
}

/** Store the player's name for a game and resolve with it; an empty name goes back to the default. */
export function renameGame(game, name) {
  const clean = cleanName(name);
  return tx("readwrite", store => {
    if (clean) store.put(clean, nameKey(game));
    else store.delete(nameKey(game));
    return () => clean;
  });
}

export function deleteGame(game) {
  return tx("readwrite", store => {
    store.delete(saveKey(game));
    store.delete(oldAutoKey(game));
    store.delete(nameKey(game));
  });
}

export function deleteAllSaves() {
  return tx("readwrite", store => { store.clear(); });
}
