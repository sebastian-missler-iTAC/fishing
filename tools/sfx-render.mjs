// Offline renderer for the synthesized sound voices (the same { kind: "tone" | "noise", ... } lists that js/audio/sfx.js plays
// through Web Audio): oscillators with exponential envelopes, white/brown noise through RBJ biquads (Web Audio's definitions of
// lowpass with a dB resonance and a constant-peak bandpass), a stereo pan, and the level metrics tools/sfx-check.mjs asserts.
// Pure Node, no audio device. Used by sfx-check.mjs; a browser cross-check with a real OfflineAudioContext gave the same numbers.

export const SR = 48000;

export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The noise buffers of audio.js (white, and the brown one: one-pole filtered, x3.5). */
function noiseBuffer(seconds, brownian, rand) {
  const len = Math.floor(SR * seconds), d = new Float32Array(len);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = rand() * 2 - 1;
    if (brownian) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return d;
}

function biquadCoeffs(type, freq, q) {
  const f = Math.min(freq, SR * 0.49), w0 = 2 * Math.PI * f / SR, cos = Math.cos(w0), sin = Math.sin(w0);
  const qLin = type === "lowpass" ? Math.pow(10, q / 20) : Math.max(0.0001, q); // Web Audio: lowpass Q is in dB, bandpass Q is linear
  const alpha = sin / (2 * qLin), a0 = 1 + alpha;
  if (type === "lowpass") return [(1 - cos) / 2 / a0, (1 - cos) / a0, (1 - cos) / 2 / a0, -2 * cos / a0, (1 - alpha) / a0];
  if (type === "highpass") return [(1 + cos) / 2 / a0, -(1 + cos) / a0, (1 + cos) / 2 / a0, -2 * cos / a0, (1 - alpha) / a0];
  return [alpha / a0, 0, -alpha / a0, -2 * cos / a0, (1 - alpha) / a0]; // bandpass, 0 dB at the centre
}

/** exponentialRamp envelope as Web Audio does it: 0.0001 -> peak over `attack`, -> 0.0001 over `decay`. */
function envelope(tl, peak, attack, decay) {
  if (tl < 0) return 0;
  if (tl <= attack) return 0.0001 * Math.pow(peak / 0.0001, tl / attack);
  if (tl <= attack + decay) return peak * Math.pow(0.0001 / peak, (tl - attack) / decay);
  return 0.0001;
}

/**
 * Render a voice list to a stereo float buffer (`seconds` long). `rand` drives the noise start offsets and buffers.
 * Returns { L, R }, the bus-input signal (before the bus, master and limiter gains).
 */
