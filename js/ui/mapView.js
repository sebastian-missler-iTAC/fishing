import { MAP } from "../game/map.js";
import { HUNT_GROUNDS } from "../game/content.js";
import { ICONS } from "./icons.js";
import { islandOutline } from "../game/terrain.js";

const { minX, maxX, minZ, maxZ } = MAP.bounds;
const worldWidth = maxX - minX;
const worldHeight = maxZ - minZ;
const mapCenter = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
const maxZoom = 7;
const localSpan = 80;
const playerInk = "#265c53";
const waypointInk = "#a64237";
const vehicleInk = "#69503b";
const paperWhite = "#fff4d8";

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const hasPosition = point => Number.isFinite(point?.x) && Number.isFinite(point?.z);
const onMap = point => hasPosition(point) &&
  point.x >= minX && point.x <= maxX && point.z >= minZ && point.z <= maxZ;

const lineIcon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
  stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths}"/></svg>`;
const playerIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 6 16-6-3-6 3z"
  fill="${playerInk}" stroke="#fff4d8" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const waypointIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-3-4-7-8-7-12a7 7 0 0 1 14 0c0 4-4 8-7 12z"
  fill="${waypointInk}" stroke="#fff4d8" stroke-width="1.3"/><circle cx="12" cy="10" r="2.4" fill="#fff4d8"/></svg>`;

const goalInk = "#b8523b";
const goalIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3" stroke="#6b4a33" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M6 4c3.500-2 5.500 2 12 0v8c-6.500 2-8.500-2-12 0Z" fill="${goalInk}" stroke="#fff4d8" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

function mapMarkup() {
  return `<div class="map-sheet">
    <aside class="map-aside">
      <div class="map-heading">
        <span class="map-mark">${ICONS.map}</span>
        <h2 id="map-title">Driftwood Cove</h2>
      </div>
      <p class="map-hint" id="map-instructions">Scroll or pinch to zoom. Tap to pin a waypoint, then tap it again to clear; press Enter to pin the centre.</p>
      <ul class="map-legend" aria-label="Map symbols">
        <li><span class="map-legend-glyph">${playerIcon}</span>You</li>
        <li><span class="map-legend-glyph">${waypointIcon}</span>Waypoint</li>
        <li><span class="map-legend-glyph">${goalIcon}</span>Pinned goal</li>
        <li><span class="map-legend-glyph">${ICONS.fish}</span>Sell fish</li>
        <li><span class="map-legend-glyph">${ICONS.rod}</span>Fishing gear</li>
        <li><span class="map-legend-glyph">${ICONS.lock}</span>Permit required</li>
      </ul>
      <div class="map-shortcuts"><span>Close</span> <kbd class="key">M</kbd> <kbd class="key">Esc</kbd> <kbd class="key">E</kbd></div>
    </aside>
    <div class="map-stage">
      <canvas class="map-canvas" tabindex="0" aria-label="Interactive north-up map of Driftwood Cove"
        aria-describedby="map-instructions" title="Press Enter to pin the centre of the map"></canvas>
      <div class="map-compass" aria-hidden="true">
        <span>N</span>
        <svg viewBox="0 0 72 72" focusable="false">
          <circle cx="36" cy="36" r="25" fill="none" stroke="currentColor" stroke-width=".75" opacity=".58"/>
          <circle cx="36" cy="36" r="20" fill="none" stroke="currentColor" stroke-width=".6" stroke-dasharray="1 3" opacity=".6"/>
          <path d="m36 4 5 27 23 5-23 5-5 27-5-27-23-5 23-5z" fill="#faf0d3" stroke="currentColor"/>
          <path d="m36 4 5 27-5 5-5-5z" fill="#a14c3a"/>
          <path d="m36 36 5 5-5 27-5-27zm0 0 28 0-23-5zm0 0-28 0 23 5z" fill="currentColor" opacity=".63"/>
          <circle cx="36" cy="36" r="2.1" fill="#fff4d8" stroke="currentColor"/>
        </svg>
      </div>
      <div class="map-scale" aria-hidden="true"><span class="map-scale-line"></span><span class="map-scale-label"></span></div>
      <div class="map-tools" aria-label="Map zoom" role="group">
        <button type="button" data-map-action="zoom-out" aria-label="Zoom out" title="Zoom out">${lineIcon("M5 12h14")}</button>
        <button type="button" data-map-action="reset" aria-label="Reset map view" title="Reset map view">${lineIcon("M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5")}</button>
        <button type="button" data-map-action="zoom-in" aria-label="Zoom in" title="Zoom in">${lineIcon("M5 12h14M12 5v14")}</button>
      </div>
    </div>
    <button type="button" class="map-close" aria-label="Close map" title="Close map (M)" autofocus>${lineIcon("m6 6 12 12M18 6 6 18")}</button>
  </div>`;
}

function canvasSurface(canvas) {
  const ctx = canvas.getContext("2d");
  let pixelRatio = 1;
  return {
    ctx,
    width: 0,
    height: 0,
    resize() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      this.width = width;
      this.height = height;
      const w = Math.round(width * pixelRatio);
      const h = Math.round(height * pixelRatio);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    },
    begin() {
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);
    },
  };
}

function markerPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function disk(ctx, x, y, radius, fill, border) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.stroke();
  }
}

function playerMarker(ctx, x, y, facing = 0, small = false) {
  ctx.save();
  ctx.translate(x, y);
  if (small) ctx.scale(0.82, 0.82);
  ctx.lineWidth = 1.65;
  disk(ctx, 0, 0, 13, "#fbecd2", "#2c5247");
  // The world uses zero yaw for south, while this glyph points north at zero rotation.
  ctx.rotate(Math.PI - facing);
  ctx.lineJoin = "round";
  markerPath(ctx, [[0, -9], [6.8, 7.3], [0, 4], [-6.8, 7.3]]);
  ctx.fillStyle = playerInk;
  ctx.strokeStyle = "#144139";
  ctx.lineWidth = 1.05;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function waypointMarker(ctx, x, y, small = false) {
  ctx.save();
  ctx.translate(x, y);
  if (small) ctx.scale(0.72, 0.72);
  ctx.fillStyle = waypointInk;
  ctx.strokeStyle = paperWhite;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(-3, -3, -8, -8, -8, -12);
  ctx.arc(0, -12, 8, Math.PI, 0);
  ctx.bezierCurveTo(8, -8, 3, -3, 0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  disk(ctx, 0, -12, 2.45, paperWhite);
  ctx.restore();
}

function vehicleMarker(ctx, x, y, kind, small = false) {
  ctx.save();
  ctx.translate(x, y);
  if (small) ctx.scale(0.76, 0.76);
  ctx.lineWidth = 1.35;
  disk(ctx, 0, 0, 10.1, paperWhite, vehicleInk);
  ctx.lineWidth = 1.17;
  ctx.strokeStyle = vehicleInk;
  ctx.fillStyle = vehicleInk;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (kind === "bike" || kind === "bicycle") {
    for (const wheelX of [-4.6, 4.6]) {
      ctx.beginPath();
      ctx.arc(wheelX, 2.2, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-4.6, 2.2);
    ctx.lineTo(-2.2, -2.6);
    ctx.lineTo(1.1, 2.2);
    ctx.lineTo(-4.6, 2.2);
    ctx.moveTo(1.1, 2.2);
    ctx.lineTo(3.2, -4.1);
    ctx.lineTo(4.6, 2.2);
    ctx.moveTo(2.8, -4.1);
    ctx.lineTo(5, -4.1);
    ctx.stroke();
  } else if (kind === "truck" || kind === "pickup") {
    markerPath(ctx, [[-7, -1.6], [-2.4, -1.6], [-2, -4.8], [2.4, -4.8], [4.1, -1.7], [6.7, -1.7], [6.7, 2.4], [-7, 2.4]]);
    ctx.stroke();
    disk(ctx, -4.2, 3.2, 1.55, vehicleInk);
    disk(ctx, 4.2, 3.2, 1.55, vehicleInk);
  } else {
    markerPath(ctx, [[-6.3, 1], [6.3, 1], [3.8, 4.2], [-3.8, 4.2]]);
    ctx.fill();
    markerPath(ctx, [[-0.8, -5.3], [4.8, -0.5], [-0.8, -0.5]]);
    ctx.stroke();
  }
  ctx.restore();
}

/** A pinned goal's flag: a pole with a red pennant, its foot at (x, y). */
function goalFlag(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = paperWhite;
  ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -17); ctx.stroke();
  markerPath(ctx, [[0, -17], [11, -13.5], [0, -9.5]]);
  ctx.stroke();
  ctx.strokeStyle = "#6b4a33";
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -17); ctx.stroke();
  markerPath(ctx, [[0, -17], [11, -13.5], [0, -9.5]]);
  ctx.fillStyle = goalInk;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.stroke();
  disk(ctx, 0, 0, 2.2, "#6b4a33", paperWhite);
  ctx.restore();
}

/** The soft marked areas of the pinned goals (a lake or sea polygon, a river stretch, a hunting ground), drawn under the icons. */
function drawGoalAreas(ctx, view, project) {
  const k = project(1, 0).x - project(0, 0).x;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  for (const pin of view.pins ?? []) for (const area of pin.areas) {
    ctx.beginPath();
    if (area.poly) {
      area.poly.forEach(([x, z], i) => { const p = project(x, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = "rgba(226, 120, 88, 0.2)";
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = "rgba(184, 82, 59, 0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      area.path.forEach(([x, z], i) => { const p = project(x, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.strokeStyle = "rgba(226, 120, 88, 0.3)";
      ctx.lineWidth = Math.max(8, (area.width ?? 6) * k + 8);
      ctx.stroke();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = "rgba(184, 82, 59, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

/** Flags of the pinned goals (their spot, plus the project's own site), with the goal named beside the spot. */
function drawGoalFlags(ctx, view, project, label = true) {
  for (const pin of view.pins ?? []) {
    if (pin.site) { const s = project(...pin.site); disk(ctx, s.x, s.y, 5.5, "rgba(226, 120, 88, 0.35)", goalInk); goalFlag(ctx, s.x, s.y, 0.8); }
    if (!pin.point) continue;
    const spot = project(...pin.point);
    goalFlag(ctx, spot.x, spot.y);
    if (!label) continue;
    ctx.save();
    ctx.font = "italic 600 12px " + MAP_ART_SERIF;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.strokeStyle = MAP_ART_PAPER;
    ctx.lineWidth = 3;
    ctx.strokeText(pin.label, spot.x + 15, spot.y - 13);
    ctx.fillStyle = "#8c3a28";
    ctx.fillText(pin.label, spot.x + 15, spot.y - 13);
    ctx.restore();
  }
}

function drawVehicles(ctx, view, project, small = false) {
  for (const vehicle of view.vehicles ?? []) {
    if (!onMap(vehicle)) continue;
    const { x, y } = project(vehicle.x, vehicle.z);
    vehicleMarker(ctx, x, y, vehicle.kind, small);
  }
}

/** Forward keydown events from the game's input handler. Returns true when the map consumed the key. */
export function handleMapKey(event, mapView) {
  if (!mapView.isOpen() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return false;
  const closeKey = ["KeyM", "KeyE", "Escape"].includes(event.code) ||
    ["m", "e", "escape"].includes(event.key?.toLowerCase());
  if (!closeKey) return false;
  event.preventDefault();
  mapView.close();
  return true;
}

/** Mount the fold-out map. The caller owns waypoints, the view snapshot, and global key routing. */
export function createMapView(container, { onSetWaypoint, onClearWaypoint } = {}) {
  const dialog = container.matches("dialog") ? container
    : container.querySelector("#map-dialog") ?? container.appendChild(document.createElement("dialog"));
  if (!dialog.id) dialog.id = "map-dialog";
  dialog.classList.add("map-dialog");
  dialog.setAttribute("aria-labelledby", "map-title");
  dialog.innerHTML = mapMarkup();

  const canvas = dialog.querySelector(".map-canvas");
  const surface = canvasSurface(canvas);
  const closeButton = dialog.querySelector(".map-close");
  const zoomIn = dialog.querySelector('[data-map-action="zoom-in"]');
  const zoomOut = dialog.querySelector('[data-map-action="zoom-out"]');
  const reset = dialog.querySelector('[data-map-action="reset"]');
  const scaleLine = dialog.querySelector(".map-scale-line");
  const scaleLabel = dialog.querySelector(".map-scale-label");

  let view = {};
  let zoom = 1;
  let fit = 1;
  let focusX = mapCenter.x;
  let focusZ = mapCenter.z;
  const pointers = new Map();
  let dragged = false;
  let tapStart = null;

  function project(x, z) {
    const scale = fit * zoom;
    return { x: surface.width / 2 + (x - focusX) * scale, y: surface.height / 2 + (z - focusZ) * scale };
  }

  function unproject(x, y) {
    const scale = fit * zoom;
    return { x: focusX + (x - surface.width / 2) / scale, z: focusZ + (y - surface.height / 2) / scale };
  }

  function clampFocus() {
    const scale = fit * zoom;
    const halfW = Math.min(worldWidth / 2, surface.width / (2 * scale));
    const halfH = Math.min(worldHeight / 2, surface.height / (2 * scale));
    const margin = 44 / scale;
    focusX = clamp(focusX, minX + halfW - margin, maxX - halfW + margin);
    focusZ = clamp(focusZ, minZ + halfH - margin, maxZ - halfH + margin);
  }

  function updateScale() {
    const scale = fit * zoom;
    const maxUnits = 66 / scale;
    const magnitude = 10 ** Math.floor(Math.log10(maxUnits));
    const unit = [5, 2, 1].find(n => n * magnitude <= maxUnits) * magnitude;
    scaleLine.style.width = `${unit * scale}px`;
    scaleLabel.textContent = `${unit.toLocaleString("en", { maximumFractionDigits: 2 })} units`;
    zoomOut.disabled = zoom <= 1;
    zoomIn.disabled = zoom >= maxZoom;
  }

  function draw() {
    if (!dialog.open || !surface.width || !surface.height) return;
    const { ctx } = surface;
    surface.begin();
    const layer = getMapLayer();
    const nw = project(minX, minZ);
    const se = project(maxX, maxZ);
    ctx.drawImage(layer.canvas, nw.x, nw.y, se.x - nw.x, se.y - nw.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(nw.x, nw.y, se.x - nw.x, se.y - nw.y);
    ctx.clip();
    drawGoalAreas(ctx, view, project);
    drawMapDetails(ctx, view, project, zoom);
    drawGoalFlags(ctx, view, project);
    drawVehicles(ctx, view, project);
    if (onMap(view.waypoint)) {
      const { x, y } = project(view.waypoint.x, view.waypoint.z);
      waypointMarker(ctx, x, y);
    }
    if (onMap(view.player)) {
      const { x, y } = project(view.player.x, view.player.z);
      playerMarker(ctx, x, y, view.player.facing);
    }
    ctx.restore();
  }

  function resize() {
    if (!dialog.open) return;
    surface.resize();
    if (!surface.width || !surface.height) return;
    const margin = Math.min(42, surface.width * 0.06, surface.height * 0.08);
    fit = Math.min((surface.width - margin * 2) / worldWidth, (surface.height - margin * 2) / worldHeight);
    clampFocus();
    updateScale();
    draw();
  }

  function reframe(from, to, nextZoom = zoom) {
    const anchor = unproject(from.x, from.y);
    const oldZoom = zoom;
    zoom = clamp(nextZoom, 1, maxZoom);
    const scale = fit * zoom;
    focusX = anchor.x - (to.x - surface.width / 2) / scale;
    focusZ = anchor.z - (to.y - surface.height / 2) / scale;
    clampFocus();
    if (zoom !== oldZoom) updateScale();
    draw();
  }

  function zoomBy(factor) {
    const center = { x: surface.width / 2, y: surface.height / 2 };
    reframe(center, center, zoom * factor);
  }

  // The dialog is CSS-zoomed by the UI size setting: the rect is in zoomed pixels while the surface (clientWidth)
  // is not, so convert the pointer into canvas pixels or taps land off the marker by the zoom factor.
  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (surface.width / rect.width || 1),
      y: (event.clientY - rect.top) * (surface.height / rect.height || 1),
    };
  }

  function hitMap(point) {
    if (onMap(view.waypoint)) {
      const pin = project(view.waypoint.x, view.waypoint.z);
      if (Math.hypot(pin.x - point.x, pin.y - 7 - point.y) <= 16) {
        onClearWaypoint?.();
        return;
      }
    }
    const position = unproject(point.x, point.y);
    if (onMap(position)) onSetWaypoint?.(position);
  }

  const midpoint = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const spacing = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);

  // No drag-to-pan: a tap pins a waypoint, a two-finger pinch zooms around the fingers.
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    dragged = pointers.size > 0;
    pointers.set(event.pointerId, localPoint(event));
    if (!dragged) tapStart = pointers.get(event.pointerId);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointers.has(event.pointerId)) return;
    const point = localPoint(event);
    if (pointers.size !== 2) {
      if (tapStart && Math.hypot(point.x - tapStart.x, point.y - tapStart.y) > 6) dragged = true; // a drag is not a tap
      return;
    }
    const before = [...pointers.values()];
    pointers.set(event.pointerId, point);
    const after = [...pointers.values()];
    const center = midpoint(after);
    reframe(center, center, zoom * Math.max(8, spacing(after)) / Math.max(8, spacing(before)));
  });

  function endPointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) return;
    if (event.type === "pointerup" && !dragged) hitMap(localPoint(event));
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(name, endPointer);

  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const point = localPoint(event);
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? surface.height : 1;
    reframe(point, point, zoom * Math.exp(-clamp(event.deltaY * unit, -300, 300) * 0.0026));
  }, { passive: false });

  canvas.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      hitMap({ x: surface.width / 2, y: surface.height / 2 });
    }
  });

  closeButton.addEventListener("click", close);
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  dialog.addEventListener("close", clearPointers);
  zoomIn.addEventListener("click", () => zoomBy(1.5));
  zoomOut.addEventListener("click", () => zoomBy(1 / 1.5));
  reset.addEventListener("click", () => {
    zoom = 1;
    focusX = mapCenter.x;
    focusZ = mapCenter.z;
    updateScale();
    draw();
  });
  new ResizeObserver(resize).observe(canvas);

  function open() {
    if (dialog.open) return;
    dialog.showModal();
    resize();
  }

  function clearPointers() {
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    dragged = false;
  }

  function close() {
    if (!dialog.open) return;
    clearPointers();
    dialog.close();
  }

  const mapView = {
    open,
    close,
    isOpen: () => dialog.open,
    render(nextView) {
      view = nextView ?? {};
      if (dialog.open) draw();
    },
    handleKey: event => handleMapKey(event, mapView),
  };
  return mapView;
}

/** Mount a north-up crop sharing the fold-out map's cached atlas. */
export function createMinimap(container) {
  const canvas = document.createElement("canvas");
  canvas.className = "minimap-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.setAttribute("role", "img");
  if (!container.hasAttribute("aria-label")) container.setAttribute("aria-label", "Minimap, north up");
  container.replaceChildren(canvas);

  const surface = canvasSurface(canvas);
  let view;
  let previous;

  function draw() {
    if (container.hidden || !hasPosition(view?.player) || !surface.width || !surface.height) return;
    const { ctx, width, height } = surface;
    const center = { x: width / 2, y: height / 2 };
    const diameter = Math.min(width, height);
    const radius = diameter / 2;
    const scale = diameter / localSpan;
    const { player } = view;
    const signature = [player.x, player.z, player.facing, view.waypoint?.x, view.waypoint?.z, view.rumour?.id, (view.pins ?? []).map(p => p.key).join(","),
      ...(view.vehicles ?? []).flatMap(v => [v.kind, v.x, v.z])].join("|");
    if (previous === signature) return;
    previous = signature;
    const layer = getMapLayer();
    const ppu = layer.pixelsPerUnit;
    function project(x, z) {
      return { x: center.x + (x - player.x) * scale, y: center.y + (z - player.z) * scale };
    }

    surface.begin();
    ctx.save();
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#e9d8b2";
    ctx.fillRect(0, 0, width, height);
    // Clip the requested source rectangle to the atlas while preserving the player's centre.
    const left = Math.max(minX, player.x - localSpan / 2);
    const top = Math.max(minZ, player.z - localSpan / 2);
    const right = Math.min(maxX, player.x + localSpan / 2);
    const bottom = Math.min(maxZ, player.z + localSpan / 2);
    if (right > left && bottom > top) {
      const origin = project(left, top);
      const w = right - left;
      const h = bottom - top;
      ctx.drawImage(layer.canvas, (left - minX) * ppu, (top - minZ) * ppu, w * ppu, h * ppu,
        origin.x, origin.y, w * scale, h * scale);
    }

    const rumour = rumourLocation(view.rumour);
    if (rumour) {
      const point = project(...rumour);
      const dx = point.x - center.x, dy = point.y - center.y;
      const distance = Math.hypot(dx, dy), rim = radius - 10;
      const factor = distance > rim ? rim / distance : 1;
      paintMapIcon(ctx, "rumour", center.x + dx * factor, center.y + dy * factor, 1.65);
    }
    drawGoalAreas(ctx, view, project);
    for (const pin of view.pins ?? []) { // pinned goals: a small flag, pinned to the rim when off the circle
      const spot = pin.point ?? pin.site;
      if (!spot) continue;
      const point = project(...spot), dx = point.x - center.x, dy = point.y - center.y, distance = Math.hypot(dx, dy), rim = radius - 9;
      const f = distance > rim ? rim / distance : 1;
      goalFlag(ctx, center.x + dx * f, center.y + dy * f + 4, 0.6);
    }
    drawVehicles(ctx, view, project, true);
    if (hasPosition(view.waypoint)) {
      const point = project(view.waypoint.x, view.waypoint.z);
      const dx = point.x - center.x;
      const dy = point.y - center.y;
      const distance = Math.hypot(dx, dy);
      const rim = radius - 7;
      if (distance > radius - 11) {
        ctx.lineWidth = 2;
        disk(ctx, center.x + dx * rim / distance, center.y + dy * rim / distance, 4.2, waypointInk, paperWhite);
      } else {
        waypointMarker(ctx, point.x, point.y, true);
      }
    }
    playerMarker(ctx, center.x, center.y, player.facing, true);
    ctx.font = "700 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1;
    disk(ctx, center.x, 11, 6.5, paperWhite, "#9d7b50");
    ctx.fillStyle = "#624938";
    ctx.fillText("N", center.x, 11);
    ctx.restore();
  }

  function resize() {
    if (container.hidden) return;
    surface.resize();
    previous = undefined;
    draw();
  }

  function setVisible(visible) {
    container.hidden = !visible;
    if (visible) resize();
  }

  new ResizeObserver(resize).observe(canvas);
  setVisible(true);
  return {
    render(nextView) { view = nextView; draw(); },
    setVisible,
  };
}

// The atlas stays in world coordinates with +Z pointing down the page.
const MAP_ART_DENSITY = 4;
const MAP_ART_INK = "#64492e";
const MAP_ART_PAPER = "#efe0ba";
const MAP_ART_SERIF = "Georgia, Cambria, serif";
let mapArtCache;

function mapArtRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function mapArtPath(points, { closed = false, rounded = false } = {}) {
  const shape = new Path2D();
  const first = points[0];
  const last = points.at(-1);
  shape.moveTo(...(rounded && closed ? [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2] : first));
  if (rounded) {
    for (let i = closed ? 0 : 1; i < (closed ? points.length : points.length - 1); i++) {
      const current = points[i];
      const next = points[(i + 1) % points.length];
      shape.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) / 2, (current[1] + next[1]) / 2);
    }
    if (!closed) shape.lineTo(...last);
  } else {
    for (const point of points.slice(1)) shape.lineTo(...point);
  }
  if (closed) shape.closePath();
  return shape;
}

function mapArtStroke(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function mapArtInside(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[i], [bx, bz] = polygon[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function paintMapPaper(ctx, bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const w = maxX - minX, h = maxZ - minZ;
  const wash = ctx.createRadialGradient(-32, -132, 32, -10, -75, h * 0.68);
  wash.addColorStop(0, "#f7e9c3");
  wash.addColorStop(0.7, MAP_ART_PAPER);
  wash.addColorStop(1, "#dfc898");
  ctx.fillStyle = wash;
  ctx.fillRect(minX, minZ, w, h);

  // Fine, seeded fibers on the page rather than a separate image.
  const roll = mapArtRandom(8765);
  for (let i = 0; i < 6900; i++) {
    const x = minX + roll() * w;
    const z = minZ + roll() * h;
    ctx.fillStyle = i % 3 ? "rgb(112 75 37 / 0.075)" : "rgb(255 249 227 / 0.23)";
    ctx.fillRect(x, z, 0.16 + roll() * 1.40, 0.15 + roll() * 0.31);
  }

  ctx.save();
  ctx.strokeStyle = "rgb(111 76 41 / 0.10)";
  ctx.lineWidth = 0.36;
  for (let x = minX + 40; x < maxX; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, minZ);
    ctx.lineTo(x, maxZ);
    ctx.stroke();
  }
  for (let z = minZ + 40; z < maxZ; z += 40) {
    ctx.beginPath();
    ctx.moveTo(minX, z);
    ctx.lineTo(maxX, z);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMapRegions(ctx) {
  const colors = {
    beach: "rgb(211 163 86 / 0.22)",
    woods: "rgb(125 145 87 / 0.14)",
    farBank: "rgb(158 132 150 / 0.16)", // heather
    westmoor: "rgb(102 140 128 / 0.16)", // marsh
    highlands: "rgb(139 124 102 / 0.18)",
    village: "rgb(228 170 113 / 0.13)",
    peaks: "rgb(139 124 102 / 0.14)",
    mountainLake: "rgb(165 157 124 / 0.15)",
  };
  for (const region of MAP.regions.slice().reverse()) {
    if (!colors[region.id]) continue;
    ctx.fillStyle = colors[region.id];
    ctx.fill(mapArtPath(region.poly, { closed: true, rounded: true }));
  }
}

// Islets (MAP.islands): a sandy ring with a green crown, in the same hand-drawn style as the beach.
function paintMapIslands(ctx) {
  for (const isl of MAP.islands ?? []) {
    const ring = mapArtPath(islandOutline(isl, 28), { closed: true, rounded: true });
    ctx.fillStyle = "#ead7a6";
    ctx.fill(ring);
    mapArtStroke(ctx, ring, "#f1e4be", 2.6);
    mapArtStroke(ctx, ring, "#8b988b", 0.8);
    const crown = mapArtPath(islandOutline({ ...isl, r: isl.r * isl.grass * 0.95 }, 20), { closed: true, rounded: true });
    ctx.fillStyle = "#b5c283";
    ctx.fill(crown);
    mapArtStroke(ctx, crown, "rgb(125 145 87 / 0.5)", 0.5);
  }
}

function paintMapPeak(ctx, x, z, halfWidth, height, tint) {
  const ridge = [
    [x - halfWidth, z], [x - halfWidth * 0.64, z - height * 0.38],
    [x - halfWidth * 0.39, z - height * 0.52], [x - halfWidth * 0.04, z - height],
    [x + halfWidth * 0.32, z - height * 0.59], [x + halfWidth * 0.52, z - height * 0.40],
    [x + halfWidth, z],
  ];
  ctx.fillStyle = tint;
  ctx.fill(mapArtPath(ridge, { closed: true }));
  mapArtStroke(ctx, mapArtPath(ridge), "#847255", 0.86);
  const shaded = [
    ridge[3], ridge[4], ridge[5], ridge[6], [x + halfWidth * 0.44, z - height * 0.09],
    [x + halfWidth * 0.29, z - height * 0.40], [x + halfWidth * 0.11, z - height * 0.38],
  ];
  const hatch = mapArtPath(shaded, { closed: true });
  ctx.save();
  ctx.clip(hatch);
  ctx.fillStyle = "rgb(110 95 76 / 0.13)";
  ctx.fill(hatch);
  for (let q = 0; q <= halfWidth * 1.65; q += 2.1) {
    mapArtStroke(ctx, mapArtPath([[x + q, z + 1], [x + q - halfWidth * 0.75, z - height]]), "#8f7e63", 0.48);
  }
  ctx.restore();
  mapArtStroke(ctx, mapArtPath([
    [x - halfWidth * 0.36, z - height * 0.47], [x - halfWidth * 0.19, z - height * 0.56],
    [x - halfWidth * 0.06, z - height * 0.47], [x + halfWidth * 0.09, z - height * 0.58],
  ]), "#a48d6d", 0.58);
}

function paintMapTerrain(ctx) {
  // Occasional grass and hillside marks leave room between the features.
  const roll = mapArtRandom(197);
  for (let i = 0; i < 125; i++) {
    const x = -154 + roll() * 308, z = -279 + roll() * 371;
    const size = 0.8 + roll() * 1.7;
    const marks = new Path2D();
    marks.moveTo(x - size, z);
    marks.quadraticCurveTo(x, z - size, x + size * 0.55, z);
    marks.moveTo(x + size * 0.4, z + size * 0.4);
    marks.quadraticCurveTo(x + size, z - size * 0.08, x + size * 1.65, z + size * 0.35);
    mapArtStroke(ctx, marks, "rgb(129 121 72 / 0.29)", 0.54);
  }

  const peaks = MAP.terrain.peaks.filter(peak => peak.h >= 14);
  for (const peak of peaks) {
    const baseZ = Math.max(MAP.bounds.minZ + 34, peak.z + 13);
    paintMapPeak(ctx, peak.x - peak.r * 0.53, baseZ - 3, peak.r * 0.59, peak.h * 0.43, "#d5c6a9");
  }
  for (const peak of peaks) {
    const baseZ = Math.max(MAP.bounds.minZ + 34, peak.z + 13);
    paintMapPeak(ctx, peak.x, baseZ + 1, peak.r * 0.57, peak.h * 0.72, "#e5d7b8");
  }
}

function paintMapTree(ctx, x, z, size, kind) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(size, size);
  const stump = mapArtPath([[0, -0.75], [0, 1.03]]);
  mapArtStroke(ctx, stump, "#746b43", 0.42);
  if (kind === "pine") {
    const needles = mapArtPath([
      [-1.4, 0], [-0.76, -0.94], [-1.13, -0.94], [0, -2.95], [1.13, -0.94], [0.76, -0.94], [1.4, 0],
    ], { closed: true });
    ctx.fillStyle = "#819167";
    ctx.fill(needles);
    mapArtStroke(ctx, needles, "#576848", 0.34);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -1.11, kind === "birch" ? 0.82 : 1.40, kind === "birch" ? 1.53 : 1.22, -0.10, 0, Math.PI * 2);
    ctx.fillStyle = kind === "birch" ? "#b3b480" : "#949f68";
    ctx.fill();
    ctx.strokeStyle = "#6c774e";
    ctx.lineWidth = 0.38;
    ctx.stroke();
  }
  ctx.restore();
}

function paintMapForests(ctx) {
  const roll = mapArtRandom(84129);
  for (const forest of MAP.forests) {
    ctx.fillStyle = "rgb(133 157 99 / 0.10)";
    ctx.fill(mapArtPath(forest.poly, { closed: true, rounded: true }));
    const xs = forest.poly.map(point => point[0]);
    const zs = forest.poly.map(point => point[1]);
    const spacing = 7.0 + Math.max(0, 2.35 - forest.density) * 2.1;
    for (let z = Math.min(...zs); z < Math.max(...zs); z += spacing) {
      for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) {
        const tx = x + roll() * spacing, tz = z + roll() * spacing;
        if (!mapArtInside(tx, tz, forest.poly)) continue;
        const kind = forest.kinds[Math.floor(roll() * forest.kinds.length)];
        paintMapTree(ctx, tx, tz, 0.96 + roll() * 0.7, kind);
      }
    }
  }
}

function paintMapWater(ctx, bounds) {
  const sea = MAP.water.find(water => water.kind === "sea");
  // The closing edge stays square to the sheet. Only soften the actual shoreline.
  const coast = sea.poly.slice(0, -2);
  const shore = mapArtPath(coast, { rounded: true });
  const seaShape = new Path2D(shore);
  seaShape.lineTo(bounds.maxX, bounds.maxZ);
  seaShape.lineTo(bounds.minX, bounds.maxZ);
  seaShape.closePath();
  const wash = ctx.createLinearGradient(0, coast[0][1] - 5, 0, bounds.maxZ);
  wash.addColorStop(0, "#a9c5c6");
  wash.addColorStop(1, "#8aadb9");
  ctx.fillStyle = wash;
  ctx.fill(seaShape);
  mapArtStroke(ctx, shore, "#e9cfa1", 6.1);
  mapArtStroke(ctx, shore, "#f1e4be", 3.1);
  mapArtStroke(ctx, shore, "#8b988b", 0.89);

  ctx.save();
  ctx.clip(seaShape);
  const swell = new Path2D(shore);
  ctx.translate(0, 5.2);
  mapArtStroke(ctx, swell, "rgb(246 236 191 / 0.56)", 1.05);
  ctx.translate(0, 3.3);
  mapArtStroke(ctx, swell, "rgb(83 131 149 / 0.38)", 0.66);
  ctx.translate(0, -8.5);
  const roll = mapArtRandom(58631);
  for (let i = 0; i < 52; i++) {
    const x = bounds.minX + roll() * (bounds.maxX - bounds.minX);
    const y = 104 + roll() * (bounds.maxZ - 100);
    const w = 3 + roll() * 9;
    const foam = new Path2D();
    foam.moveTo(x, y);
    foam.quadraticCurveTo(x + w * 0.2, y - 1.2, x + w * 0.5, y);
    foam.quadraticCurveTo(x + w * 0.8, y + 1.2, x + w, y - 0.22);
    mapArtStroke(ctx, foam, i % 3 ? "rgb(225 237 218 / 0.58)" : "rgb(88 134 152 / 0.44)", 0.61);
  }
  ctx.restore();

  for (const water of MAP.water) {
    if (water.kind === "sea") continue;
    if (water.poly) {
      const lake = mapArtPath(water.poly, { closed: true, rounded: true });
      ctx.fillStyle = "#a9c5c6";
      ctx.fill(lake);
      mapArtStroke(ctx, lake, "#e4d9af", 3.65);
      mapArtStroke(ctx, lake, "#799c9d", 1.15);
      ctx.save();
      ctx.clip(lake);
      const [x, z] = mapArtWaterPoint(water);
      for (const [dx, dz, w] of [[-13, -6, 9], [6, 9, 7], [13, -8, 8], [-4, 6, 7]]) {
        const ripple = new Path2D();
        ripple.moveTo(x + dx, z + dz);
        ripple.quadraticCurveTo(x + dx + w / 2, z + dz - 1.4, x + dx + w, z + dz);
        mapArtStroke(ctx, ripple, "#d9e1c9", 0.65);
      }
      ctx.restore();
    } else {
      const river = mapArtPath(water.path);
      mapArtStroke(ctx, river, "#cec699", water.width + 2.8);
      mapArtStroke(ctx, river, "#779da3", water.width);
      mapArtStroke(ctx, river, "#a4c4c7", water.width - 1.5);
      mapArtStroke(ctx, river, "rgb(227 233 214 / 0.52)", 0.65);
    }
  }
}

function paintMapRoads(ctx) {
  for (const road of MAP.roads) {
    const path = mapArtPath(road.points);
    if (road.kind === "road") {
      mapArtStroke(ctx, path, "#ae835b", Math.max(2.1, road.width * 0.66));
      mapArtStroke(ctx, path, "#d7b682", Math.max(1.1, road.width * 0.39));
    } else {
      ctx.setLineDash(road.kind === "trail" ? [3.05, 2.55] : [1.45, 1.85]);
      mapArtStroke(ctx, path, road.kind === "trail" ? "#927454" : "#b0946d", road.kind === "trail" ? 1.27 : 0.91);
      ctx.setLineDash([]);
    }
  }
  for (const { x, z, ry, length, width } of MAP.bridges) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-ry);
    ctx.fillStyle = "#bc9667";
    ctx.fillRect(-width / 2, -length / 2, width, length);
    const rail = new Path2D();
    for (const side of [-1, 1]) {
      rail.moveTo(side * width / 2, -length / 2);
      rail.lineTo(side * width / 2, length / 2);
    }
    mapArtStroke(ctx, rail, "#765a41", 0.78);
    for (let plank = -length / 2 + 1.1; plank < length / 2; plank += 2.05) {
      mapArtStroke(ctx, mapArtPath([[-width / 2, plank], [width / 2, plank]]), "#96724f", 0.40);
    }
    ctx.restore();
  }
}

const MAP_ART_BUILDINGS = {
  home: "house", permitOffice: "permit", generalStore: "fishMarket", tackleShop: "tackle",
  garage: "garage", lodge: "kiosk", hut: "kiosk", kiosk: "kiosk", hunterLodge: "lodge",
};
const MAP_ART_GLYPHS = {
  house: "M-3.1-.1 0-2.85 3.15-.1 M-2.45-.5v3h4.9v-3 M-.55 2.5V.75H.7V2.5",
  fishMarket: "M-3.3 0c1.6-2 3.75-2.15 5.2-.5l1.42-1.1v3.2L1.9.5C.4 2.15-1.7 2-3.3 0z M-1.64-.2h.08",
  tackle: "M-2.9 2.4 2.35-2.75q.9.65.65 2.55v1.13m-.08 0q1.15-.1.85 1.07m-6-.1.65.67",
  permit: "M-3.3-.9 0-2.95 3.3-.9z M-3.2 2.45h6.4 M-2-1v3.35 M0-1v3.35 M2-1v3.35",
  garage: "M-2.9 2.5V-2.2h5.8v4.7z M-1.8 2.4V-.75h3.6V2.4 M-1.8.4h3.6m-3.6 1h3.6",
  kiosk: "M-3-.55l.65-1.72h4.7L3-.55z M-2.45-.5v2.9m4.9-2.9v2.9M-2.4.85h4.8",
  lodge: "M-3.1-.2 0-3 3.1-.2M-2.4-.7V2.6h4.8V-.7M0-.3v2.9m-2.4-1.4h4.8",
  rumour: "M-2.65 2.5l.45-1.4a2.8 2.55 0 1 1 2.1 1.15z M-1-1.1h2m-2 1.4h1.2",
  dock: "M0-2.65v4.9 M-.9-1.5H.9 M-2.65-.15c0 1.55 1 2.55 2.65 2.55s2.65-1 2.65-2.55 M-3.2.55l.55-.9.85.45 M3.2.55l-.55-.9-.85.45",
  board: "M-2.75-2.35h5.5V1h-5.5z M-1.65 1v1.45m3.3-1v1.45 M-1.55-1.03h2.94m-2.94.95h2.36",
  viewpoint: "M-3 1.8l1.5-2.45.95 1.1L.85-2.7l2.2 4.5z M.28-1.2l.56.38.58-.52",
};

function paintMapIcon(ctx, kind, x, z, scale = 1) {
  const glyph = MAP_ART_GLYPHS[kind];
  if (!glyph) return;
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, 4.85, 0, Math.PI * 2);
  ctx.fillStyle = kind === "rumour" ? "#f8cf82" : "#fbebc5";
  ctx.fill();
  ctx.strokeStyle = kind === "dock" ? "#607f86" : "#aa8a5e";
  ctx.lineWidth = 0.6;
  ctx.stroke();
  const mark = kind === "dock" || kind === "fishMarket" ? "#527482" : kind === "tackle" ? "#925844" : MAP_ART_INK;
  mapArtStroke(ctx, new Path2D(glyph), mark, 0.72);
  ctx.restore();
}

function paintMapPlaces(ctx) {
  for (const building of MAP.buildings) {
    const isPier = building.kind === "pier";
    ctx.save();
    ctx.translate(building.x, building.z);
    ctx.rotate(-building.ry);
    ctx.fillStyle = isPier ? "#af8a60" : "#bf9b74";
    ctx.fillRect(-building.w / 2, -building.d / 2, building.w, building.d);
    ctx.strokeStyle = "#967052";
    ctx.lineWidth = 0.5;
    ctx.strokeRect(-building.w / 2, -building.d / 2, building.w, building.d);
    ctx.restore();
    if (MAP_ART_BUILDINGS[building.kind]) {
      paintMapIcon(ctx, MAP_ART_BUILDINGS[building.kind], building.x, building.z);
    }
  }
  for (const poi of MAP.pois) {
    // Secret points never pass through the persistent drawing layer.
    if (poi.kind === "board" || poi.kind === "dock" || poi.kind === "viewpoint") {
      paintMapIcon(ctx, poi.kind, poi.x, poi.z);
    }
  }
}

// Label positions sit in margins and clearings instead of over crossroads and symbols.
const MAP_ART_LABELS = {
  peaks: [0, -291, 9.0],
  mountainLake: [58, -274, 8.3],
  mountainRiver: [93, -76, 8.0, -Math.PI / 2],
  woods: [-66, -119, 10.1],
  forestLake: [-100, -61, 8.05],
  village: [-1, 59, 10.3],
  westmoor: [-118, -8, 7.7],
  highlands: [-92, -246, 8.1],
  beach: [48, 89.5, 8.6],
  ocean: [-7, 126, 10.2],
  farBank: [143, -90, 8.1, -Math.PI / 2],
};

function makeMapArtLabels() {
  const labels = [];
  for (const region of MAP.regions) {
    if (!MAP_ART_LABELS[region.id]) continue;
    const [x, z, size, tilt = 0] = MAP_ART_LABELS[region.id];
    labels.push(makeMapArtLabel(region.name, region.id, x, z, size, tilt, region.biome === "sea"));
  }
  labels.push(makeMapArtLabel("Village Pond", "village", -51, 35, 7.5));
  labels.push(makeMapArtLabel("Forest River", "woods", 49, -140, 7.55, 0.18));
  return labels;
}

function makeMapArtLabel(name, region, x, z, size, tilt = 0, isSea = false) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = "italic 600 " + size + "px " + MAP_ART_SERIF;
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(name).width + 4);
  const height = Math.ceil(size * 1.6);
  canvas.width = width * MAP_ART_DENSITY;
  canvas.height = height * MAP_ART_DENSITY;
  ctx.scale(MAP_ART_DENSITY, MAP_ART_DENSITY);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = isSea ? "rgb(188 209 198 / 0.82)" : "rgb(246 232 193 / 0.80)";
  ctx.lineWidth = 1.6;
  ctx.strokeText(name, width / 2, height / 2);
  ctx.fillStyle = isSea ? "#405d69" : "#684b32";
  ctx.fillText(name, width / 2, height / 2);
  return { canvas, width, height, region, x, z, tilt };
}

function mapArtWaterPoint(water) {
  if (water.kind === "sea") {
    const { minX, maxX, maxZ } = MAP.bounds;
    return [minX + (maxX - minX) * 0.80, maxZ - 21];
  }
  if (water.path) return water.path[Math.round((water.path.length - 1) * 0.51)];
  return water.poly.reduce(([x, z], [px, pz]) => [x + px / water.poly.length, z + pz / water.poly.length], [0, 0]);
}

function getMapLayer() {
  if (mapArtCache) return mapArtCache;
  const bounds = MAP.bounds;
  const pixelsPerUnit = MAP_ART_DENSITY;
  const canvas = document.createElement("canvas");
  canvas.width = (bounds.maxX - bounds.minX) * pixelsPerUnit;
  canvas.height = (bounds.maxZ - bounds.minZ) * pixelsPerUnit;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(pixelsPerUnit, 0, 0, pixelsPerUnit, -bounds.minX * pixelsPerUnit, -bounds.minZ * pixelsPerUnit);
  ctx.lineJoin = ctx.lineCap = "round";
  paintMapPaper(ctx, bounds);
  paintMapRegions(ctx);
  paintMapTerrain(ctx);
  paintMapForests(ctx);
  paintMapWater(ctx, bounds);
  paintMapIslands(ctx);
  paintMapRoads(ctx);
  paintMapPlaces(ctx);
  ctx.strokeStyle = "rgb(109 75 44 / 0.31)";
  ctx.lineWidth = 0.85;
  ctx.strokeRect(bounds.minX + 0.46, bounds.minZ + 0.46,
    bounds.maxX - bounds.minX - 0.92, bounds.maxZ - bounds.minZ - 0.92);

  mapArtCache = {
    canvas, pixelsPerUnit, labels: makeMapArtLabels(),
    locks: MAP.water.filter(water => water.location !== "lake").map(water => ({
      id: water.location, point: mapArtWaterPoint(water),
    })),
    secrets: MAP.pois.filter(poi => poi.kind === "secret"),
  };
  return mapArtCache;
}

function paintMapLock(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 7.3, 0, Math.PI * 2);
  ctx.fillStyle = "#efe4c3";
  ctx.fill();
  ctx.strokeStyle = "#8b7757";
  ctx.lineWidth = 0.68;
  ctx.stroke();
  const lock = new Path2D("M-2.25-0.7v-1.2a2.25 2.25 0 0 1 4.5 0v1.2");
  ctx.lineCap = "round";
  mapArtStroke(ctx, lock, "#5e503c", 1.12);
  ctx.fillStyle = "#715e44";
  ctx.beginPath();
  ctx.roundRect(-3.3, -0.9, 6.6, 4.8, 0.9);
  ctx.fill();
  ctx.fillStyle = "#f4e3b8";
  ctx.fillRect(-0.45, 0.45, 0.9, 1.65);
  ctx.restore();
}

function paintMapSecret(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const glint = new Path2D("M0-7.5 2-2 7.5 0 2 2 0 7.5-2 2-7.5 0-2-2Z");
  ctx.fillStyle = "#c18a48";
  ctx.fill(glint);
  mapArtStroke(ctx, glint, "#fbebc5", 1.1);
  ctx.restore();
}

function paintMapMine(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const rock = new Path2D("M-8 6-6.5-2-3-6.5 3-7 6.8-2.5 8 6Z");
  ctx.fillStyle = "#a59a8a";
  ctx.fill(rock);
  mapArtStroke(ctx, rock, "#fbebc5", 1.1);
  const frame = new Path2D("M-4.6 6V-2.2H4.6V6");
  ctx.strokeStyle = "#7a5634";
  ctx.lineWidth = 1.8;
  ctx.stroke(frame);
  ctx.fillStyle = "#2d241d";
  ctx.fillRect(-3.4, -1.2, 6.8, 7.2);
  ctx.restore();
}

/** A project pier ({ x, z, w, d, ry } in world units, like projectDecks) as a small plank jetty with posts and a shadow on the water. */
function paintMapDeck(ctx, deck, project) {
  const spot = project(deck.x, deck.z);
  const k = project(1, 0).x - project(0, 0).x;
  const w = Math.max(deck.w * k, 2.4), d = deck.d * k;
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.rotate(-deck.ry);
  ctx.fillStyle = "rgba(60, 90, 100, 0.28)";
  ctx.fillRect(-w / 2 + 1, -d / 2 + 1.4, w, d);
  ctx.fillStyle = "#b8946a";
  ctx.fillRect(-w / 2, -d / 2, w, d);
  ctx.strokeStyle = "#f0dcae";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let y = -d / 2 + 2.2; y < d / 2 - 1; y += 2.2) { ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); }
  ctx.stroke();
  ctx.strokeStyle = "#7a5634";
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-w / 2, -d / 2, w, d);
  ctx.fillStyle = "#5e4128";
  for (const sx of [-w / 2, w / 2]) for (const sy of [-d / 2, d / 2]) ctx.fillRect(sx - 0.7, sy - 0.7, 1.4, 1.4);
  ctx.restore();
}

const rumourMarkers = new Map();
function rumourLocation(species) {
  if (!species) return null;
  if (rumourMarkers.has(species.id)) return rumourMarkers.get(species.id);
  const ground = HUNT_GROUNDS.find(g => g.id === species.grounds?.[0]);
  const region = ground && MAP.regions.find(r => r.id === ground.region);
  const water = MAP.water.find(w => w.location === species.location);
  // Mark the approach for offshore waters, which lie beyond the atlas.
  const approach = MAP.pois.find(p => p.id === (species.location === "trench" ? "trawler" : "docks"));
  const point = region ? mapArtWaterPoint(region) : water ? mapArtWaterPoint(water) : approach ? [approach.x, approach.z] : null;
  rumourMarkers.set(species.id, point);
  return point;
}

function drawMapDetails(ctx, view, project, zoom) {
  const { labels, locks, secrets } = getMapLayer();
  const rumour = rumourLocation(view.rumour);
  if (rumour) {
    const spot = project(...rumour);
    paintMapIcon(ctx, "rumour", spot.x, spot.y, 1.85);
  }
  const discovered = view.discoveredRegions;
  const scale = Math.min(2.2, project(1, 0).x - project(0, 0).x);
  for (const label of labels) {
    if (discovered && !discovered.includes(label.region)) continue;
    const spot = project(label.x, label.z);
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(label.tilt);
    ctx.drawImage(label.canvas, -label.width * scale / 2, -label.height * scale / 2,
      label.width * scale, label.height * scale);
    ctx.restore();
  }
  for (const { id, point } of locks) {
    if (view.permits?.includes(id)) continue;
    const spot = project(...point);
    paintMapLock(ctx, spot.x, spot.y);
  }
  for (const deck of view.decks || []) paintMapDeck(ctx, deck, project); // project piers: half-built is shorter, finished adds the end platform
  if (view.mine) { // the reopened Old Mine: a dark archway in a timber frame, named like the found secrets
    const spot = project(view.mine.x, view.mine.z);
    paintMapMine(ctx, spot.x, spot.y);
    ctx.save();
    ctx.font = "italic 600 12px " + MAP_ART_SERIF;
    ctx.textBaseline = "bottom";
    ctx.textAlign = "center";
    ctx.strokeStyle = MAP_ART_PAPER;
    ctx.lineWidth = 2.6;
    ctx.strokeText("Old Mine", spot.x, spot.y - 9);
    ctx.fillStyle = MAP_ART_INK;
    ctx.fillText("Old Mine", spot.x, spot.y - 9);
    ctx.restore();
  }
  for (const secret of secrets) {
    if (!view.secretsFound?.includes(secret.id)) continue;
    const spot = project(secret.x, secret.z);
    paintMapSecret(ctx, spot.x, spot.y);
    if (zoom >= 1.7) {
      ctx.save();
      ctx.font = "italic 12px " + MAP_ART_SERIF;
      ctx.textBaseline = "bottom";
      ctx.textAlign = "center";
      ctx.strokeStyle = MAP_ART_PAPER;
      ctx.lineWidth = 2.6;
      ctx.strokeText(secret.label, spot.x, spot.y - 7);
      ctx.fillStyle = MAP_ART_INK;
      ctx.fillText(secret.label, spot.x, spot.y - 7);
      ctx.restore();
    }
  }
}
