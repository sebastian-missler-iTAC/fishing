// IndexedDB saves. Each game has its own manual and auto checkpoint; game 1 keeps the legacy keys.
const DB_NAME = "cozy-fishing";
const STORE = "saves";
const SLOTS = ["manual", "auto"];
const LEGACY_KEYS = { manual: "slot1", auto: "auto" };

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

function slotKey(game, slot) {
  if (!Number.isSafeInteger(game) || game < 1 || !SLOTS.includes(slot)) throw new RangeError(`Unknown save: ${game}/${slot}`);
  return game === 1 ? LEGACY_KEYS[slot] : `game${game}-${slot}`;
}

function parseKey(key) {
  const legacy = SLOTS.find(slot => LEGACY_KEYS[slot] === key);
  if (legacy) return { game: 1, slot: legacy };
  const match = /^game(\d+)-(manual|auto)$/.exec(key);
  return match && { game: Number(match[1]), slot: match[2] };
}

/** All saved games as a Map of game number to { manual, auto } (a missing checkpoint is null). */
export function loadGames() {
  return tx("readonly", store => {
    const keys = store.getAllKeys();
    const values = store.getAll(); // same key order as getAllKeys
    return () => {
      const games = new Map();
      keys.result.forEach((key, i) => {
        const parsed = parseKey(key);
        if (!parsed || !values.result[i]) return;
        if (!games.has(parsed.game)) games.set(parsed.game, { manual: null, auto: null });
        games.get(parsed.game)[parsed.slot] = values.result[i];
      });
      return games;
    };
  });
}

export function writeSave(data, game, slot = "manual") {
  return tx("readwrite", store => { store.put(data, slotKey(game, slot)); });
}

/** Store a new game under the next free number, in one transaction so existing games can't be overwritten. */
export function createGame(data, slot = "auto") {
  return tx("readwrite", store => {
    let game;
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      game = 1 + Math.max(0, ...keys.result.map(key => parseKey(key)?.game ?? 0));
      store.put(data, slotKey(game, slot));
    };
    return () => game;
  });
}

export function deleteGame(game) {
  return tx("readwrite", store => {
    for (const slot of SLOTS) store.delete(slotKey(game, slot));
  });
}

export function deleteAllSaves() {
  return tx("readwrite", store => { store.clear(); });
}
