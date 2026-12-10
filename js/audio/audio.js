// Web Audio: recorded music (assets/music/*.m4a, AAC 96 kbps, one playlist per time of day plus the title-screen loop),
// procedural nature ambience that follows the player's surroundings and the time of day, and synthesized sound
// effects. Volumes are tiny preferences in localStorage.

import { createWorldAudio } from "./worldAudio.js";
import { createSfx } from "./sfx.js";
import { soundscapeAt } from "../game/soundscape.js";

const PREFS_KEY = "driftwood-cove-audio";
// Slider value p (0..1) sets a bus gain of p^2 * VOLUME_RANGE * BUS_TRIM: the squared taper gives fine control at the quiet end.
// Defaults are a modest mix: music about -18 LUFS, effects peaking around -15 dBFS (steps around -30), ambience well under the
// music. The old scale-2 range (0.25, no taper) and the loud scale-3 build (3.2, sfx x2) are converted exactly, see loadPrefs.
const VOLUME_RANGE = 3;
const BUS_TRIM = { music: 1, sfx: 1.5, ambience: 0.8 };
const PREFS_SCALE = 4; // bumped whenever the slider mapping changed; older saved sliders are converted
const DEFAULT_PREFS = { music: 0.65, sfx: 0.7, ambience: 0.65, muted: false, scale: PREFS_SCALE };
// Older slider mappings: the bus gain (before the per-track music level) a stored value produced.
const OLD_GAIN = {
  2: (k, v) => v * 0.25 * (k === "music" ? 1.1 : 1), // scale 2: linear, range 0.25
  3: (k, v) => v * 3.2 * { music: 1.1, sfx: 2, ambience: 1 }[k], // scale 3: the loud build
};
const SCALE3_DEFAULTS = { music: 0.7, sfx: 0.5, ambience: 0.5 };
// Recorded tracks now play level-matched (TRACK_LEVEL, mean about 0.72); old sliders were set against the unmatched files.
const MEAN_TRACK_LEVEL = 0.72;

const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// Music playlists; a time of day plays its tracks in shuffled order. "menu" loops on the title screen.
const MUSIC_DIR = "assets/music/"; // relative to the page, so it works under any sub-path
export const PLAYLISTS = {
  menu: ["cozy-farming-village.m4a"],
  dawn: ["breakfast-in-the-orchard.m4a", "sunlit-turnip-path-2.m4a", "sunlit-turnip-path.m4a", "orchard-at-daybreak.m4a", "where-the-river-bends.m4a", "a-slow-turn-toward-dawn.m4a", "morning-on-the-ridge.m4a", "sunlight-through-pine.m4a"],
  day: ["the-winding-garden-path.m4a", "sunlit-turnip-path.m4a", "sunlit-turnip-path-2.m4a", "still-water-rhythm.m4a", "where-the-river-bends.m4a", "a-slow-turn-toward-dawn.m4a", "sunlight-through-pine.m4a"],
  dusk: ["cedar-hearth-loop.m4a", "cedar-hearth-loop-2.m4a", "last-light-over-the-orchard.m4a", "where-the-river-bends.m4a", "a-slow-turn-toward-dawn.m4a", "lanterns-by-the-pier.m4a"],
  night: ["after-the-candle-fades.m4a", "glowspore-cavern.m4a", "glowspore-cavern-2.m4a", "when-the-lanterns-dim.m4a", "midnight-at-the-willow-bank.m4a", "lanterns-by-the-pier.m4a"],
};
const BIOME_FADE = 3; // seconds to cross from one biome's ambience into the next
const NATURE_BIOMES = new Set(["village", "forest", "mountain", "river", "beach", "sea", "pond", "meadow", "home"]);
const CROSSFADE = 2.5; // seconds between tracks (time-of-day change, next track, leaving the title screen)
const TRACK_GAIN = 0.75; // level of the recorded music within the music bus
// Per-track gain that matches every file to about -16 LUFS integrated (measured with ffmpeg ebur128; files stay as they are,
// so no renames). Quiet tracks stay at 1: they already sit at the reference and their peaks leave no room. A new track
// is measured the same way; a missing entry plays at 1.
const TRACK_LEVEL = {
  "a-slow-turn-toward-dawn.m4a": 0.65, "after-the-candle-fades.m4a": 0.60, "breakfast-in-the-orchard.m4a": 0.62,
  "cedar-hearth-loop-2.m4a": 0.84, "cedar-hearth-loop.m4a": 0.95, "cozy-farming-village.m4a": 0.83,
  "glowspore-cavern-2.m4a": 1, "glowspore-cavern.m4a": 1, "lanterns-by-the-pier.m4a": 0.61,
  "last-light-over-the-orchard.m4a": 0.63, "midnight-at-the-willow-bank.m4a": 0.59, "morning-on-the-ridge.m4a": 0.61,
  "orchard-at-daybreak.m4a": 0.57, "still-water-rhythm.m4a": 0.62, "sunlight-through-pine.m4a": 0.58,
  "sunlit-turnip-path-2.m4a": 1, "sunlit-turnip-path.m4a": 0.90, "the-winding-garden-path.m4a": 0.59,
  "when-the-lanterns-dim.m4a": 0.58, "where-the-river-bends.m4a": 0.63,
};
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = v => Math.min(1, Math.max(0, v));


