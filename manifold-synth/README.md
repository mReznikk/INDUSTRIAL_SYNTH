# MANIFOLD — self-playing industrial synth

React + Tone.js (14.8.49). One "shift" at a rusted plant = one pass through the form:

Intro (cold start) → A (production) → Build (pressure rising) → Climax (overload, pipe burst)
→ Outro (shutdown) → Bridge 1 (night watch → Intro) or Bridge 2 (maintenance → A) → …

## Run
    npm install
    npm run dev

## Files
- `src/engine.js` — all audio: 7 voices, the conductor (16th-note `Transport.scheduleRepeat`),
  section automation (`rampTo`, `linearRampTo`, `exponentialRampTo` on BPM, filters, bit-crush),
  randomization (hit probabilities, scale-neighbour melody variation, humanized timing, rust dropouts).
- `src/App.jsx` — the wall UI: valve wheels mute/unmute voices, gauges, pressure lever, rust,
  emergency stop / maintenance / overload jumps, and keys A–K / Z X C to play the theme yourself.
- `src/styles.css` — the look.

## Where the course requirements live
- Multiple voices (8): `VOICES` + the synths in `createEngine` (drums, hammers, pump bass, boiler synth chords,
  electric guitar (native Karplus-Strong strings, double-tracked, amp + cab sim, palm mutes, feedback),
  whistle lead, tubes FM bells, steam noise).
- Easing / automation: `enter()` — every section change ramps tempo, filters and effects.
- Randomization: `chance()`, `bend()`, `hum()`, `drop()` and the random bridge choice in `tick()`.
- Form with bridges: `SECTIONS` + the section switch at the end of `tick()`.

## Notes on stability (tested in headless Chrome with real Tone.js)
- No AudioWorklet-based nodes (BitCrusher, PluckSynth): the crusher and guitar strings are built from
  native nodes (`makeCrusher`, `makeString`), so it also works on pages with strict security rules.
- The guitar string feedback loop uses a one-pole filter plus a tanh limiter, so it can never blow up.
- No PolySynth or MetalSynth: small fixed voice pools (`pool`) and 2-operator FM keep CPU flat over time.
- Tempo ramps are frozen with `cancelAndHoldAtTime` at section changes (no gaps between sections).
- The engine reads its clock from `Tone.getContext()`, so it can also be rendered with `Tone.Offline`.
- Each 16th-note step is wrapped in try/catch: one failing note is logged, the piece keeps playing.
