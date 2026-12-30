<p align="center"><img src="docs/logo-night.png" alt="SL/\G-9" width="720"></p>

<p align="center"><a href="README.md">Русский</a> · <b>English</b></p>

<p align="center"><b>SL/\G-9</b> (read "slag nine") · a self-playing industrial synthesizer for the web<br>
React 18 · Tone.js 14.8 · Vite · <a href="https://mreznikk.github.io/INDUSTRIAL_SYNTH/">Open the live instrument</a></p>

![SL/\G-9 cover](docs/cover.jpg)

## Project description

> **SL/\G-9** is a web synthesizer disguised as a factory. A night-shift foreman hands you one of two shifts: the **day shift** plays a hard industrial track, the **night shift** plays aggressive industrial techno with a robot that chants "work, obey, repeat". In **Listen** mode the factory plays itself from start to loop; in **Operate** mode you run it: open and shut valves to mute voices, re-patch cables into overdrive, echo and crusher buses, pull the pressure and rust levers, jump between sections on the form board and play the theme on your keyboard. A camera swings between three stations of the plant (machine hall, switchboard, control room) in pseudo-3D, like a security-camera feed. Built with React and Tone.js, with every sound synthesized in the browser.

## Contents

- [How it plays](#how-it-plays)
- [Concept and what makes it unique](#concept-and-what-makes-it-unique)
- [Structure of the instrument](#structure-of-the-instrument)
- [Advanced techniques](#advanced-techniques)
- [Style](#style)
- [Interface elements and naming](#interface-elements-and-naming)
- [Requirements checklist](#requirements-checklist)
- [Project structure](#project-structure)
- [Run, build, deploy](#run-build-deploy)
- [Credits](#credits)

## How it plays

| Gate: pick a shift and a mode | Machine hall: one valve per voice |
|---|---|
| ![Gate, night](docs/screens/gate-night.jpg) | ![Machine hall, night](docs/screens/hall-night.jpg) |
| **Switchboard: patch voices into effect buses** | **Control room: levers, form board, keys** |
| ![Switchboard, night](docs/screens/switchboard-night.jpg) | ![Control room, day](docs/screens/control-day.jpg) |
| **The camera swings between stations** | **Shift report with counters** |
| ![Camera move](docs/screens/camera-move-night.jpg) | ![Report, night](docs/screens/report-night.jpg) |

1. **Gate.** The screen appears first, then the foreman slides in over it like a visual-novel character. Choose **Day shift** (industrial, 128 BPM, E Phrygian) or **Night shift** (industrial techno, 138 BPM, A minor), and **Listen** or **Operate**.
2. **The shift runs** through a written form, under 3 minutes each:

   | Day shift | Night shift | Role |
   |---|---|---|
   | Cold start (8 bars) | Generators on (16) | opening |
   | Production (16) | Conveyor (16) | middle |
   | Inspection (8) | Power dip (16) | bridge |
   | Pressure rising (8) | — | build |
   | Overload (16) | Full load (16) | climax |
   | — | Acid line (16) | second middle |
   | Shutdown (8) | Generators off (16) | ending |
   | Restart (2) → Production | Restart (2) → Conveyor | loop |

3. **Clock out** (or let the shift end) for the shift report: run time, pipe bursts, re-patches, rust and laps count up from zero. The foreman returns for the last line.

## Concept and what makes it unique

- **The instrument is a place.** Instead of a panel of knobs, the synth is a factory: every voice is a pipe with a valve, every effect is a socket on a switchboard, and the arrangement is a form board in the control room. You operate machinery, and the machinery makes the music.
- **It plays itself, and you can take over.** Listen mode is a seeded, repeatable performance (the crew opens valves, re-patches cables and moves the camera on cue). Operate mode hands you the same controls live.
- **Two shifts, two genres, one machine.** The same engine runs a day-shift industrial track and a night-shift industrial-techno track with different voices, scales, tempos and form.
- **A robot that sings.** The night shift has recorded vocals (verses, the "Work. Obey. Repeat." chant, a countdown) placed on the half-bar grid, with in-key tone and a factory-PA colour.
- **A camera, not tabs.** The three stations are walls of one room; switching swings the camera between them in pseudo-3D, with CCTV static as it lands.

## Structure of the instrument

### Signal flow

```mermaid
flowchart LR
  subgraph Voice["Each voice"]
    S[Synth / sampler] --> FX[Voice effect chain<br>distortion · filters · delay · crusher]
    FX --> D[Sidechain duck<br>from the kick]
  end
  D --> V{{Valve<br>channel gain}}
  V --> P{Switchboard patch}
  P -->|MAIN| MIX
  P -->|DRIVE| DR[Overdrive + low-pass] --> MIX
  P -->|ECHO| EC[High-pass → dotted-8th echo → low-pass] --> MIX
  P -->|CRUSH| CR[3-bit crusher] --> MIX
  P -->|PARK| X[silence]
  V -. reverb send .-> RV[Shared reverb] --> MIX
  MIX[Mix] --> SC[Sub cut] --> RC[Rust crusher] --> MD[Master drive] --> CP[Compressor] --> AIR[Air shelf] --> LM[Limiter −1.5 dB] --> SF[tanh soft clip] --> OUT((Speakers))
  ROBOT[Robot vocal<br>clean path] --> CP
```

Every voice has its **own effect chain**, then its own **channel** (the valve in the machine hall), then is **routed to one of five buses** by the switchboard patch, plus a reverb send. Rerouting is live and click-free: each route is a gain that crossfades.

### Voices

**Day shift: Industrial** (8 voices)

| Code | Voice | Sound and effect chain |
|---|---|---|
| DRM-0054 | Drum press | membrane kick → distortion; noise snare → high-pass → 4-bit crusher; FM anvil; reverb send |
| HMR-7054 | Hammers | noise hats → high-pass; FM clank; long reverb |
| PMP-0664 | Pump | distorted bass → resonant low-pass "valve" → sidechain duck; sub |
| MCH-2054 | Machine | power-chord pool → distortion → high-pass → low-pass; palm-muted chugs |
| WSL-0234 | Whistle | mono lead → distortion → low-pass → vibrato → dotted-8th delay |
| TUB-9954 | Tubes | 6-voice FM pool, long reverb |
| STM-9774 | Steam | pink-noise hiss and white-noise burst → band-pass |
| DRN-0013 | Drone | 3-voice saw pool → LFO-swept low-pass → distortion |

**Night shift: Industrial techno** (8 voices)

| Code | Voice | Sound and effect chain |
|---|---|---|
| KCK-0138 | Kick press | membrane kick → distortion → low-pass, click layer; ducks bass, riff, lead and rumble |
| RMB-0040 | Rumble | triangle → distortion → 150 Hz low-pass (off-beat sub rumble) |
| HAT-1616 | Hats + air | noise hats, open hat, ride, riser, reverse swell, crushed noise stabs → auto-panner |
| CLP-0404 | Clap + metal | noise clap and FM metal hits, reverb |
| BAS-0016 | Bass | rolling saw bass → distortion → low-pass |
| RIF-0666 | Riff | dark mono saw riff → distortion → low-pass → mid scoop; 303-style acid line with slides; drone pad |
| SCR-0013 | Screech | crushed square → distortion → band-pass → low-pass → ping-pong echo (a distant siren) |
| VOX-0202 | Robot | recorded vocals → PA band-pass colour → slap echo → own room; in-key tone bed; clean path past the master drive |

## Advanced techniques

| Technique | Where it happens |
|---|---|
| **Real-time sequence changes** | Form board queues the next section, applied on the next bar line (`engine.jump` → `st.pending`); valves mute and unmute voices with a 0.4 s ramp; patch cables reroute buses live; the loop switch changes what happens after Shutdown. |
| **Keyboard control** | `A S D F G H J K` play the theme in key; `Z X C V B N` fire hits (kick, clap or snare, metal, riff or chord, impact, robot); `1 2 3` and the arrow keys move the camera. |
| **Randomization** | Seeded PRNG (`mulberry32`) for a repeatable Listen performance and `Math.random` in Operate; humanized timing that loosens as rust rises; random hat ghosts, crackle and machine skips; pitch bends picked from the scale. |
| **Easing and automation** | Tempo winds up and coasts down with `linearRampTo` (the day motor spins 70 → 128 BPM); filter sweeps with `exponentialRampTo`; `cancelAndHoldAtTime` for gap-free section changes; the riff fades in over 8 bars; eased count-up in the report; cubic-bezier camera moves. |
| **Sidechain ducking** | Every kick ducks bass, riff, lead and rumble. |
| **Scripted performance** | Listen mode follows a cue list per section: camera scene, patch changes, captions. |
| **Pseudo-3D camera** | CSS 3D: the stations are walls of one room; the rig animates the inverse transform with the Web Animations API (pull back, swing, push in) and a CCTV-static overlay. |
| **Vocals on the grid** | Robot phrases are quantized onto the half-bar grid with rests between them, and only the key lines get kinetic subtitles. |
| **Offline-safe engine** | Uses `Tone.getContext().transport`, so the same code renders in `Tone.Offline` for testing. |

## Style

![Day and night](docs/screens/gate-day.jpg)

- **Idea:** a leaked plant file crossed with a sci-fi HUD. Process-diagram symbols, circuit traces, dithered photos and scanned grunge textures.
- **Colour:** cool off-white paper and navy-black ink by day, inverted by night; one signal colour, pink `#ff2d78`, for lamps, live cables, the **ON DUTY** tag and the last word of each subtitle.
- **Type:** *Enfonix* for titles, buttons and subtitles, with titles filled with a splatter scan and a cold-blue halo (the "grunge" effect); *IBM Plex Mono* for dialogue and tags; *Michroma* for digits. The logo's 9 is Enfonix's G turned upside down.
- **Kit:** HAILFOUNDERS sci-fi vector parts (traces, ring, chip, pin header, slider, HUD strips) placed as windows into one SVG sheet; 20 bitmap shapes (globe, halftone, dithered bust and faces, pixel robot, turbine, orbit, sun, waveforms, pixel arrow) used as recolourable masks; scanned textures for paper, letter fill and the rust that creeps over the pipes.
- **Motion:** visual-novel entrance for the foreman, kinetic subtitles that slam in, lamps that flash with each hit, flowing pipes, slowly turning turbine and sun.

## Interface elements and naming

**Screens:** Gate → Run (three stations) → Shift report.

| Element | What it does |
|---|---|
| Shift card | picks the track (day / night), each with its own picture |
| Mode button | Listen or Operate |
| Clock in / Clock out | start and end the shift |
| Station tab | Machine hall, Switchboard, Control room (camera targets) |
| CAM tag | which camera feed you're on |
| Valve (wheel + lamp + plate) | opens or shuts one voice; lamp flashes on each hit |
| Jack and socket | patch a voice into MAIN, DRIVE, ECHO, CRUSH or PARK |
| Gauge | line speed (BPM) and rust |
| Lever | pressure (drive and filters) and rust (crusher, timing slop) |
| Form board | jump to a section; loop after shutdown |
| Emergency stop | jump straight to the ending |
| Keys and pads | play the theme and hits |
| Timeline strip | the form, with the current section marked |
| Foreman dialogue | the character at the start and the end |
| Subtitles | kinetic captions for the robot's key lines |

**Naming convention**

- **Voices** carry a plant code `AAA-0000`: three letters for the part (`KCK`, `RIF`, `SCR`, `VOX`…) and four digits. Names are factory parts: *Drum press, Pump, Whistle, Kick press, Screech*.
- **Sections** have a musical name in code (`intro`, `groove`, `drop`…) and a shift-log label on screen (*Cold start, Conveyor, Full load, Generators off*).
- **Buses** are upper-case sockets: `MAIN`, `DRIVE`, `ECHO`, `CRUSH`, `PARK`.
- **Code:** scenes are PascalCase components named after places (`Gate`, `Hall`, `Switchboard`, `Control`, `EndCard`); tracks are upper-case objects (`INDUSTRIAL`, `TECHNO`) with a `build(kit)` function; CSS classes are short lower-case nouns (`.station`, `.wheel`, `.lamp`, `.plate`, `.jack`, `.socket`, `.cable`, `.lever`, `.gauge`, `.panel`, `.camtag`, `.subs`); robot lines are `n_*` keys and verse parts `v1_01`, `br_03`.

## Requirements checklist

| # | Requirement | Where it's met |
|---|---|---|
| 1 | Cover image and project description | `docs/cover.jpg`, [Project description](#project-description) |
| 2 | Presentation of 7+ slides | 10 slides, see the link in [Credits](#credits) |
| 3 | First slide is a horizontal cover | slide 1, 16:9 cover |
| 4 | 2+ voices with effect chains, routed across channels | 8 voices per shift, each with its own chain → channel → one of 5 buses + reverb send ([Structure](#structure-of-the-instrument)) |
| 5 | Advanced techniques | live section changes, keyboard, seeded randomization, easing and automation, sidechain, 3D camera ([table](#advanced-techniques)) |
| 6 | Concept and uniqueness | [Concept](#concept-and-what-makes-it-unique) |
| 7 | Structural design | [Signal flow and voices](#structure-of-the-instrument) |
| 8 | Style and components | [Style](#style) |
| 9 | Interface elements, structure, naming | [Interface elements and naming](#interface-elements-and-naming) |
| — | Form with opening, middle, climax, ending, loop | [How it plays](#how-it-plays), both tracks under 3 minutes |

## Project structure

```
INDUSTRIAL_SYNTH/
├── README.md                    ← this page in Russian
├── README.en.md                 ← this page
├── docs/
│   ├── cover.jpg                ← 1920×1080 cover
│   ├── logo-night.png · logo-day.png · logo-wordmark.svg · icon.png · favicon-512.png
│   └── screens/                 ← screenshots of every screen, day and night
├── .github/workflows/deploy.yml ← builds slag9-synth and publishes it to GitHub Pages
└── slag9-synth/                 ← the instrument (Vite + React + Tone.js)
    ├── index.html
    ├── public/                  ← favicon.svg · favicon-32.png · apple-touch-icon.png
    ├── package.json · package-lock.json · vite.config.js
    ├── src/
    │   ├── main.jsx             ← React entry
    │   ├── App.jsx              ← shell: HUD, camera rig (Plant), subtitles, timeline, keyboard
    │   ├── styles.css
    │   ├── engine/
    │   │   ├── core.js          ← engine: conductor, master chain, switchboard buses, robot voice, helpers
    │   │   ├── industrial.js    ← day shift: voices, patterns, form, Listen script
    │   │   ├── techno.js        ← night shift: voices, patterns, form, robot placement, melody presets
    │   │   └── voice-data.js    ← generated: robot recordings as base64 MP3
    │   ├── scenes/
    │   │   ├── Gate.jsx         ← shift cards, modes, foreman
    │   │   ├── Hall.jsx         ← pipes and valves
    │   │   ├── Switchboard.jsx  ← jacks, cables, sockets
    │   │   ├── Control.jsx      ← gauges, levers, form board, keys, emergency stop
    │   │   └── EndCard.jsx      ← shift report
    │   └── ui/
    │       ├── Ink.jsx          ← patterns, gauges, foreman, typed dialogue
    │       ├── Collage.jsx      ← decoration from the design kit (HUD parts, masks, layers)
    │       └── assets.js        ← generated: font, shapes, textures, vector sheet (base64)
    ├── tools/
    │   ├── make_voice.py        ← recordings → voice-data.js (clean, normalize, squeeze beat words)
    │   ├── split_phrases.py     ← split long takes at the silences
    │   ├── robot_lines.json     ← the robot's script
    │   ├── make_assets.py       ← design kit → assets.js
    │   └── build_single.cjs     ← optional one-file offline build (dist/index.html)
    └── voice/recordings/        ← the robot vocal takes
```

## Run, build, deploy

```bash
cd slag9-synth
npm ci          # install (Node 18+)
npm run dev     # local dev server
npm run build   # production build into slag9-synth/dist
```

Every push to `main` builds `slag9-synth` and publishes it to **GitHub Pages** at <https://mreznikk.github.io/INDUSTRIAL_SYNTH/> (see `.github/workflows/deploy.yml`). Click once on the page to unlock audio (a browser rule).

## Credits

- Concept, design direction, music, structure, music composition and robot voice samples: **mReznikk**. Built with React, Tone.js and Vite.
- Presentation: 10 slides, <https://claude.ai/artifact/Enyam7GmqxWe2V86GoUmUp> (export it as PDF or PowerPoint from Share › Export).
- Fonts: **Enfonix** by Limitype (demo version; the commercial licence is needed for public or commercial use), **Michroma** and **IBM Plex Mono** (Google Fonts, OFL).
- Vector parts: **HAILFOUNDERS Sci-Fi Vector Assets**. Shapes and scanned textures from the author's design kit.
