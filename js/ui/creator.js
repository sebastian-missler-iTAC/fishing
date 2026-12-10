// This dialog edits a draft. New Game and the home mirror each decide how to apply it.
import { LOOK_ROWS, sanitizeLook, defaultLook, randomLook, sameLook, fitLook, optionsFor, optionName,
  bottomIsBuiltIn, toModelLook } from "../game/look.js";
import { downloadTextFile } from "../persistence/saveFile.js";
import { CREATOR_ICONS, styleIcon, bodyIcon } from "./creatorIcons.js";

const APPEARANCE = ["hero", "hair", "hairColor", "skin", "face"];
const inactiveLabel = (key, look) => {
  if (key === "bottom" && bottomIsBuiltIn(look)) return "Built-in bottom";
  if (key === "hatColor" && look.hat === "none") return "Pick a hat first";
  return "";
};

/** `handlers.heroPreview(canvas)` makes the 3D preview, or returns null without WebGL. */
export function createCreator(handlers = {}) {
  const byId = id => document.getElementById(id);
  const dialog = byId("creator-dialog");
  const title = byId("creator-title");
  const appearance = byId("creator-appearance-rows");
  const wardrobeRows = byId("creator-wardrobe-rows");
  const cancel = byId("creator-cancel");
  const confirm = byId("creator-confirm");
  const stage = dialog.querySelector(".creator-stage");
  const parts = byId("creator-parts");
  const poses = dialog.querySelector(".creator-poses");
  const noPreview = dialog.querySelector(".creator-no-preview");
  const dice = byId("creator-dice");
  const exportButton = byId("creator-export");
  const spin = byId("creator-spin");
  const status = byId("creator-status");
  const turns = [...dialog.querySelectorAll("[data-turn]")];
  const poseButtons = [...poses.querySelectorAll("[data-pose]")];
  const viewButtons = [...dialog.querySelectorAll("[data-view]")];
  dice.insertAdjacentHTML("afterbegin", CREATOR_ICONS.dice);
  exportButton.insertAdjacentHTML("afterbegin", CREATOR_ICONS.download);
  spin.innerHTML = CREATOR_ICONS.spin;
  for (const t of turns) t.innerHTML = Number(t.dataset.turn) < 0 ? CREATOR_ICONS.left : CREATOR_ICONS.right;
  for (const button of poseButtons) button.insertAdjacentHTML("afterbegin", CREATOR_ICONS[button.dataset.pose]);

  let look = defaultLook("girl");
  let preview = null;
  let busy = false;

  function optionHtml(row, option, inactive) {
    const checked = look[row.key] === option.id;
    const name = optionName(option, look.hero);
    const kind = option.color ? " swatch" : row.key === "hero" ? " sign" : "";
    const inner = option.color ? `<i style="background:${option.color}"></i>`
      : row.key === "hero" ? bodyIcon(option.id) : styleIcon(row.key, option.id, look);
    return `<button type="button" class="creator-opt${kind}" role="radio" data-key="${row.key}" data-id="${option.id}"
      aria-checked="${checked}" aria-label="${name}" title="${name}" tabindex="${checked && !inactive ? 0 : -1}"${inactive ? " disabled" : ""}>${inner}</button>`;
  }

  function rowHtml(row) {
    const inactive = inactiveLabel(row.key, look);
    return `<div class="creator-row${inactive ? " idle" : ""}" role="radiogroup" aria-label="${row.label}" data-row="${row.key}">
      <span class="creator-label">${inactive || row.label}</span>
      <div class="creator-options">${optionsFor(row.list, look.hero).map(o => optionHtml(row, o, inactive)).join("")}</div></div>`;
  }

  function render() {
    appearance.innerHTML = APPEARANCE.map(key => rowHtml(LOOK_ROWS.find(row => row.key === key))).join("");
    wardrobeRows.innerHTML = LOOK_ROWS.filter(row => !APPEARANCE.includes(row.key)).map(rowHtml).join("");
    status.textContent = "";
    preview?.setLook(look);
    refreshHatLabel();
  }

  function refreshHatLabel() {
    parts.querySelector('[data-part="hat"]').textContent = look.hat === "none" ? "No hat" : "Hat";
  }

  // Refresh selection and dyed icons without replacing the buttons or losing focus.
  function sync() {
    for (const el of dialog.querySelectorAll(".creator-row")) {
      const row = LOOK_ROWS.find(r => r.key === el.dataset.row);
      const inactive = inactiveLabel(row.key, look);
      el.classList.toggle("idle", !!inactive);
      el.querySelector(".creator-label").textContent = inactive || row.label;
      for (const btn of el.querySelectorAll(".creator-opt")) {
        const on = look[row.key] === btn.dataset.id;
        btn.setAttribute("aria-checked", String(on));
        btn.disabled = !!inactive;
        btn.tabIndex = on && !inactive ? 0 : -1;
        if (!btn.classList.contains("swatch") && row.key !== "hero") btn.innerHTML = styleIcon(row.key, btn.dataset.id, look);
      }
    }
    status.textContent = "";
    preview?.setLook(look);
    refreshHatLabel();
  }

  function choose(button) {
    const { key, id } = button.dataset;
    if (busy || button.disabled || look[key] === id) return;
    if (key === "hero") {
      handlers.sound?.("creatorTick", 0);
      look = sameLook(look, defaultLook(look.hero)) ? defaultLook(id) : fitLook({ ...look, hero: id }, id);
      render();
      appearance.querySelector(`.creator-opt[data-id="${id}"]`).focus({ preventScroll: true });
    } else {
      const index = [...button.parentElement.children].indexOf(button);
      look = { ...look, [key]: id };
      handlers.sound?.("creatorTick", index);
      sync();
    }
  }

  function setMode(mode) {
    stage.dataset.viewMode = mode;
    parts.hidden = mode !== "sheet";
    poses.hidden = mode === "sheet";
    for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === mode));
    preview?.setMode(mode);
  }

  function setPose(pose) {
    for (const button of poseButtons) button.setAttribute("aria-pressed", String(button.dataset.pose === pose));
    preview?.setPose(pose);
  }

  dialog.addEventListener("click", e => {
    const button = e.target.closest(".creator-opt");
    if (button) choose(button);
  });
  dialog.addEventListener("keydown", e => {
    const button = e.target.closest?.(".creator-opt");
    if (!button || busy || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const group = [...button.parentElement.children];
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = group[(group.indexOf(button) + step + group.length) % group.length];
    choose(next);
    if (next.isConnected) next.focus({ preventScroll: true });
  });
  dice.addEventListener("click", () => {
    if (busy) return;
    handlers.sound?.("creatorDice");
    look = randomLook(Math.random, look.hero);
    render();
  });
  exportButton.addEventListener("click", () => {
    if (busy) return;
    downloadTextFile("driftwood-look.json", JSON.stringify({ version: 1, ...toModelLook(look) }, null, 2) + "\n");
    status.textContent = "Look exported.";
  });
  for (const button of viewButtons) button.addEventListener("click", () => {
    if (stage.dataset.viewMode !== button.dataset.view) {
      handlers.sound?.("creatorTab");
      setMode(button.dataset.view);
    }
  });
  for (const button of poseButtons) button.addEventListener("click", () => setPose(button.dataset.pose));
  for (const button of turns) button.addEventListener("click", () => preview?.turn(Number(button.dataset.turn) * 0.6));
  spin.addEventListener("click", () => {
    const turning = spin.getAttribute("aria-pressed") !== "true";
    spin.setAttribute("aria-pressed", String(turning));
    preview?.setTurning(turning);
  });
  cancel.addEventListener("click", () => { if (!busy) dialog.close("cancel"); });
  dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
  dialog.querySelector("form").addEventListener("submit", e => { if (busy) e.preventDefault(); });

  function mountPreview() {
    const canvas = document.createElement("canvas");
    canvas.id = "creator-canvas";
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D preview. Drag or use arrow keys to turn.");
    canvas.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      preview?.turn(e.key === "ArrowLeft" ? -0.3 : 0.3);
    });
    stage.append(canvas);
    preview = handlers.heroPreview?.(canvas) ?? null;
    noPreview.hidden = !!preview;
    for (const button of [...viewButtons, ...poseButtons, ...turns, spin]) button.disabled = !preview;
    canvas.hidden = !preview;
    spin.setAttribute("aria-pressed", "false");
    setMode("model");
    setPose("idle");
    preview?.setTurning(false);
    preview?.setLook(look);
    preview?.start();
  }

  return {
    isOpen: () => dialog.open,
    setBusy: value => { busy = value; },
    confirm: () => confirm.click(),
    /** Resolves with the chosen look, or null when the player goes back. */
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
          if (dialog.returnValue === "start") handlers.sound?.("creatorConfirm");
          resolve(dialog.returnValue === "start" ? sanitizeLook(look) : null);
        }, { once: true });
        dialog.showModal();
        mountPreview();
        appearance.querySelector('.creator-opt[aria-checked="true"]')?.focus({ preventScroll: true });
      });
    },
  };
}
