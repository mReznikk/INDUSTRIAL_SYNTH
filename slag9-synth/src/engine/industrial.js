import { hz, makeCrusher, pool } from './core.js';

// ---------------------------------------------------------------------------
// Track 1 — DAY SHIFT / INDUSTRIAL (KMFDM, Nine Inch Nails)
// E phrygian, 128 BPM. Form (≈2:10):
// Intro 8 → A 16 → Bridge 8 (breakdown) → Build 8 → Climax 16 → Outro 8 → END
// With loop on: Outro → Turnaround 2 → A′ (variation) → …
// ---------------------------------------------------------------------------

const IND_SCALE = [0, 1, 3, 5, 7, 8, 10];
// The musical statement: [step in 2-bar phrase, midi note, length in 16ths]
const IND_THEME = [
  [0, 64, 4], [4, 67, 2], [6, 65, 2], [8, 64, 4], [12, 62, 2], [14, 64, 2],
  [16, 70, 6], [22, 69, 2], [24, 67, 2], [26, 65, 2], [28, 64, 4],
];
const IND_RIFF = [0, 0, null, 0, 0, 0, 3, 0, 0, 0, null, 0, 1, 0, -2, 0];
const IND_RIFF_B = [0, 0, null, 0, 3, 0, null, 0, 0, 0, 5, 0, 3, 1, 0, -2]; // A′
const IND_CHUG = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0];
const IND_PROG = {
  intro: [0], a: [0, 0, -4, -2], bridge: [0, 0, -4, -4], build: [-4, -2, 1, 3],
  climax: [0, 1, 3, 6], outro: [0], turn: [0],
};

