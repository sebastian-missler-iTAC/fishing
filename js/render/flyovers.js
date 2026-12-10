// Ambient fly-overs: a light screen-space layer (one 2D canvas between the world and the HUD) with rare decorative events that cross
// the view at different depths: birds, a balloon, fireflies, gulls ... Rules and timing are in js/game/flyovers.js, the pictures in
// js/render/flyoverArt.js. The layer is driven by the frame loop (`update`): while no event is on screen the canvas is hidden and
// nothing is drawn. Depth is parallax: when the player walks, near events shift against the walking direction more than far ones.
// Pointer events never reach it. It pauses (and hides) with dialogs, menus, fishing and cutscenes, and is off with reduced motion.
import { createScheduler, durationOf, FLYOVER_BY_ID, MAX_ACTIVE } from "../game/flyovers.js";
import { waterAt } from "../game/terrain.js";
import { windAngle } from "../game/weather.js";
import { ART } from "./flyoverArt.js";

const LAYERS = {
  far: { sc: 0.9, al: 0.72, pf: 0.12 },
  mid: { sc: 1.1, al: 0.88, pf: 0.35 },
  near: { sc: 1.35, al: 0.96, pf: 0.9 },
};
const TONES = { dawn: "#f3dcc0", day: "#2c3340", dusk: "#f0c79a", night: "#9fb0d6" };
const PX_PER_UNIT = 1 / 34; // screen heights per world unit walked (about what the camera shows)
const WATER_RING = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [16, 0], [-16, 0], [0, 16], [0, -16]];

/**
 * `axes` = renderer.screenAxes() (the camera never turns, so once is enough). `update(dt, f)` is called every frame with
 * f = { paused, bucket, weather, area, biome, px, pz, day, timeMs } (a reused object).
 */
export function createFlyovers({ axes }) {
  const canvas = document.createElement("canvas");
  canvas.id = "flyovers"; canvas.hidden = true; canvas.setAttribute("aria-hidden", "true");
  document.getElementById("world").after(canvas);
  const c = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const slots = Array.from({ length: MAX_ACTIVE }, () => ({ on: false }));
  const sched = createScheduler();
  const ctx = { bucket: "day", weather: "clear", area: "land", biome: "village", water: null };
  const time = { day: 0, timeMs: 0 };
  let enabled = true, shown = false, waterTimer = 0, lastX = NaN, lastZ = NaN, cw = 0, ch = 0, dpr = 1, active = 0;

  const show = on => { if (on !== shown) { shown = on; canvas.hidden = !on; } };
  function fit() {
    const W = innerWidth, H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (W === cw && H === ch && canvas.width === Math.round(W * dpr)) return;
    cw = W; ch = H; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  function nearWater(x, z) {
    if (ctx.area === "offshore") return "sea";
    for (const [dx, dz] of WATER_RING) { const w = waterAt(x + dx, z + dz); if (w) return w.kind; }
    return null;
  }
  function clearAll() { for (const s of slots) s.on = false; active = 0; show(false); }

  function start(def, f) {
    const e = slots.find(s => !s.on) ?? slots[0];
    const L = LAYERS[def.layer], u = Math.max(0.7, Math.min(1.4, ch / 720));
    const wind = windAngle(f.day, f.timeMs), stormy = ctx.weather === "rain" || ctx.weather === "storm";
    Object.assign(e, {
      on: true, id: def.id, t: 0, dur: durationOf(def), dir: Math.random() < 0.5 ? 1 : -1, sc: L.sc * u, al: L.al, pf: L.pf, fade: 0.06,
      tone: TONES[ctx.bucket], ox: 0, oy: 0, alpha: 1, x: 0, y: 0, x0: 0, y0: 0, vx: 0, vy: 0,
      wind: stormy ? (axes.right.x * Math.cos(wind) + axes.right.z * Math.sin(wind) >= 0 ? 1 : -1) : 0,
    });
    ART[def.id].init(e, cw, ch);
    active = slots.reduce((n, s) => n + (s.on ? 1 : 0), 0);
    return e;
  }

  /** Test hook: starts an event by id right now, whatever the scheduler or the place says (`at` = 0..1 jumps into its course). */
  function trigger(id, at = 0) {
    const def = FLYOVER_BY_ID.get(id);
    if (!def) return false;
    const e = (fit(), start(def, time));
    e.t = at * e.dur;
    return true;
  }

  function update(dt, f) {
    if (!enabled || reduced.matches || f.area === "home" || f.area === "mine" || f.area === "trench") {
      if (active) clearAll();
      lastX = NaN;
      return;
    }
    if (f.paused) { show(false); lastX = NaN; return; } // frozen and out of sight while a dialog, menu or fishing is going on
    ctx.bucket = f.bucket; ctx.weather = f.weather; ctx.area = f.area; ctx.biome = f.biome;
    time.day = f.day; time.timeMs = f.timeMs;
    waterTimer -= dt;
    if (waterTimer <= 0) { waterTimer = 1.5; ctx.water = nearWater(f.px, f.pz); }
    const def = sched.tick(dt, ctx, active);
    if (def) { fit(); start(def, time); }
    if (!active) { lastX = NaN; show(false); return; }

    // Parallax: the screen shift of the player's last step, in px, applied against it (near events move more than far ones).
    let dx = 0, dy = 0;
    if (!Number.isNaN(lastX)) {
      const mx = f.px - lastX, mz = f.pz - lastZ;
      if (Math.abs(mx) + Math.abs(mz) < 3) { // a teleport or a ride across the map is not a step
        const k = ch * PX_PER_UNIT;
        dx = (mx * axes.right.x + mz * axes.right.z) * k; dy = -(mx * axes.up.x + mz * axes.up.z) * k * 0.7;
      }
    }
    lastX = f.px; lastZ = f.pz;
    fit();
    show(true);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cw, ch);
    for (const e of slots) {
      if (!e.on) continue;
      e.t += dt;
      if (e.t >= e.dur) { e.on = false; continue; }
      e.ox -= dx * e.pf; e.oy -= dy * e.pf;
      e.x = e.x0 + e.vx * e.t + e.ox; e.y = e.y0 + e.vy * e.t + e.oy;
      const edge = Math.max(0.01, e.dur * e.fade), env = Math.min(1, e.t / edge, (e.dur - e.t) / edge);
      e.alpha = e.al * env;
      c.save(); c.globalAlpha = e.alpha;
      ART[e.id].draw(c, e, cw, ch);
      c.restore();
    }
    active = slots.reduce((n, s) => n + (s.on ? 1 : 0), 0);
    if (!active) show(false);
  }

  return {
    update, trigger,
    clear: clearAll,
    setEnabled(on) { enabled = !!on; if (!enabled) clearAll(); },
    /** Ids of the events on screen (tests). */
    /** Parallax shift in px of the events on screen (tests). */
    get offsets() { return slots.filter(s => s.on).map(s => ({ id: s.id, ox: s.ox, oy: s.oy })); },
    get activeIds() { return slots.filter(s => s.on).map(s => s.id); },
    get context() { return { ...ctx }; },
  };
}
