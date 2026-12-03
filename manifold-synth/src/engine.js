import * as Tone from 'tone';

// ---------------------------------------------------------------------------
// MANIFOLD — self-playing industrial synth engine (Tone.js 14.8)
// One "shift" at a rusty plant = one pass through the musical form.
// ---------------------------------------------------------------------------

export const VOICES = [
  { id: 'drums', code: 'DRM-0054', name: 'Drum press' },
  { id: 'hammer', code: 'HMR-7054', name: 'Hammers' },
  { id: 'pump', code: 'PMP-0664', name: 'Pump' },
  { id: 'boiler', code: 'BLR-2054', name: 'Boiler' },
  { id: 'guitar', code: 'GTR-6606', name: 'Guitar' },
  { id: 'whistle', code: 'WSL-0234', name: 'Whistle' },
  { id: 'tubes', code: 'TUB-9954', name: 'Tubes' },
  { id: 'steam', code: 'STM-9774', name: 'Steam' },
];

export const SECTIONS = {
  intro: { name: 'Intro', label: 'Cold start', bars: 8, next: 'a' },
  a: { name: 'A', label: 'Production', bars: 16, next: 'build' },
  build: { name: 'Build', label: 'Pressure rising', bars: 8, next: 'climax' },
  climax: { name: 'Climax', label: 'Overload', bars: 8, next: 'outro' },
  outro: { name: 'Outro', label: 'Shutdown', bars: 8, next: 'bridge' },
  bridge1: { name: 'Bridge 1', label: 'Night watch', bars: 8, next: 'intro' },
  bridge2: { name: 'Bridge 2', label: 'Maintenance', bars: 4, next: 'a' },
};
export const FORM_ORDER = ['intro', 'a', 'build', 'climax', 'outro', 'bridge1', 'bridge2'];

// Keyboard for playing the theme yourself: E phrygian, E4..E5
export const KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
export const KEY_NOTES = [64, 65, 67, 69, 71, 72, 74, 76];
export const KEY_NAMES = ['E', 'F', 'G', 'A', 'B', 'C', 'D', 'E'];

const BPM = 128;
const SCALE = [0, 1, 3, 5, 7, 8, 10]; // E phrygian
// The musical statement: [step in 2-bar phrase, midi note, length in 16ths]
const THEME = [
  [0, 64, 4], [4, 67, 2], [6, 65, 2], [8, 64, 4], [12, 62, 2], [14, 64, 2],
  [16, 70, 6], [22, 69, 2], [24, 67, 2], [26, 65, 2], [28, 64, 4],
];
const RIFF = [0, 0, null, 0, 0, 0, 3, 0, 0, 0, null, 0, 1, 0, -2, 0];
const CHUG = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0];
const PROG = {
  intro: [0], a: [0, 0, -4, -2], build: [-4, -2, 1, 3], climax: [0, 1, 3, 6],
  outro: [0], bridge1: [0], bridge2: [0, 0, 1, 0],
};

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Randomization: nudge a note to a neighbouring scale degree
function bend(m) {
  const pc = (((m - 64) % 12) + 12) % 12;
  const i = SCALE.indexOf(pc);
  if (i < 0) return m;
  const j = i + (chance(0.5) ? 1 : -1);
  const oct = Math.floor((m - 64) / 12) + (j < 0 ? -1 : j > 6 ? 1 : 0);
  return 64 + oct * 12 + SCALE[(j + 7) % 7];
}

// Bit-depth crusher from a WaveShaper (no AudioWorklet). Parallel blend:
// the dry signal always passes, .wet is the gain of the crushed copy (a Param,
// so it can be ramped like any Tone effect's wet).
function makeCrusher(bits) {
  const input = new Tone.Gain(1);
  const output = new Tone.Gain(1);
  const half = 2 ** bits / 2;
  const shaper = new Tone.WaveShaper((x) => Math.round(x * half) / half, 4096);
  const wetGain = new Tone.Gain(0);
  input.connect(output);
  input.chain(shaper, wetGain, output);
  return { input, output, wet: wetGain.gain, connect(dest) { output.connect(dest); return this; } };
}

