// IndexedDB checkpoints for a single game. The manual checkpoint keeps the legacy key.
const DB_NAME = "cozy-fishing";
const STORE = "saves";
const SLOTS = { manual: "slot1", auto: "auto" };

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

function slotKey(slot) {
  if (!Object.hasOwn(SLOTS, slot)) throw new RangeError(`Unknown save slot: ${String(slot)}`);
  return SLOTS[slot];
}

export function loadSaves() {
  return tx("readonly", store => {
    const manual = store.get(SLOTS.manual);
    const auto = store.get(SLOTS.auto);
    return () => ({ manual: manual.result ?? null, auto: auto.result ?? null });
  });
}

export function writeSave(data, slot = "manual") {
  return tx("readwrite", store => { store.put(data, slotKey(slot)); });
}

/** Install a new game and clear its predecessor in one committed transaction. */
export function replaceSaves(data, slot = "auto") {
  return tx("readwrite", store => {
    const key = slotKey(slot);
    store.delete(SLOTS.manual);
    store.delete(SLOTS.auto);
    store.put(data, key);
  });
}

export function deleteSave() {
  return tx("readwrite", store => {
    store.delete(SLOTS.manual);
    store.delete(SLOTS.auto);
  });
}
