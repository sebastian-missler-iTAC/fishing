// Leads: every rumour-like hint the player received from a villager, a keeper or a letter, for the Rumours tab.
// Pure data and rules (no DOM). state.leads = [{ n, speciesId | secretId, keys?, src, kind, day }], state.leadsSeen = highest n seen.
// Clues themselves stay in state.clues; a lead only remembers who told you and when. Clues without a lead (older saves, Nell's
// board) are derived on the fly, see allLeads().
import { FACT_KEYS, conditionsFor, foundSpecies, speciesById } from "./clues.js";
import { LETTER_BY_ID, SECRETS } from "./letters.js";

export const LEAD_MAX = 150;
export const LEGACY_SOURCE = "Heard around the village";
const SECRET_BY_ID = new Map(SECRETS.map(s => [s.id, s]));
const KINDS = ["person", "letter"];

const maxN = state => state.leads.reduce((m, l) => Math.max(m, l.n), 0);
const push = (state, lead) => {
  state.leads.push({ n: maxN(state) + 1, day: state.day, ...lead });
  if (state.leads.length > LEAD_MAX) state.leads.splice(0, state.leads.length - LEAD_MAX);
};

/** Remember who told the player about the freshly learned fact keys of a species. source = { kind, name }. */
export function recordLead(state, speciesId, keys, source) {
  if (!source || !keys?.length || !speciesById(speciesId)) return;
  push(state, { speciesId, keys: FACT_KEYS.filter(k => keys.includes(k)), src: String(source.name).slice(0, 60), kind: source.kind });
}

/** A letter that points at a hidden place (its treasure hint). Once per letter. */
export function recordPlaceLead(state, letter) {
  const id = letter?.treasure?.secretId;
  if (!id || !SECRET_BY_ID.has(id) || state.leads.some(l => l.letterId === letter.id)) return;
  push(state, { secretId: id, letterId: letter.id, src: letter.title, kind: "letter" });
}

/** Mark everything as seen (the tab was opened). */
export function markLeadsSeen(state) { state.leadsSeen = Math.max(state.leadsSeen ?? 0, maxN(state)); }
export const unseenLeads = state => state.leads.filter(l => l.n > (state.leadsSeen ?? 0)).length;

/**
 * All leads for display: stored ones plus legacy ones derived from clues/letters of older saves (n = 0, never "new").
 * skipSpecies: species Nell's own rows already cover (their clues are not attributed to the village).
 * Each lead gets `found` (creature found / secret claimed) and `title`.
 */
export function allLeads(state, skipSpecies = new Set()) {
  const out = state.leads.map(l => ({ ...l }));
  const covered = {};
  for (const l of state.leads) if (l.speciesId) for (const k of l.keys) (covered[l.speciesId] ??= new Set()).add(k);
  const left = Object.fromEntries(Object.entries(state.clues ?? {}).map(([id, keys]) => [id, keys.filter(k => !covered[id]?.has(k))]));
  for (const id of state.letters ?? []) {
    const letter = LETTER_BY_ID.get(id);
    for (const c of letter?.clues ?? []) {
      const keys = (left[c.speciesId] ?? []).filter(k => c.facts.includes(k));
      if (!keys.length) continue;
      left[c.speciesId] = left[c.speciesId].filter(k => !keys.includes(k));
      out.push({ n: 0, day: null, speciesId: c.speciesId, keys, src: letter.title, kind: "letter" });
    }
    const secretId = letter?.treasure?.secretId;
    if (secretId && !out.some(l => l.letterId === id)) out.push({ n: 0, day: null, secretId, letterId: id, src: letter.title, kind: "letter" });
  }
  for (const [speciesId, keys] of Object.entries(left)) {
    if (keys.length && !skipSpecies.has(speciesId)) out.push({ n: 0, day: null, speciesId, keys, src: LEGACY_SOURCE, kind: "person" });
  }
  for (const l of out) {
    if (l.secretId) {
      l.found = state.secretsFound?.includes(l.secretId) ?? false;
      l.hint = LETTER_BY_ID.get(l.letterId)?.treasure?.hint ?? "";
    } else l.found = foundSpecies(state, speciesById(l.speciesId));
  }
  return out.sort((a, b) => b.n - a.n);
}

/** Defensive loader. */
export function sanitizeLeads(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(), out = [];
  for (const l of raw) {
    if (!l || typeof l !== "object" || !Number.isInteger(l.n) || l.n < 1 || seen.has(l.n)) continue;
    const day = Number.isInteger(l.day) && l.day >= 0 ? l.day : 0;
    const src = typeof l.src === "string" && l.src.trim() ? l.src.trim().slice(0, 60) : LEGACY_SOURCE;
    const kind = KINDS.includes(l.kind) ? l.kind : "person";
    if (typeof l.secretId === "string") {
      if (!SECRET_BY_ID.has(l.secretId) || LETTER_BY_ID.get(l.letterId)?.treasure?.secretId !== l.secretId) continue;
      seen.add(l.n); out.push({ n: l.n, day, secretId: l.secretId, letterId: l.letterId, src, kind });
    } else if (typeof l.speciesId === "string" && speciesById(l.speciesId) && Array.isArray(l.keys)) {
      const allowed = conditionsFor(l.speciesId).map(c => c.key);
      const keys = FACT_KEYS.filter(k => allowed.includes(k) && l.keys.includes(k));
      if (!keys.length) continue;
      seen.add(l.n); out.push({ n: l.n, day, speciesId: l.speciesId, keys, src, kind });
    }
  }
  return out.sort((a, b) => a.n - b.n).slice(-LEAD_MAX);
}
export const sanitizeLeadsSeen = (raw, leads) => (Number.isInteger(raw) && raw >= 0 ? Math.min(raw, leads.reduce((m, l) => Math.max(m, l.n), 0)) : 0);
