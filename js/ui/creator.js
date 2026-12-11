// This dialog edits a draft. New Game and the home mirror each decide how to apply it.
import { LOOK_ROWS, defaultLook, randomLook, sameLook, fitLook, optionsFor, optionName, optionKey,
  bottomIsBuiltIn } from "../game/look.js";
import { emptyWardrobe, isUnlocked, isNew, markSeen, unlockReason, unlockNote, enforceLook } from "../game/wardrobe.js";
import { CREATOR_ICONS, styleIcon, bodyIcon } from "./creatorIcons.js";

// The editor's sections. Extras (layer, neck, wrist, back) only shows up once the player owns a piece of it.
const TABS = [
  { id: "body", label: "Body", rows: ["hero", "hair", "hairColor", "skin", "face"] },
  { id: "clothes", label: "Clothes", rows: ["top", "topColor", "bottom", "bottomColor", "shoes", "shoeColor"] },
  { id: "hat", label: "Hat", rows: ["hat", "hatColor"] },
  { id: "extras", label: "Extras", rows: ["layer", "neck", "wrist", "back"] },
];
const ROW = Object.fromEntries(LOOK_ROWS.map(row => [row.key, row]));
// A colour row is idle while the worn piece has a fixed colour (the golden ones).
const DYES = { hatColor: "hat", shoeColor: "shoes" };
const inactiveLabel = (key, look) => {
  if (key === "bottom" && bottomIsBuiltIn(look)) return "Built-in bottom";
  if (key === "hatColor" && look.hat === "none") return "Pick a hat first";
  if (DYES[key] && ROW[DYES[key]].list.find(o => o.id === look[DYES[key]])?.fixed) return "Fixed colour";
  return "";
};