export const INDUSTRIAL = {
  id: 'industrial',
  shift: 'Day shift',
  title: 'Industrial',
  number: '01',
  bpm: 128,
  startBpm: 70,
  seed: 1201,
  rust: 0.15,
  start: 'intro',
  loopTo: 'a',
  key: 'E phrygian',
  voices: [
    { id: 'drums', code: 'DRM-0054', name: 'Drum press' },
    { id: 'hammer', code: 'HMR-7054', name: 'Hammers' },
    { id: 'pump', code: 'PMP-0664', name: 'Pump' },
    { id: 'machine', code: 'MCH-2054', name: 'Machine' },
    { id: 'whistle', code: 'WSL-0234', name: 'Whistle' },
    { id: 'tubes', code: 'TUB-9954', name: 'Tubes' },
    { id: 'steam', code: 'STM-9774', name: 'Steam' },
    { id: 'drone', code: 'DRN-0013', name: 'Drone' },
  ],
  sections: {
    intro: { name: 'Intro', label: 'Cold start', bars: 8, next: 'a', caption: 'Boilers warming up. Pump spinning to speed.' },
    a: { name: 'A', label: 'Production', bars: 16, next: 'bridge', caption: 'Line running. The whistle carries the theme.' },
    bridge: { name: 'Bridge', label: 'Inspection', bars: 8, next: 'build', caption: 'Line stopped for inspection. Only the tubes keep ringing.' },
    build: { name: 'Build', label: 'Pressure rising', bars: 8, next: 'climax', caption: 'Pressure rising in every line.' },
    climax: { name: 'Climax', label: 'Overload', bars: 16, next: 'outro', caption: 'Overload. Valves at the limit.' },
    outro: { name: 'Outro', label: 'Shutdown', bars: 8, next: 'END', caption: 'Shutdown. The machine winds down.' },
    turn: { name: 'Turn', label: 'Restart', bars: 2, next: 'a', caption: 'Night crew restarts the line.' },
  },
  order: ['intro', 'a', 'bridge', 'build', 'climax', 'outro'],
  endCaption: 'Shift over. Line 0054 cold.',
  keys: {
    notes: ['E', 'F', 'G', 'A', 'B', 'C', 'D', 'E'],
    hits: [['z', 'Kick'], ['x', 'Snare'], ['c', 'Clank'], ['v', 'Chord'], ['b', 'Chug'], ['n', 'Drone']],
    hint: 'A to K play the theme scale on the whistle: E G F E D E, then B♭ A G F E.',
  },
  // Listen mode: where the camera goes and how the switchboard gets re-patched
  script: [
    { sec: 'intro', bar: 0, scene: 'hall' },
    { sec: 'a', bar: 8, scene: 'control', caption: 'Theme on the whistle. The machine chugs with the pump.' },
    { sec: 'bridge', bar: 0, scene: 'switch', patch: { tubes: 'echo', drone: 'echo' }, caption: 'Tubes and drone patched into the echo tank.' },
    { sec: 'build', bar: 0, scene: 'switch', patch: { drone: 'main', tubes: 'main', pump: 'drive' }, caption: 'Pump rerouted through the overdrive valve.' },
    { sec: 'build', bar: 4, scene: 'control' },
    { sec: 'climax', bar: 0, scene: 'hall' },
    { sec: 'climax', bar: 8, scene: 'switch', patch: { drums: 'crush', whistle: 'drive' }, caption: 'Drums into the crusher. Whistle overdriven.' },
    { sec: 'climax', bar: 13, scene: 'hall', caption: 'Joint 4 failing…' },
    { sec: 'outro', bar: 0, scene: 'hall', patch: { drums: 'main', whistle: 'echo', pump: 'main' } },
  ],

  build(kit) {
    const { Tone, T, st, sixteenth, rnd, chance, pick, hum, drop, mark, out, reverb, duck, barsToSec } = kit;
    const BPM = 128;

    const bend = (m) => {
      const pc = (((m - 64) % 12) + 12) % 12;
      const i = IND_SCALE.indexOf(pc);
      if (i < 0) return m;
      const j = i + (chance(0.5) ? 1 : -1);
      const oct = Math.floor((m - 64) / 12) + (j < 0 ? -1 : j > 6 ? 1 : 0);
      return 64 + oct * 12 + IND_SCALE[(j + 7) % 7];
    };

    const pumpDuck = new Tone.Gain(1).connect(out('pump'));
    const machineDuck = new Tone.Gain(1).connect(out('machine'));

    // drums
    const kickDist = new Tone.Distortion(0.85).connect(out('drums'));
    const kick = new Tone.MembraneSynth({
      pitchDecay: 0.035, octaves: 8, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.05 }, volume: -1,
    }).connect(kickDist);
    const kickClick = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.0005, decay: 0.012, sustain: 0 }, volume: -10 })
      .connect(new Tone.Filter(3000, 'highpass').connect(out('drums')));
    const snareCrush = makeCrusher(4).connect(out('drums'));
    snareCrush.wet.value = 0.45;
    const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.2, sustain: 0 }, volume: -3 })
      .connect(new Tone.Filter(800, 'highpass').connect(snareCrush.input));
    const snareBody = new Tone.MembraneSynth({ pitchDecay: 0.01, octaves: 2, envelope: { attack: 0.001, decay: 0.1, sustain: 0 }, volume: -8 }).connect(snareCrush.input);
    const anvil = new Tone.FMSynth({
      harmonicity: 5.41, modulationIndex: 30, modulation: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.14, sustain: 0, release: 0.05 },
      modulationEnvelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 }, volume: -14,
    }).connect(snareCrush.input);
    reverb('drums', 0.25);

    // hammers
    const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.045, sustain: 0 }, volume: -19 })
      .connect(new Tone.Filter({ frequency: 7000, type: 'highpass', Q: 0.7 }).connect(out('hammer')));
    const clank = new Tone.FMSynth({
      harmonicity: 3.17, modulationIndex: 24, modulation: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.3 },
      modulationEnvelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.2 }, volume: -15,
    }).connect(out('hammer'));
    reverb('hammer', 0.6);

    // pump (bass)
    const bassValve = new Tone.Filter({ frequency: 200, type: 'lowpass', rolloff: -24, Q: 3 }).connect(pumpDuck);
    const bass = new Tone.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 18 }, filter: { Q: 6, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.1, sustain: 0.35, release: 0.05 },
      filterEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.2, release: 0.1, baseFrequency: 80, octaves: 4 }, volume: -9,
    }).connect(new Tone.Distortion({ distortion: 0.85, oversample: '2x' }).connect(bassValve));
    const sub = new Tone.MonoSynth({
      oscillator: { type: 'square' }, filter: { type: 'lowpass', Q: 0 }, envelope: { attack: 0.002, decay: 0.1, sustain: 0.6, release: 0.05 },
      filterEnvelope: { baseFrequency: 160, octaves: 0 }, volume: -15,
    }).connect(pumpDuck);

    // machine: distorted synth power chords + tight synth chugs (no plucked strings, no harsh waveshaper)
    const machineValve = new Tone.Filter({ frequency: 2200, type: 'lowpass', Q: 0.8 }).connect(machineDuck);
    const machineDrive = new Tone.Distortion({ distortion: 0.6, wet: 0.8, oversample: '2x' })
      .connect(new Tone.Filter(95, 'highpass').connect(machineValve));
    const gtr = pool(6, () => new Tone.Synth({ // 6 voices: a stab and an open chord can land on the same step
      oscillator: { type: 'fatsawtooth', count: 2, spread: 22 }, envelope: { attack: 0.004, decay: 0.2, sustain: 0.55, release: 0.12 }, volume: -22,
    }).connect(machineDrive));
    const chugs = [0, 1].map(() => new Tone.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 }, filter: { type: 'lowpass', Q: 2, rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.05 },
      filterEnvelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.05, baseFrequency: 160, octaves: 3.2 }, volume: -15,
    }).connect(machineDrive));
    reverb('machine', 0.12);

    // drone: dark, slowly moving low pad
    const droneLP = new Tone.Filter({ frequency: 500, type: 'lowpass', Q: 2 });
    const droneLFO = new Tone.LFO({ frequency: 0.06, min: 260, max: 1100 }).start();
    droneLFO.connect(droneLP.frequency);
    droneLP.chain(new Tone.Distortion({ distortion: 0.25, wet: 0.5 }), out('drone'));
    const drone = pool(3, () => new Tone.Synth({
      oscillator: { type: 'fatsawtooth', count: 3, spread: 28 }, envelope: { attack: 2.5, decay: 1, sustain: 0.85, release: 3.5 }, volume: -20,
    }).connect(droneLP));
    reverb('drone', 0.5);

    // whistle (lead)
    const delay = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.35, wet: 0.22 }).connect(out('whistle'));
    const leadTone = new Tone.Filter({ frequency: 3800, type: 'lowpass', Q: 0.7 }).connect(new Tone.Vibrato(5, 0.05).connect(delay));
    const lead = new Tone.MonoSynth({
      portamento: 0.03, oscillator: { type: 'sawtooth' }, filter: { Q: 2, type: 'lowpass' },
      envelope: { attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.3 },
      filterEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.45, release: 0.4, baseFrequency: 600, octaves: 2.6 }, volume: -16,
    }).connect(new Tone.Distortion({ distortion: 0.35, wet: 0.6 }).connect(leadTone));
    reverb('whistle', 0.3);

    // tubes (FM bells)
    const tubes = pool(6, () => new Tone.FMSynth({
      harmonicity: 3.01, modulationIndex: 7, envelope: { attack: 0.004, decay: 2.2, sustain: 0.05, release: 2 },
      modulation: { type: 'square' }, modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 }, volume: -17,
    }).connect(out('tubes')));
    reverb('tubes', 0.6);

    // steam
    const steamFilter = new Tone.Filter({ frequency: 800, type: 'bandpass', Q: 0.8 }).connect(out('steam'));
    const steam = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 1.2, decay: 0.2, sustain: 1, release: 2.5 }, volume: -12 }).connect(steamFilter);
    const blast = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 1.6, sustain: 0 }, volume: -4 }).connect(steamFilter);
    reverb('steam', 0.4);

    const P = {
      kick(t, v = 1) {
        if (drop()) return;
        kick.triggerAttackRelease(hz(28), '8n', t, v); kickClick.triggerAttackRelease('64n', t, v);
        duck(t, [pumpDuck, machineDuck]); mark('drums', t);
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
        gtr.play([hz(root), hz(root + 7), hz(root + 12)], sixteenth(t) * steps * 0.85, hum(t), v);
        mark('machine', t);
      },
      // muted = short chug; open = a longer, ringing power chord
      chug(t, root, muted = true, v = 0.85) {
        if (muted && drop()) return;
        const h = hum(t);
        if (muted) { chugs[0].triggerAttackRelease(hz(root), sixteenth(t) * 0.8, h, v); chugs[1].triggerAttackRelease(hz(root + 7), sixteenth(t) * 0.8, h, v * 0.8); }
        else gtr.play([hz(root), hz(root + 7), hz(root + 12)], sixteenth(t) * 6, h, v);
        mark('machine', t);
      },
      drone(t, notes, secs, v = 0.6) { drone.play(notes.map(hz), secs, t, v); mark('drone', t); },
      lead(t, m, steps, v = 0.8) {
        lead.detune.setValueAtTime(rnd(-1, 1) * st.rust * 25, t);
        lead.triggerAttackRelease(hz(m), sixteenth(t) * steps * 0.95, hum(t), v); mark('whistle', t);
      },
      tubes(t, notes, steps, v = 0.6) { tubes.play(notes.map(hz), sixteenth(t) * steps, hum(t), v); mark('tubes', t); },
      steam(t, from, to, secs) {
        steamFilter.frequency.cancelScheduledValues(t);
        steamFilter.frequency.setValueAtTime(from, t);
        steamFilter.frequency.exponentialRampTo(to, secs, t);
        steam.triggerAttack(t); steam.triggerRelease(t + secs); mark('steam', t);
      },
    };

    const theme = (t, bar, s, transpose, v, variation, harmony = false) => {
      const pos = (bar % 2) * 16 + s;
      for (const [at, m, d] of IND_THEME) {
        if (at !== pos) continue;
        const n = chance(variation) ? bend(m + transpose) : m + transpose;
        P.lead(t, n, d, v);
        if (harmony) P.tubes(t, [n - 12, n - 5], d, 0.35);
      }
    };

    function burst(t) {
      steamFilter.frequency.cancelScheduledValues(t);
      steamFilter.frequency.setValueAtTime(7000, t);
      steamFilter.frequency.exponentialRampTo(250, 2.5, t);
      blast.triggerAttackRelease(1.6, t, 1);
      clank.triggerAttackRelease(70, '2n', t, 1);
      bass.triggerAttack(hz(40), t, 1); // the pump dies
      bass.frequency.exponentialRampTo(hz(16), 1.4, t);
      bass.triggerRelease(t + 1.5);
      kit.crushSpike(t);
      mark('steam', t);
      kit.event('burst', t);
    }

    const riff = () => (st.cycle > 0 ? IND_RIFF_B : IND_RIFF);

    // ---- automation when a section starts (easing) ----
    function enter(sec, t) {
      const p = st.pressure;
      switch (sec) {
        case 'intro':
          T.bpm.setValueAtTime(70, t);
          T.bpm.linearRampTo(BPM, barsToSec(8, 97), t); // motor spins up
          bassValve.frequency.cancelAndHoldAtTime(t);
          bassValve.frequency.setValueAtTime(110, t);
          bassValve.frequency.exponentialRampTo(900, barsToSec(8, 97), t);
          machineValve.frequency.setValueAtTime(2000, t);
          P.steam(t, 400, 1800, 12);
          break;
        case 'a':
          T.bpm.linearRampTo(BPM + p * 4, 2, t);
          bassValve.frequency.exponentialRampTo(1200 + p * 1200, 1.5, t);
          machineValve.frequency.exponentialRampTo(2000, 1, t);
          break;
        case 'bridge':
          bassValve.frequency.exponentialRampTo(320, 2, t); // valve almost closed
          P.steam(t, 500, 900, barsToSec(6, BPM));
          break;
        case 'build': {
          const d = barsToSec(8, BPM + 4);
          T.bpm.linearRampTo(BPM + 6 + p * 10, d, t);
          bassValve.frequency.exponentialRampTo(4500, d, t);
          machineValve.frequency.exponentialRampTo(6000, d, t);
          break;
        }
        case 'climax':
          kit.crusher.wet.linearRampTo(Math.min(0.85, st.rust * 0.3 + 0.15), 0.2, t);
          break;
        case 'outro': {
          const d = barsToSec(8, 85);
          T.bpm.linearRampTo(55, d, t); // machine coasts to a stop
          bassValve.frequency.exponentialRampTo(140, d, t);
          machineValve.frequency.exponentialRampTo(400, d, t);
          kit.crusher.wet.linearRampTo(st.rust * 0.3, 2, t);
          break;
        }
        case 'turn':
          T.bpm.linearRampTo(BPM, barsToSec(2, 90), t); // restart spin-up
          bassValve.frequency.exponentialRampTo(1200, barsToSec(2, 90), t);
          machineValve.frequency.setValueAtTime(2000, t);
          P.steam(t, 300, 4000, barsToSec(2, 90));
          break;
        default:
      }
    }

    // ---- patterns, per 16th step ----
    const PLAY = {
      intro(t, bar, s, off) {
        const pump = bar < 2 ? false : bar < 4 ? s % 8 === 0 : bar < 6 ? s % 4 === 0 : s % 2 === 0;
        if (pump) P.bass(t, 28 + off, 0.4 + (bar / 8) * 0.5, 2);
        if ((bar === 0 || bar === 4) && s === 0) P.tubes(t, [52, 59, 64, 67], 32, 0.55);
        if (bar === 0 && s === 0) P.drone(t, [28, 40, 47], barsToSec(8, 97), 0.6);
        if (bar >= 6 && s % 4 === 0) P.kick(t, 0.4 + (bar - 6) * 0.3);
        if (bar === 7 && [8, 10, 12, 13, 14, 15].includes(s)) P.snare(t, 0.3 + s / 25);
        if (bar === 6 && s === 0) P.chug(t, 40, false);
        if (chance(0.05)) P.clank(t, 0.4);
      },
      a(t, bar, s, off) {
        const r = riff();
        if (s % 4 === 0) P.kick(t, 1);
        if ((s === 14 && chance(0.25)) || (s === 7 && chance(0.15))) P.kick(t, 0.7);
        if (s === 4 || s === 12) P.snare(t, 1);
        if (chance(0.55)) P.hat(t, s % 2 ? 0.45 : 0.8);
        if (r[s] !== null) P.bass(t, 28 + off + r[s], s % 4 === 0 ? 1 : 0.7);
        if (bar < 8 && bar % 2 === 0 && s === 0) { const n = 52 + off; P.tubes(t, [n, n + 7, n + 12, n + 15], 28, 0.5); }
        if (bar >= 12 && IND_CHUG[s]) P.gtr(t, 40 + off, 1, 0.75);
        if (bar >= 4 && bar < 8 && s % 2 === 0 && r[s] !== null) P.chug(t, 40 + off);
        if (bar >= 8 && r[s] !== null) P.chug(t, 40 + off, !(s === 0 && bar % 2 === (st.cycle > 0 ? 1 : 0)));
        if (bar >= 8) theme(t, bar, s, 0, 0.8, 0.1 + st.rust * 0.25, st.cycle > 0);
        if (s === 14 && chance(0.3)) P.anvil(t, 0.8);
        if (chance(0.03)) P.clank(t, 0.5);
        if (st.pressure > 0.85 && bar >= 8 && s === 15) kit.request('build');
      },
      bridge(t, bar, s, off, bars) {
        // the theme slowed down on the tubes, over a pedal note and steam
        const pos = (bar % 4) * 16 + s;
        if (pos % 2 === 0) {
          const tp = (pos / 2) % 32;
          for (const [at, m, d] of IND_THEME) if (at === tp) P.tubes(t, [chance(0.15 + st.rust * 0.2) ? bend(m) : m], d * 2, 0.55);
        }
        if (bar % 2 === 0 && s === 0) P.bass(t, 28 + off, 0.5, 28);
        if (bar === 0 && s === 0) P.drone(t, [40, 41, 52], barsToSec(7, BPM), 0.7); // dark E–F cluster
        if (bar >= 4 && s === 0) P.kick(t, 0.5 + (bar - 4) * 0.12);
        if (bar >= 6 && chance(0.3 + (bar - 6) * 0.3)) P.hat(t, 0.4 + s / 40);
        if (bar === bars - 1 && s >= 8) P.snare(t, 0.35 + (s - 8) * 0.08);
        if (bar === bars - 1 && s % 4 === 2) P.chug(t, 40); // pickup into the build
        if (chance(0.04)) P.clank(t, 0.35);
      },
      build(t, bar, s, off, bars) {
        const prog = (bar * 16 + s) / (bars * 16);
        const r = riff();
        if (s % 4 === 0 || (bar === bars - 1 && s % 2 === 0)) P.kick(t, 1);
        if (bar < bars - 2 && (s === 4 || s === 12)) P.snare(t, 1);
        if (bar === bars - 2 && s % 2 === 0) P.snare(t, 0.4 + s / 40);
        if (bar === bars - 1) P.snare(t, 0.4 + (s / 16) * 0.6);
        if (chance(0.4 + prog * 0.5)) P.hat(t, 0.5 + prog * 0.4);
        if (r[s] !== null) P.bass(t, 28 + off + r[s], s % 4 === 0 ? 1 : 0.75);
        if (IND_CHUG[s]) P.gtr(t, 40 + off, 1, 0.75 + prog * 0.25);
        if (bar < bars - 1) P.chug(t, 40 + off, !(prog > 0.5 && s % 4 === 0));
        else if (s === 0) P.chug(t, 40 + off, false);
        if (bar === 4 && s === 0) P.lead(t, 76, 30, 0.7);
        if (bar === 6 && s === 0) P.lead(t, 77, 30, 0.8);
        if (bar === bars - 2 && s === 0) P.steam(t, 300, 7000, sixteenth(t) * 32);
      },
      climax(t, bar, s, off, bars) {
        const r = riff();
        const late = bar >= 8; // second half: theme an octave up with harmony
        if (s % 4 === 0 || ([6, 10, 14].includes(s) && chance(0.5))) P.kick(t, 1);
        if (s === 4 || s === 12 || (s === 15 && chance(0.4))) P.snare(t, 1);
        if (chance(0.85)) P.hat(t, s % 2 ? 0.55 : 0.9);
        if (r[s] !== null) P.bass(t, 28 + off + r[s], 1);
        if (s === 0) P.gtr(t, 40 + off, 4, 1); else if (IND_CHUG[s]) P.gtr(t, 40 + off, 1, 0.9);
        if (s === 0) P.chug(t, 40 + off, false); else if (r[s] !== null) P.chug(t, 40 + off);
        theme(t, bar, s, late ? 12 : 0, 1, 0.15 + st.rust * 0.3, late);
        if (s === 0 && !late) { const n = 64 + off; P.tubes(t, [n, n + 7, n + 12], 12, 0.45); }
        if (bar % 8 === 0 && s === 0) P.drone(t, [28 + off, 40 + off], barsToSec(7, 137), 0.45);
        if ((s === 2 || s === 10) && chance(0.4)) P.anvil(t, 1);
        if (chance(0.12)) P.clank(t, 0.8);
        if (bar === bars - 1 && s === 12) burst(t);
      },
      outro(t, bar, s, off) {
        if (bar < 4 && (s === 0 || s === 8)) P.kick(t, 1 - bar * 0.2);
        if (bar < 4 && s === 8) P.snare(t, 0.9 - bar * 0.2);
        if (bar < 6 && (s === 0 || s === 8)) P.bass(t, 28 + off, 0.8 - bar * 0.1, 6);
        if (bar === 0 && s === 0) { P.gtr(t, 40, 32, 0.9); P.drone(t, [28, 40, 47], barsToSec(7, 70), 0.7); }
        if (bar >= 2 && bar < 6) theme(t, bar, s, 0, 0.6, 0.2 + st.rust * 0.3);
        if (bar === 6 && s === 0) P.tubes(t, [40, 47, 52, 55], 32, 0.7);
        if (chance(0.03)) P.clank(t, 0.4);
      },
      turn(t, bar, s) {
        if (s % (bar === 0 ? 4 : 2) === 0) P.bass(t, 28, 0.5 + bar * 0.2 + s / 40, 1);
        if (chance(0.25)) P.clank(t, rnd(0.4, 0.8));
        if (bar === 1 && s >= 8) P.snare(t, 0.35 + (s - 8) * 0.08);
        if (bar === 1 && s % 4 === 0) P.kick(t, 0.8);
      },
    };

    return {
      enter,
      play(sec, t, bar, s, bars) {
        const prog = IND_PROG[sec] || [0];
        PLAY[sec](t, bar, s, prog[bar % prog.length], bars);
      },
      pressure(p, t) { machineDrive.wet.rampTo(0.55 + 0.45 * p, 0.4, t); },
      key(i, t) { P.lead(t, [64, 65, 67, 69, 71, 72, 74, 76][i], 3, 0.9); },
      hit(k, t) {
        if (k === 'z') P.kick(t, 1); else if (k === 'x') P.snare(t, 1);
        else if (k === 'v') P.chug(t, 40, false); else if (k === 'b') P.chug(t, 40, true);
        else if (k === 'n') P.drone(t, [28, 40, 47], 4, 0.7);
        else P.clank(t, 0.9);
      },
      stop() {
        steam.triggerRelease();
        gtr.releaseAll();
        tubes.releaseAll();
        drone.releaseAll();
      },
    };
  },
};
