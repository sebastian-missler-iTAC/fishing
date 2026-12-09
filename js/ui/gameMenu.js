import { ICONS } from "./icons.js";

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
  const resume = byId("pause-resume");
  const save = byId("pause-save");
  const pauseSettings = byId("pause-settings");
  const mainMenu = byId("pause-main-menu");
  const quitButtons = [byId("title-quit"), byId("pause-quit")];
  const load = byId("load-game-dialog");
  const loadClose = byId("load-game-close");
  const loadEntries = byId("load-game-entries");
  const loadEmpty = byId("load-game-empty");
  const importButton = byId("load-game-import");
  const importFile = byId("load-game-file");
  const saveEntry = byId("save-entry-template");
  const confirmation = byId("game-confirm-dialog");
  const confirmCancel = byId("game-confirm-cancel");
  const confirmProceed = byId("game-confirm-proceed");
  const rename = byId("rename-dialog");
  const renameInput = byId("rename-input");
  const renameCancel = byId("rename-cancel");
  const heroDialog = byId("hero-dialog");
  const heroCards = [...heroDialog.querySelectorAll("[data-hero]")];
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
  resume.addEventListener("click", () => pause.close());
  pause.addEventListener("close", () => {
    menuButton.setAttribute("aria-expanded", "false");
    handlers.onResume?.();
  });
  save.addEventListener("click", () => handlers.onSave());
  pauseSettings.addEventListener("click", () => handlers.onSettings());
  mainMenu.addEventListener("click", () => handlers.onMainMenu());
  // Quit exists only in the desktop shell (window.desktop comes from desktop/preload.js).
  for (const button of quitButtons) {
    button.hidden = !window.desktop;
    button.addEventListener("click", () => handlers.onQuit());
  }
  loadClose.addEventListener("click", () => load.close());
  loadEntries.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button || busy) return;
    const { loadGame, exportGame, renameGame, deleteGame } = button.dataset;
    if (loadGame) handlers.onLoad(Number(loadGame));
    else if (exportGame) handlers.onExport(Number(exportGame));
    else if (renameGame) handlers.onRename(Number(renameGame));
    else if (deleteGame) handlers.onDelete(Number(deleteGame));
  });
  importButton.addEventListener("click", () => { if (!busy) importFile.click(); });
  importFile.addEventListener("change", () => {
    const file = importFile.files[0];
    importFile.value = ""; // the same file can be picked again
    if (file && !busy) handlers.onImport(file);
  });
  renameCancel.addEventListener("click", () => rename.close());
  for (const dialog of [pause, load, heroDialog]) dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });

  const defaultTitleButton = () => hasSaves ? titleLoad : newGame;
  const firstSave = () => loadEntries.querySelector("button.save-entry");
  const anyDialogOpen = () => pause.open || load.open || confirmation.open || rename.open || heroDialog.open;

  function updateControls() {
    for (const button of [newGame, titleSettings, menuButton, resume, save, pauseSettings, mainMenu, ...quitButtons, loadClose, importButton, ...loadEntries.querySelectorAll("button")]) {
      button.disabled = busy;
    }
    titleLoad.disabled = busy; // reachable without saves, so a new device can import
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

  function saveButton({ id, name, level, location, savedAt, old }) {
    const button = saveEntry.content.firstElementChild.cloneNode(true);
    if (!old) button.dataset.loadGame = id;
    button.querySelector(".save-entry-name").textContent = name;
    button.querySelector(".save-entry-icon").innerHTML = ICONS.book;
    const summary = [Number.isFinite(level) ? "Level " + level : "", location].filter(Boolean);
    button.querySelector(".save-entry-progress").textContent = old ? "Old version — start a New Game" : summary.join(" · ");
    const date = new Date(savedAt);
    const time = button.querySelector("time");
    if (Number.isFinite(savedAt) && Number.isFinite(date.getTime())) {
      time.dateTime = date.toISOString();
      time.textContent = saveDate.format(date);
    } else time.hidden = true;
    if (!old) return button;
    // A save from before the open world cannot be loaded: a greyed-out card without a load button (rename and delete stay).
    const card = document.createElement("div");
    card.className = "save-entry save-entry-old";
    card.append(...[...button.childNodes].filter(node => !node.classList?.contains("save-entry-arrow")));
    return card;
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

  function gameRow(saved) {
    const row = document.createElement("div");
    row.className = "save-game";
    row.append(saveButton(saved),
      toolButton("exportGame", saved.id, `Export ${saved.name}`, ICONS.download),
      toolButton("renameGame", saved.id, `Rename ${saved.name}`, ICONS.pencil),
      toolButton("deleteGame", saved.id, `Delete ${saved.name}`, ICONS.trash));
    return row;
  }

  /** `focus` names the entry to focus afterwards: its rename tool, or its load button when `tool` is "load-game". */
  function openLoad(games, focus, tool = "rename-game") {
    setStatus(loadStatus, "", false);
    loadEntries.replaceChildren(...games.map(gameRow));
    loadEmpty.hidden = games.length > 0;
    updateControls();
    if (!load.open) load.showModal();
    (loadEntries.querySelector(`[data-${tool}="${focus}"]`) ?? firstSave() ?? importButton).focus();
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

  const pickedHero = () => heroCards.find(card => card.getAttribute("aria-checked") === "true")?.dataset.hero ?? "girl";
  function pickHero(card) {
    for (const c of heroCards) { c.setAttribute("aria-checked", String(c === card)); c.tabIndex = c === card ? 0 : -1; }
  }
  for (const card of heroCards) {
    card.addEventListener("click", () => { pickHero(card); card.focus(); });
    card.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = heroCards[(heroCards.indexOf(card) + 1) % heroCards.length];
      pickHero(next);
      next.focus();
    });
  }
  byId("hero-cancel").addEventListener("click", () => heroDialog.close());

  /** The New Game hero choice: resolves "girl" or "guy", or null when the player goes back. Portraits come from the 3D models. */
  function chooseHero() {
    if (heroDialog.open) return Promise.resolve(null);
    for (const card of heroCards) {
      const src = handlers.npcPortrait?.(card.dataset.hero === "guy" ? "heroGuy" : "heroGirl");
      card.querySelector(".hero-art").innerHTML = src ? `<img src="${src}" alt="" draggable="false">` : "";
    }
    pickHero(heroCards[0]);
    heroDialog.returnValue = "";
    return new Promise(resolve => {
      heroDialog.addEventListener("close", () => resolve(heroDialog.returnValue === "start" ? pickedHero() : null), { once: true });
      heroDialog.showModal();
      heroCards[0].focus();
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
      else if (heroDialog.open) heroDialog.querySelector("button[type=submit]").click();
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
    chooseHero,
    setHasSaves,
    setBusy,
    setSaveStatus: (message, isError = false) => setStatus(pauseStatus, message, isError),
    setTitleStatus: (message, isError = false) => setStatus(titleStatus, message, isError),
    setLoadStatus: (message, isError = false) => setStatus(loadStatus, message, isError),
  };
}
