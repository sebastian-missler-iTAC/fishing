// Ambient falling leaves for the menu screens (title, loading). Pure CSS motion (transform and opacity, staggered delays, no rAF):
// the layer is simply display:none with its screen, so nothing runs while it is hidden. The pause menu and the dialogs get their
// leaves from the dialog backdrop (CSS only, see "Ambient leaves" in style.css). prefers-reduced-motion hides the layer.

const COLORS = [["#6f9a5a", "#4f7a44"], ["#8bb35f", "#5f8f45"], ["#d9a43a", "#b9822a"], ["#e0833a", "#bd6128"], ["#c4562f", "#9c3f24"]];

/** Adds a leaf layer as the first child of `container` (it never takes pointer events and sits behind the cards). */
export function mountLeaves(container, count = 12) {
  if (!container || container.querySelector(":scope > .leaves")) return;
  const layer = document.createElement("div");
  layer.className = "leaves";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < count; i++) {
    const [light, dark] = COLORS[(Math.random() * COLORS.length) | 0];
    const leaf = document.createElement("span");
    leaf.className = "leaf";
    const set = (k, v) => leaf.style.setProperty(k, v);
    set("--x", `${((i + Math.random() * 0.8) / count) * 100}%`);
    set("--size", `${16 + Math.random() * 14}px`);
    set("--fall", `${16 + Math.random() * 12}s`);
    set("--delay", `${-Math.random() * 28}s`); // negative: already on its way at once, never a column of leaves entering together
    set("--sway", `${24 + Math.random() * 40}px`);
    set("--spin", `${(Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 80)}deg`);
    set("--c1", light);
    set("--c2", dark);
    leaf.append(document.createElement("i"));
    layer.append(leaf);
  }
  container.prepend(layer);
}

export function mountMenuLeaves() {
  mountLeaves(document.getElementById("title-screen"));
  mountLeaves(document.getElementById("intro"), 10);
}