export function renderVoices(voices, seconds = 0.5, rand = Math.random) {
  const n = Math.floor(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  const white = noiseBuffer(2, false, rand), brown = noiseBuffer(4, true, rand);
  for (const v of voices) {
    const t0 = v.t ?? 0, total = v.attack + v.decay, start = Math.floor(t0 * SR), end = Math.min(n, Math.floor((t0 + total + 0.05) * SR));
    // No panner (pan 0) keeps a mono source at unity per side; Web Audio's StereoPanner is equal power: cos / sin of (pan + 1) * pi / 4.
    const pan = Math.max(-1, Math.min(1, v.pan ?? 0)), ang = (pan + 1) * Math.PI / 4, gl = pan ? Math.cos(ang) : 1, gr = pan ? Math.sin(ang) : 1;
    let phase = 0, b = null, z1 = 0, z2 = 0, x1 = 0, x2 = 0, buf = null, pos = 0;
    if (v.kind === "noise") { buf = v.buffer === "brown" ? brown : white; pos = Math.floor(rand() * (buf.length - 0.5 * SR)); }
    let coef = null;
    for (let i = start; i < end; i++) {
      const tl = (i - start) / SR;
      const freqNow = v.kind === "tone"
        ? (v.glide ? v.freq * Math.pow(v.glide / v.freq, Math.min(1, tl / total)) : v.freq)
        : (v.sweep ? v.freq * Math.pow(v.sweep / v.freq, Math.min(1, tl / total)) : v.freq);
      let s;
      if (v.kind === "tone") {
        phase += 2 * Math.PI * freqNow / SR;
        const ph = phase % (2 * Math.PI);
        s = v.type === "triangle" ? 2 / Math.PI * Math.asin(Math.sin(ph)) : v.type === "sawtooth" ? ph / Math.PI - 1 : v.type === "square" ? (ph < Math.PI ? 1 : -1) : Math.sin(ph);
      } else {
        const inp = buf[pos++ % buf.length];
        if (!coef || (i - start) % 16 === 0) coef = biquadCoeffs(v.type ?? "bandpass", freqNow, v.q ?? 1);
        b = coef;
        s = b[0] * inp + b[1] * x1 + b[2] * x2 - b[3] * z1 - b[4] * z2;
        x2 = x1; x1 = inp; z2 = z1; z1 = s;
      }
      const g = s * envelope(tl, v.peak, v.attack, v.decay);
      L[i] += g * gl; R[i] += g * gr;
    }
  }
  return { L, R };
}

// --- Metrics -----------------------------------------------------------------------------------------------------
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
const peakOf = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

/**
 * Measure a rendered step. `gain` is the output gain after the bus (bus * master * limiter stage), so the dBFS values are what
 * reaches the speakers at the given slider. Duration: until the 5 ms RMS envelope last exceeds -30 dB below its maximum.
 */
export function measure({ L, R }, gain = 1) {
  const n = L.length, mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = (L[i] + R[i]) / 2;
  const peak = Math.max(peakOf(L), peakOf(R)), finite = L.every(Number.isFinite) && R.every(Number.isFinite);
  // 5 ms RMS envelope
  const win = Math.floor(0.005 * SR), env = [];
  for (let i = 0; i + win <= n; i += win) { let s = 0; for (let k = 0; k < win; k++) s += mono[i + k] ** 2; env.push(Math.sqrt(s / win)); }
  const emax = Math.max(...env);
  let last = 0; env.forEach((e, i) => { if (e > emax * Math.pow(10, -30 / 20)) last = i; });
  const durationMs = (last + 1) * 5, activeN = Math.min(n, (last + 1) * win);
  let sum2 = 0; for (let i = 0; i < activeN; i++) sum2 += mono[i] ** 2;
  const rms = Math.sqrt(sum2 / activeN);
  let dc = 0; for (let i = 0; i < n; i++) dc += mono[i]; dc /= n;
  // Spectrum of the active part
  const size = 16384, re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < activeN && i < size; i++) re[i] = mono[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.max(1, activeN - 1)));
  fft(re, im);
  let tot = 0, wsum = 0, hi = 0, low = 0;
  for (let k = 1; k < size / 2; k++) {
    const f = k * SR / size, e = re[k] ** 2 + im[k] ** 2;
    tot += e; wsum += e * f;
    if (f >= 2000 && f <= 5000) hi += e;
    if (f <= 600) low += e;
  }
  // Attack: loudest sample within the first 2 ms against the overall peak, and the first sample.
  const early = Math.floor(0.002 * SR); let earlyMax = 0; for (let i = 0; i < early; i++) earlyMax = Math.max(earlyMax, Math.abs(mono[i]));
  let t90 = 0; const ref = peakOf(mono); while (t90 < n && Math.abs(mono[t90]) < 0.9 * ref) t90++;
  return {
    finite, peakRaw: peak, peakDb: db(peak * gain), rmsDb: db(rms * gain), centroid: wsum / Math.max(tot, 1e-30),
    highShare: hi / Math.max(tot, 1e-30), lowShare: low / Math.max(tot, 1e-30), durationMs, dcRatio: Math.abs(dc) / Math.max(peak, 1e-9),
    earlyRatio: earlyMax / Math.max(ref, 1e-9), firstSample: Math.abs(mono[0]) / Math.max(ref, 1e-9), attackMs: t90 / SR * 1000,
  };
}
