// The character creator: a live 3D preview on the left; on the right tabs (Body, Hair, Clothes, Hat) with one option row per
// look field (swatches and little icons), a dice button, Back and Start. A body only offers its own cuts and the unisex ones.
// Used for the New Game choice and, at home, for the mirror. It only edits a copy of the look and resolves with it; the game applies it.
import { LOOK_ROWS, SKINS, sanitizeLook, defaultLook, randomLook, sameLook, fitLook, optionsFor, optionName } from "../game/look.js";
import { CREATOR_ICONS, TAB_ICONS, styleIcon, bodyIcon } from "./creatorIcons.js";

const COLOR_ROWS = new Set(["hairColor", "skin", "topColor", "bottomColor", "shoes", "hatColor"]);
const TABS = [{ id: "body", label: "Body" }, { id: "hair", label: "Hair" }, { id: "clothes", label: "Clothes" }, { id: "hat", label: "Hat" }];
/** Rows that make no difference with the current look (dimmed, still clickable): the bottoms under a sundress, the hat colour without a hat. */
const idleReason = (row, look) => (row.key.startsWith("bottom") && look.top === "dress" ? "The sundress has its own skirt" : row.key === "hatColor" && look.hat === "none" ? "Pick a hat first" : "");

/** `handlers.heroPreview(canvas)` makes the 3D preview (or null without WebGL). */
export function createCreator(handlers = {}) {
  const byId = id => document.getElementById(id);
  const dialog = byId("creator-dialog");
  const title = byId("creator-title");
  const rowsEl = byId("creator-rows");
  const tabsEl = byId("creator-tabs");
  const cancel = byId("creator-cancel");
  const confirm = byId("creator-confirm");
  const stage = dialog.querySelector(".creator-stage");
  const dice = byId("creator-dice");
  const turns = [...dialog.querySelectorAll("[data-turn]")];
  dice.innerHTML = CREATOR_ICONS.dice;
  for (const t of turns) t.innerHTML = Number(t.dataset.turn) < 0 ? CREATOR_ICONS.left : CREATOR_ICONS.right;

  let look = defaultLook("girl");
  let preview = null;
  let busy = false;
  let tab = "body";

  function optionHtml(row, option) {
    const checked = look[row.key] === option.id;
    const name = optionName(option, look.hero);
    const common = `type="button" role="radio" class="creator-opt%CLS%" data-key="${row.key}" data-id="${option.id}" aria-checked="${checked}" aria-label="${name}" title="${name}" tabindex="${checked ? 0 : -1}"`;
    if (COLOR_ROWS.has(row.key)) {
      const color = row.key === "skin" ? SKINS.find(s => s.id === option.id).color : option.color;
      return `<button ${common.replace("%CLS%", " swatch")}><i style="background:${color}"></i></button>`;
    }
    if (row.key === "hero") return `<button ${common.replace("%CLS%", " sign")}>${bodyIcon(option.id)}</button>`;
    return `<button ${common.replace("%CLS%", "")}>${styleIcon(row.key, option.id, look) ?? ""}</button>`;
  }

  function render() {
    tabsEl.innerHTML = TABS.map(t => `<button type="button" role="tab" data-tab="${t.id}" aria-selected="${t.id === tab}" tabindex="${t.id === tab ? 0 : -1}">${TAB_ICONS[t.id]}<span class="tab-label">${t.label}</span></button>`).join("");
    rowsEl.innerHTML = LOOK_ROWS.filter(row => row.tab === tab).map(row => {
      const reason = idleReason(row, look);
      return `<div class="creator-row${reason ? " idle" : ""}" role="radiogroup" aria-label="${row.label}" data-row="${row.key}"${reason ? ` title="${reason}"` : ""}><span class="creator-label">${row.label}</span><div class="creator-options">${optionsFor(row.list, look.hero).map(o => optionHtml(row, o)).join("")}</div></div>`;
    }).join("");
  }

  /** Re-read the look into the buttons without rebuilding them (keeps focus), refreshing the icons that wear the colours. */
  function sync() {
    for (const btn of rowsEl.querySelectorAll(".creator-opt")) {
      const on = look[btn.dataset.key] === btn.dataset.id;
      btn.setAttribute("aria-checked", String(on));
      btn.tabIndex = on ? 0 : -1;
      if (!btn.classList.contains("swatch") && btn.dataset.key !== "hero") btn.innerHTML = styleIcon(btn.dataset.key, btn.dataset.id, look) ?? "";
    }
    for (const el of rowsEl.querySelectorAll(".creator-row")) {
      const row = LOOK_ROWS.find(r => r.key === el.dataset.row);
      const reason = row ? idleReason(row, look) : "";
      el.classList.toggle("idle", !!reason);
      if (reason) el.title = reason; else el.removeAttribute("title");
    }
    preview?.setLook(look);
  }

  /** Place of an option within its row (the tick rises through the row). */
  const optionIndex = (key, id) => [...rowsEl.querySelectorAll(`.creator-opt[data-key="${key}"]`)].findIndex(b => b.dataset.id === id);

  function choose(key, id) {
    if (key === "hero") {
      handlers.sound?.("creatorTick", 0);
      // Changing the body keeps the colours and every choice that fits (the rest becomes its closest cut), unless the look is still the other body's untouched default.
      look = sameLook(look, defaultLook(look.hero)) ? defaultLook(id) : fitLook({ ...look, hero: id }, id);
      render();
      preview?.setLook(look);
      return;
    }
    look = { ...look, [key]: id };
    handlers.sound?.("creatorTick", optionIndex(key, id));
    sync();
  }

  const focusChecked = () => rowsEl.querySelector('.creator-opt[aria-checked="true"]')?.focus({ preventScroll: true });

  tabsEl.addEventListener("click", e => {
    const btn = e.target.closest("[data-tab]");
    if (!btn || busy || btn.dataset.tab === tab) return;
    tab = btn.dataset.tab;
    handlers.sound?.("creatorTab");
    render();
    tabsEl.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  });
  tabsEl.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key) || !e.target.closest("[data-tab]")) return;
    e.preventDefault();
    const i = TABS.findIndex(t => t.id === tab);
    tab = TABS[(i + (e.key === "ArrowLeft" ? -1 : 1) + TABS.length) % TABS.length].id;
    handlers.sound?.("creatorTab");
    render();
    tabsEl.querySelector('[aria-selected="true"]')?.focus();
  });
  rowsEl.addEventListener("click", e => {
    const btn = e.target.closest(".creator-opt");
    if (btn && !busy) choose(btn.dataset.key, btn.dataset.id);
  });
  rowsEl.addEventListener("keydown", e => {
    const btn = e.target.closest?.(".creator-opt");
    if (!btn || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const group = [...btn.closest(".creator-options").children];
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = group[(group.indexOf(btn) + step + group.length) % group.length];
    const { key, id } = next.dataset;
    choose(key, id);
    rowsEl.querySelector(`.creator-opt[data-key="${key}"][data-id="${id}"]`)?.focus();
  });
  dice.addEventListener("click", () => { handlers.sound?.("creatorDice"); look = randomLook(Math.random, look.hero); render(); preview?.setLook(look); });
  for (const t of turns) t.addEventListener("click", () => preview?.turn(Number(t.dataset.turn) * 0.7));
  cancel.addEventListener("click", () => dialog.close("cancel"));
  dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });

  function mountPreview() {
    stage.querySelector("canvas")?.remove();
    const canvas = document.createElement("canvas");
    canvas.id = "creator-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Preview of your character. Drag to turn.");
    stage.prepend(canvas); // a fresh canvas every time: a canvas whose WebGL context was released cannot get another
    preview = handlers.heroPreview?.(canvas) ?? null;
    preview?.setLook(look);
    preview?.start();
  }

  return {
    isOpen: () => dialog.open,
    setBusy: value => { busy = value; },
    /** Confirm with the keyboard (the E key). */
    confirm: () => confirm.click(),
    /** Opens the creator on `startLook`. Resolves with the chosen look, or null when the player goes back. */
    open({ look: startLook, mode = "new" } = {}) {
      if (dialog.open) return Promise.resolve(null);
      const start = sanitizeLook(startLook);
      look = fitLook(start, start.hero); // a look from an older save may wear a cut the other body offers; it keeps its colours
      tab = "body";
      const wardrobe = mode === "mirror";
      title.textContent = wardrobe ? "At the mirror" : "Who goes fishing?";
      cancel.textContent = wardrobe ? "Cancel" : "Back";
      confirm.textContent = wardrobe ? "Looks good" : "Start";
      dialog.returnValue = "";
      render();
      return new Promise(resolve => {
        dialog.addEventListener("close", () => {
          preview?.dispose();
          preview = null;
          stage.querySelector("canvas")?.remove();
          if (dialog.returnValue === "start") handlers.sound?.("creatorConfirm");
          resolve(dialog.returnValue === "start" ? sanitizeLook(look) : null);
        }, { once: true });
        dialog.showModal();
        mountPreview();
        focusChecked();
      });
    },
  };
}
