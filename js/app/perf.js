// Frame-time tools: a lap probe (CPU ms per frame section, for `cozy.perfReport()`) and the governor that lets
// "Scenery detail: Auto" follow the real frame rate. Pure logic, no DOM or Three.js.

const LEVELS = ["high", "low", "off"];

/** Per-section JS time of the frame loop: `begin()`, `lap(name)` after each section, `end()`. Keeps the last 240 frames. */
export function createProbe(size = 240) {
  const frames = [];
  let t0 = 0, last = 0, cur = null;
  return {
    begin() { t0 = last = performance.now(); cur = { total: 0 }; },
    lap(name) { if (!cur) return; const n = performance.now(); cur[name] = (cur[name] ?? 0) + (n - last); last = n; },
    end() {
      if (!cur) return;
      cur.total = performance.now() - t0;
      frames.push(cur); cur = null;
      if (frames.length > size) frames.shift();
    },
    /** Average and 95th percentile ms per section over the recorded frames. */
    report() {
      const keys = new Set(); for (const f of frames) for (const k in f) keys.add(k);
      const out = {};
      for (const k of keys) {
        const v = frames.map(f => f[k] ?? 0).sort((a, b) => a - b);
        out[k] = { avg: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), p95: +v[Math.floor(v.length * 0.95)].toFixed(2) };
      }
      return { frames: frames.length, ms: out };
    },
  };
}

/**
 * Steps the scenery detail down when the frame rate stays low, and back up (rarely) when it is steady at full speed.
 * Feed it every played frame with `sample(elapsedMs)`; `resume()` after a tab switch or any long stall.
 * `apply(level)` is called with "high" | "low" | "off" on a change, `onLower()` after a step down.
 * Only active while `enabled` (the "auto" setting): a manual choice is never touched.
 */
export function createGovernor({ apply, onLower, start = "high", lowFps = 45, lowSeconds = 5, steadyFps = 57, steadySeconds = 60, warmupMs = 3000 }) {
  let level = LEVELS.indexOf(start), enabled = false;
  let ceiling = 0; // never step up past this index (set when a step up did not hold)
  let acc = 0, frames = 0, warm = warmupMs, sinceChange = 0, lastUpAt = -Infinity, clock = 0;
  const buckets = [];
  const reset = () => { acc = 0; frames = 0; buckets.length = 0; warm = warmupMs; };
  return {
    get level() { return enabled ? LEVELS[level] : "manual"; },
    get enabled() { return enabled; },
    /** Switch auto mode on or off (on = start measuring from the current default level). */
    setEnabled(on, startLevel = start) { enabled = !!on; if (enabled) { level = Math.max(0, LEVELS.indexOf(startLevel)); ceiling = 0; sinceChange = 0; lastUpAt = -Infinity; } reset(); },
    resume() { reset(); },
    sample(ms) {
      if (!enabled) return;
      clock += ms; sinceChange += ms;
      if (ms > 500) { reset(); return; } // a stall (resume, big chunk build): not representative
      if (warm > 0) { warm -= ms; return; }
      acc += ms; frames++;
      if (acc < 1000) return;
      buckets.push(frames * 1000 / acc);
      acc = 0; frames = 0;
      if (buckets.length > steadySeconds) buckets.shift();
      const recent = buckets.slice(-lowSeconds);
      if (recent.length >= lowSeconds && recent.every(f => f < lowFps) && level < LEVELS.length - 1) {
        if (clock - lastUpAt < 120000) ceiling = level + 1; // we stepped up recently and it did not hold: stay down
        level++; sinceChange = 0; reset(); apply(LEVELS[level]); onLower?.(LEVELS[level]);
      } else if (buckets.length >= steadySeconds && buckets.every(f => f >= steadyFps) && level > ceiling && sinceChange >= 60000) {
        level--; sinceChange = 0; lastUpAt = clock; reset(); apply(LEVELS[level]);
      }
    },
  };
}
