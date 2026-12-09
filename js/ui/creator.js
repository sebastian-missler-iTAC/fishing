// The character creator: a live 3D preview on the left, one option row per look field on the right (swatches and little
// icons), a dice button, Back and Start. Used for the New Game choice and, at home, for the mirror. It only edits a copy of
// the look and resolves with it; the game applies it.
import { LOOK_ROWS, SKINS, sanitizeLook, defaultLook, randomLook, sameLook } from "../game/look.js";
import { CREATOR_ICONS, styleIcon, bodyIcon } from "./creatorIcons.js";

const COLOR_ROWS = new Set(["hairColor", "skin", "topColor", "bottomColor", "shoes"]);

/** `handlers.heroPreview(canvas)` makes the 3D preview (or null without WebGL). */
export function createCreator(handlers = {}) {
  const byId = id => document.getElementById(id);
  const dialog = byId("creator-dialog");
  const title = byId("creator-title");
  const rowsEl = byId("creator-rows");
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

  function optionHtml(row, option) {
    const checked = look[row.key] === option.id;
    const common = `type="button" role="radio" class="creator-opt%CLS%" data-key="${row.key}" data-id="${option.id}" aria-checked="${checked}" aria-label="${option.name}" title="${option.name}" tabindex="${checked ? 0 : -1}"`;
    if (COLOR_ROWS.has(row.key)) {
      const color = row.key === "skin" ? SKINS.find(s => s.id === option.id).color : option.color;
      return `<button ${common.replace("%CLS%", " swatch")}><i style="background:${color}"></i></button>`;
    }
    if (row.key === "hero") return `<button ${common.replace("%CLS%", " wide")}>${bodyIcon(option.id, look)}<span>${option.name}</span></button>`;
    return `<button ${common.replace("%CLS%", "")}>${styleIcon(row.key, option.id, look) ?? ""}</button>`;
  }

  function render() {
    rowsEl.innerHTML = LOOK_ROWS.map(row => `<div class="creator-row" role="radiogroup" aria-label="${row.label}"><span class="creator-label">${row.label}</span><div class="creator-options">${row.list.map(o => optionHtml(row, o)).join("")}</div></div>`).join("");
  }

  /** Re-read the look into the buttons without rebuilding them (keeps focus), refreshing the icons that wear the colours. */
  function sync() {
    for (const btn of rowsEl.querySelectorAll(".creator-opt")) {
      const on = look[btn.dataset.key] === btn.dataset.id;
      btn.setAttribute("aria-checked", String(on));
      btn.tabIndex = on ? 0 : -1;
      if (btn.dataset.key === "hero") btn.innerHTML = `${bodyIcon(btn.dataset.id, look)}<span>${btn.getAttribute("aria-label")}</span>`;
      else if (!btn.classList.contains("swatch")) btn.innerHTML = styleIcon(btn.dataset.key, btn.dataset.id, look) ?? "";
    }
    preview?.setLook(look);
  }

  function choose(key, id) {
    // Changing the body keeps the clothes and colours already chosen, unless the look is still the other body's untouched default.
    look = key === "hero" && sameLook(look, defaultLook(look.hero)) ? defaultLook(id) : { ...look, [key]: id };
    sync();
  }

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
    choose(next.dataset.key, next.dataset.id);
    next.focus();
  });
  dice.addEventListener("click", () => { look = randomLook(Math.random); sync(); });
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
      look = sanitizeLook(startLook);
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
          resolve(dialog.returnValue === "start" ? sanitizeLook(look) : null);
        }, { once: true });
        dialog.showModal();
        mountPreview();
        rowsEl.querySelector('.creator-opt[aria-checked="true"]')?.focus({ preventScroll: true });
      });
    },
  };
}