// Karplus-Strong guitar string from native nodes: a noise burst excites a
// delay line whose feedback runs through a lowpass (the "string").
function makeString(noise, dest) {
  const out = new Tone.Gain(0.8).connect(dest);
  const delay = new Tone.Delay(0.012, 0.05);
  // one-pole lowpass (IIR): no resonant peak, so loop gain stays below 1
  const damp = new Tone.OnePoleFilter(4200, 'lowpass');
  const fb = new Tone.Gain(0.98);
  const limit = new Tone.WaveShaper((x) => Math.tanh(x), 1024); // can never run away
  const excite = new Tone.AmplitudeEnvelope({ attack: 0.001, decay: 0.004, sustain: 1, release: 0.002 });
  noise.connect(excite);
  excite.connect(delay);
  delay.connect(damp);
  damp.chain(fb, limit, delay);
  damp.connect(out);
  return {
    pluck(f, t, muted) {
      const period = 1 / f;
      delay.delayTime.setValueAtTime(period, t);
      fb.gain.setValueAtTime(muted ? 0.78 : 0.985, t);
      excite.triggerAttackRelease(period, t);
    },
    stop() { fb.gain.cancelScheduledValues(0); fb.gain.value = 0; },
  };
}

// Small fixed round-robin voice pool. Tone's PolySynth allocates and disposes
// voices as it plays, and in testing its CPU cost kept growing over time.
function pool(n, make) {
  const voices = Array.from({ length: n }, make);
  let next = 0;
  return {
    voices,
    play(freqs, dur, t, v) {
      for (const f of freqs) { voices[next].triggerAttackRelease(f, dur, t, v); next = (next + 1) % n; }
    },
    releaseAll() { voices.forEach((x) => x.triggerRelease()); },
  };
}

