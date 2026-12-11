// A standalone procedural mix. The caller owns the AudioContext and destination.
const BIOMES = ["village", "forest", "mountain", "river", "beach", "sea", "pond", "meadow", "home"];
const SURFACES = {
  gravel: { frequency: 1150, roll: 0.075 },
  grass: { frequency: 520, roll: 0.045 },
  wood: { frequency: 760, roll: 0.055 },
};
const BIOME_SURFACE = { village: "gravel", forest: "grass", mountain: "gravel", river: "grass", beach: "gravel", sea: "wood", pond: "wood" };
const MAX_VOICES = 28;
const rand = (min, max) => min + Math.random() * (max - min);
const unit = value => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
const proximity = (distance, reach) => Number.isFinite(distance) ? (1 - unit(distance / reach)) ** 2 : 0;

/**
 * Blend is the incoming biome's share, from 0 to 1. The outgoing biome is
 * remembered when the name changes. Use "pond" at a pond shore for village
 * ambience with local frogs. Distances use world units; Infinity means absent.
 */
export function createWorldAudio(ctx, destination, { ambience = true, effectsDestination = destination } = {}) {
  function gain(level, to) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(to);
    return node;
  }

  function filter(type, frequency, q, to) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  }

  let output = gain(0.75, destination);
  const effects = gain(0.75, effectsDestination);
  let biomeBuses = ambience ? Object.fromEntries(BIOMES.map(name => [name, gain(0, output)])) : {};
  const voices = new Set();
  const beds = [];
  let disposed = false, active = true;
  let biome, previousBiome, blend = 1;
  let bucket = "day", weather = "clear", wind = 0, waterfallNear = 0, riverNear = 0, rapids = 0;
  let windGust = 0.65, wave = 0, wash = 0, nextGust = 0, nextWave = 0;

  // One buffer serves every noise layer and transient, with independent offsets.
  let noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = rand(-1, 1);

  function noiseSource(to, time, loop = false, duration = 0) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = loop;
    source.connect(to);
    source.start(time, rand(0, noiseBuffer.duration - duration));
    return source;
  }

  function bed(type, frequency, q = 0.7) {
    const volume = gain(0, output);
    const color = filter(type, frequency, q, volume);
    const source = noiseSource(color, ctx.currentTime, true);
    beds.push({ source, color, volume });
    return { level: volume.gain, frequency: color.frequency };
  }

  let layers = ambience ? {
    leaves: bed("bandpass", 1400),
    village: bed("bandpass", 380, 0.5),
    air: bed("lowpass", 440),
    stream: bed("bandpass", 950),
    falls: bed("lowpass", 850),
    swell: bed("lowpass", 380),
    foam: bed("bandpass", 1550),
    rain: bed("bandpass", 2600, 0.45),
  } : null;

  const targets = new WeakMap();
  function smooth(param, value, seconds) {
    if (targets.get(param) === value) return;
    targets.set(param, value);
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, seconds);
  }

  function weight(name) {
    if (name === biome) return blend;
    return name === previousBiome ? 1 - blend : 0;
  }

  function mixBeds() {
    const { leaves, village, air, stream, falls, swell, foam, rain } = layers;
    const mountain = weight("mountain");
    const coast = weight("beach") * 0.75 + weight("sea");
    const river = Math.max(weight("river") * 0.55, riverNear);
    smooth(leaves.level, weight("forest") * (0.024 + wind * 0.022) * windGust, 0.35);
    smooth(village.level, (weight("village") + weight("pond")) * (bucket === "night" ? 0.004 : 0.018), 0.4);
    smooth(air.level, (1 - weight("home")) * (0.009 + mountain * 0.043 + wind * (0.06 + mountain * 0.047)) * windGust, 0.55);
    smooth(air.frequency, 330 + mountain * 350 + wind * 220, 0.55);
    smooth(stream.level, river * (0.038 + rapids * 0.088), 0.3);
    smooth(stream.frequency, 720 + rapids * 1150, 0.3);
    smooth(falls.level, waterfallNear * 0.18, 0.35);
    smooth(falls.frequency, 650 + waterfallNear * 770, 0.4);
    smooth(swell.level, coast * (0.028 + wave * 0.19), 0.25);
    smooth(foam.level, coast * wash * (0.021 + weight("beach") * 0.02), 0.28);
    const wet = weather === "storm" ? 0.068 : weather === "rain" ? 0.043 : 0;
    smooth(rain.level, wet * (1 - weight("home") * 0.7), 1.2);
    smooth(rain.frequency, 2600 - weight("home") * 1800, 0.5);
  }

  function releaseVoice(voice, stop = false) {
    voices.delete(voice);
    voice.source.onended = null;
    if (stop) voice.source.stop();
    for (const node of voice.nodes) node.disconnect();
  }

  function play(to, {
    frequency, end = frequency, level, attack = 0.012, decay = 0.18, delay = 0,
    shape = "sine", noise = false, filterType = "bandpass", q = 0.8, ambient = false,
    owner = null, pan = 0, strength = 1,
  }) {
    // Reserve room for player cues during wildlife and vehicle chatter.
    if (disposed || ctx.state === "closed" || voices.size >= (ambient ? MAX_VOICES - 8 : MAX_VOICES)) return;
    const time = ctx.currentTime + delay;
    const endTime = time + attack + decay;
    const panner = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      panner.connect(to);
    }
    const envelope = gain(0, panner || to);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * strength), time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);

    let source, color, pitch;
    if (noise) {
      color = filter(filterType, frequency, q, envelope);
      source = noiseSource(color, time, false, attack + decay);
      pitch = color.frequency;
    } else {
      source = ctx.createOscillator();
      source.type = shape;
      source.connect(envelope);
      source.start(time);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(frequency, time);
    if (end !== frequency) pitch.exponentialRampToValueAtTime(end, endTime);
    const voice = { source, owner, nodes: [source, envelope] };
    if (color) voice.nodes.push(color);
    if (panner) voice.nodes.push(panner);
    voices.add(voice);
    source.onended = () => releaseVoice(voice);
    source.stop(endTime);
  }

  function tone(to, frequency, end, level, options) {
    play(to, { frequency, end, level, ...options });
  }

  function rustle(to, frequency, end, level, options) {
    play(to, { frequency, end, level, ...options, noise: true });
  }

  function splashJump(to, options) {
    rustle(to, 2550, 490, 0.22, { ...options, filterType: "lowpass", attack: 0.034, decay: 0.55 });
    tone(to, 255, 75, 0.12, { ...options, attack: 0.03, decay: 0.24 });
    rustle(to, 1740, 820, 0.064, { ...options, delay: 0.18, attack: 0.045, decay: 0.39 });
  }

  const wildlife = {
    songbird(to, options) {
      const pitch = rand(1400, 2460);
      tone(to, pitch, pitch * 1.42, 0.027, { ...options, decay: 0.11 });
      tone(to, pitch * 1.55, pitch * 0.92, 0.022, { ...options, delay: 0.15, decay: 0.18 });
      if (Math.random() < 0.5) tone(to, pitch * 1.1, pitch * 1.26, 0.018, { ...options, delay: 0.34, decay: 0.09 });
    },
    woodpecker(to, options) {
      for (let i = 0; i < 5; i++) {
        rustle(to, rand(700, 1100), 470, 0.045 - i * 0.005, { ...options, delay: i * 0.064, attack: 0.004, decay: 0.045, q: 1.8 });
      }
    },
    eagle(to, options) {
      const pitch = rand(1250, 1650);
      tone(to, pitch, pitch * 1.4, 0.015, { ...options, attack: 0.11, decay: 0.16, shape: "triangle" });
      tone(to, pitch * 1.35, pitch * 0.62, 0.027, { ...options, delay: 0.19, attack: 0.09, decay: 0.54, shape: "triangle" });
    },
    marmot(to, options) {
      const pitch = rand(1950, 2380);
      tone(to, pitch, pitch * 1.23, 0.025, { ...options, attack: 0.045, decay: 0.22 });
      tone(to, pitch * 1.12, pitch * 0.85, 0.022, { ...options, delay: 0.24, attack: 0.028, decay: 0.16 });
    },
    gull(to, options) {
      const pitch = rand(840, 1160);
      for (let i = 0; i < 2; i++) {
        const call = { ...options, delay: i * 0.43, attack: 0.06, decay: 0.31 };
        tone(to, pitch, pitch * 0.58, 0.027, { ...call, shape: "triangle" });
        tone(to, pitch * 2.03, pitch * 1.12, 0.009, call);
      }
    },
    chatter(to, options) {
      for (let i = 0; i < 4; i++) {
        const pitch = rand(135, 250);
        const syllable = { ...options, delay: i * 0.15, attack: 0.06, decay: rand(0.09, 0.18) };
        tone(to, pitch, pitch * rand(0.78, 1.2), 0.008, { ...syllable, shape: "triangle" });
        rustle(to, rand(440, 780), 320, 0.027, syllable);
      }
    },
    bark(to, options) {
      const pitch = rand(215, 285);
      tone(to, pitch, 120, 0.035, { ...options, shape: "triangle", decay: 0.15 });
      rustle(to, 640, 320, 0.039, { ...options, decay: 0.13 });
      tone(to, pitch * 0.92, 135, 0.028, { ...options, delay: 0.24, shape: "triangle", decay: 0.16 });
    },
    creak(to, options) {
      tone(to, rand(145, 190), 105, 0.025, { ...options, attack: 0.13, decay: 0.48, shape: "triangle" });
      rustle(to, 690, 390, 0.028, { ...options, attack: 0.17, decay: 0.36, q: 2 });
    },
    cricket(to, options) {
      const pitch = rand(3250, 4300);
      for (let i = 0; i < 4; i++) {
        tone(to, pitch, pitch * 0.98, 0.012, { ...options, delay: i * 0.044, attack: 0.008, decay: 0.032 });
      }
    },
    owl(to, options) {
      const pitch = rand(260, 360);
      tone(to, pitch, pitch * 0.82, 0.03, { ...options, attack: 0.085, decay: 0.36 });
      tone(to, pitch * 0.94, pitch * 0.73, 0.027, { ...options, delay: 0.49, attack: 0.075, decay: 0.48 });
    },
    frog(to, options) {
      const pitch = rand(150, 210);
      for (let i = 0; i < 3; i++) {
        const croak = { ...options, delay: i * 0.19, decay: 0.09 };
        tone(to, pitch, pitch * 0.75, 0.027, { ...croak, shape: "triangle" });
        rustle(to, 380, 220, 0.027, { ...croak, q: 2.5 });
      }
    },
  };

  const calls = [
    { name: "songbird", places: ["forest", "river", "pond", "village"], times: ["dawn", "day", "dusk"], wait: [2, 6] },
    { name: "woodpecker", places: ["forest"], times: ["dawn", "day"], wait: [10, 23] },
    { name: "eagle", places: ["mountain"], times: ["day", "dusk"], wait: [13, 30] },
    { name: "marmot", places: ["mountain"], times: ["dawn", "day"], wait: [8, 19] },
    { name: "gull", places: ["beach", "sea"], times: ["dawn", "day", "dusk"], wait: [5, 15] },
    { name: "chatter", places: ["village", "pond"], times: ["dawn", "day", "dusk"], wait: [2, 7] },
    { name: "bark", places: ["village", "pond"], times: ["day", "dusk", "night"], wait: [13, 28] },
    { name: "creak", places: ["village", "pond"], times: ["dawn", "day", "dusk", "night"], wait: [5, 12] },
    { name: "cricket", places: ["village", "pond", "forest", "river"], times: ["dusk", "night"], wait: [0.65, 1.8] },
    { name: "owl", places: ["forest", "pond", "river"], times: ["night"], wait: [12, 29] },
    { name: "frog", places: ["pond"], times: ["night"], wait: [2, 6] },
  ];

  function scheduleCalls(now) {
    for (const call of calls) {
      const storm = weather === "storm" && ["songbird", "gull", "eagle", "woodpecker"].includes(call.name);
      if (storm || !call.times.includes(bucket) || !call.places.some(name => weight(name) > 0.04)) {
        call.next = undefined;
        continue;
      }
      call.next ??= now + rand(0.35, Math.min(6, call.wait[0]));
      if (now < call.next) continue;

      const place = call.places.reduce((louder, name) => weight(name) > weight(louder) ? name : louder);
      wildlife[call.name](biomeBuses[place], { ambient: true, pan: rand(-0.65, 0.65) });
      const pace = call.name === "songbird" ? { dawn: 0.6, day: 1, dusk: 1.8 }[bucket]
        : call.name === "cricket" && bucket === "dusk" ? 2.4 : 1;
      call.next = now + rand(...call.wait) * pace;
    }
  }

  function setBiome(name, amount = 1) {
    if (disposed || !BIOMES.includes(name)) return;
    if (name !== biome) {
      previousBiome = biome;
      biome = name;
    }
    blend = previousBiome ? unit(amount) : 1;
    if (ambience) {
      for (const place of BIOMES) smooth(biomeBuses[place].gain, weight(place), 0.35);
      mixBeds();
    }
    if (bikeMachine.graph) tuneBike(bikeMachine);
  }

  function setWaterfall(distance) {
    if (disposed || !ambience) return;
    waterfallNear = proximity(distance, 105);
    mixBeds();
  }

  function setRiverFlow(distance, intensity = 0) {
    if (disposed || !ambience) return;
    riverNear = proximity(distance, 68);
    rapids = unit(intensity);
    mixBeds();
  }

  function setWind(strength) {
    if (disposed || !ambience) return;
    wind = unit(strength);
    mixBeds();
  }

  function setTimeOfDay(time) {
    if (disposed || !ambience || !["dawn", "day", "dusk", "night"].includes(time) || time === bucket) return;
    bucket = time;
    mixBeds();
  }

  function setWeather(value) {
    if (disposed || !ambience || weather === value) return;
    weather = value;
    mixBeds();
  }

  function setActive(value) {
    if (disposed || !ambience || active === value) return;
    active = value;
    smooth(output.gain, active ? 0.75 : 0, 0.32);
    if (!active) for (const call of calls) call.next = undefined;
  }

  function wildlifeCue(name, { distance = 0, pan = 0 } = {}) {
    if (disposed || !ambience || !active) return;
    const strength = proximity(distance, 32);
    if (!strength) return;
    const options = { ambient: true, strength, pan: unit((pan + 1) / 2) * 2 - 1 };
    if (name === "marmot") {
      wildlife.marmot(output, options);
      calls.find(call => call.name === "marmot").next = ctx.currentTime + 12;
    } else if (name === "splashJump") splashJump(output, options);
  }

  // Vehicle loops have their own buses. A stop fades and then releases the entire
  // graph. Restarting during that fade retires the old graph immediately.
  const bikeMachine = { speed: 0, next: 0 };
  const truckMachine = { speed: 0, next: 0 };
  const boatMachine = { speed: 0, next: 0 };

  function vehicleGraph() {
    const bus = gain(0, effects);
    const roll = gain(0, bus);
    const color = filter("bandpass", 700, 0.8, roll);
    const tyres = noiseSource(color, ctx.currentTime, true);
    return { bus, roll, color, nodes: [tyres, color, roll, bus], sources: [tyres] };
  }

  function finishVehicle(graph) {
    clearTimeout(graph.retireTimer);
    for (const source of graph.sources) source.stop();
    for (const node of graph.nodes) node.disconnect();
  }

  function stopVehicle(machine, immediate = false) {
    for (const voice of voices) {
      if (voice.owner === machine) releaseVoice(voice, true);
    }
    if (immediate && machine.retiring) {
      finishVehicle(machine.retiring);
      machine.retiring = null;
    }
    const graph = machine.graph;
    if (!graph) return;
    machine.graph = null;
    if (immediate) {
      finishVehicle(graph);
      return;
    }
    smooth(graph.bus.gain, 0, 0.023);
    machine.retiring = graph;
    graph.retireTimer = setTimeout(() => {
      finishVehicle(graph);
      machine.retiring = null;
    }, 135);
  }

  function startVehicle(machine, configure) {
    if (disposed || machine.graph) return;
    if (machine.retiring) {
      finishVehicle(machine.retiring);
      machine.retiring = null;
    }
    machine.graph = vehicleGraph();
    machine.next = ctx.currentTime;
    configure(machine);
    smooth(machine.graph.bus.gain, 1, 0.045);
  }

  function bikeSurface(machine) {
    const dominant = blend >= 0.5 ? biome : previousBiome;
    return machine.surface ?? BIOME_SURFACE[dominant] ?? "gravel";
  }

  function tuneBike(machine) {
    const { frequency, roll } = SURFACES[bikeSurface(machine)];
    smooth(machine.graph.color.frequency, frequency + machine.speed * 310, 0.09);
    smooth(machine.graph.roll.gain, machine.speed * roll, 0.09);
  }

  function motor(graph, shape, level, lowpass) {
    const volume = gain(level, graph.bus);
    const color = filter("lowpass", lowpass, 0.65, volume);
    const source = ctx.createOscillator();
    source.type = shape;
    source.connect(color);
    source.start();
    graph.nodes.push(source, color, volume);
    graph.sources.push(source);
    return { pitch: source.frequency, level: volume.gain, cutoff: color.frequency };
  }

  function tuneTruck(machine) {
    const { speed, graph } = machine;
    const gear = Math.min(3, Math.floor(speed * 4));
    const rev = speed * 4 - gear;
    smooth(graph.engine.pitch, 58 + gear * 14 + rev * 43, 0.1);
    smooth(graph.engine.cutoff, 240 + rev * 460, 0.13);
    smooth(graph.engine.level, 0.08 + speed * 0.105, 0.09);
    smooth(graph.whine.pitch, 155 + gear * 62 + rev * 140, 0.14);
    smooth(graph.whine.level, speed * 0.026, 0.1);
    smooth(graph.roll.gain, speed * 0.11, 0.1);
    smooth(graph.color.frequency, 690 + speed * 640, 0.12);
  }

  function scheduleVehicles(now) {
    if (bikeMachine.graph && bikeMachine.speed > 0.025 && now >= bikeMachine.next) {
      const surface = bikeSurface(bikeMachine);
      const spacing = 0.29 - bikeMachine.speed * 0.213;
      const options = { ambient: true, owner: bikeMachine, attack: 0.005, decay: 0.041 };
      tone(bikeMachine.graph.bus, 1430, 950, 0.012 + bikeMachine.speed * 0.016, { ...options, shape: "triangle" });
      if (surface === "wood") tone(bikeMachine.graph.bus, 270, 180, 0.034, options);
      if (surface === "gravel") rustle(bikeMachine.graph.bus, rand(900, 1700), 580, 0.048, options);
      bikeMachine.next = now + spacing * rand(0.82, 1.18);
    }
    if (truckMachine.graph && truckMachine.speed > 0.08 && now >= truckMachine.next) {
      rustle(truckMachine.graph.bus, rand(680, 1360), 450, 0.038 + truckMachine.speed * 0.05, {
        ambient: true, owner: truckMachine, decay: 0.11,
      });
      truckMachine.next = now + rand(0.13, 0.45) / (0.65 + truckMachine.speed);
    }
  }

  const bike = {
    start() { startVehicle(bikeMachine, tuneBike); },
    // Optional surface overrides the biome default. Omit it to use the biome.
    setSpeed(speed, surface) {
      bikeMachine.speed = unit(speed);
      bikeMachine.surface = Object.hasOwn(SURFACES, surface) ? surface : undefined;
      if (bikeMachine.graph) tuneBike(bikeMachine);
    },
    bell() {
      const options = { owner: bikeMachine, decay: 0.48 };
      tone(effects, 1210, 1195, 0.085, options);
      tone(effects, 2480, 2450, 0.021, { ...options, decay: 0.29 });
    },
    stop() { stopVehicle(bikeMachine); },
  };

  const truck = {
    start() {
      startVehicle(truckMachine, machine => {
        machine.graph.engine = motor(machine.graph, "triangle", 0, 275);
        machine.graph.whine = motor(machine.graph, "sine", 0, 900);
        tuneTruck(machine);
      });
    },
    setSpeed(speed) {
      truckMachine.speed = unit(speed);
      if (truckMachine.graph) tuneTruck(truckMachine);
    },
    horn() {
      const options = { owner: truckMachine, attack: 0.056, decay: 0.29, shape: "triangle" };
      tone(effects, 247, 232, 0.095, options);
      tone(effects, 330, 311, 0.051, options);
    },
    door() {
      const options = { owner: truckMachine };
      tone(effects, 144, 106, 0.032, { ...options, shape: "triangle", attack: 0.055, decay: 0.14 });
      rustle(effects, 480, 200, 0.15, { ...options, delay: 0.18, filterType: "lowpass", decay: 0.12 });
      tone(effects, 240, 91, 0.11, { ...options, delay: 0.18, decay: 0.13 });
    },
    stop() { stopVehicle(truckMachine); },
  };

  // The outboard: a low triangle hum with a rough sawtooth burble under it; the hull's wash is the filtered noise bus every vehicle has.
  function tuneBoat(machine) {
    const { speed, graph } = machine;
    smooth(graph.engine.pitch, 48 + speed * 52, 0.14);
    smooth(graph.engine.cutoff, 190 + speed * 360, 0.14);
    smooth(graph.engine.level, 0.07 + speed * 0.09, 0.1);
    smooth(graph.burble.pitch, 24 + speed * 26, 0.14);
    smooth(graph.burble.level, 0.03 + speed * 0.05, 0.1);
    smooth(graph.roll.gain, 0.025 + speed * 0.17, 0.12);
    smooth(graph.color.frequency, 360 + speed * 820, 0.12);
  }
  const boat = {
    start() {
      startVehicle(boatMachine, machine => {
        machine.graph.engine = motor(machine.graph, "triangle", 0, 240);
        machine.graph.burble = motor(machine.graph, "sawtooth", 0, 150);
        tuneBoat(machine);
      });
    },
    setSpeed(speed) {
      boatMachine.speed = unit(speed);
      if (boatMachine.graph) tuneBoat(boatMachine);
    },
    horn() {
      const options = { owner: boatMachine, attack: 0.07, decay: 0.45, shape: "triangle" };
      tone(effects, 196, 188, 0.1, options);
      tone(effects, 262, 250, 0.055, options);
    },
    stop() { stopVehicle(boatMachine); },
  };

  const sfx = {
    castWhoosh(power) {
      const strength = unit(power);
      rustle(effects, 460 + strength * 520, 1350 + strength * 2450, 0.05 + strength * 0.12,
        { attack: 0.055 + strength * 0.035, decay: 0.17 + strength * 0.16 });
    },
    plop() {
      tone(effects, 460, 135, 0.145, { decay: 0.14 });
      rustle(effects, 1060, 630, 0.055, { filterType: "lowpass", decay: 0.18 });
    },
    landThud() {
      tone(effects, 216, 79, 0.14, { shape: "triangle", decay: 0.13 });
      rustle(effects, 550, 265, 0.11, { filterType: "lowpass", decay: 0.16 });
    },
    permitStamp() {
      tone(effects, 390, 172, 0.14, { shape: "triangle", attack: 0.005, decay: 0.083 });
      rustle(effects, 1400, 590, 0.089, { attack: 0.006, decay: 0.077 });
    },
    coinsKiosk() {
      [988, 1480, 1760, 1319].forEach((pitch, i) => {
        tone(effects, pitch, pitch * 0.99, 0.067 - i * 0.008,
          { delay: i * 0.055, attack: 0.006, decay: 0.23, shape: "triangle" });
      });
    },
    secretChime() {
      [523, 659, 784, 1047].forEach((pitch, i) => {
        tone(effects, pitch, pitch, 0.075 - i * 0.007, { delay: i * 0.09, attack: 0.026, decay: 0.73 });
      });
    },
    chestOpen() {
      tone(effects, 240, 128, 0.082, { shape: "triangle", decay: 0.095 });
      rustle(effects, 690, 380, 0.077, { delay: 0.13, attack: 0.08, decay: 0.32, q: 2 });
      tone(effects, 171, 210, 0.055, { delay: 0.19, attack: 0.07, decay: 0.27, shape: "triangle" });
    },
    bottleUncork() {
      tone(effects, 290, 760, 0.055, { shape: "triangle", attack: 0.035, decay: 0.12 });
      tone(effects, 530, 210, 0.105, { delay: 0.14, attack: 0.005, decay: 0.11 });
      rustle(effects, 1700, 770, 0.07, { delay: 0.14, decay: 0.14 });
    },
    paperUnfold() {
      [0, 0.1, 0.23].forEach((delay, i) => rustle(effects, 1350 + i * 320, 490, 0.087 - i * 0.013,
        { delay, attack: 0.03, decay: 0.16, q: 0.7 }));
    },
    splashJump() { splashJump(effects); },
  };

  let waveStart = ctx.currentTime;
  const timer = setInterval(() => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    scheduleVehicles(now);
    if (!ambience || !active) return;
    if (now >= nextGust) {
      windGust = rand(0.42, 1);
      nextGust = now + rand(1.7, 4.9);
    }
    if (now >= nextWave) {
      waveStart = now;
      nextWave = now + rand(4.5, 8.5);
    }
    const phase = (now - waveStart) / (nextWave - waveStart);
    wave = Math.sin(Math.PI * phase) ** 2;
    wash = Math.max(0, Math.sin(Math.PI * (phase - 0.22))) ** 5;
    mixBeds();
    scheduleCalls(now);
  }, 50);

  if (ambience) setBiome("village");

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearInterval(timer);
    stopVehicle(bikeMachine, true);
    stopVehicle(truckMachine, true);
    stopVehicle(boatMachine, true);
    for (const voice of voices) releaseVoice(voice, true);
    for (const { source, color, volume } of beds) {
      source.stop();
      source.disconnect();
      color.disconnect();
      volume.disconnect();
    }
    for (const bus of Object.values(biomeBuses)) bus.disconnect();
    output.disconnect();
    effects.disconnect();
    beds.length = 0;
    layers = biomeBuses = output = noiseBuffer = null;
  }

  return { setBiome, setWaterfall, setRiverFlow, setWind, setTimeOfDay, setWeather, setActive, wildlifeCue, bike, truck, boat, sfx, dispose };
}
