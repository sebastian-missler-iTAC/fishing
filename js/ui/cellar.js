// The cellar dialog: two slot grids side by side, Bag and Cellar. Click a catch to move it across; the chips under each grid move
// everything from one water (or ground) at once. Reads state; calls handlers (moveCellar, moveCellarGroup, upgradeCellar) wired in
// main.js. Rules live in js/game/cellar.js. Nothing in here sells anything: stored catches must come up to the bag first.
import { bagCapacity } from "../game/economy.js";
import { cellarCapacity, nextCellarTier, groupOf, groupLabel } from "../game/cellar.js";
import { ICONS } from "./icons.js";

const coin = n => `<span class="value"><span class="coin-icon" aria-hidden="true"></span>${n.toLocaleString("en-US")}</span>`;

/** `cell(item, { attr, hint, disabled })` is the shared bag slot (ui.js); `cell(null)` is an empty one. */
export function createCellarDialog({ dialog, body, getState, handlers, cell }) {
  let selected = null; // uid last moved, to keep the focus near it after a re-render

  function section({ id, label, icon, items, cap, other, otherLabel }) {
    const full = other.items.length >= other.cap;
    const cells = Array.from({ length: Math.max(items.length, cap) }, (_, i) => {
      const item = items[i];
      return item ? cell(item, { attr: `data-cellar-item="${item.uid}" data-from="${id}"`, disabled: full, hint: full ? `The ${otherLabel} is full` : `Move to the ${otherLabel}` })
        : cell(null);
    }).join("");
    const groups = [...new Set(items.map(groupOf))];
    const chips = items.length ? `<div class="cellar-chips" role="group" aria-label="Move several to the ${otherLabel}">
        <button type="button" class="ui-chip cellar-chip" data-cellar-group="" data-from="${id}" ${full ? "disabled" : ""}>${ICONS[id === "bag" ? "cellar" : "bag"]} All</button>
        ${groups.map(g => `<button type="button" class="ui-chip cellar-chip" data-cellar-group="${g}" data-from="${id}" ${full ? "disabled" : ""}>${groupLabel(g)} <b>${items.filter(f => groupOf(f) === g).length}</b></button>`).join("")}</div>` : "";
    return `<section class="cellar-col cellar-${id}" aria-label="${label}">
      <h3 class="section-title"><span class="bag-count">${ICONS[icon]} ${label} · ${items.length} / ${cap}</span></h3>
      <ul class="ui-slot-grid bag-grid cellar-grid" role="list">${cells}</ul>${chips}</section>`;
  }

  function render() {
    const state = getState(), next = nextCellarTier(state);
    const bag = { items: state.inventory, cap: bagCapacity(state) }, cellar = { items: state.cellar.items, cap: cellarCapacity(state) };
    const retain = body.contains(document.activeElement);
    body.innerHTML = `<div class="cellar-cols">
        ${section({ id: "bag", label: "Bag", icon: "bag", ...bag, other: cellar, otherLabel: "cellar" })}
        ${section({ id: "cellar", label: "Cellar", icon: "cellar", ...cellar, other: bag, otherLabel: "bag" })}
      </div>
      <p class="cellar-note">${ICONS.lock} Catches down here keep, count for village projects, and can't be sold from the cellar: bring them up first.</p>`;
    dialog.querySelector(".panel-footer").innerHTML = next
      ? `<span class="meta">${next.slots} slots in the ${next.name}</span><button type="button" class="secondary" data-upgrade aria-label="${next.name} for ${next.price} coins">${ICONS.hammer} ${next.name} ${coin(next.price)}</button>`
      : `<span class="meta">${ICONS.check} The cellar is fully dug out</span>`;
    if (retain) {
      const target = body.querySelector(`[data-cellar-item="${selected}"]:enabled`) ?? body.querySelector("[data-cellar-item]:enabled") ?? dialog.querySelector("[data-close]");
      target.focus({ preventScroll: true });
    }
  }

  body.addEventListener("click", e => {
    const item = e.target.closest("[data-cellar-item]");
    if (item && !item.disabled) {
      selected = Number(item.dataset.cellarItem);
      handlers.moveCellar(selected, item.dataset.from === "bag");
      return;
    }
    const chip = e.target.closest("[data-cellar-group]");
    if (chip && !chip.disabled) { selected = null; handlers.moveCellarGroup(chip.dataset.cellarGroup || null, chip.dataset.from === "bag"); }
  });
  dialog.addEventListener("click", e => {
    if (e.target.closest("[data-upgrade]")) handlers.upgradeCellar();
  });

  return { render };
}
