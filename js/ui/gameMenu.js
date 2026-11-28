import { ICONS } from "./icons.js";

const saveLabels = { manual: "Manual Save", auto: "Autosave" };
const saveIcons = { manual: ICONS.book, auto: ICONS.timer };
const saveDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Title and native game dialogs. Persistence and pausing are handled by the game. */
export function createGameMenu(handlers) {
  const byId = id => document.getElementById(id);
  const title = byId("title-screen");
  const newGame = byId("title-new-game");
  const titleLoad = byId("title-load-game");
  const titleSettings = byId("title-settings");
  const menuButton = byId("btn-game-menu");
  const pause = byId("pause-dialog");
  const pauseClose = byId("pause-close");
  const resume = byId("pause-resume");
  const save = byId("pause-save");
  const pauseSettings = byId("pause-settings");
  const mainMenu = byId("pause-main-menu");
  const load = byId("load-game-dialog");
  const loadClose = byId("load-game-close");
  const loadEntries = byId("load-game-entries");
  const saveEntry = byId("save-entry-template");
  const confirmation = byId("game-confirm-dialog");
  const confirmCancel = byId("game-confirm-cancel");
  const confirmProceed = byId("game-confirm-proceed");
  const rename = byId("rename-dialog");
  const renameInput = byId("rename-input");
  const renameCancel = byId("rename-cancel");
  const pauseStatus = byId("pause-save-status");
  const titleStatus = byId("title-menu-status");
  const loadStatus = byId("load-menu-status");
  let hasSaves = false;
  let busy = false;

  document.querySelectorAll("[data-menu-icon]").forEach(el => {
    el.innerHTML = ICONS[el.dataset.menuIcon];
  });
  newGame.addEventListener("click", () => handlers.onNewGame());
  titleLoad.addEventListener("click", () => handlers.onRequestLoad());
  titleSettings.addEventListener("click", () => handlers.onSettings());
  menuButton.addEventListener("click", () => handlers.onPause());
  for (const button of [pauseClose, resume]) button.addEventListener("click", () => pause.close());
  pause.addEventListener("close", () => {
    menuButton.setAttribute("aria-expanded", "false");
    handlers.onResume?.();
  });
  save.addEventListener("click", () => handlers.onSave());
  pauseSettings.addEventListener("click", () => handlers.onSettings());
  mainMenu.addEventListener("click", () => handlers.onMainMenu());
  loadClose.addEventListener("click", () => load.close());
  loadEntries.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button || busy) return;
    const { loadGame, loadKind, renameGame, deleteGame } = button.dataset;
    if (loadKind) handlers.onLoad(Number(loadGame), loadKind);
    else if (renameGame) handlers.onRename(Number(renameGame));
    else if (deleteGame) handlers.onDelete(Number(deleteGame));
  });
  renameCancel.addEventListener("click", () => rename.close());
  for (const dialog of [pause, load]) dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });

  const defaultTitleButton = () => hasSaves ? titleLoad : newGame;
  const firstSave = () => loadEntries.querySelector(".save-entry");
  const anyDialogOpen = () => pause.open || load.open || confirmation.open || rename.open;

  function updateControls() {
    for (const button of [newGame, titleSettings, menuButton, pauseClose, resume, save, pauseSettings, mainMenu, loadClose, ...loadEntries.querySelectorAll("button")]) {
      button.disabled = busy;
    }
    titleLoad.disabled = busy || !hasSaves;
    for (const region of [title, pause, load]) region.setAttribute("aria-busy", String(busy));
  }

  function setHasSaves(value) {
    hasSaves = !!value;
    newGame.classList.toggle("primary", !hasSaves);
    newGame.classList.toggle("secondary", hasSaves);
    titleLoad.classList.toggle("primary", hasSaves);
    titleLoad.classList.toggle("secondary", !hasSaves);
    updateControls();
  }

  function setBusy(value) {
    busy = !!value;
    updateControls();
  }

  function setStatus(el, message, error) {
    el.textContent = message;
    el.toggleAttribute("data-error", !!error);
  }

  function focusAction(view, fallback) {
    if (busy) return;
    const focused = document.activeElement;
    const button = view.contains(focused) && focused.matches("button:not(:disabled)") ? focused : fallback;
    button.click();
  }

  function saveButton(gameNumber, entry) {
    const button = saveEntry.content.firstElementChild.cloneNode(true);
    button.dataset.loadGame = gameNumber;
    button.dataset.loadKind = entry.kind;
    button.querySelector(".save-entry-name").textContent = saveLabels[entry.kind];
    button.querySelector(".save-entry-icon").innerHTML = saveIcons[entry.kind];
    const summary = [Number.isFinite(entry.level) ? "Level " + entry.level : "", entry.location].filter(Boolean);
    button.querySelector(".save-entry-progress").textContent = summary.join(" · ");
    const date = new Date(entry.savedAt);
    const time = button.querySelector("time");
    if (Number.isFinite(entry.savedAt) && Number.isFinite(date.getTime())) {
      time.dateTime = date.toISOString();
      time.textContent = saveDate.format(date);
    } else time.hidden = true;
    return button;
  }

  function toolButton(key, id, label, icon) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "save-tool";
    button.dataset[key] = id;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = icon;
    return button;
  }

  function gameSection({ id, name, entries }) {
    const section = document.createElement("section");
    section.className = "save-game";
    const head = document.createElement("header");
    const heading = document.createElement("h3");
    heading.textContent = name;
    head.append(heading,
      toolButton("renameGame", id, `Rename ${name}`, ICONS.pencil),
      toolButton("deleteGame", id, `Delete ${name}`, ICONS.trash));
    section.append(head, ...entries.map(entry => saveButton(id, entry)));
    return section;
  }

  function openLoad(games, renamed) {
    setStatus(loadStatus, "", false);
    loadEntries.replaceChildren(...games.map(gameSection));
    updateControls();
    if (!load.open) load.showModal();
    (loadEntries.querySelector(`[data-rename-game="${renamed}"]`) ?? firstSave() ?? loadClose).focus();
  }

  /** Resolves with the typed name, or null when cancelled. */
  function askName({ value, placeholder, maxLength }) {
    if (rename.open) return Promise.resolve(null);
    Object.assign(renameInput, { value, placeholder, maxLength });
    rename.returnValue = "";
    return new Promise(resolve => {
      rename.addEventListener("close", () => resolve(rename.returnValue === "save" ? renameInput.value : null), { once: true });
      rename.showModal();
      renameInput.select();
    });
  }

  function confirm({ title: name, message, confirmLabel }) {
    if (confirmation.open) return Promise.resolve(false);
    byId("game-confirm-title").textContent = name;
    byId("game-confirm-message").textContent = message;
    confirmProceed.textContent = confirmLabel;
    confirmation.returnValue = "";
    return new Promise(resolve => {
      confirmation.addEventListener("close", () => resolve(confirmation.returnValue === "proceed"), { once: true });
      confirmation.showModal();
    });
  }

  return {
    showTitle({ hasSaves: available = hasSaves, loading = false } = {}) {
      setStatus(titleStatus, "", false);
      setHasSaves(available);
      setBusy(loading);
      document.body.classList.add("at-title");
      title.hidden = false;
      defaultTitleButton().focus({ preventScroll: true });
    },
    hideTitle() {
      title.hidden = true;
      document.body.classList.remove("at-title");
    },
    activateTitle() {
      if (!title.hidden && !anyDialogOpen()) focusAction(title, defaultTitleButton());
    },
    activateDialog() {
      if (rename.open) focusAction(rename, renameCancel);
      else if (confirmation.open) focusAction(confirmation, confirmCancel);
      else if (load.open) focusAction(load, firstSave() ?? loadClose);
      else if (pause.open) focusAction(pause, resume);
    },
    openPause() {
      if (pause.open || !title.hidden) return false;
      setStatus(pauseStatus, "", false);
      menuButton.setAttribute("aria-expanded", "true");
      pause.showModal();
      return true;
    },
    closePause: () => pause.close(),
    pauseOpen: () => pause.open,
    openLoad,
    closeLoad: () => load.close(),
    anyDialogOpen,
    confirm,
    askName,
    setHasSaves,
    setBusy,
    setSaveStatus: (message, isError = false) => setStatus(pauseStatus, message, isError),
    setTitleStatus: (message, isError = false) => setStatus(titleStatus, message, isError),
    setLoadStatus: (message, isError = false) => setStatus(loadStatus, message, isError),
  };
}
