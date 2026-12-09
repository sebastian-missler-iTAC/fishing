// Ambient falling leaves for the menu screens. Two kinds of leaf (a plain leaf with a petiole and a maple leaf) in three colours,
// each with its own random path: it drifts, pauses, swings back and tumbles (CSS keyframes fed by per-leaf custom properties, so
// only transform and opacity animate and there is no rAF loop). The layer is display:none with its screen, so nothing runs while
// it is hidden. The title and loading screens hold a layer in the page; the pause menu and the other menu dialogs live in the
// browser's top layer, so they get theirs from a manual popover that is shown just before the first menu dialog opens (it then sits
// under that dialog and its backdrop). prefers-reduced-motion hides all of it.

const COLORS = [["#7fae55", "#4f7f3c"], ["#e2ad3c", "#b9822a"], ["#d2552f", "#9c3f24"]]; // green, gold, red
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[(Math.random() * list.length) | 0];

/** A plain leaf with a petiole (stem), blade in the light colour, the right half and the veins darker. */
const plainLeaf = (c1, c2) => `<svg viewBox="0 0 40 62" aria-hidden="true"><path d="M20 62 Q20.6 52 20 44" fill="none" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/><path d="M20 46 C4 38 4 14 20 1 C36 14 36 38 20 46 Z" fill="${c1}"/><path d="M20 46 C36 38 36 14 20 1 Z" fill="${c2}" opacity=".45"/><path d="M20 44 L20 9 M20 34 L11 26 M20 34 L29 26 M20 23 L14 17 M20 23 L26 17" fill="none" stroke="${c2}" stroke-width="1.3" stroke-linecap="round"/></svg>`;
/** A five-lobed maple leaf with a short stem. */
const mapleLeaf = (c1, c2) => `<svg viewBox="0 0 52 58" aria-hidden="true"><path d="M26 2 L31 15 L40 9 L38 23 L50 21 L42 32 L48 39 L34 39 L36 49 L27 45 L27 57 L25 57 L25 45 L16 49 L18 39 L4 39 L10 32 L2 21 L14 23 L12 9 L21 15 Z" fill="${c1}" stroke="${c2}" stroke-width="1" stroke-linejoin="round"/><path d="M26 45 L26 10 M26 36 L12 30 M26 36 L40 30 M26 26 L15 14 M26 26 L37 14" fill="none" stroke="${c2}" stroke-width="1.2" stroke-linecap="round"/></svg>`;

function makeLeaf() {
  const [c1, c2] = pick(COLORS);
  const maple = Math.random() < 0.45;
  const leaf = document.createElement("span");
  leaf.className = "leaf";
  const set = (k, v) => leaf.style.setProperty(k, v);
  const side = () => (Math.random() < 0.5 ? -1 : 1);
  set("--x", `${rand(-2, 100)}%`);
  set("--size", `${rand(20, 44)}px`);
  set("--fall", `${rand(11, 27)}s`);
  set("--delay", `${-rand(0, 30)}s`); // negative: already on its way at once, never a column of leaves entering together
  // Where the leaf is at 28 / 55 / 80 % of the fall: it drifts sideways, hangs, swings back, so the paths never repeat.
  let y = rand(8, 30);
  for (let i = 1; i <= 3; i++) {
    set(`--y${i}`, `${y}vh`);
    y += rand(16, 34);
    set(`--dx${i}`, `${side() * rand(10, 110)}px`);
    set(`--r${i}`, `${side() * rand(20, 200)}deg`);
  }
  set("--dx4", `${side() * rand(20, 140)}px`);
  set("--r4", `${side() * rand(120, 300)}deg`);
  set("--flip", `${rand(1.6, 4.2)}s`);
  set("--flip-delay", `${-rand(0, 4)}s`);
  const inner = document.createElement("i");
  inner.innerHTML = maple ? mapleLeaf(c1, c2) : plainLeaf(c1, c2);
  leaf.append(inner);
  return leaf;
}

function fillLayer(layer, count) {
  for (let i = 0; i < count; i++) layer.append(makeLeaf());
}

/** Adds a leaf layer as the first child of `container` (it never takes pointer events and sits behind the cards). */
export function mountLeaves(container, count = 12) {
  if (!container || container.querySelector(":scope > .leaves")) return;
  const layer = document.createElement("div");
  layer.className = "leaves";
  layer.setAttribute("aria-hidden", "true");
  fillLayer(layer, count);
  container.prepend(layer);
}

/** The pause menu and the other menu dialogs: leaves in a manual popover that is put in the top layer before the dialog is. */
function mountDialogLeaves() {
  const popover = document.createElement("div");
  popover.className = "leaves leaves-top";
  popover.setAttribute("popover", "manual");
  popover.setAttribute("aria-hidden", "true");
  fillLayer(popover, 18);
  document.body.append(popover);
  if (typeof popover.showPopover !== "function" || typeof HTMLDialogElement === "undefined") return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const menuOpen = () => document.querySelector("dialog.game-menu-dialog[open]");
  const original = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function showModal(...args) {
    if (this.classList.contains("game-menu-dialog") && !reduced.matches && !popover.matches(":popover-open")) {
      try { popover.showPopover(); } catch { /* the leaves are decoration only */ }
    }
    return original.apply(this, args);
  };
  document.addEventListener("close", e => {
    if (e.target instanceof HTMLDialogElement && e.target.classList.contains("game-menu-dialog") && !menuOpen()) {
      try { popover.hidePopover(); } catch { /* already hidden */ }
    }
  }, true);
}

export function mountMenuLeaves() {
  mountLeaves(document.getElementById("title-screen"));
  mountLeaves(document.getElementById("intro"), 10);
  mountDialogLeaves();
}
