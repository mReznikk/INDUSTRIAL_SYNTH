import * as Tone from 'tone';
import { ROBOT_AUDIO, ROBOT_LINES } from './voice-data.js';

// ---------------------------------------------------------------------------
// SL/\G-9 engine core (Tone.js 14.8)
// Shared by both tracks: master chain, the switchboard (patchable effect
// buses), seeded randomness, and the conductor that runs the musical form.
// Each track (industrial.js, techno.js) supplies its voices and patterns.
// ---------------------------------------------------------------------------

export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Small seeded PRNG: in Listen mode the "random" choices repeat exactly,
// so the pre-made version sounds the same every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bit-depth crusher from a WaveShaper (no AudioWorklet). The dry signal always
// passes; .wet is the gain of the crushed copy, so it can be ramped.
export function makeCrusher(bits) {
  const input = new Tone.Gain(1);
  const output = new Tone.Gain(1);
  const half = 2 ** bits / 2;
  const shaper = new Tone.WaveShaper((x) => Math.round(x * half) / half, 4096);
  const wetGain = new Tone.Gain(0);
  input.connect(output);
  input.chain(shaper, wetGain, output);
  return { input, output, wet: wetGain.gain, connect(dest) { output.connect(dest); return this; } };
}

// Karplus-Strong string from native nodes. One-pole filter + tanh in the loop
// keep the loop gain below 1, so it can never run away.
export function makeString(noise, dest) {
  const out = new Tone.Gain(0.8).connect(dest);
  const delay = new Tone.Delay(0.012, 0.05);
  const damp = new Tone.OnePoleFilter(4200, 'lowpass');
  const fb = new Tone.Gain(0.98);
  const limit = new Tone.WaveShaper((x) => Math.tanh(x), 1024);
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

// Fixed round-robin voice pool (Tone's PolySynth got heavier over time in testing).
export function pool(n, make) {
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

// Decode an embedded data: URL (base64 MP3) into a Tone buffer — no network needed.
async function decodeDataUrl(url) {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  const audio = await Tone.getContext().rawContext.decodeAudioData(bytes.buffer);
  return new Tone.ToneAudioBuffer(audio);
}

// The robot voice: your recordings, kept clean (no vocoder, no crusher, no noise —
// in testing each of those made it hoarse). To sit in key with the music, each phrase
// gets a soft synth tone underneath on the bar's chord root and fifth (setRoot).
export function makeRobot(dest, keys, { root = 45 } = {}) {
  const input = new Tone.Gain(1);
  const out = new Tone.Gain(1);
  input.connect(out);
  let current = root;
  const bedLP = new Tone.Filter({ frequency: 900, type: 'lowpass', rolloff: -24 }).connect(out);
  const bed = [0, 7].map((iv) => [new Tone.Synth({
    oscillator: { type: 'triangle' }, envelope: { attack: 0.06, decay: 0.2, sustain: 0.8, release: 0.5 }, volume: iv ? -27 : -23,
  }).connect(bedLP), iv]);
  // light colouring so it doesn't sound like a plain voiceover: a factory PA speaker
  // (low cut, a little presence, soft top) and a short slap-back off the hall walls.
  // Only filters and a clean delay: nothing that adds noise (that made it hoarse).
  const pa = [
    new Tone.Filter({ frequency: 230, type: 'highpass', rolloff: -24 }),
    new Tone.Filter({ frequency: 1800, type: 'peaking', Q: 0.9, gain: 4.5 }),
    new Tone.Filter({ frequency: 5500, type: 'lowpass', rolloff: -24 }),
  ];
  const slap = new Tone.FeedbackDelay({ delayTime: 0.095, feedback: 0.12, wet: 0.16 });
  // its own small clean reverb, so no tail ever goes through the master crusher
  const room = new Tone.Reverb({ decay: 1.4, preDelay: 0.01, wet: 0.12 });
  out.chain(...pa, slap, room, new Tone.Gain(1.7), dest);

  const players = {};
  const ready = Promise.all([room.ready, ...keys.map(async (k) => {
    if (!ROBOT_AUDIO[k]) return;
    players[k] = new Tone.Player(await decodeDataUrl(ROBOT_AUDIO[k])).connect(input);
  })]);
  return {
    ready,
    keys,
    duration: (k) => (players[k] ? players[k].buffer.duration : 0),
    say(k, t) {
      const p = players[k]; if (!p) return 0;
      p.start(t);
      const d = p.buffer.duration;
      bed.forEach(([syn, iv]) => syn.triggerAttackRelease(hz(current + iv), d, t, 0.7)); // in-key tone under the phrase
      return d;
    },
    setRoot(m) { current = m; },
    stop() { Object.values(players).forEach((p) => p.stop()); },
  };
}

// The switchboard: every voice is patched into exactly one bus (or none = silent).
export const BUSES = [
  { id: 'main', label: 'MAIN', note: 'Straight to the line' },
  { id: 'drive', label: 'DRIVE', note: 'Overdrive valve' },
  { id: 'echo', label: 'ECHO', note: 'Tape echo tank' },
  { id: 'crush', label: 'CRUSH', note: '3-bit crusher' },
];

export function createEngine(track, opts = {}) {
  const mode = opts.mode || 'operate';
  const ctx = Tone.getContext(); // same clock as Tone.Transport live; also works in Tone.Offline
  const T = ctx.transport;
  const Draw = ctx.draw;
  const random = mode === 'listen' ? mulberry32(track.seed) : Math.random;
  const rnd = (a = 0, b = 1) => a + random() * (b - a);
  const chance = (p) => random() < p;
  const pick = (arr) => arr[Math.floor(random() * arr.length)];

  const listeners = new Set();
  const lastHit = {};
  const st = {
    track: track.id, mode, loop: opts.loop ?? mode === 'operate',
    section: track.start, bar: 0, step: 0, cycle: 0, rust: track.rust ?? 0.15, pressure: 0.3,
    pending: null, running: false, ended: false, t0: 0, bursts: 0,
    valves: {}, patch: {}, scene: 'hall', caption: '', vox: '', history: [], patches: 0,
  };
  track.voices.forEach((v) => { lastHit[v.id] = -1; st.valves[v.id] = true; st.patch[v.id] = v.bus || 'main'; });

  // ---- master chain ------------------------------------------------------
  // last stage: soft clipper, so peaks the limiter lets through can never pass 0 dB
  const safety = new Tone.WaveShaper((x) => Math.tanh(x * 1.15) * 0.97, 4096).toDestination();
  const limiter = new Tone.Limiter(-1.5).connect(safety);
  // optional polish per track: an air shelf after the glue compressor, a sub cut before the drive
  const air = new Tone.Filter({ frequency: 8000, type: 'highshelf', gain: track.air ?? 0 }).connect(limiter);
  const comp = new Tone.Compressor({ threshold: -24, ratio: 5, attack: 0.003, release: 0.12 }).connect(air);
  const drive = new Tone.Distortion({ distortion: 0.3, wet: 0.3 }).connect(comp);
  const crusher = makeCrusher(5).connect(drive);
  crusher.wet.value = st.rust * 0.3;
  const subCut = new Tone.Filter({ frequency: track.hp ?? 10, type: 'highpass', rolloff: -24 }).connect(crusher.input);
  const gate = new Tone.Gain(1).connect(subCut);
  const mix = new Tone.Gain(track.level ?? 0.55).connect(gate);
  const verb = new Tone.Reverb({ decay: track.verb ?? 3.2, preDelay: 0.01, wet: 1 }).connect(mix);
  const crackle = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.008, sustain: 0 }, volume: -30 }).connect(mix);

  // ---- switchboard buses -------------------------------------------------
  const busIn = {};
  busIn.main = new Tone.Gain(1).connect(mix);
  // voices marked `clean` (the robot) skip the master drive and crusher: a voice gets hoarse through them
  const cleanMain = new Tone.Gain(track.level ?? 0.55).connect(comp);
  busIn.drive = new Tone.Gain(1);
  const busDriveOut = new Tone.Gain(track.driveReturn ?? 0.55).connect(mix);
  busIn.drive.chain(new Tone.Distortion({ distortion: 0.92, oversample: '2x' }), new Tone.Filter(4800, 'lowpass'), busDriveOut);
  busIn.echo = new Tone.Gain(1).connect(mix);
  const echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.5, wet: 1 });
  const echoOut = new Tone.Gain(0.55).connect(mix);
  busIn.echo.chain(new Tone.Filter(250, 'highpass'), echo, new Tone.Filter(3500, 'lowpass'), echoOut);
  echoOut.connect(new Tone.Gain(0.3).connect(verb));
  busIn.crush = new Tone.Gain(1);
  const busCrush = makeCrusher(3).connect(new Tone.Gain(track.crushReturn ?? 0.5).connect(mix));
  busCrush.wet.value = 1;
  busIn.crush.connect(busCrush.input);

  const ch = {};
  const route = {};
  const verbSend = {};
  const verbAmt = {};
  track.voices.forEach((v) => {
    ch[v.id] = new Tone.Gain(1); // the valve
    route[v.id] = {};
    BUSES.forEach((b) => {
      const g = new Tone.Gain(st.patch[v.id] === b.id ? 1 : 0);
      ch[v.id].connect(g);
      g.connect(v.clean && b.id === 'main' ? cleanMain : busIn[b.id]);
      route[v.id][b.id] = g;
    });
    verbAmt[v.id] = 0;
    verbSend[v.id] = new Tone.Gain(0).connect(verb);
    ch[v.id].connect(verbSend[v.id]);
  });

  // ---- helpers handed to the track ----------------------------------------
  const sixteenth = (t) => 60 / T.bpm.getValueAtTime(t) / 4;
  const kit = {
    Tone, T, ctx, st, verb, crusher, hz, rnd, chance, pick, sixteenth,
    out: (id) => ch[id],
    reverb(id, amt) { verbAmt[id] = amt; verbSend[id].gain.value = st.patch[id] === 'none' ? 0 : amt; },
    hum: (t) => t + rnd(0, 0.004 + st.rust * 0.012),
    drop: () => chance(Math.max(0, st.rust - 0.35) * 0.15), // only a badly rusted machine skips hits
    mark: (id, t) => { lastHit[id] = t; },
    barsToSec: (bars, bpm) => (bars * 4 * 60) / bpm,
    duck(t, gains, depth = 0.3, time = 0.14) {
      for (const g of gains) {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(depth, t);
        g.gain.linearRampToValueAtTime(1, t + time);
      }
    },
    crushSpike(t, amount = 0.9, back = 1.5) {
      crusher.wet.cancelScheduledValues(t);
      crusher.wet.setValueAtTime(amount, t);
      crusher.wet.linearRampTo(st.rust * 0.3, back, t + 0.05);
    },
    event(name, t) { Draw.schedule(() => { if (name === 'burst') st.bursts += 1; emit(); }, t); },
    request(sec) { if (!st.pending) st.pending = sec; },
    loading: [],
    // a run of phrases on the beat: each starts on the grid (default every 2 beats)
    // and leaves at least `rest` beats of silence after it; returns when it ends
    // texts: words for each part, shown as that phrase is heard ('' keeps the previous words)
    speakSeq(robot, parts, t, { grid = 2, rest = 1, texts = {} } = {}) {
      const beat = sixteenth(t) * 4;
      let start = t; let end = t; let last = '';
      parts.forEach((k) => {
        const d = robot.say(k, start);
        if (!d) return;
        end = start + d;
        const words = texts[k] || '';
        const at = start;
        Draw.schedule(() => { lastHit.robot = at; if (words) { st.vox = words; emit(); } }, at);
        if (words) last = words;
        const steps = Math.ceil((end + rest * beat - t) / (grid * beat) - 1e-6);
        start = t + steps * grid * beat;
      });
      const final = last;
      Draw.schedule(() => { if (st.vox === final) { st.vox = ''; emit(); } }, end + 0.7);
      return end;
    },
    // the robot speaks: the line shows on screen as it is heard
    speak(robot, key, t) {
      const d = robot.say(key, t);
      if (!d) return;
      lastHit.robot = t;
      if (track.subtitles && !track.subtitles.includes(key)) return; // heard, not captioned
      Draw.schedule(() => { st.vox = ROBOT_LINES[key]; emit(); }, t);
      Draw.schedule(() => { if (st.vox === ROBOT_LINES[key]) { st.vox = ''; emit(); } }, t + d + 0.7);
    },
  };
  const voice = track.build(kit);

  function applyPatch(id, bus, t) {
    const when = t ?? ctx.now();
    BUSES.forEach((b) => route[id][b.id].gain.linearRampTo(bus === b.id ? 1 : 0, 0.06, when));
    verbSend[id].gain.linearRampTo(bus === 'none' ? 0 : verbAmt[id], 0.06, when);
    st.patch[id] = bus;
  }

  // Listen mode: the "camera" and the switchboard follow a written script.
  function runScript(sec, bar, time) {
    for (const cue of track.script || []) {
      if (cue.sec !== sec || cue.bar !== bar) continue;
      if (cue.patch) Object.entries(cue.patch).forEach(([id, bus]) => applyPatch(id, bus, time));
      Draw.schedule(() => {
        if (cue.scene) st.scene = cue.scene;
        if (cue.caption) st.caption = cue.caption;
        emit();
      }, time);
    }
  }

  // ---- the conductor -----------------------------------------------------
  function nextSection(def) {
    if (def.next === 'END') return st.loop ? 'turn' : 'END';
    return def.next;
  }

  function finish(time) {
    st.running = false;
    T.stop(time + 0.05);
    Draw.schedule(() => { st.ended = true; st.caption = track.endCaption || ''; emit(); }, time + 2);
  }

  function tick(time) {
    if (!st.running) return;
    const def = track.sections[st.section];
    const s = st.step % 16;
    const bar = Math.floor(st.step / 16);
    st.bar = bar;
    try {
      if (st.step === 0) {
        T.bpm.cancelAndHoldAtTime(time); // freeze a running tempo ramp, then ramp on from there
        st.history.push([st.section, time]);
        if (st.history.length > 60) st.history.shift();
        if (st.section === track.loopTo && st.history.length > 1 && st.history[st.history.length - 2][0] === 'turn') {
          st.cycle += 1;
          if (mode === 'operate') st.rust = Math.min(1, st.rust + 0.08); // the plant ages each lap
        }
        voice.enter(st.section, time);
        const cap = def.caption;
        Draw.schedule(() => { st.caption = cap; emit(); }, time); // script cues may override it below
      }
      if (s === 0) {
        if (mode === 'listen') runScript(st.section, bar, time);
        Draw.schedule(emit, time);
      }
      voice.play(st.section, time, bar, s, def.bars);
      if (chance(st.rust * 0.15)) crackle.triggerAttackRelease('64n', time + rnd(0, 0.1), rnd(0.3, 1));
    } catch (err) {
      console.error('SLAG-9 step failed', st.section, bar, s, err);
    }

    st.step += 1;
    if (st.step % 16 === 0) {
      const nextBar = st.step / 16;
      let next = null;
      if (st.pending) { next = st.pending; st.pending = null; }
      else if (nextBar >= def.bars) next = nextSection(def);
      if (next === 'END') finish(time + sixteenth(time));
      else if (next) { st.section = next; st.step = 0; }
    }
  }
  const repeatId = T.scheduleRepeat(tick, '16n');

  function snapshot() {
    const def = track.sections[st.section];
    return {
      track: track.id, mode, section: st.section, bar: st.bar, bars: def.bars, bpm: Math.round(T.bpm.value),
      rust: st.rust, pressure: st.pressure, cycle: st.cycle, pending: st.pending, loop: st.loop,
      running: st.running, ended: st.ended, bursts: st.bursts, valves: { ...st.valves }, patch: { ...st.patch },
      scene: st.scene, caption: st.caption, vox: st.vox, patches: st.patches,
    };
  }
  function emit() { const s = snapshot(); listeners.forEach((fn) => fn(s)); }

  return {
    track,
    state: st,
    lastHit,
    now: () => ctx.now(),
    elapsed: () => (st.t0 ? Math.max(0, ctx.now() - st.t0) : 0),
    async unlock() { await Tone.start(); await verb.ready; await Promise.all(kit.loading); },
    start() {
      if (st.running) return;
      T.bpm.cancelScheduledValues(0);
      T.bpm.value = track.startBpm || track.bpm;
      Object.assign(st, {
        running: true, ended: false, section: track.start, step: 0, bar: 0, cycle: 0, pending: null,
        history: [], scene: 'hall', caption: '', vox: '', bursts: 0,
      });
      if (mode === 'listen') {
        st.rust = track.rust ?? 0.15;
        track.voices.forEach((v) => { st.valves[v.id] = true; ch[v.id].gain.value = 1; applyPatch(v.id, v.bus || 'main'); });
      }
      st.t0 = ctx.now() + 0.05;
      T.start('+0.05');
      emit();
    },
    stop() {
      st.running = false;
      T.stop();
      voice.stop();
      emit();
    },
    dispose() { T.clear(repeatId); T.stop(); listeners.clear(); },
    jump(sec) { if (st.running && mode === 'operate') { st.pending = sec; emit(); } },
    setLoop(on) { st.loop = on; emit(); },
    setValve(id, open) { st.valves[id] = open; ch[id].gain.rampTo(open ? 1 : 0, 0.4); emit(); },
    setPatch(id, bus) { applyPatch(id, bus); st.patches += 1; emit(); },
    setRust(r) { st.rust = r; crusher.wet.rampTo(r * 0.3, 0.5); emit(); },
    setPressure(p) { st.pressure = p; voice.pressure?.(p, ctx.now()); emit(); },
    key(i) { voice.key(i, ctx.now()); },
    hit(k) { voice.hit(k, ctx.now()); },
    subscribe(fn) { listeners.add(fn); fn(snapshot()); return () => listeners.delete(fn); },
  };
}
