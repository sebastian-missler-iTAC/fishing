import { GROUND_NAMES, LOCATION_LABELS } from "../game/content.js";
import { LETTERS, SECRETS } from "../game/letters.js";
import { MAP } from "../game/map.js";

const svgNS = "http://www.w3.org/2000/svg";
const KIND_LABELS = { ancient: "Ancient letter", bottle: "Bottle letter", note: "Sighting note", journal: "Shift book" };
/** Where a letter comes from: a water, or a hunting ground for sighting notes. */
const placeOf = letter => (letter.kind === "note" ? GROUND_NAMES[letter.ground] : LOCATION_LABELS[letter.location]);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function svgNode(tag, attrs) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  return element;
}

function mapSketch(secretId) {
  const target = MAP.pois.find(poi => poi.kind === "secret" && poi.id === secretId);
  if (!target) return null;

  const distance = poi => Math.hypot(poi.x - target.x, poi.z - target.z);
  const landmarks = MAP.pois.filter(poi =>
    ["waterfall", "viewpoint", "dock", "landmark", "kiosk", "trawler"].includes(poi.kind) && distance(poi) >= 8);
  const reference = landmarks.reduce((nearest, poi) =>
    distance(poi) < (nearest ? distance(nearest) : 88) ? poi : nearest, null);
  const centerX = reference ? (target.x + reference.x) / 2 : target.x;
  const centerZ = reference ? (target.z + reference.z) / 2 : target.z;
  const scale = Math.min(3.2, 116 / Math.max(1, Math.abs(target.x - centerX)), 62 / Math.max(1, Math.abs(target.z - centerZ)));
  const project = ([x, z]) => [160 + (x - centerX) * scale, 84 + (z - centerZ) * scale]
    .map(value => value.toFixed(1)).join(",");
  const outline = points => points.map(project).join(" ");

  const sketch = svgNode("svg", {
    class: "letter-map-sketch", viewBox: "0 0 320 168", role: "img", "aria-label": reference
      ? `Local map with an X relative to ${reference.label}`
      : "Local map with an X marking the hidden spot",
  });
  for (const water of MAP.water) {
    if (water.poly) sketch.append(svgNode("polygon", { class: "letter-map-water", points: outline(water.poly) }));
    if (water.path) sketch.append(svgNode("polyline", {
      class: "letter-map-river", points: outline(water.path), "stroke-width": water.width * scale,
    }));
  }
  for (const road of MAP.roads) {
    sketch.append(svgNode("polyline", { class: "letter-map-road", points: outline(road.points) }));
  }
  if (reference) {
    const [cx, cy] = project([reference.x, reference.z]).split(",");
    sketch.append(svgNode("circle", { class: "letter-map-reference", cx, cy, r: 4 }));
  }
  const compass = svgNode("g", { class: "letter-map-compass", transform: "translate(22 27)" });
  const north = svgNode("text", { y: -7, "text-anchor": "middle" });
  north.textContent = "N";
  compass.append(north, svgNode("path", { d: "M0 0l-4 12 4-3 4 3Z M0 9v9" }));
  const cross = svgNode("g", { class: "letter-map-x", transform: `translate(${project([target.x, target.z])})` });
  cross.append(svgNode("circle", { r: 11 }), svgNode("path", { d: "M-6-6 6 6 M6-6-6 6" }));
  sketch.append(compass, cross);

  const figure = node("figure", "letter-map");
  figure.append(sketch);
  if (reference) figure.append(node("figcaption", null, `• ${reference.label}`));
  return figure;
}

/** Creates the same paper for the modal and the dev gallery. */
export function renderLetterPaper(letter, { titleId } = {}) {
  const paper = node("article", `letter-paper${letter.kind === "ancient" ? " letter-ancient" : letter.kind === "note" || letter.kind === "journal" ? " letter-note" : ""}`);
  const head = node("header", "letter-head");
  const seal = node("span", "letter-seal");
  seal.setAttribute("aria-hidden", "true");
  const imprint = svgNode("svg", { viewBox: "0 0 36 36", focusable: "false" });
  imprint.append(svgNode("path", { d: "M9 22q4-5 9 0t9 0 M9 26q4-5 9 0t9 0 M12 16l6-7 6 7 M18 10v7" }));
  seal.append(imprint);

  const title = node("h2", "letter-title", letter.title);
  if (titleId) title.id = titleId;
  head.append(node("p", "letter-origin", `${KIND_LABELS[letter.kind] ?? KIND_LABELS.bottle} · ${placeOf(letter)}`), title, seal);

  const body = node("div", "letter-body");
  for (const paragraph of letter.body.split(/\n\s*\n/)) body.append(node("p", null, paragraph));
  body.append(node("p", "letter-signature", letter.from));
  paper.append(head, body);

  if (letter.treasure) {
    const treasure = node("aside", "letter-treasure");
    const hint = node("div", "letter-treasure-hint");
    hint.append(node("h3", null, "Treasure map"), node("p", null, letter.treasure.hint));
    const sketch = mapSketch(letter.treasure.secretId);
    if (sketch) treasure.append(sketch);
    treasure.append(hint);
    paper.append(treasure);
  }
  return paper;
}

/** Opens the letter dialog. The caller owns any game pause or input state via onClose. */
export function showLetter(letter, { onClose } = {}) {
  const dialog = document.getElementById("letter-dialog");
  dialog.querySelector(".letter-sheet").replaceChildren(renderLetterPaper(letter, { titleId: "letter-title" }));
  dialog.onclose = () => {
    if (!dialog.open) onClose?.();
  };
  if (!dialog.open) dialog.showModal();
  dialog.querySelector(".letter-scroll").scrollTop = 0;
  return dialog;
}

/** Call before other game key handlers and return early when this consumes the event. */
export function handleLetterKey(event) {
  const dialog = document.getElementById("letter-dialog");
  if (!dialog?.open || !["e", "escape"].includes(event.key.toLowerCase())) return false;
  event.preventDefault();
  if (!event.repeat) dialog.close();
  return true;
}

export function renderLettersTab(container, foundIds = []) {
  const ids = new Set(foundIds);
  const count = LETTERS.filter(letter => ids.has(letter.id)).length;
  const header = node("header", "letters-tab-head");
  header.append(node("h3", null, "Letters"), node("span", null, `${count} / ${LETTERS.length} found`));
  const grid = node("ul", "letters-grid");

  for (const letter of LETTERS) {
    const found = ids.has(letter.id);
    const source = SECRETS.find(secret => secret.reward.letterId === letter.id);
    const label = placeOf(letter);
    const hint = source ? `${source.area === "mine" ? "Search below" : "Search ashore"} · ${label}` : letter.kind === "note" ? `Hunt here · ${label}` : `Fish here · ${label}`;
    const tile = node(found ? "button" : "div", `letter-tile${found ? "" : " letter-tile-missing"}`);
    const envelope = node("span", "letter-envelope");
    envelope.setAttribute("aria-hidden", "true");
    tile.append(envelope, node("strong", null, found ? letter.title : "Sealed letter"),
      node("span", "letter-tile-meta", found ? letter.from : hint));
    if (found) {
      tile.type = "button";
      tile.setAttribute("aria-haspopup", "dialog");
      tile.addEventListener("click", () => showLetter(letter));
    }
    const item = node("li");
    item.append(tile);
    grid.append(item);
  }
  container.replaceChildren(header, grid);
}