/** `handlers.heroPreview(canvas)` makes the 3D preview, or returns null without WebGL. */
export function createCreator(handlers = {}) {
  const byId = id => document.getElementById(id);
  const dialog = byId("creator-dialog");
  const title = byId("creator-title");
  const rowsEl = byId("creator-rows");
  const tabsEl = byId("creator-tabs");
  const cancel = byId("creator-cancel");
  const confirm = byId("creator-confirm");
  const stage = dialog.querySelector(".creator-stage");
  const parts = byId("creator-parts");
  const poses = dialog.querySelector(".creator-poses");
  const noPreview = dialog.querySelector(".creator-no-preview");
  const dice = byId("creator-dice");
  const spin = byId("creator-spin");
  const status = byId("creator-status");
  const turns = [...dialog.querySelectorAll("[data-turn]")];
  const poseButtons = [...poses.querySelectorAll("[data-pose]")];
  const viewButtons = [...dialog.querySelectorAll("[data-view]")];
  dice.insertAdjacentHTML("afterbegin", CREATOR_ICONS.dice);
  spin.innerHTML = CREATOR_ICONS.spin;
  for (const t of turns) t.innerHTML = Number(t.dataset.turn) < 0 ? CREATOR_ICONS.left : CREATOR_ICONS.right;
  for (const button of poseButtons) button.insertAdjacentHTML("afterbegin", CREATOR_ICONS[button.dataset.pose]);

  let look = defaultLook("girl");
  let preview = null;
  let busy = false;
  let owner = { wardrobe: emptyWardrobe() }; // the state whose wardrobe decides what is unlocked (none yet at New Game)
  let tab = "body";

  const unlocked = (rowKey, id) => isUnlocked(owner, optionKey(rowKey, id));
  const rowOptions = row => optionsFor(row.list, look.hero);
  /** An extras row is only shown once the player owns one of its pieces. */
  const rowShown = row => row.tab !== "extras" || rowOptions(row).some(o => o.unlock && unlocked(row.key, o.id));
  const tabRows = id => TABS.find(t => t.id === id).rows.map(key => ROW[key]).filter(rowShown);
  const tabNew = id => tabRows(id).some(row => rowOptions(row).some(o => o.unlock && isNew(owner, optionKey(row.key, o.id))));

  function optionHtml(row, option, inactive) {
    const checked = look[row.key] === option.id;
    const name = optionName(option, look.hero);
    const key = optionKey(row.key, option.id);
    const locked = !!option.unlock && !unlocked(row.key, option.id);
    const fresh = !!option.unlock && !locked && isNew(owner, key);
    const kind = option.color ? " swatch" : row.key === "hero" ? " sign" : "";
    const inner = option.color ? `<i style="background:${option.color}"></i>`
      : row.key === "hero" ? bodyIcon(option.id) : styleIcon(row.key, option.id, look);
    const label = locked ? `${name} (locked): ${unlockReason(key)}` : name;
    return `<button type="button" class="creator-opt${kind}${locked ? " locked" : ""}" role="radio" data-key="${row.key}" data-id="${option.id}"
      aria-checked="${checked}" aria-label="${label}" title="${label}" tabindex="${checked && !inactive ? 0 : -1}"${locked ? ' aria-disabled="true"' : ""}${inactive ? " disabled" : ""}>${inner}${locked ? `<span class="lock" aria-hidden="true">${CREATOR_ICONS.lock}</span>` : ""}${fresh ? '<i class="new-dot" aria-hidden="true"></i>' : ""}</button>`;
  }

  function rowHtml(row) {
    const inactive = inactiveLabel(row.key, look);
    return `<div class="creator-row${inactive ? " idle" : ""}" role="radiogroup" aria-label="${row.label}" data-row="${row.key}">
      <span class="creator-label">${inactive || row.label}</span>
      <div class="creator-options">${rowOptions(row).map(o => optionHtml(row, o, inactive)).join("")}</div></div>`;
  }

  function tabsHtml() {
    return TABS.filter(t => t.id !== "extras" || tabRows("extras").length).map(t => `<button type="button" class="ui-tab creator-tab" role="tab" data-tab="${t.id}"
      aria-selected="${t.id === tab}" aria-pressed="${t.id === tab}">${t.label}${tabNew(t.id) ? '<i class="new-dot" aria-hidden="true"></i>' : ""}</button>`).join("");
  }

  function render() {
    if (tab === "extras" && !tabRows("extras").length) tab = "body";
    tabsEl.innerHTML = tabsHtml();
    rowsEl.innerHTML = tabRows(tab).map(rowHtml).join("");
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
        if (!btn.classList.contains("swatch") && row.key !== "hero") { // the lock and the "new" dot stay: only the picture is redrawn
          btn.querySelector(":scope > svg")?.remove();
          btn.insertAdjacentHTML("afterbegin", styleIcon(row.key, btn.dataset.id, look));
        }
      }
    }
    status.textContent = "";
    preview?.setLook(look);
    refreshHatLabel();
  }

  /** One line in the footer: what a locked piece needs, or the note of an owned special piece. */
  function describe(button) {
    const { key, id } = button?.dataset ?? {};
    const option = key && ROW[key]?.list.find(o => o.id === id);
    if (!option?.unlock) { status.textContent = ""; return; }
    const full = optionKey(key, id);
    status.textContent = `${option.name}: ${unlocked(key, id) ? unlockNote(full) : unlockReason(full)}`;
  }

  /** The player has met a piece: its "new" dot goes away. */
  function seen(button) {
    const { key, id } = button.dataset;
    const full = optionKey(key, id);
    if (!isNew(owner, full)) return;
    markSeen(owner, [full]);
    button.querySelector(".new-dot")?.remove();
    if (!tabNew(tab)) tabsEl.querySelector(`[data-tab="${tab}"] .new-dot`)?.remove();
  }

  function choose(button) {
    const { key, id } = button.dataset;
    if (busy || button.disabled || look[key] === id) return;
    if (button.getAttribute("aria-disabled") === "true") { describe(button); return; }
    if (key === "hero") {
      handlers.sound?.("creatorTick", 0);
      look = sameLook(look, defaultLook(look.hero)) ? defaultLook(id) : fitLook({ ...look, hero: id }, id);
      render();
      rowsEl.querySelector(`.creator-opt[data-id="${id}"]`).focus({ preventScroll: true });
    } else {
      const index = [...button.parentElement.children].indexOf(button);
      look = { ...look, [key]: id };
      handlers.sound?.("creatorTick", index);
      sync();
      seen(button);
      describe(button);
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
    const tabButton = e.target.closest(".creator-tab");
    if (tabButton && !busy && tabButton.dataset.tab !== tab) {
      handlers.sound?.("creatorTab");
      tab = tabButton.dataset.tab;
      render();
      tabsEl.querySelector(`[data-tab="${tab}"]`)?.focus({ preventScroll: true });
    }
  });
  // Hovering or focusing a piece reads its line in the footer; hovering counts as seeing it.
  dialog.addEventListener("pointerover", e => { const b = e.target.closest?.(".creator-opt"); if (b) { describe(b); seen(b); } });
  dialog.addEventListener("focusin", e => { const b = e.target.closest?.(".creator-opt"); if (b) describe(b); });
  dialog.addEventListener("pointerout", e => { if (e.target.closest?.(".creator-opt")) status.textContent = ""; });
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
    look = randomLook(Math.random, look.hero, (row, option) => !option.unlock || unlocked(row.key, option.id));
    render();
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
    open({ look: startLook, mode = "new", state = null, select = null } = {}) {
      if (dialog.open) return Promise.resolve(null);
      owner = state ?? { wardrobe: emptyWardrobe() };
      look = enforceLook(startLook, owner);
      tab = "body";
      const [pickRow, pickId] = String(select ?? "").split(":");
      const pick = ROW[pickRow]?.list.find(o => o.id === pickId);
      if (pick && unlocked(pickRow, pickId)) { // opened from the home board: that tab, that piece worn
        look = { ...look, [pickRow]: pickId };
        tab = TABS.find(t => t.rows.includes(pickRow)).id;
        markSeen(owner, [optionKey(pickRow, pickId)]);
      }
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
          resolve(dialog.returnValue === "start" ? enforceLook(look, owner) : null);
        }, { once: true });
        dialog.showModal();
        mountPreview();
        const wanted = pick && rowsEl.querySelector(`.creator-opt[data-key="${pickRow}"][data-id="${pickId}"]`);
        (wanted ?? rowsEl.querySelector('.creator-opt[aria-checked="true"]'))?.focus({ preventScroll: true });
      });
    },
  };
}