export function createEngine() {
  // use the current context's clock (same as Tone.Transport live, but also works in Tone.Offline)
  const ctx = Tone.getContext();
  const T = ctx.transport;
  const Draw = ctx.draw;
  const listeners = new Set();
  const lastHit = {};
  const st = {
    section: 'intro', bar: 0, step: 0, loop: 0, rust: 0.15, pressure: 0.3,
    pending: null, running: false, bursts: 0, valves: {}, history: [],
  };
  VOICES.forEach((v) => { lastHit[v.id] = -1; st.valves[v.id] = true; });

  // ---- master chain: harder compression, parallel drive, crusher, stutter gate
  const limiter = new Tone.Limiter(-1).toDestination();
  const comp = new Tone.Compressor({ threshold: -26, ratio: 6, attack: 0.003, release: 0.1 }).connect(limiter);
  const drive = new Tone.Distortion({ distortion: 0.35, wet: 0.35 }).connect(comp);
  const crusher = makeCrusher(5).connect(drive);
  crusher.wet.value = 0.07;
  const gate = new Tone.Gain(1).connect(crusher.input);
  const bus = new Tone.Gain(0.62).connect(gate);
  const verb = new Tone.Reverb({ decay: 3.2, preDelay: 0.01, wet: 1 }).connect(bus);
  const ch = {};
  VOICES.forEach((v) => { ch[v.id] = new Tone.Gain(1).connect(bus); });
  const send = (node, amt) => { const g = new Tone.Gain(amt).connect(verb); node.connect(g); return g; };
  // kick ducks bass and guitars (pumping, KMFDM-style)
  const pumpDuck = new Tone.Gain(1).connect(ch.pump);
  const boilerDuck = new Tone.Gain(1).connect(ch.boiler);
  const guitarDuck = new Tone.Gain(1).connect(ch.guitar);

  // ---- voices ------------------------------------------------------------
  const kickDist = new Tone.Distortion(0.85).connect(ch.drums);
  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.035, octaves: 8, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.05 }, volume: -1,
  }).connect(kickDist);
  const clickHP = new Tone.Filter(3000, 'highpass').connect(ch.drums);
  const kickClick = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.0005, decay: 0.012, sustain: 0 }, volume: -10 }).connect(clickHP);

  const snareCrush = makeCrusher(4).connect(ch.drums);
  snareCrush.wet.value = 0.45;
  send(snareCrush.output, 0.5);
  const snareHP = new Tone.Filter(800, 'highpass').connect(snareCrush.input);
  const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.2, sustain: 0 }, volume: -3 }).connect(snareHP);
  const snareBody = new Tone.MembraneSynth({ pitchDecay: 0.01, octaves: 2, envelope: { attack: 0.001, decay: 0.1, sustain: 0 }, volume: -8 }).connect(snareCrush.input);
  // metal percussion from cheap 2-operator FM with inharmonic ratios (MetalSynth runs
  // 6 FM pairs per hit and was the biggest CPU cost in testing)
  const anvil = new Tone.FMSynth({
    harmonicity: 5.41, modulationIndex: 30, oscillator: { type: 'sine' }, modulation: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.14, sustain: 0, release: 0.05 },
    modulationEnvelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 }, volume: -14,
  }).connect(snareCrush.input);

  const hatHP = new Tone.Filter({ frequency: 7000, type: 'highpass', Q: 0.7 }).connect(ch.hammer);
  const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.045, sustain: 0 }, volume: -19 }).connect(hatHP);
  const clank = new Tone.FMSynth({
    harmonicity: 3.17, modulationIndex: 24, oscillator: { type: 'sine' }, modulation: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.3 },
    modulationEnvelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.2 }, volume: -15,
  }).connect(ch.hammer);
  send(clank, 0.7);
  const crackle = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.008, sustain: 0 }, volume: -28 }).connect(bus);

  const bassValve = new Tone.Filter({ frequency: 200, type: 'lowpass', rolloff: -24, Q: 3 }).connect(pumpDuck);
  const bassDist = new Tone.Distortion({ distortion: 0.85, oversample: '2x' }).connect(bassValve);
  const bass = new Tone.MonoSynth({
    oscillator: { type: 'fatsawtooth', count: 2, spread: 18 }, filter: { Q: 6, type: 'lowpass', rolloff: -24 },
    envelope: { attack: 0.002, decay: 0.1, sustain: 0.35, release: 0.05 },
    filterEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.2, release: 0.1, baseFrequency: 80, octaves: 4 }, volume: -9,
  }).connect(bassDist);
  const sub = new Tone.MonoSynth({
    oscillator: { type: 'square' }, filter: { type: 'lowpass', Q: 0 }, envelope: { attack: 0.002, decay: 0.1, sustain: 0.6, release: 0.05 },
    filterEnvelope: { baseFrequency: 160, octaves: 0 }, volume: -15,
  }).connect(pumpDuck);

  const gtrValve = new Tone.Filter({ frequency: 2200, type: 'lowpass', Q: 0.9 }).connect(boilerDuck);
  const gtrHP = new Tone.Filter(110, 'highpass').connect(gtrValve);
  const gtrCheb = new Tone.Chebyshev(3).connect(gtrHP);
  gtrCheb.wet.value = 0.3;
  const gtrDist = new Tone.Distortion({ distortion: 1, wet: 0.85 }).connect(gtrCheb);
  // one synth per chord tone (root, fifth, octave): a new chug cuts the last one, like palm muting
  const gtr = pool(3, () => new Tone.Synth({
    oscillator: { type: 'fatsawtooth', count: 2, spread: 30 }, envelope: { attack: 0.003, decay: 0.12, sustain: 0.5, release: 0.08 }, volume: -23,
  }).connect(gtrDist));

  // electric guitar: Karplus-Strong strings, double-tracked hard L/R,
  // pushed through a preamp into distortion, then a speaker-cabinet EQ
  const cabLP = new Tone.Filter({ frequency: 4200, type: 'lowpass', rolloff: -24 }).connect(guitarDuck);
  const cabPeak = new Tone.Filter({ frequency: 1600, type: 'peaking', Q: 1, gain: 5 }).connect(cabLP);
  const cabHP = new Tone.Filter(90, 'highpass').connect(cabPeak);
  const amp = new Tone.Distortion({ distortion: 1, oversample: '2x' }).connect(cabHP);
  const preamp = new Tone.Gain(4).connect(amp);
  const sides = [-0.75, 0.75].map((p) => new Tone.Panner(p).connect(preamp));
  const pickNoise = new Tone.Noise('white').start();
  const strings = sides.map((pan) => [0, 1].map(() => makeString(pickNoise, pan)));
  const feedback = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 1.4, decay: 0, sustain: 1, release: 0.8 }, volume: -38 }).connect(preamp);
  gtr.maxPolyphony = 12;

  const delay = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.35, wet: 0.22 }).connect(ch.whistle);
  send(delay, 0.3);
  const vib = new Tone.Vibrato(5.5, 0.08).connect(delay);
  const leadCheb = new Tone.Chebyshev(5).connect(vib);
  leadCheb.wet.value = 0.35;
  const leadDist = new Tone.Distortion(0.7).connect(leadCheb);
  const lead = new Tone.MonoSynth({
    portamento: 0.03, oscillator: { type: 'sawtooth' }, filter: { Q: 2, type: 'lowpass' },
    envelope: { attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.3 },
    filterEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.4, baseFrequency: 700, octaves: 3 }, volume: -18,
  }).connect(leadDist);

  const tubesOut = new Tone.Gain(1).connect(ch.tubes);
  send(tubesOut, 0.6);
  const tubes = pool(6, () => new Tone.FMSynth({
    harmonicity: 3.01, modulationIndex: 7, envelope: { attack: 0.004, decay: 2.2, sustain: 0.05, release: 2 },
    modulation: { type: 'square' }, modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 }, volume: -17,
  }).connect(tubesOut));

  const steamFilter = new Tone.Filter({ frequency: 800, type: 'bandpass', Q: 0.8 }).connect(ch.steam);
  send(steamFilter, 0.4);
  const steam = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 1.2, decay: 0.2, sustain: 1, release: 2.5 }, volume: -12 }).connect(steamFilter);
  const blast = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 1.6, sustain: 0 }, volume: -4 }).connect(steamFilter);

  // ---- helpers -----------------------------------------------------------
  const sixteenth = (t) => 60 / T.bpm.getValueAtTime(t) / 4; // tempo at the note's own time
  const hum = (t) => t + rnd(0, 0.004 + st.rust * 0.012); // humanize / wear
  const drop = () => chance(st.rust * 0.12); // worn machine skips hits
  const mark = (id, t) => { lastHit[id] = t; };
  const duck = (t) => {
    for (const d of [pumpDuck, boilerDuck, guitarDuck]) {
      d.gain.cancelScheduledValues(t);
      d.gain.setValueAtTime(0.3, t);
      d.gain.linearRampToValueAtTime(1, t + 0.14);
    }
  };
  // stutter: chop the whole mix into 32nds (glitch edit)
  function stutter(t, steps = 4) {
    const d = sixteenth(t) / 2;
    for (let i = 0; i < steps * 2; i += 1) {
      gate.gain.setValueAtTime(0, t + i * d + d * 0.5);
      gate.gain.setValueAtTime(1, t + (i + 1) * d);
    }
  }

  const P = {
    kick(t, v = 1) {
      if (drop()) return;
      kick.triggerAttackRelease(hz(28), '8n', t, v); kickClick.triggerAttackRelease('64n', t, v);
      duck(t); mark('drums', t);
    },
    snare(t, v = 1) {
      const h = hum(t);
      snare.triggerAttackRelease('16n', h, v); snareBody.triggerAttackRelease(hz(50), '16n', h, v * 0.8);
      if (v > 0.6) anvil.triggerAttackRelease(420, '32n', h, v * 0.7);
      mark('drums', t);
    },
    anvil(t, v = 0.9) { anvil.triggerAttackRelease(pick([310, 420, 560]), '16n', hum(t), v); mark('hammer', t); },
    hat(t, v = 0.7) { if (drop()) return; hat.triggerAttackRelease('32n', hum(t), v); mark('hammer', t); },
    clank(t, v = 0.8) { clank.triggerAttackRelease(pick([90, 130, 170, 220]) * (1 + rnd(-0.03, 0.03) * st.rust), '8n', hum(t), v); mark('hammer', t); },
    bass(t, m, v = 0.9, steps = 1) {
      if (drop()) return;
      const h = hum(t); const d = sixteenth(t) * steps * 0.9;
      bass.triggerAttackRelease(hz(m), d, h, v); sub.triggerAttackRelease(hz(m), d, h, v);
      mark('pump', t);
    },
    gtr(t, root, steps, v = 0.8) {
      const n = [hz(root), hz(root + 7), hz(root + 12)]; const h = hum(t); const d = sixteenth(t) * steps * 0.85;
      gtr.play(n, d, h, v);
      mark('boiler', t);
    },
    // muted = palm-muted chug (short decay); open = ringing power chord
    guitar(t, root, muted = true) {
      if (muted && drop()) return;
      const notes = [root, root + 7];
      strings.forEach((set, side) => {
        const tt = hum(t) + side * rnd(0.004, 0.012); // two takes never line up exactly
        notes.forEach((m, i) => set[i].pluck(hz(m), tt + i * 0.004, muted)); // tiny strum spread
      });
      mark('guitar', t);
    },
    squeal(t, secs) { feedback.triggerAttackRelease(hz(88), secs, t); mark('guitar', t); },
    lead(t, m, steps, v = 0.8) {
      lead.detune.setValueAtTime(rnd(-1, 1) * st.rust * 25, t); // rusty pitch drift
      lead.triggerAttackRelease(hz(m), sixteenth(t) * steps * 0.95, hum(t), v); mark('whistle', t);
    },
    tubes(t, notes, steps, v = 0.6) { tubes.play(notes.map(hz), sixteenth(t) * steps, hum(t), v); mark('tubes', t); },
  };

  function theme(t, bar, s, transpose, v, variation) {
    const pos = (bar % 2) * 16 + s;
    for (const [at, m, d] of THEME) {
      if (at === pos) P.lead(t, chance(variation) ? bend(m + transpose) : m + transpose, d, v);
    }
  }

  function burst(t) {
    steamFilter.frequency.cancelScheduledValues(t);
    steamFilter.frequency.setValueAtTime(7000, t);
    steamFilter.frequency.exponentialRampTo(250, 2.5, t);
    blast.triggerAttackRelease(1.6, t, 1);
    clank.triggerAttackRelease(70, '2n', t, 1);
    bass.triggerAttack(hz(40), t, 1); // the pump dies
    bass.frequency.exponentialRampTo(hz(16), 1.4, t);
    bass.triggerRelease(t + 1.5);
    crusher.wet.cancelScheduledValues(t);
    crusher.wet.setValueAtTime(0.9, t);
    crusher.wet.linearRampTo(st.rust * 0.45, 1.5, t + 0.05);
    mark('steam', t);
    Draw.schedule(() => { st.bursts += 1; emit(); }, t);
  }

  function newShift() { // the plant ages with every shift
    if (st.loop > 0) st.rust = Math.min(1, st.rust + 0.1);
    st.loop += 1;
  }

  // ---- automation on section entry (easing) ------------------------------
  const barsToSec = (bars, bpm) => (bars * 4 * 60) / bpm;
  function enter(sec, t) {
    const p = st.pressure;
    T.bpm.cancelAndHoldAtTime(t); // freeze any running tempo ramp where it is, then ramp on from there
    st.history.push([sec, t]);
    if (st.history.length > 60) st.history.shift();
    switch (sec) {
      case 'intro':
        newShift();
        T.bpm.setValueAtTime(70, t);
        T.bpm.linearRampTo(BPM, barsToSec(8, 97), t); // motor spins up
        bassValve.frequency.cancelAndHoldAtTime(t);
        bassValve.frequency.setValueAtTime(110, t);
        bassValve.frequency.exponentialRampTo(900, barsToSec(8, 97), t);
        steamFilter.frequency.setValueAtTime(400, t);
        steamFilter.frequency.exponentialRampTo(1800, 12, t);
        steam.triggerAttack(t); steam.triggerRelease(t + 12); mark('steam', t);
        crusher.wet.linearRampTo(st.rust * 0.45, 2, t);
        break;
      case 'a':
        T.bpm.linearRampTo(BPM + p * 4, 2, t);
        bassValve.frequency.exponentialRampTo(1200 + p * 1200, 1.5, t);
        gtrValve.frequency.exponentialRampTo(2000, 1, t);
        crusher.wet.linearRampTo(st.rust * 0.45, 2, t);
        break;
      case 'build': {
        const d = barsToSec(8, BPM + 4);
        T.bpm.linearRampTo(BPM + 6 + p * 10, d, t);
        bassValve.frequency.exponentialRampTo(4500, d, t);
        gtrValve.frequency.exponentialRampTo(6000, d, t);
        break;
      }
      case 'climax':
        crusher.wet.linearRampTo(Math.min(0.9, st.rust * 0.45 + 0.18), 0.2, t);
        break;
      case 'outro': {
        const d = barsToSec(8, 85);
        T.bpm.linearRampTo(55, d, t); // machine coasts to a stop
        bassValve.frequency.exponentialRampTo(140, d, t);
        gtrValve.frequency.exponentialRampTo(400, d, t);
        crusher.wet.linearRampTo(st.rust * 0.4, 2, t);
        break;
      }
      case 'bridge1':
        T.bpm.linearRampTo(78, 3, t);
        bassValve.frequency.exponentialRampTo(300, 2, t);
        steamFilter.frequency.exponentialRampTo(500, 2, t);
        steam.triggerAttack(t); steam.triggerRelease(t + 8); mark('steam', t);
        break;
      case 'bridge2':
        T.bpm.linearRampTo(BPM - 14, 3, t);
        bassValve.frequency.exponentialRampTo(700, 2, t);
        gtrValve.frequency.exponentialRampTo(1500, 2, t);
        break;
      default:
    }
  }

  // ---- what each section plays, per 16th step ----------------------------
  const PLAY = {
    intro(t, bar, s, off) {
      const pump = bar < 2 ? false : bar < 4 ? s % 8 === 0 : bar < 6 ? s % 4 === 0 : s % 2 === 0;
      if (pump) P.bass(t, 28 + off, 0.4 + (bar / 8) * 0.5, 2);
      if ((bar === 0 || bar === 4) && s === 0) P.tubes(t, [52, 59, 64, 67], 32, 0.55);
      if (bar >= 6 && s % 4 === 0) P.kick(t, 0.4 + (bar - 6) * 0.3);
      if (bar === 7 && [8, 10, 12, 13, 14, 15].includes(s)) P.snare(t, 0.3 + s / 25);
      if (bar === 6 && s === 0) P.guitar(t, 40, false);
      if (chance(0.05)) P.clank(t, 0.4);
    },
    a(t, bar, s, off) {
      if (s % 4 === 0) P.kick(t, 1);
      if ((s === 14 && chance(0.25)) || (s === 7 && chance(0.15))) P.kick(t, 0.7);
      if (s === 4 || s === 12) P.snare(t, 1);
      if (chance(0.55)) P.hat(t, s % 2 ? 0.45 : 0.8);
      if (RIFF[s] !== null) P.bass(t, 28 + off + RIFF[s], s % 4 === 0 ? 1 : 0.7);
      if (bar < 8 && bar % 2 === 0 && s === 0) { const r = 52 + off; P.tubes(t, [r, r + 7, r + 12, r + 15], 28, 0.5); }
      if (bar >= 12 && CHUG[s]) P.gtr(t, 40 + off, 1, 0.75);
      if (bar >= 4 && bar < 8 && s % 2 === 0 && RIFF[s] !== null) P.guitar(t, 40 + off);
      if (bar >= 8 && RIFF[s] !== null) P.guitar(t, 40 + off, !(s === 0 && bar % 2 === 0));
      if (bar >= 8) theme(t, bar, s, 0, 0.8, 0.1 + st.rust * 0.25);
      if (s === 14 && chance(0.3)) P.anvil(t, 0.8);
      if (chance(0.03)) P.clank(t, 0.5);
      if (bar === 15 && s === 12 && chance(0.6)) stutter(t, 4);
      else if (s === 0 && chance(0.02 + st.rust * 0.05)) stutter(t, 2);
    },
    build(t, bar, s, off, bars) {
      const prog = (bar * 16 + s) / (bars * 16);
      if (s % 4 === 0 || (bar === bars - 1 && s % 2 === 0)) P.kick(t, 1);
      if (bar < bars - 2 && (s === 4 || s === 12)) P.snare(t, 1);
      if (bar === bars - 2 && s % 2 === 0) P.snare(t, 0.4 + s / 40);
      if (bar === bars - 1) P.snare(t, 0.4 + (s / 16) * 0.6);
      if (chance(0.4 + prog * 0.5)) P.hat(t, 0.5 + prog * 0.4);
      if (RIFF[s] !== null) P.bass(t, 28 + off + RIFF[s], s % 4 === 0 ? 1 : 0.75);
      if (CHUG[s]) P.gtr(t, 40 + off, 1, 0.75 + prog * 0.25);
      if (bar < bars - 1) P.guitar(t, 40 + off, !(prog > 0.5 && s % 4 === 0)); // tremolo picking, opening up
      else if (s === 0) P.guitar(t, 40 + off, false);
      if (bar === 4 && s === 0) P.lead(t, 76, 30, 0.7);
      if (bar === 6 && s === 0) P.lead(t, 77, 30, 0.8);
      if (bar === bars - 2 && s === 0) { // steam riser
        const d = sixteenth(t) * 32;
        steamFilter.frequency.cancelScheduledValues(t);
        steamFilter.frequency.setValueAtTime(300, t);
        steamFilter.frequency.exponentialRampTo(7000, d, t);
        steam.triggerAttack(t); steam.triggerRelease(t + d); mark('steam', t);
      }
    },
    climax(t, bar, s, off, bars) {
      if (s % 4 === 0 || ([6, 10, 14].includes(s) && chance(0.5))) P.kick(t, 1);
      if (s === 4 || s === 12 || (s === 15 && chance(0.4))) P.snare(t, 1);
      if (chance(0.85)) P.hat(t, s % 2 ? 0.55 : 0.9);
      if (RIFF[s] !== null) P.bass(t, 28 + off + RIFF[s], 1);
      if (s === 0) P.gtr(t, 40 + off, 4, 1); else if (CHUG[s]) P.gtr(t, 40 + off, 1, 0.9);
      if (s === 0) P.guitar(t, 40 + off, false); else if (RIFF[s] !== null) P.guitar(t, 40 + off);
      if (bar === bars - 1 && s === 0) P.squeal(t, sixteenth(t) * 12);
      theme(t, bar, s, 12, 1, 0.15 + st.rust * 0.3);
      if (s === 0) { const r = 64 + off; P.tubes(t, [r, r + 7, r + 12], 12, 0.5); }
      if ((s === 2 || s === 10) && chance(0.4)) P.anvil(t, 1);
      if (chance(0.12)) P.clank(t, 0.8);
      if (bar % 2 === 1 && bar < bars - 1 && s === 12 && chance(0.6)) stutter(t, 4);
      if (bar === bars - 1 && s === 12) burst(t);
    },
    outro(t, bar, s, off) {
      if (bar < 4 && (s === 0 || s === 8)) P.kick(t, 1 - bar * 0.2);
      if (bar < 4 && s === 8) P.snare(t, 0.9 - bar * 0.2);
      if (bar < 6 && (s === 0 || s === 8)) P.bass(t, 28 + off, 0.8 - bar * 0.1, 6);
      if (bar === 0 && s === 0) { P.gtr(t, 40, 32, 0.9); P.guitar(t, 40, false); P.squeal(t + 0.5, 5); }
      if (bar >= 2 && bar < 6) theme(t, bar, s, 0, 0.6, 0.2 + st.rust * 0.3);
      if (bar === 6 && s === 0) P.tubes(t, [40, 47, 52, 55], 32, 0.7);
      if (chance(0.03)) P.clank(t, 0.4);
    },
    bridge1(t, bar, s) { // NIN-style lonely bell theme over steam
      const pos = bar * 16 + s;
      if (pos % 2 === 0) {
        const tp = (pos / 2) % 32;
        for (const [at, m, d] of THEME) if (at === tp) P.tubes(t, [chance(0.2 + st.rust * 0.2) ? bend(m) : m], d * 2, 0.55);
      }
      if ((bar === 0 || bar === 4) && s === 0) P.bass(t, 28, 0.45, 14);
      if (chance(0.04)) P.clank(t, 0.35);
    },
    bridge2(t, bar, s, off, bars) { // maintenance: clanks and fragments
      if (chance(0.3)) P.clank(t, rnd(0.4, 0.9));
      if (chance(0.12)) P.anvil(t, rnd(0.5, 1));
      if (s === 0 || s === 6 || s === 8) P.kick(t, 0.9);
      if ((s === 4 || s === 12) && chance(0.8)) P.snare(t, 0.8);
      if (s % 2 === 0 && RIFF[s] !== null) P.bass(t, 28 + off + RIFF[s], 0.8);
      if (chance(0.3)) P.hat(t, 0.5);
      if (bar >= 2) theme(t, bar, s, 0, 0.6, 0.5);
      if ([0, 3, 6].includes(s) && chance(0.7)) P.guitar(t, 40 + off);
      if (bar === bars - 1 && s >= 12) P.snare(t, 0.5 + (s - 12) * 0.15);
    },
  };

  // ---- the conductor -----------------------------------------------------
  function tick(time) {
    if (!st.running) return;
    const sec = SECTIONS[st.section];
    const s = st.step % 16;
    const bar = Math.floor(st.step / 16);
    st.bar = bar;
    // never let one failing note freeze the form: log it and keep the shift moving
    try {
      if (st.step === 0) enter(st.section, time);
      if (s === 0) Draw.schedule(emit, time);
      const prog = PROG[st.section];
      PLAY[st.section](time, bar, s, prog[bar % prog.length], sec.bars);
      if (chance(st.rust * 0.18)) crackle.triggerAttackRelease('64n', time + rnd(0, 0.1), rnd(0.3, 1));
    } catch (err) {
      console.error('MANIFOLD step failed', st.section, bar, s, err);
    }

    st.step += 1;
    if (st.step % 16 === 0) {
      const nextBar = st.step / 16;
      let next = null;
      if (st.pending) { next = st.pending; st.pending = null; }
      else if (nextBar >= sec.bars) {
        next = sec.next === 'bridge' ? (chance(0.35 + st.rust * 0.4) ? 'bridge2' : 'bridge1') : sec.next;
      } else if (st.section === 'a' && st.pressure > 0.85 && nextBar >= 8) next = 'build';
      if (next) {
        if (next === 'a' && st.section === 'bridge2') newShift();
        st.section = next; st.step = 0;
      }
    }
  }
  T.scheduleRepeat(tick, '16n');

  function snapshot() {
    return {
      section: st.section, bar: st.bar, bars: SECTIONS[st.section].bars, bpm: Math.round(T.bpm.value),
      rust: st.rust, pressure: st.pressure, loop: st.loop, pending: st.pending,
      running: st.running, bursts: st.bursts, valves: { ...st.valves },
    };
  }
  function emit() { const s = snapshot(); listeners.forEach((fn) => fn(s)); }

  return {
    state: st,
    lastHit,
    now: () => ctx.now(),
    async unlock() { await Tone.start(); await verb.ready; },
    start() {
      if (st.running) return;
      T.bpm.cancelScheduledValues(0);
      T.bpm.value = 70;
      Object.assign(st, { running: true, section: 'intro', step: 0, bar: 0, loop: 0, pending: null });
      T.start('+0.05');
      emit();
    },
    stop() {
      st.running = false;
      T.stop();
      steam.triggerRelease();
      gtr.releaseAll();
      strings.flat().forEach((str) => str.stop());
      tubes.releaseAll();
      emit();
    },
    jump(sec) { if (st.running) { st.pending = sec; emit(); } },
    setValve(id, open) { st.valves[id] = open; ch[id].gain.rampTo(open ? 1 : 0, 0.4); emit(); },
    setRust(r) { st.rust = r; crusher.wet.rampTo(r * 0.45, 0.5); emit(); },
    setPressure(p) { st.pressure = p; gtrDist.wet.rampTo(0.55 + 0.45 * p, 0.4); emit(); },
    playKey(i) { const t = ctx.now(); lead.triggerAttackRelease(hz(KEY_NOTES[i]), 0.35, t, 0.9); mark('whistle', t); },
    hit(k) {
      const t = ctx.now();
      if (k === 'z') P.kick(t, 1); else if (k === 'x') P.snare(t, 1);
      else if (k === 'v') P.guitar(t, 40, false); else if (k === 'b') P.guitar(t, 40, true);
      else P.clank(t, 0.9);
    },
    subscribe(fn) { listeners.add(fn); fn(snapshot()); return () => listeners.delete(fn); },
  };
}