function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null");
    if (!saved) return { ...DEFAULT_PREFS };
    // Sliders saved on an older scale keep sounding the same on the new one (an untouched value of the loud scale-3 build
    // follows the new default).
    if (saved.scale !== PREFS_SCALE) {
      const from = saved.scale === 3 ? 3 : 2;
      for (const k of ["music", "sfx", "ambience"]) {
        if (typeof saved[k] !== "number") continue;
        if (!saved.scale) saved[k] = Math.min(1, saved[k] / 0.25); // the first version stored the raw gain
        if (from === 3 && saved[k] === SCALE3_DEFAULTS[k]) { saved[k] = DEFAULT_PREFS[k]; continue; }
        const gain = OLD_GAIN[from](k, saved[k]) / (k === "music" && from === 2 ? MEAN_TRACK_LEVEL : 1);
        saved[k] = Math.min(1, Math.sqrt(gain / (VOLUME_RANGE * BUS_TRIM[k])));
      }
    }
    return { ...DEFAULT_PREFS, ...saved, scale: PREFS_SCALE };
  } catch { return { ...DEFAULT_PREFS }; }
}
function savePrefs(p) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* preferences are optional */ }
}

export function createAudio() {
  const prefs = loadPrefs();
  let ctx = null;
  let world, soundingVehicle;
  const bus = {};
  let white, brown, reverb;
  let meterNode = null;
  const music = { key: null, deck: null, queue: {}, last: {} }; // queue: shuffled tracks left per key, last: track played last
  const timers = { crackle: 0, tick: 0, bell: 0, creak: 0, drip: 0, hum: 0 };
  const nature = { biome: undefined, blend: 1, last: 0 };

  // --- Graph ------------------------------------------------------------------------------
  function noiseBuffer(seconds, brownian) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brownian) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }
  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function filter(type, freq, q = 0.7, to) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (to) f.connect(to);
    return f;
  }
  function loop(buffer, to) {
    const s = ctx.createBufferSource();
    s.buffer = buffer; s.loop = true;
    s.connect(to);
    s.start(0, Math.random() * buffer.duration);
    return s;
  }

  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = self.AudioContext || self.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // master -> gentle compressor -> brick-wall style limiter -> speakers, so the louder defaults never clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.15;
    // Chrome's compressor adds automatic make-up gain (+2.3 dB for these settings, measured): take it out again so the limiter
    // changes no level below its threshold.
    const limiterOut = gain(0.77, ctx.destination);
    limiter.connect(limiterOut);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    comp.connect(limiter);
    const master = gain(0.9, comp);
    meterNode = ctx.createAnalyser();
    limiterOut.connect(meterNode);
    reverb = ctx.createConvolver();
    reverb.buffer = impulse(2.6);
    reverb.connect(gain(0.5, master));
    for (const [name, send] of [["music", 0], ["sfx", 0.12], ["ambience", 0.22]]) {
      bus[name] = gain(0, master);
      if (send) bus[name].connect(gain(send, reverb)); // recorded music already has its own room
    }
    world = createWorldAudio(ctx, bus.ambience, { effectsDestination: bus.sfx });
    white = noiseBuffer(2, false);
    brown = noiseBuffer(4, true);

    applyVolumes();
    // Hidden tab: pause everything (music would otherwise keep playing in the background).
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
  }

  function applyVolumes() {
    if (!ctx) return;
    for (const name of ["music", "sfx", "ambience"]) {
      bus[name].gain.setTargetAtTime(prefs.muted ? 0 : prefs[name] * prefs[name] * VOLUME_RANGE * BUS_TRIM[name], ctx.currentTime, 0.05);
    }
  }

  // --- Voices ---------------------------------------------------------------------------------
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function tone(to, { freq, type = "sine", t = ctx.currentTime, peak = 0.1, attack = 0.005, decay = 0.2, glide = null, pan = 0, detune = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + attack + decay);
    env(g, t, peak, attack, decay);
    let out = g;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    o.connect(g); out.connect(to);
    o.start(t); o.stop(t + attack + decay + 0.05);
  }
  function noise(to, { t = ctx.currentTime, peak = 0.1, attack = 0.005, decay = 0.1, type = "bandpass", freq = 1000, q = 1, sweep = null, pan = 0, buffer = white }) {
    const s = ctx.createBufferSource(), f = filter(type, freq, q), g = ctx.createGain();
    s.buffer = buffer;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + attack + decay);
    env(g, t, peak, attack, decay);
    let out = g;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    s.connect(f).connect(g); out.connect(to);
    s.start(t, Math.random() * (buffer.duration - 0.5)); s.stop(t + attack + decay + 0.05);
  }

  // --- Music ---------------------------------------------------------------------------------------
  /** Fade a deck out, then release its element and nodes. */
  function retire(deck, fade = CROSSFADE) {
    deck.retired = true;
    deck.gain.gain.cancelScheduledValues(ctx.currentTime);
    deck.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
    setTimeout(() => { deck.el.pause(); deck.el.removeAttribute("src"); deck.el.load(); deck.node.disconnect(); deck.gain.disconnect(); }, fade * 1000 + 500);
  }

  /** A random track of a playlist: every track once in shuffled order, then a fresh shuffle, never the same twice in a row. */
  function pickTrack(key) {
    const list = PLAYLISTS[key];
    let queue = music.queue[key];
    if (!queue?.length) {
      queue = music.queue[key] = [...list];
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue[queue.length - 1] === music.last[key]) [queue[0], queue[queue.length - 1]] = [queue[queue.length - 1], queue[0]];
    }
    return (music.last[key] = queue.pop());
  }

  /** Start a random next track of a playlist, crossfading from whatever plays now. */
  function startTrack(key) {
    const list = PLAYLISTS[key], track = pickTrack(key);
    if (music.deck) retire(music.deck);
    const el = new Audio(MUSIC_DIR + track);
    el.loop = list.length === 1;
    el.preload = "auto";
    const deck = { key, el, gain: gain(0, bus.music), node: ctx.createMediaElementSource(el), retired: false };
    deck.node.connect(deck.gain);
    deck.gain.gain.setTargetAtTime(TRACK_GAIN * (TRACK_LEVEL[track] ?? 1), ctx.currentTime + 0.05, CROSSFADE / 3);
    // Roll into another track of the playlist shortly before this one ends.
    el.addEventListener("timeupdate", () => {
      if (!deck.retired && !el.loop && el.duration - el.currentTime < CROSSFADE && music.deck === deck) startTrack(key);
    });
    el.addEventListener("ended", () => { if (!deck.retired && music.deck === deck) startTrack(key); });
    el.play().catch(err => console.warn("music could not start:", err.message));
    music.deck = deck;
  }

  function updateMusic(key) {
    if (music.key === key) return;
    music.key = key;
    startTrack(key);
  }

  // --- Sound effects -----------------------------------------------------------------------------------
  const S = () => bus.sfx;
  const extra = createSfx({ tone, noise, S, now: () => ctx.currentTime, brown: () => brown });
  const SFX = {
    ...extra,
    cast() { const t = ctx.currentTime; noise(S(), { t, peak: 0.12, freq: 500, sweep: 2600, q: 1.2, attack: 0.08, decay: 0.3 }); },
    plop() { const t = ctx.currentTime; tone(S(), { freq: 700, glide: 170, t, peak: 0.16, decay: 0.12 }); noise(S(), { t, peak: 0.06, type: "lowpass", freq: 900, decay: 0.2 }); },
    nibble() { const t = ctx.currentTime; tone(S(), { freq: 980, glide: 620, t, peak: 0.05, decay: 0.05 }); },
    bite() { const t = ctx.currentTime; for (let i = 0; i < 3; i++) tone(S(), { freq: 520 - i * 60, glide: 220, t: t + i * 0.09, peak: 0.14, decay: 0.08 }); tone(S(), { freq: 1320, t, peak: 0.05, decay: 0.12, type: "square" }); },
    hook(perfect) { const t = ctx.currentTime; noise(S(), { t, peak: 0.1, type: "highpass", freq: 2500, sweep: 6000, decay: 0.1 }); tone(S(), { freq: perfect ? 988 : 740, t: t + 0.05, peak: 0.08, decay: 0.15, type: "triangle" }); },
    reelTick() { noise(S(), { peak: 0.035, type: "highpass", freq: 4200, decay: 0.012 }); },
    creak() { tone(S(), { freq: 95, glide: 80, type: "sawtooth", peak: 0.025, attack: 0.05, decay: 0.25 }); },
    splash() { const t = ctx.currentTime; noise(S(), { t, peak: 0.16, type: "lowpass", freq: 2200, sweep: 500, decay: 0.5 }); },
    catch() { const t = ctx.currentTime; SFX.splash(); [72, 76, 79, 84].forEach((n, i) => tone(S(), { freq: midi(n), type: "triangle", t: t + 0.12 + i * 0.09, peak: 0.09, decay: 0.35 })); },
    discover() { const t = ctx.currentTime; [79, 83, 86, 91, 95].forEach((n, i) => tone(S(), { freq: midi(n), t: t + 0.55 + i * 0.07, peak: 0.05, decay: 0.5 })); },
    record() { const t = ctx.currentTime; [67, 72, 76, 79].forEach((n, i) => tone(S(), { freq: midi(n), type: "square", t: t + 0.5 + i * 0.1, peak: 0.03, decay: 0.3 })); },
    lose() { const t = ctx.currentTime; tone(S(), { freq: midi(64), type: "triangle", t, peak: 0.08, decay: 0.3 }); tone(S(), { freq: midi(59), type: "triangle", t: t + 0.22, peak: 0.08, decay: 0.5 }); },
    snap() { const t = ctx.currentTime; noise(S(), { t, peak: 0.25, type: "highpass", freq: 3000, decay: 0.05 }); tone(S(), { freq: 240, glide: 60, t, peak: 0.12, decay: 0.25, type: "sawtooth" }); SFX.lose(); },
    coin() { const t = ctx.currentTime; tone(S(), { freq: 1568, t, peak: 0.08, decay: 0.12 }); tone(S(), { freq: 2093, t: t + 0.07, peak: 0.08, decay: 0.3 }); tone(S(), { freq: 4186, t: t + 0.07, peak: 0.015, decay: 0.3 }); },
    buy() { SFX.coin(); const t = ctx.currentTime; [60, 64, 67, 72].forEach(n => tone(S(), { freq: midi(n), type: "triangle", t: t + 0.18, peak: 0.04, attack: 0.02, decay: 0.8 })); },
    unlock() { const t = ctx.currentTime; for (let i = 0; i < 3; i++) { tone(S(), { freq: 180, glide: 120, t: t + i * 0.18, peak: 0.13, decay: 0.07 }); noise(S(), { t: t + i * 0.18, peak: 0.08, freq: 1800, decay: 0.04 }); } [72, 76, 79, 84, 88].forEach((n, i) => tone(S(), { freq: midi(n), type: "triangle", t: t + 0.6 + i * 0.08, peak: 0.07, decay: 0.45 })); },
    levelup() { const t = ctx.currentTime; [60, 64, 67, 72, 76, 79].forEach((n, i) => tone(S(), { freq: midi(n), type: "triangle", t: t + i * 0.08, peak: 0.07, attack: 0.01, decay: 0.5 })); [84, 88].forEach((n, i) => tone(S(), { freq: midi(n), t: t + 0.52 + i * 0.1, peak: 0.04, decay: 0.9 })); },
    secondwind() { const t = ctx.currentTime; noise(S(), { t, peak: 0.1, freq: 400, sweep: 2400, q: 1, attack: 0.1, decay: 0.35 }); [67, 71, 74].forEach((n, i) => tone(S(), { freq: midi(n), type: "triangle", t: t + 0.12 + i * 0.07, peak: 0.07, decay: 0.35 })); },
    ui() { tone(S(), { freq: 880, peak: 0.04, decay: 0.04 }); },
    chime() { const t = ctx.currentTime; [76, 83].forEach((n, i) => tone(S(), { freq: midi(n), type: "triangle", t: t + i * 0.11, peak: 0.06, attack: 0.01, decay: 0.5 })); },
    hover() { tone(S(), { freq: 620, glide: 700, type: "triangle", peak: 0.03, attack: 0.008, decay: 0.05 }); },
    click() { const t = ctx.currentTime; tone(S(), { freq: 330, glide: 210, type: "triangle", t, peak: 0.12, decay: 0.07 }); tone(S(), { freq: 990, t: t + 0.015, peak: 0.035, decay: 0.07 }); },
    legendbite() { const t = ctx.currentTime; SFX.bite(); tone(S(), { freq: 55, glide: 41, type: "sawtooth", t, peak: 0.12, attack: 0.05, decay: 1.1 }); [83, 88, 95].forEach((n, i) => tone(S(), { freq: midi(n), t: t + 0.2 + i * 0.09, peak: 0.035, decay: 0.6 })); },
    legendcatch() { const t = ctx.currentTime; SFX.catch(); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(S(), { freq: midi(n), type: "square", t: t + 0.55 + i * 0.09, peak: 0.028, decay: 0.45 })); [48, 55, 60].forEach(n => tone(S(), { freq: midi(n), type: "triangle", t: t + 1.2, peak: 0.07, attack: 0.05, decay: 1.6 })); },
    ink() { const t = ctx.currentTime; noise(S(), { t, peak: 0.12, type: "lowpass", freq: 900, sweep: 200, attack: 0.02, decay: 0.45, buffer: brown }); tone(S(), { freq: 180, glide: 90, t, peak: 0.05, decay: 0.3 }); },
    grab() { const t = ctx.currentTime; tone(S(), { freq: 140, glide: 220, type: "triangle", t, peak: 0.09, attack: 0.03, decay: 0.35 }); noise(S(), { t: t + 0.05, peak: 0.05, freq: 500, q: 3, decay: 0.25 }); },
    glow() { const t = ctx.currentTime; [76, 83].forEach((n, i) => tone(S(), { freq: midi(n), t: t + i * 0.08, peak: 0.04, attack: 0.04, decay: 0.5 })); },
    charge() { const t = ctx.currentTime; noise(S(), { t, peak: 0.05, freq: 3000, q: 6, attack: 0.3, decay: 0.6 }); tone(S(), { freq: 220, glide: 660, type: "square", t, peak: 0.02, attack: 0.4, decay: 0.5 }); },
    jolt() { const t = ctx.currentTime; noise(S(), { t, peak: 0.16, freq: 2400, q: 0.8, decay: 0.25 }); tone(S(), { freq: 110, type: "square", t, peak: 0.06, decay: 0.25 }); },
    rage() { const t = ctx.currentTime; noise(S(), { t, peak: 0.14, type: "lowpass", freq: 300, sweep: 1400, attack: 0.05, decay: 0.5, buffer: brown }); tone(S(), { freq: 90, glide: 60, type: "sawtooth", t, peak: 0.1, decay: 0.6 }); },
    door() { const t = ctx.currentTime; tone(S(), { freq: 150, glide: 110, type: "sawtooth", t, peak: 0.03, attack: 0.08, decay: 0.35 }); tone(S(), { freq: 210, type: "triangle", t: t + 0.42, peak: 0.12, decay: 0.08 }); noise(S(), { t: t + 0.42, peak: 0.06, type: "lowpass", freq: 700, decay: 0.08 }); },
    crackle() { noise(S(), { peak: rand(0.01, 0.035), type: "bandpass", freq: rand(1800, 4200), q: 2, decay: rand(0.01, 0.03) }); },
    open() { tone(S(), { freq: 520, glide: 820, peak: 0.05, attack: 0.01, decay: 0.08 }); },
    denied() { const t = ctx.currentTime; tone(S(), { freq: 220, t, peak: 0.06, decay: 0.12, type: "triangle" }); tone(S(), { freq: 196, t: t + 0.12, peak: 0.06, decay: 0.18, type: "triangle" }); },
    thunder() {
      const t = ctx.currentTime + rand(0.4, 1.6); // light travels faster than sound
      noise(S(), { t, peak: 0.32, type: "lowpass", freq: 420, sweep: 70, attack: 0.08, decay: 2.8, buffer: brown });
      noise(S(), { t, peak: 0.07, type: "bandpass", freq: 900, sweep: 180, attack: 0.02, decay: 0.7 });
    },
    // Harpoon: a whale's spout, the throw's whoosh and a solid thunk when it strikes.
    spout() { const t = ctx.currentTime; noise(S(), { t, peak: 0.16, freq: 300, sweep: 2600, q: 0.6, attack: 0.15, decay: 1.0 }); tone(S(), { freq: 62, glide: 48, type: "sawtooth", t, peak: 0.08, attack: 0.2, decay: 1.4 }); },
    throw() { const t = ctx.currentTime; noise(S(), { t, peak: 0.12, freq: 900, sweep: 3200, q: 1.4, attack: 0.03, decay: 0.3 }); tone(S(), { freq: 330, glide: 180, type: "triangle", t, peak: 0.03, decay: 0.25 }); },
    harpoonhit() { const t = ctx.currentTime; tone(S(), { freq: 140, glide: 60, t, peak: 0.2, decay: 0.2, type: "triangle" }); noise(S(), { t, peak: 0.14, type: "lowpass", freq: 1600, sweep: 400, decay: 0.6 }); tone(S(), { freq: midi(67), type: "triangle", t: t + 0.12, peak: 0.05, decay: 0.3 }); },
    // Hunting: the bow's twang and swish, a rifle crack, an arrow striking wood or game, a bundle picked up.
    bowshot() { const t = ctx.currentTime; tone(S(), { freq: 330, glide: 150, type: "triangle", t, peak: 0.1, decay: 0.2 }); noise(S(), { t, peak: 0.05, type: "highpass", freq: 3800, sweep: 1500, decay: 0.08 }); },
    rifleshot() { const t = ctx.currentTime; noise(S(), { t, peak: 0.42, type: "lowpass", freq: 3000, sweep: 250, decay: 0.45 }); tone(S(), { freq: 80, glide: 40, type: "sine", t, peak: 0.4, decay: 0.3 }); },
    // A bear: the warning growl (low saw, rough noise) and the knock-down (a heavy thump and a rush of air).
    growl() { const t = ctx.currentTime; tone(S(), { freq: 96, glide: 58, type: "sawtooth", t, peak: 0.2, attack: 0.08, decay: 0.85 }); tone(S(), { freq: 141, glide: 83, type: "square", t, peak: 0.05, attack: 0.12, decay: 0.7, detune: 14 }); noise(S(), { t, peak: 0.16, type: "lowpass", freq: 700, sweep: 220, attack: 0.1, decay: 0.8, buffer: brown }); },
    maul() { const t = ctx.currentTime; tone(S(), { freq: 110, glide: 38, type: "sine", t, peak: 0.45, decay: 0.35 }); noise(S(), { t, peak: 0.3, type: "lowpass", freq: 1800, sweep: 200, attack: 0.01, decay: 0.45 }); tone(S(), { freq: 180, glide: 70, type: "sawtooth", t: t + 0.02, peak: 0.1, decay: 0.3 }); },
    // The Old Mine: water drips (each with two fading echoes), the stalker's tell, the roost bursting awake and a shot's echo.
    drip() {
      const t = ctx.currentTime, f = rand(900, 1700), p = rand(0.05, 0.1);
      for (let i = 0; i < 3; i++) tone(S(), { freq: f * (1 - i * 0.04), glide: f * 0.55, t: t + i * 0.23, peak: p / (1 + i * 1.8), decay: 0.07 + i * 0.03, pan: rand(-0.6, 0.6) });
    },
    stalk() { const t = ctx.currentTime; noise(S(), { t, peak: 0.07, type: "bandpass", freq: 420, sweep: 160, q: 1.6, attack: 0.5, decay: 1.1, buffer: brown }); tone(S(), { freq: 58, glide: 52, type: "sine", t, peak: 0.07, attack: 0.5, decay: 1 }); },
    burst() { const t = ctx.currentTime; for (let i = 0; i < 9; i++) noise(S(), { t: t + i * 0.06, peak: 0.07, type: "bandpass", freq: 2600 + rand(-500, 900), q: 3, attack: 0.01, decay: 0.12, pan: rand(-0.8, 0.8) }); },
    rifleecho() { const t = ctx.currentTime; for (let i = 1; i <= 3; i++) noise(S(), { t: t + i * 0.28, peak: 0.2 / (i + 0.5), type: "lowpass", freq: 900 / i, sweep: 150, decay: 0.55 }); },
    thud() { const t = ctx.currentTime; tone(S(), { freq: 130, glide: 50, type: "sine", t, peak: 0.22, decay: 0.16 }); noise(S(), { t, peak: 0.08, type: "lowpass", freq: 1200, sweep: 300, decay: 0.08 }); },
    pickup() { const t = ctx.currentTime; tone(S(), { freq: 520, glide: 540, type: "sine", t, peak: 0.08, decay: 0.12 }); tone(S(), { freq: 700, glide: 720, type: "sine", t: t + 0.09, peak: 0.08, decay: 0.14 }); },
    boat() { const t = ctx.currentTime; noise(S(), { t, peak: 0.18, type: "lowpass", freq: 400, sweep: 1500, attack: 0.4, decay: 1.4, buffer: brown }); tone(S(), { freq: 110, glide: 85, type: "sawtooth", t: t + 0.2, peak: 0.02, attack: 0.1, decay: 0.5 }); },
  };

  return {
    init,
    get state() { return ctx ? ctx.state : "not started"; },
    /** Output RMS level (0..1), used by automated checks. */
    level() {
      if (!meterNode) return 0;
      const d = new Float32Array(meterNode.fftSize);
      meterNode.getFloatTimeDomainData(d);
      return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
    },
    /** Highest absolute output sample in the current analyser window (for automated checks). */
    peak() {
      if (!meterNode) return 0;
      const d = new Float32Array(meterNode.fftSize);
      meterNode.getFloatTimeDomainData(d);
      return d.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    },
    get prefs() { return { ...prefs }; },
    /** Currently playing music file (for automated checks). */
    get track() { return music.deck ? music.deck.el.src.split("/").pop() : null; },
    setPref(name, value) { prefs[name] = value; savePrefs(prefs); applyVolumes(); },
    /** Names of every sound effect (for tools/sfx.html). */
    get sounds() { return Object.keys(SFX); },
    play(name, ...args) {
      if (!ctx || ctx.state !== "running" || prefs.muted || !prefs.sfx) return;
      try { SFX[name]?.(...args); } catch (err) { console.warn("sfx failed", name, err); }
    },
    /** A call or splash somewhere in the world (distance in world units, pan -1..1); ignored while muted or silent. */
    wildlifeCue(name, options) {
      if (ctx?.state === "running" && !prefs.muted && prefs.ambience > 0) world.wildlifeCue(name, options);
    },
    /** Biome whose ambience is playing (for automated checks). */
    get biome() { return nature.biome; },
    vehicleCue(id, cue) {
      if (ctx?.state === "running" && !prefs.muted && prefs.sfx) world[id]?.[cue]?.();
    },
    /**
     * Per-frame update. env: { menu, bucket, weather, area, biome, x, z, fightHeld, tension (0..1) }
     */
    update(env) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      if (soundingVehicle !== env.vehicle) {
        world[soundingVehicle]?.stop();
        soundingVehicle = env.vehicle;
        world[soundingVehicle]?.start();
      }
      if (soundingVehicle) world[soundingVehicle].setSpeed(env.vehicleSpeed, env.vehicleSurface);
      updateMusic(env.menu ? "menu" : env.bucket);
      // Ambience: worldAudio owns every nature layer (biome beds, water, wind, weather, wildlife calls).
      const cave = env.area === "mine", indoors = env.area === "home" || cave, sea = env.area === "offshore" || env.area === "trench";
      let biome = indoors ? "home" : sea ? "sea" : env.biome;
      if (!NATURE_BIOMES.has(biome)) biome = "meadow";
      const spots = indoors || sea ? null : soundscapeAt(env.x, env.z);
      if (biome === "village" && spots?.pond) biome = "pond";
      const first = nature.biome === undefined;
      if (biome !== nature.biome) { nature.biome = biome; nature.blend = first ? 1 : 0; }
      nature.blend = Math.min(1, nature.blend + Math.max(0, now - nature.last) / BIOME_FADE);
      nature.last = now;
      world.setBiome(nature.biome, nature.blend);
      world.setWaterfall(spots ? spots.waterfall : Infinity);
      world.setRiverFlow(spots ? spots.river : Infinity, spots ? spots.rapids : 0);
      world.setWind(cave ? 0 : env.area === "trench" ? 0.85 : sea ? Math.max(0.45, env.wind ?? 0) : env.wind ?? 0.25);
      world.setTimeOfDay(cave ? "night" : env.bucket);
      world.setWeather(cave ? "clear" : env.weather);
      world.setActive(!prefs.muted && prefs.ambience > 0);
      // The lit lighthouse rings a soft bell now and then, louder the closer you are (env.lighthouse 0..1, 0 when far or dark).
      if (env.lighthouse > 0.02 && now > timers.bell) { this.play("lighthouseBell", env.lighthouse); timers.bell = now + rand(7, 10); }
      if (prefs.muted || !prefs.ambience) return;
      if (cave) {
        // Underground: water drips in the dark, now and then a low shift of the rock. Nothing else.
        if (now > timers.drip) { this.play("drip"); timers.drip = now + rand(0.9, 3.8); }
        if (now > timers.hum) { this.play("stalk"); timers.hum = now + rand(25, 60); }
        if (env.fightHeld && now > timers.tick) { this.play("reelTick"); timers.tick = now + 0.07; }
        return;
      }
      if (indoors) {
        // Muffled indoors: only the fire crackles.
        if (now > timers.crackle) { this.play("crackle"); timers.crackle = now + rand(0.05, 0.5); }
        if (env.fightHeld && now > timers.tick) { this.play("reelTick"); timers.tick = now + 0.07; }
        return;
      }
      // Reel ratchet + line creak while fighting
      if (env.fightHeld && now > timers.tick) { this.play("reelTick"); timers.tick = now + 0.07; }
      if (env.tension > 0.78 && now > timers.creak) { this.play("creak"); timers.creak = now + rand(0.3, 0.6); }
    },
  };
}
