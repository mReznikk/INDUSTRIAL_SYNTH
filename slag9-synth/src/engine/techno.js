import { hz, makeCrusher, pool, makeRobot } from './core.js';
import { ROBOT_PARTS } from './voice-data.js';

// ---------------------------------------------------------------------------
// Track 2 — NIGHT SHIFT / INDUSTRIAL TECHNO (Miss Construction, Phosgore, Nine Inch Noize)
// A minor, mostly on one pedal note, 138 BPM, 16-bar phrases. Form (≈2:47):
// Intro 16 → Conveyor 16 → Power dip 16 → Full load 16 → Acid line 16 → Outro 16 → END
// No chord progressions or arpeggios: a chromatic riff, a short screech call, hard drums.
// The riff from the power dip fades in over the end of the intro, into the conveyor.
// ---------------------------------------------------------------------------

// The riff: one bar of 16ths, semitones above the root (null = rest). A A C . A B♭ . A . G G♯ A . E .
const TEC_RIFF_A = [0, null, 0, 3, null, 0, 1, null, 0, null, -2, -1, 0, null, 7, null];
const TEC_RIFF_B = [0, null, 0, 3, null, 0, 1, null, 12, null, 10, 11, 12, null, 7, 6]; // second half of the drop
const TEC_RIFF_ACC = [1, 0, 0.8, 0.9, 0, 0.8, 1, 0, 1, 0, 0.8, 0.9, 1, 0, 0.9, 0];
// The screech call, 2 bars: A (held) G♯ F E | A (held) B♭ A
const TEC_CALL = [[0, 69, 6], [6, 68, 2], [8, 65, 4], [12, 64, 4], [16, 69, 6], [22, 70, 2], [24, 69, 8]];
// accents for the drafts: hard on the beat, a little softer between
const TEC_DRAFT_ACC = [1, 0.75, 0.85, 0.8, 1, 0.75, 0.85, 0.8, 1, 0.75, 0.85, 0.8, 1, 0.75, 0.9, 0.85];
// Melody drafts for review (riff A, riff B, screech call). 'orig' is the current one.
const TEC_MELODIES = {
  orig: { a: TEC_RIFF_A, b: TEC_RIFF_B, call: TEC_CALL, acc: TEC_RIFF_ACC },
  // 1 PISTON: root, flat 2 and the tritone stabbed like a press; the call is a slow tritone siren
  piston: {
    a: [0, 0, null, 1, null, 0, 6, null, 0, null, 0, 1, null, -2, null, 6],
    b: [0, 0, null, 1, null, 0, 6, null, 12, null, 12, 13, null, 10, null, 6],
    call: [[0, 69, 8], [8, 63, 8], [16, 68, 6], [22, 67, 2], [24, 63, 8]],
  },
  // 2 GRINDER: a 3-step cell turning against the 4/4 kick; the call hammers one note, then bends down
  grinder: {
    a: [0, null, 1, 0, null, 3, 0, null, 1, 0, null, -2, 0, null, 1, -5],
    b: [12, null, 13, 12, null, 15, 12, null, 13, 0, null, -2, 0, null, 1, -5],
    call: [[0, 69, 2], [3, 69, 2], [6, 69, 2], [8, 72, 4], [12, 70, 4], [16, 69, 2], [19, 69, 2], [22, 69, 2], [24, 68, 8]],
  },
  // 3 DEAD HAND: half-time doom, a chromatic slide down from A with long gaps; a high minor-second wail
  deadhand: {
    a: [0, null, null, 0, null, null, -1, null, null, -2, null, null, -3, null, null, -5],
    b: [12, null, null, 12, null, null, 11, null, null, 10, null, 9, 8, null, 7, 6],
    call: [[0, 76, 12], [12, 77, 4], [16, 76, 8], [24, 72, 4], [28, 71, 4]],
  },
};
const mel = (track) => TEC_MELODIES[track.melodyId] || TEC_MELODIES.orig;

// acid line (303 style) for the acid section: [semitones, accent, slide into next]
const TEC_ACID = [[0, 1, 0], [0, 0, 0], [12, 1, 1], [10, 0, 0], [0, 0, 0], [3, 1, 1], [5, 0, 0], [0, 0, 0],
  [12, 1, 0], [0, 0, 1], [1, 1, 0], [0, 0, 0], [7, 1, 1], [6, 0, 0], [0, 0, 0], [3, 1, 0]];
// rolling offbeat bass (null = rest on the kick)
const TEC_BASS_A = [null, 0, 0, 12, null, 0, 0, 12, null, 0, 0, 12, null, 0, 12, 0];
const TEC_BASS_B = [null, 0, 12, 0, null, 0, 10, 0, null, 0, 12, 0, null, 1, 0, -2];
const TEC_HAT_ACC = [1, 0.4, 0.7, 0.4, 1, 0.4, 0.7, 0.5, 1, 0.4, 0.7, 0.4, 1, 0.4, 0.8, 0.6];
// mostly A; the last two bars of each four-bar group fall F → E (dark, no "progression")
const TEC_PROG = {
  intro: [0], groove: [0, 0, -4, -5], breakdown: [0], drop: [0, 0, -4, -5],
  groove2: [0, 0, 0, -4], outro: [0], turn: [0],
};

