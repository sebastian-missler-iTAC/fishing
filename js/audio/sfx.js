// Extra synthesized sound effects (cellar, project goals, character creator, vehicle hits, footsteps by surface, lighthouse bell).
// `createSfx(h)` gets the voice helpers of audio.js: tone(to, opts), noise(to, opts), S() (the sfx bus), now() (context time),
// brown() (brown noise buffer). Every sound is short and soft, with a little random pitch and timing per play. Playing goes
// through audio.play(name), which already respects the SFX slider and mute.

const rand = (a, b) => a + Math.random() * (b - a);
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// Footsteps are background texture: the original step shape at 60% of its old peaks.
const STEP_LEVEL = 0.6;

export function createSfx({ tone, noise, S, now, brown }) {
  // A wooden knock: a short low sine/triangle thump plus a dull band of noise.
  const clunk = (t, freq, peak, pan = 0) => {
    tone(S(), { freq, glide: freq * 0.6, type: "triangle", t, peak, attack: 0.004, decay: 0.09, pan });
    noise(S(), { t, peak: peak * 0.45, type: "bandpass", freq: freq * 5, q: 1.1, attack: 0.004, decay: 0.05, pan });
  };
  // A soft click-chime: two sine partials.
  const ping = (t, freq, peak, decay = 0.25) => {
    tone(S(), { freq, t, peak, attack: 0.004, decay });
    tone(S(), { freq: freq * 2.76, t, peak: peak * 0.25, attack: 0.004, decay: decay * 0.5 });
  };

  /** Footsteps: the original soft step (pitch jitter only), with a slightly different knock and brush per surface. */
  const step = surface => {
    const t = now(), v = rand(0.85, 1.15), L = STEP_LEVEL;
    // Audible on small speakers: energy sits in the 250 Hz - 3 kHz range, soft attack, no harsh highs.
    const knock = (freq, peak) => tone(S(), { freq: freq * v, glide: freq * 0.7, type: "triangle", t, peak: peak * L, attack: 0.006, decay: 0.06 });
    const brush = (freq, q, peak, decay) => noise(S(), { t, peak: peak * L, type: "bandpass", freq: freq * v, q, attack: 0.012, decay });
    if (surface === "wood") { knock(320, 0.07); brush(1300, 1.2, 0.02, 0.04); }
    else if (surface === "path") { brush(1900, 1.1, 0.1, 0.05); brush(2900, 2, 0.035, 0.03); knock(240, 0.035); }
    else if (surface === "stone" || surface === "cave") { knock(270, 0.06); brush(2300, 1.4, 0.045, 0.035); }
    else if (surface === "sand") { brush(1200, 0.7, 0.11, 0.1); knock(200, 0.02); }
    else { brush(1500, 0.9, 0.09, 0.07); knock(220, 0.03); }
  };
  return {
    step,

    // Cellar: a creaking hatch that ends in a thud, the same backwards, and a soft wooden clunk for moving a catch.
    hatchOpen() {
      const t = now(), f = rand(0.92, 1.08);
      tone(S(), { freq: 120 * f, glide: 170 * f, type: "sawtooth", t, peak: 0.022, attack: 0.06, decay: 0.34 });
      tone(S(), { freq: 190 * f, glide: 140 * f, type: "triangle", t: t + 0.12, peak: 0.02, attack: 0.05, decay: 0.2 });
      noise(S(), { t, peak: 0.04, type: "bandpass", freq: 500, q: 2, attack: 0.1, decay: 0.3 });
      clunk(t + 0.46, 150 * f, 0.08);
    },
    hatchClose() {
      const t = now(), f = rand(0.92, 1.08);
      tone(S(), { freq: 170 * f, glide: 115 * f, type: "sawtooth", t, peak: 0.02, attack: 0.05, decay: 0.26 });
      noise(S(), { t, peak: 0.03, type: "bandpass", freq: 450, q: 2, attack: 0.08, decay: 0.22 });
      clunk(t + 0.32, 120 * f, 0.09);
      noise(S(), { t: t + 0.32, peak: 0.035, type: "lowpass", freq: 600, sweep: 200, decay: 0.16, buffer: brown() });
    },
    cellarMove() { clunk(now(), rand(190, 250), 0.1, rand(-0.2, 0.2)); },
    cellarBuy() {
      const t = now();
      for (let i = 0; i < 3; i++) noise(S(), { t: t + i * 0.16, peak: 0.07, type: "bandpass", freq: rand(700, 1100), sweep: 350, q: 1.2, attack: 0.03, decay: 0.12 });
      clunk(t + 0.5, 140, 0.06);
      ping(t + 0.6, midi(79), 0.05, 0.5);
    },

    // Project goals.
    pin() { const t = now(), f = rand(0.97, 1.04); ping(t, 1318 * f, 0.055, 0.18); ping(t + 0.06, 1760 * f, 0.04, 0.22); },
    unpin() { const t = now(), f = rand(0.97, 1.04); ping(t, 740 * f, 0.045, 0.14); noise(S(), { t, peak: 0.02, freq: 1800, q: 1, attack: 0.003, decay: 0.02 }); },
    projectHandIn() {
      const t = now();
      for (let i = 0; i < 3; i++) clunk(t + i * rand(0.1, 0.13), rand(150, 200) - i * 10, 0.07 - i * 0.01, rand(-0.2, 0.2));
      ping(t + 0.42, midi(84), 0.05, 0.5);
    },
    projectDone() {
      const t = now(), f = rand(0.99, 1.01);
      // A warm rising fanfare in G major (G4 B4 D5 G5), triangle voices over a soft held fifth; unlike levelup, it ends on a slow chord.
      [67, 71, 74, 79].forEach((n, i) => tone(S(), { freq: midi(n) * f, type: "triangle", t: t + i * 0.16, peak: 0.05, attack: 0.012, decay: 0.45 }));
      [55, 62, 67, 71].forEach(n => tone(S(), { freq: midi(n) * f, type: "sine", t: t + 0.64, peak: 0.03, attack: 0.04, decay: 1.4 }));
      ping(t + 0.64, midi(91) * f, 0.025, 1.2);
    },

    // Character creator and mirror.
    creatorTick(step = 0) {
      const f = 520 * Math.pow(1.045, Math.min(14, step)) * rand(0.99, 1.01); // pitch rises with the option's place in the row
      tone(S(), { freq: f, type: "triangle", peak: 0.04, attack: 0.003, decay: 0.045 });
    },
    creatorTab() { const t = now(); tone(S(), { freq: 392, t, type: "triangle", peak: 0.04, attack: 0.004, decay: 0.07 }); tone(S(), { freq: 523, t: t + 0.05, type: "triangle", peak: 0.04, attack: 0.004, decay: 0.09 }); },
    creatorDice() { const t = now(); for (let i = 0; i < 3; i++) { const f = rand(900, 1500); tone(S(), { freq: f, glide: f * 0.7, type: "triangle", t: t + i * 0.06 + rand(0, 0.015), peak: 0.04, attack: 0.002, decay: 0.03 }); noise(S(), { t: t + i * 0.06, peak: 0.03, freq: rand(2000, 3000), q: 1.5, attack: 0.002, decay: 0.025 }); } },
    creatorConfirm() { const t = now(); tone(S(), { freq: midi(72), type: "triangle", t, peak: 0.05, attack: 0.01, decay: 0.3 }); tone(S(), { freq: midi(79), type: "triangle", t: t + 0.13, peak: 0.05, attack: 0.01, decay: 0.6 }); tone(S(), { freq: midi(84), t: t + 0.13, peak: 0.02, decay: 0.6 }); },
    mirrorOpen() {
      const t = now();
      [88, 91, 95, 98].forEach((n, i) => tone(S(), { freq: midi(n) * rand(0.995, 1.005), t: t + i * 0.055, peak: 0.022, attack: 0.03, decay: 0.55, pan: rand(-0.5, 0.5) }));
      noise(S(), { t, peak: 0.015, type: "bandpass", freq: 3500, q: 3, attack: 0.1, decay: 0.4 });
    },

    // Vehicles: a dull thud and a short crunch (no yelp), and the bike's mount click.
    vehiclehit() {
      const t = now();
      tone(S(), { freq: 105, glide: 48, type: "sine", t, peak: 0.28, attack: 0.004, decay: 0.2 });
      noise(S(), { t, peak: 0.12, type: "lowpass", freq: 1100, sweep: 250, attack: 0.004, decay: 0.12 });
      noise(S(), { t: t + 0.03, peak: 0.05, type: "bandpass", freq: 1700, q: 1.2, attack: 0.004, decay: 0.05 });
    },
    mount() { const t = now(); clunk(t, rand(240, 290), 0.06); tone(S(), { freq: 1500, t: t + 0.04, peak: 0.02, decay: 0.04 }); },

    // The lit lighthouse: one soft bell, scaled by 0..1 (distance), at a low pitch that rings out slowly.
    lighthouseBell(strength = 1) {
      const t = now(), k = Math.min(1, Math.max(0, strength));
      if (k < 0.02) return;
      tone(S(), { freq: 196, t, peak: 0.018 * k, attack: 0.04, decay: 2.4 });
      tone(S(), { freq: 196 * 2.01, t, peak: 0.006 * k, attack: 0.04, decay: 1.4 });
      tone(S(), { freq: 196 * 3.02, t, peak: 0.002 * k, attack: 0.04, decay: 0.9 });
    },
  };
}