export const TECHNO = {
  id: 'techno',
  shift: 'Night shift',
  title: 'Industrial techno',
  number: '02',
  bpm: 138,
  startBpm: 138,
  seed: 2207,
  rust: 0.12,
  start: 'intro',
  loopTo: 'groove',
  key: 'A minor',
  level: 0.62,      // polish: about +1 dB into the limiter
  hp: 30,           // polish: cut the 20–30 Hz rumble that only eats headroom
  air: 4,           // polish: sizzle on top (dB at 8 kHz)
  driveReturn: 0.9, // polish: the drop patches kick and riff into overdrive; it must come back louder, not quieter
  crushReturn: 0.8,
  voices: [
    { id: 'kick', code: 'KCK-0138', name: 'Kick press' },
    { id: 'rumble', code: 'RMB-0040', name: 'Rumble' },
    { id: 'hats', code: 'HAT-1616', name: 'Hats + air' },
    { id: 'clap', code: 'CLP-0404', name: 'Clap + metal' },
    { id: 'bass', code: 'BAS-0016', name: 'Bass' },
    { id: 'synth', code: 'RIF-0666', name: 'Riff' },
    { id: 'lead', code: 'SCR-0013', name: 'Screech' },
    { id: 'robot', code: 'VOX-0202', name: 'Robot', clean: true },
  ],
  sections: {
    intro: { name: 'Intro', label: 'Generators on', bars: 16, next: 'groove', caption: 'Night shift. Generators on. The riff creeps in.' },
    groove: { name: 'Groove', label: 'Conveyor', bars: 16, next: 'breakdown', caption: 'Conveyor running. Riff locked to the bass.' },
    breakdown: { name: 'Breakdown', label: 'Power dip', bars: 16, next: 'drop', caption: 'Power dip. Drone and a filtered riff in the dark.' },
    drop: { name: 'Drop', label: 'Full load', bars: 16, next: 'groove2', caption: 'Full load. Every line at once.' },
    groove2: { name: 'Groove II', label: 'Acid line', bars: 16, next: 'outro', caption: 'Second line. Acid in the bass valve.' },
    outro: { name: 'Outro', label: 'Generators off', bars: 16, next: 'END', caption: 'Generators off, one by one.' },
    turn: { name: 'Turn', label: 'Restart', bars: 2, next: 'groove', caption: 'Back on the line.' },
  },
  order: ['intro', 'groove', 'breakdown', 'drop', 'groove2', 'outro'],
  // only these robot lines get subtitles; the verses are heard without them
  subtitles: ['n_activate', 'n_work', 'n_obey', 'n_repeat', 'n_line2', 'n_home'],
  endCaption: 'Night shift over. Lights out at 05:59.',
  keys: {
    notes: ['A', 'B♭', 'C', 'D', 'E', 'F', 'G♯', 'A'],
    hits: [['z', 'Kick'], ['x', 'Clap'], ['c', 'Metal'], ['v', 'Riff'], ['b', 'Impact'], ['n', 'Robot']],
    hint: 'A to K play the screech. The riff: A A C A B♭ A G G♯ A E. The call: A G♯ F E, then A B♭ A.',
  },
  script: [
    { sec: 'intro', bar: 0, scene: 'hall' },
    { sec: 'intro', bar: 8, scene: 'control', caption: 'Riff fading in on line 6.' },
    { sec: 'groove', bar: 0, scene: 'hall' },
    { sec: 'groove', bar: 8, scene: 'switch', patch: { clap: 'echo' }, caption: 'Clap patched into the echo tank.' },
    { sec: 'breakdown', bar: 0, scene: 'switch', patch: { lead: 'echo', clap: 'main' }, caption: 'Power dip. Screech into the echo tank.' },
    { sec: 'breakdown', bar: 12, scene: 'control', caption: 'Generators coming back…' },
    { sec: 'drop', bar: 0, scene: 'hall', patch: { kick: 'drive', lead: 'main' }, caption: 'Full load. Kick through the overdrive valve.' },
    { sec: 'drop', bar: 8, scene: 'switch', patch: { hats: 'crush', synth: 'drive' }, caption: 'Riff overdriven. Hats into the crusher.' },
    { sec: 'groove2', bar: 0, scene: 'control', patch: { bass: 'crush', kick: 'main', hats: 'main', synth: 'main' } },
    { sec: 'groove2', bar: 8, scene: 'hall' },
    { sec: 'outro', bar: 0, scene: 'hall', patch: { bass: 'main' } },
  ],

  build(kit) {
    const { Tone, T, st, sixteenth, rnd, chance, pick, hum, drop, mark, out, reverb, duck, barsToSec } = kit;
    const BPM = 138;

    const rumbleDuck = new Tone.Gain(1).connect(out('rumble'));
    const bassDuck = new Tone.Gain(1).connect(out('bass'));
    const riffDuck = new Tone.Gain(1).connect(out('synth'));
    const leadDuck = new Tone.Gain(1).connect(out('lead'));

    // kick: hard, saturated, with a click; plus a low boom for impacts
    const kick = new Tone.MembraneSynth({
      pitchDecay: 0.05, octaves: 7, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.05 }, volume: -1, // polish: tighter tail
    }).connect(new Tone.Distortion(0.75).connect(new Tone.Filter(8000, 'lowpass').connect(out('kick'))));
    const click = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.0005, decay: 0.012, sustain: 0 }, volume: -11 })
      .connect(new Tone.Filter(3500, 'highpass').connect(out('kick')));
    const boom = new Tone.MembraneSynth({
      pitchDecay: 0.3, octaves: 4, envelope: { attack: 0.001, decay: 1.6, sustain: 0, release: 0.4 }, volume: -4,
    }).connect(new Tone.Distortion(0.5).connect(out('kick')));
    reverb('kick', 0.08);

    // rumble: low distorted boom on the offbeats, pumped by the kick
    const rumble = new Tone.MonoSynth({
      oscillator: { type: 'triangle' }, filter: { type: 'lowpass', Q: 1 }, envelope: { attack: 0.01, decay: 0.25, sustain: 0.2, release: 0.15 },
      filterEnvelope: { baseFrequency: 300, octaves: 0 }, volume: -8, // polish: -3 dB, the sub was eating the mix
    }).connect(new Tone.Distortion(0.8).connect(new Tone.Filter({ frequency: 150, type: 'lowpass', rolloff: -24 }).connect(rumbleDuck)));
    reverb('rumble', 0.25);

    // hats + air (risers, impacts)
    const hatBus = out('hats');
    const hatOut = new Tone.AutoPanner({ frequency: 0.23, depth: 0.55 }).start().connect(hatBus); // width: the hats drift left and right
    const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.03, sustain: 0 }, volume: -16 }) // polish: +3 dB
      .connect(new Tone.Filter({ frequency: 8500, type: 'highpass' }).connect(hatOut));
    const ohat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.2, sustain: 0 }, volume: -17 }) // polish: +3 dB of top
      .connect(new Tone.Filter({ frequency: 6000, type: 'highpass' }).connect(hatOut));
    const ride = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.35, sustain: 0 }, volume: -26 })
      .connect(new Tone.Filter({ frequency: 5200, type: 'bandpass', Q: 2 }).connect(hatOut));
    const airBP = new Tone.Filter({ frequency: 500, type: 'bandpass', Q: 1.4 }).connect(hatOut);
    const air = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.05, decay: 0.1, sustain: 1, release: 0.6 }, volume: -16 }).connect(airBP);
    const crash = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 1.8, sustain: 0 }, volume: -18 })
      .connect(new Tone.Filter({ frequency: 3000, type: 'highpass' }).connect(hatOut));
    reverb('hats', 0.2);

    // clap + metal: clap layered with a snare-ish noise; inharmonic FM metal hit for the drop
    const clapCrush = makeCrusher(5).connect(out('clap'));
    clapCrush.wet.value = 0.45;
    const clap = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.14, sustain: 0 }, volume: -6 })
      .connect(new Tone.Filter({ frequency: 1300, type: 'bandpass', Q: 1.1 }).connect(clapCrush.input));
    const snap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.09, sustain: 0 }, volume: -12 })
      .connect(new Tone.Filter(600, 'highpass').connect(clapCrush.input));
    const metal = new Tone.FMSynth({
      harmonicity: 5.41, modulationIndex: 32, modulation: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.22, sustain: 0, release: 0.08 },
      modulationEnvelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.08 }, volume: -15,
    }).connect(clapCrush.input);
    reverb('clap', 0.35);

    // bass: overdriven saw through a resonant valve
    const bassValve = new Tone.Filter({ frequency: 400, type: 'lowpass', rolloff: -24, Q: 5 }).connect(bassDuck);
    const bassDist = new Tone.Distortion({ distortion: 0.85, wet: 0.65, oversample: '2x' }).connect(bassValve);
    const bass = new Tone.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 10 }, filter: { Q: 3, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.09, sustain: 0.45, release: 0.04 },
      filterEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.2, release: 0.05, baseFrequency: 120, octaves: 3.4 }, volume: -9,
    }).connect(bassDist);

    // riff + drone on one line: a distorted mono riff, and a dark static drone under the power dip
    const riffFade = new Tone.Gain(1).connect(riffDuck); // the intro fade-in rides on this
    // the riff sits in the low mids, under the drums: dark filter, little resonance, the 2–4 kHz bite scooped out
    const riffMid = new Tone.Filter({ frequency: 2600, type: 'peaking', Q: 0.8, gain: -6 }).connect(riffFade);
    const riffLP = new Tone.Filter({ frequency: 1700, type: 'lowpass', Q: 0.7, rolloff: -24 }).connect(riffMid);
    const riff = new Tone.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 8 }, filter: { Q: 1.5, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.14, sustain: 0.25, release: 0.06 },
      filterEnvelope: { attack: 0.001, decay: 0.12, sustain: 0.12, release: 0.06, baseFrequency: 140, octaves: 2.6 }, volume: -16,
    }).connect(new Tone.Distortion({ distortion: 0.45, oversample: '2x' }).connect(riffLP));
    const droneLP = new Tone.Filter({ frequency: 700, type: 'lowpass', Q: 2 }).connect(riffFade);
    const droneLFO = new Tone.LFO({ frequency: 0.09, min: 300, max: 1400 }).start();
    droneLFO.connect(droneLP.frequency);
    const drone = pool(4, () => new Tone.Synth({
      oscillator: { type: 'fatsawtooth', count: 3, spread: 30 }, envelope: { attack: 1.5, decay: 0.5, sustain: 0.85, release: 3 }, volume: -22,
    }).connect(new Tone.Distortion({ distortion: 0.3, wet: 0.5 }).connect(droneLP)));
    reverb('synth', 0.25);

    // screech: crushed square, sagging pitch, long echo
    // a distant siren in the hall, not a lead: band-limited, lightly crushed, mostly echo and room
    const screechEcho = new Tone.PingPongDelay({ delayTime: '4n', feedback: 0.32, wet: 0.35 }).connect(leadDuck);
    const screechLP = new Tone.Filter({ frequency: 2000, type: 'lowpass', Q: 0.5, rolloff: -24 }).connect(screechEcho);
    const screechBP = new Tone.Filter({ frequency: 1100, type: 'bandpass', Q: 0.6 }).connect(screechLP);
    const screechCrush = makeCrusher(4);
    screechCrush.wet.value = 0.22;
    screechCrush.connect(new Tone.Distortion({ distortion: 0.5, wet: 0.35 }).connect(screechBP));
    const screech = new Tone.MonoSynth({
      portamento: 0.03, oscillator: { type: 'fatsquare', count: 2, spread: 20 }, filter: { Q: 2, type: 'lowpass' },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.3 },
      filterEnvelope: { attack: 0.04, decay: 0.5, sustain: 0.6, release: 0.4, baseFrequency: 600, octaves: 2 }, volume: -23,
    }).connect(screechCrush.input);
    reverb('lead', 0.6);

    // acid line: a squelchy 303-style mono synth with slides and accents (on the riff line)
    const acid = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' }, filter: { Q: 14, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.2, sustain: 0.25, release: 0.05 },
      filterEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.08, release: 0.06, baseFrequency: 170, octaves: 4.2 }, volume: -16,
    }).connect(new Tone.Distortion({ distortion: 0.55, wet: 0.6 }).connect(new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.25, wet: 0.15 }).connect(riffDuck)));

    // ---------- experiments (built only when TECHNO.extraId picks one) ----------
    const X = TECHNO.extraId || null;
    const xv = {};
    if (X === 'foundry') {
      // the riff struck on metal: FM bell-plates with a fast, clangy decay
      xv.clank = pool(4, () => new Tone.FMSynth({
        harmonicity: 3.01, modulationIndex: 16, oscillator: { type: 'sine' }, modulation: { type: 'square' },
        envelope: { attack: 0.001, decay: 0.26, sustain: 0, release: 0.12 },
        modulationEnvelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 }, volume: -17,
      }).connect(new Tone.Filter({ frequency: 3200, type: 'lowpass' }).connect(riffDuck)));
      // the call becomes a foghorn an octave down: slow, low, enormous
      const hornLP = new Tone.Filter({ frequency: 520, type: 'lowpass', Q: 3.5 }).connect(leadDuck);
      xv.horn = new Tone.MonoSynth({
        portamento: 0.12, oscillator: { type: 'fatsawtooth', count: 3, spread: 18 }, filter: { Q: 1, type: 'lowpass' },
        envelope: { attack: 0.18, decay: 0.3, sustain: 0.9, release: 0.6 },
        filterEnvelope: { attack: 0.25, decay: 0.6, sustain: 0.7, release: 0.5, baseFrequency: 180, octaves: 2 }, volume: -13,
      }).connect(new Tone.Distortion({ distortion: 0.35, wet: 0.5 }).connect(hornLP));
    }
    if (X === 'choir') {
      // a machine choir: saws through three vowel formants ("oh"), sung by the factory
      const fsum = new Tone.Gain(0.9).connect(leadDuck);
      const fin = new Tone.Gain(1);
      [[420, 8, 1], [820, 9, 0.6], [2600, 12, 0.22]].forEach(([f, q, g]) => fin.connect(new Tone.Filter({ frequency: f, type: 'bandpass', Q: q }).connect(new Tone.Gain(g * 3).connect(fsum))));
      const vib = new Tone.Vibrato({ frequency: 4.5, depth: 0.08 }).connect(fin);
      xv.choir = pool(6, () => new Tone.Synth({
        oscillator: { type: 'fatsawtooth', count: 3, spread: 22 }, envelope: { attack: 0.35, decay: 0.4, sustain: 0.85, release: 1.2 }, volume: -16,
      }).connect(vib));
    }
    if (X === 'airraid') {
      // an air-raid siren that winds up and down, far away in the yard
      const sirBP = new Tone.Filter({ frequency: 900, type: 'bandpass', Q: 0.7 }).connect(leadDuck);
      xv.siren = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.6, decay: 0.2, sustain: 1, release: 1.2 }, volume: -15 })
        .connect(new Tone.Distortion({ distortion: 0.4, wet: 0.6 }).connect(sirBP));
      // gated metal: a sheet-metal hit into a huge room, chopped off dead
      xv.gate = new Tone.Gain(0).connect(out('clap'));
      xv.room = new Tone.Reverb({ decay: 3.2, preDelay: 0.005, wet: 1 }).connect(xv.gate);
      kit.loading.push(xv.room.ready);
      xv.hit = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.16, sustain: 0 }, volume: -6 })
        .connect(new Tone.Filter({ frequency: 600, type: 'highpass' }).connect(xv.room));
      xv.hitDry = new Tone.FMSynth({ harmonicity: 5.1, modulationIndex: 30, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.05 },
        modulationEnvelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, volume: -16 }).connect(xv.room);
    }

    // reverse swell: noise that rises and stops dead on the downbeat (a cymbal played backwards)
    const swell = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 1.6, decay: 0.01, sustain: 1, release: 0.03 }, volume: -15 })
      .connect(new Tone.Filter({ frequency: 2500, type: 'highpass' }).connect(hatOut));
    // noise stabs: short crushed noise hits, the factory's own percussion
    const stabCrush = makeCrusher(4);
    stabCrush.wet.value = 0.7;
    stabCrush.connect(out('hats'));
    const nstab = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.07, sustain: 0 }, volume: -16 })
      .connect(new Tone.Filter({ frequency: 1900, type: 'bandpass', Q: 2 }).connect(stabCrush.input));

    // robot voice
    const robot = makeRobot(out('robot'), [
      'n_activate', 'n_conveyor', 'n_work', 'n_obey', 'n_repeat', 'n_power', 'n_three', 'n_two', 'n_one', 'n_full',
      'n_machine', 'n_line2', 'n_feed', 'n_norest', 'n_off', 'n_home', ...Object.values(ROBOT_PARTS).flat(),
    ], { root: 45 });
    kit.loading.push(robot.ready);
    reverb('robot', 0); // the robot has its own clean reverb (see makeRobot)
    const say = (key, t) => kit.speak(robot, key, t);

    let lastClap = 0;
    const P = {
      kick(t, v = 1) {
        if (drop()) return;
        kick.triggerAttackRelease(hz(33), '8n', t, v); click.triggerAttackRelease('64n', t, v * 0.8);
        duck(t, [rumbleDuck, bassDuck, riffDuck, leadDuck], 0.2, 0.17); mark('kick', t);
      },
      impact(t) { // drop hit: boom + crash
        boom.triggerAttackRelease(hz(28), 1.6, t, 1); crash.triggerAttackRelease(1.8, t, 0.9);
        mark('kick', t); mark('hats', t);
      },
      rumble(t, v = 0.8) { rumble.triggerAttackRelease(hz(33), sixteenth(t) * 1.6, t, v); mark('rumble', t); },
      hat(t, v = 0.7) { if (drop()) return; hat.triggerAttackRelease('32n', hum(t), v); mark('hats', t); },
      ohat(t, v = 0.7) { ohat.triggerAttackRelease('16n', hum(t), v); mark('hats', t); },
      ride(t, v = 0.6) { ride.triggerAttackRelease('8n', t, v); mark('hats', t); },
      clap(t, v = 1) {
        const h = Math.max(hum(t), lastClap + 0.03); // mono synth: never two claps on top of each other
        lastClap = h + 0.024;
        clap.triggerAttackRelease(0.01, h, v * 0.6); clap.triggerAttackRelease(0.01, h + 0.012, v * 0.7);
        clap.triggerAttackRelease('16n', h + 0.024, v); snap.triggerAttackRelease('16n', h + 0.024, v * 0.8);
        mark('clap', t);
      },
      metal(t, v = 0.8) { metal.triggerAttackRelease(pick([330, 415, 495]), '16n', t, v); mark('clap', t); },
      bass(t, m, v = 0.9) { if (drop()) return; bass.triggerAttackRelease(hz(m), sixteenth(t) * 0.7, hum(t), v); mark('bass', t); },
      riff(t, m, v = 0.9) {
        if (xv.clank) { xv.clank.play([hz(m + 12)], sixteenth(t) * 0.9, t, v); riff.triggerAttackRelease(hz(m), sixteenth(t) * 0.8, t, v * 0.45); } // metal on top, a little body under it
        else riff.triggerAttackRelease(hz(m), sixteenth(t) * 0.8, t, v);
        mark('synth', t);
      },
      drone(t, notes, steps, v = 0.6) { drone.play(notes.map(hz), sixteenth(t) * steps, t, v); mark('synth', t); },
      screech(t, m, steps, v = 0.8) {
        const d = sixteenth(t) * steps * 0.92;
        if (xv.horn) { xv.horn.triggerAttackRelease(hz(m - 12), d * 1.1, t, v); mark('lead', t); return; }
        if (xv.choir) { xv.choir.play([hz(m - 12)], d * 1.1, t, v * 0.9); mark('lead', t); return; }
        screech.detune.cancelScheduledValues(t);
        screech.detune.setValueAtTime(0, t);
        screech.detune.linearRampTo(-70, d, t + d * 0.4); // each note sags at the end
        screech.triggerAttackRelease(hz(m), d, t, v); mark('lead', t);
      },
      acid(t, i, off, v = 0.85) {
        const [n, acc, slide] = TEC_ACID[i];
        acid.portamento = TEC_ACID[(i + 15) % 16][2] ? 0.07 : 0; // glide when the previous step slides
        acid.triggerAttackRelease(hz(45 + off + n), sixteenth(t) * (slide ? 1.05 : 0.6), t, acc ? v : v * 0.6);
        mark('synth', t);
      },
      swell(t, secs) { swell.triggerAttackRelease(secs, t, 0.9); mark('hats', t); },
      nstab(t, v = 0.8) { nstab.triggerAttackRelease('32n', t, v); mark('hats', t); },
      riser(t, secs, from = 300, to = 8000) {
        airBP.frequency.cancelScheduledValues(t);
        airBP.frequency.setValueAtTime(from, t);
        airBP.frequency.exponentialRampTo(to, secs, t);
        air.triggerAttack(t); air.triggerRelease(t + secs); mark('hats', t);
      },
    };

    // what each experiment adds on top of the arrangement
    const xtra = (sec, t, bar, s, bars, off) => {
      if (xv.choir && s === 0) {
        const root = 45 + off;
        if (sec === 'groove' && bar % 4 === 0) xv.choir.play([hz(root), hz(root + 3), hz(root + 6)], sixteenth(t) * 30, t, 0.55); // a diminished hum, every 4 bars
        if (sec === 'drop' && bar % 2 === 0) xv.choir.play([hz(root - 12), hz(root), hz(root + 1), hz(root + 7)], sixteenth(t) * 28, t, 0.7); // a cluster with the flat 2
      }
      if (xv.siren) {
        const wind = (from, to, up, down) => {
          xv.siren.frequency.cancelScheduledValues(t);
          xv.siren.triggerAttack(hz(from), t, 0.8);
          xv.siren.frequency.exponentialRampTo(hz(to), up, t);
          xv.siren.frequency.exponentialRampTo(hz(from - 5), down, t + up);
          xv.siren.triggerRelease(t + up + down); mark('lead', t);
        };
        if (sec === 'groove' && bar === 8 && s === 0) wind(57, 69, sixteenth(t) * 48, sixteenth(t) * 32);
        if (sec === 'drop' && bar % 8 === 2 && s === 0) wind(57, 72, sixteenth(t) * 40, sixteenth(t) * 40);
        if (sec === 'drop' && (s === 4 || s === 12)) { // gated metal on 2 and 4
          xv.gate.gain.cancelScheduledValues(t);
          xv.gate.gain.setValueAtTime(0.9, t);
          xv.gate.gain.setValueAtTime(0.9, t + 0.2);
          xv.gate.gain.linearRampToValueAtTime(0, t + 0.23);
          xv.hit.triggerAttackRelease(0.12, t, 0.9); xv.hitDry.triggerAttackRelease(hz(63), 0.08, t, 0.7);
          mark('clap', t);
        }
      }
    };
    const playRiff = (t, s, off, pattern, v = 1) => {
      const n = pattern[s];
      if (n !== null) P.riff(t, 45 + off + n, v * ((mel(TECHNO).acc || TEC_DRAFT_ACC)[s] || 0.8));
    };
    const call = (t, bar, s, transpose, v) => {
      const pos = (bar % 2) * 16 + s;
      for (const [at, m, d] of mel(TECHNO).call) if (at === pos) P.screech(t, m + transpose, d, v);
    };
    // a verse: its phrases placed on the half-bar grid, each followed by a rest
    const verse = (id, t, opts) => kit.speakSeq(robot, ROBOT_PARTS[id] || [], t, { rest: 2, ...opts });
    // chorus (2 bars): "Work." "Obey." "Repeat." on beats 1-3 (each word fits inside its beat),
    // beat 4 free, then "You are nothing." on the next downbeat and "Do it again." on beat 3.
    // Without the answer it is just the three commands. Played once per place: no pile-up.
    const chant = (t, s, answer = true) => {
      if (s === 0) say('n_work', t);
      else if (s === 4) say('n_obey', t);
      else if (s === 8) { say('n_repeat', t); if (answer) verse('ans', t + sixteenth(t) * 8, { grid: 2, rest: 0.8 }); }
    };
    // a kick roll into the next phrase
    const roll = (t, s) => { if (s >= 13) P.kick(t, 0.6 + (s - 12) * 0.12); }; // s 12 already has the main kick

    const groove = (t, s, off, opts = {}) => {
      if (s % 4 === 0) P.kick(t, 1);
      if (s % 4 === 2) P.rumble(t, 0.8); else if (s % 4 === 3) P.rumble(t, 0.45);
      if (chance(opts.hatProb ?? 0.9)) P.hat(t, TEC_HAT_ACC[s] * 0.8);
      if (s % 4 === 2) P.ohat(t, opts.ohatV ?? 0.6);
      if (opts.ride && s % 4 === 0) P.ride(t, opts.rideV ?? 0.5);
      if (s === 4 || s === 12) { P.clap(t, 1); if (opts.metal) P.metal(t, 0.8); }
      const b = opts.bass;
      if (b && b[s] !== null) P.bass(t, 33 + off + b[s], s % 4 === 1 ? 1 : 0.75);
    };

    function enter(sec, t) {
      const p = st.pressure;
      switch (sec) {
        case 'intro':
          T.bpm.setValueAtTime(BPM, t);
          bassValve.frequency.setValueAtTime(300, t);
          // the riff starts silent and closed, then swells in over bars 9–16 (even in dB)
          riffFade.gain.cancelScheduledValues(t);
          riffFade.gain.setValueAtTime(0.0001, t);
          riffLP.frequency.setValueAtTime(250, t);
          riffFade.gain.setValueAtTime(0.02, t + barsToSec(8, BPM));
          riffFade.gain.exponentialRampTo(1, barsToSec(8, BPM), t + barsToSec(8, BPM));
          riffLP.frequency.exponentialRampTo(1500, barsToSec(8, BPM), t + barsToSec(8, BPM));
          break;
        case 'groove':
          riffFade.gain.cancelAndHoldAtTime(t);
          riffFade.gain.linearRampTo(1, 0.5, t);
          riffLP.frequency.exponentialRampTo(1500, 1, t);
          bassValve.frequency.cancelAndHoldAtTime(t);
          bassValve.frequency.setValueAtTime(300, t);
          bassValve.frequency.exponentialRampTo(1800 + p * 1500, barsToSec(16, BPM), t); // valve opens over the phrase
          break;
        case 'breakdown':
          bassValve.frequency.exponentialRampTo(250, 1, t);
          riffLP.frequency.setValueAtTime(350, t);
          riffLP.frequency.exponentialRampTo(2400, barsToSec(15, BPM), t); // the riff claws its way back
          break;
        case 'drop':
          bassValve.frequency.cancelAndHoldAtTime(t);
          bassValve.frequency.setValueAtTime(2800 + p * 1500, t);
          riffLP.frequency.setValueAtTime(2600, t);
          P.impact(t);
          break;
        case 'groove2':
          riffLP.frequency.exponentialRampTo(1400, 2, t);
          break;
        case 'outro':
          bassValve.frequency.exponentialRampTo(250, barsToSec(6, BPM), t);
          riffLP.frequency.exponentialRampTo(300, barsToSec(10, BPM), t);
          break;
        case 'turn':
          P.riser(t, barsToSec(2, BPM), 300, 6000);
          break;
        default:
      }
    }

    const PLAY = {
      intro(t, bar, s) {
        if (s % 4 === 0) P.kick(t, bar < 4 ? 0.75 : 1);
        if (bar >= 2 && s % 4 === 2) P.rumble(t, 0.5 + bar / 40);
        if (bar >= 4 && s % 2 === 0) P.hat(t, TEC_HAT_ACC[s] * 0.65);
        if (bar >= 8 && s % 4 === 2) P.ohat(t, 0.5);
        if (bar >= 12 && (s === 4 || s === 12)) P.clap(t, 0.9);
        if (bar >= 8) playRiff(t, s, 0, mel(TECHNO).a, 0.8); // fading in (see enter)
        if (bar === 1 && s === 0) say('n_activate', t);
        if (bar === 14 && s === 0) P.riser(t, barsToSec(2, BPM));
        if (bar === 15 && s === 4) P.swell(t, sixteenth(t) * 12); // sucked into the conveyor
        if (bar === 15) roll(t, s);
      },
      groove(t, bar, s, off, bars) {
        xtra('groove', t, bar, s, bars, off);
        groove(t, s, off, { bass: TEC_BASS_A });
        playRiff(t, s, off, mel(TECHNO).a, 0.9);
        if (bar >= 8 && bar % 4 < 2) call(t, bar, s, 0, 0.7);
        if (bar === 2 && s === 0) verse('v1', t); // verse 1
        if (bar === 12) chant(t, s); // once: no pile-up on the line
        if (bar === 7 || bar === bars - 1) roll(t, s);
      },
      breakdown(t, bar, s, off, bars) {
        if (bar % 8 === 0 && s === 0) P.drone(t, [45, 52, 57, 58], 124, 0.6); // A E A B♭: a dark cluster
        if (bar >= 2 && bar < 12 && s % 2 === 0) playRiff(t, s, 0, mel(TECHNO).a, 0.55 + (bar / bars) * 0.3); // filtered, 8ths
        if (bar >= 12) playRiff(t, s, 0, mel(TECHNO).a, 0.8);
        if (bar >= 8 && bar < 12) call(t, bar, s, -12, 0.55);
        if (bar < 12 && s === 12) P.clap(t, 0.4);
        if (bar >= 12) { // build back up
          if (s % 2 === 0 || bar >= 14) P.hat(t, 0.4 + (bar - 12) * 0.12);
          if (TEC_BASS_A[s] !== null && bar >= 13) P.bass(t, 33 + TEC_BASS_A[s], 0.5 + (bar - 13) * 0.15);
        }
        if (bar === 1 && s === 8) verse('br', t, { rest: 2.5 }); // whispered bridge over the drone
        if (bar === 12 && s === 0) P.riser(t, barsToSec(4, BPM));
        if (bar === 14 && s % 4 === 0) P.clap(t, 0.6);
        if (bar === bars - 1 && s === 0) P.swell(t, sixteenth(t) * 16); // reverse cymbal into the drop
        if (bar === bars - 1) { // countdown into the drop
          if (s === 0) say('n_three', t); else if (s === 4) say('n_two', t); else if (s === 8) say('n_one', t);
          if (s >= 12) { P.clap(t, 0.5 + (s - 12) * 0.12); P.kick(t, 0.7 + (s - 12) * 0.1); }
        }
      },
      drop(t, bar, s, off, bars) {
        xtra('drop', t, bar, s, bars, off);
        groove(t, s, off, { bass: TEC_BASS_A, hatProb: 1, ride: true, metal: true, ohatV: 0.95, rideV: 0.75 }); // polish: the climax is the loudest part
        if (s === 7 || s === 15 || (s === 10 && bar % 2 === 1)) P.nstab(t, 0.75); // crushed noise on the off-16ths
        playRiff(t, s, off, bar >= 8 ? mel(TECHNO).b : mel(TECHNO).a, 1);
        if (bar % 4 < 2) call(t, bar, s, bar >= 8 ? 12 : 0, 0.85);
        if (bar === 8 && s === 0) verse('tag', t);
        if (bar === 4) chant(t, s);
        if (bar === 12) chant(t, s, false); // the commands alone, the cycle broken
        if (bar === 7 || bar === bars - 1) roll(t, s);
        if (bar === 8 && s === 0) P.impact(t);
      },
      groove2(t, bar, s, off, bars) {
        groove(t, s, off, { bass: TEC_BASS_B, metal: bar >= 8 });
        // acid: the bass valve sweeps up and down every 4 bars
        if (s === 0 && bar % 4 === 0) bassValve.frequency.exponentialRampTo(bar % 8 === 0 ? 4200 + st.pressure * 2000 : 600, barsToSec(4, BPM), t);
        P.acid(t, s, off, 0.6 + (bar / bars) * 0.35); // the 303 line carries the acid section
        if (bar >= 12 && bar % 4 < 2) call(t, bar, s, -12, 0.6);
        if (bar === 0 && s === 2) say('n_line2', t);
        if (bar === 2 && s === 0) verse('v2', t); // verse 2
        if (bar === bars - 1) roll(t, s);
      },
      outro(t, bar, s) {
        if (bar < 14 && s % 4 === 0) P.kick(t, bar < 12 ? 1 : 0.7 - (bar - 12) * 0.25);
        if (bar < 12 && s % 4 === 2) P.rumble(t, 0.8 - bar * 0.05);
        if (bar < 10 && s % 2 === 0) P.hat(t, TEC_HAT_ACC[s] * (0.7 - bar * 0.05));
        if (bar < 8 && s % 4 === 2) P.ohat(t, 0.5);
        if (bar < 8 && (s === 4 || s === 12)) P.clap(t, 0.9 - bar * 0.08);
        if (bar < 4 && TEC_BASS_A[s] !== null) P.bass(t, 33 + TEC_BASS_A[s], 0.8);
        if (bar < 10) playRiff(t, s, 0, mel(TECHNO).a, 0.8 - bar * 0.06);
        if (bar === 12 && s === 0) { P.drone(t, [33, 45, 52, 58], 64, 0.55); say('n_home', t + 0.4); }
      },
      turn(t, bar, s) {
        if (bar === 1 && s % 4 === 0) P.kick(t, 0.8);
        if (bar === 1 && s > 8) P.clap(t, 0.4 + (s - 8) * 0.08);
        if (s % 2 === 0) P.hat(t, 0.5);
      },
    };

    return {
      enter,
      play(sec, t, bar, s, bars) {
        const prog = TEC_PROG[sec] || [0];
        const off = prog[bar % prog.length];
        if (s === 0) robot.setRoot(45 + off, t); // the robot sings in key with the bar's chord
        PLAY[sec](t, bar, s, off, bars);
      },
      pressure(p, t) { bassDist.wet.rampTo(0.4 + 0.6 * p, 0.4, t); riffLP.frequency.rampTo(900 + p * 2200, 0.4, t); },
      key(i, t) { P.screech(t, [69, 70, 72, 74, 76, 77, 80, 81][i], 3, 0.9); },
      hit(k, t) {
        if (k === 'z') P.kick(t, 1); else if (k === 'x') P.clap(t, 1);
        else if (k === 'c') P.metal(t, 1); else if (k === 'v') P.riff(t, 45, 1);
        else if (k === 'b') P.impact(t);
        else say(pick(robot.keys), t);
      },
      stop() {
        drone.releaseAll(); air.triggerRelease(); screech.triggerRelease(); riff.triggerRelease();
        robot.stop();
      },
    };
  },
};
