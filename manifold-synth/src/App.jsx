import { useCallback, useEffect, useRef, useState } from 'react';
import { createEngine, VOICES, SECTIONS, FORM_ORDER, KEYS, KEY_NAMES } from './engine.js';

// ---- pipe geometry ---------------------------------------------------------
// rounded-corner route through points; r can be one radius or one per corner
function route(pts, r = 24) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; const [x2, y2] = pts[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0); const l2 = Math.hypot(x2 - x1, y2 - y1);
    const rr = Math.min(Array.isArray(r) ? r[i - 1] : r, l1 / 2, l2 / 2);
    const ax = x1 - ((x1 - x0) / l1) * rr; const ay = y1 - ((y1 - y0) / l1) * rr;
    const bx = x1 + ((x2 - x1) / l2) * rr; const by = y1 + ((y2 - y1) / l2) * rr;
    d += ` L${ax.toFixed(1)} ${ay.toFixed(1)} Q${x1} ${y1} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const [xn, yn] = pts[pts.length - 1];
  return `${d} L${xn} ${yn}`;
}
const PAINT = {
  iron: ['#141211', '#4a443e', '#a1978c'], steel: ['#181a1b', '#5a5d60', '#b8baba'],
  copper: ['#2b150a', '#87502b', '#e3a574'], blue: ['#121a20', '#4c6270', '#a9bdc7'], rust: ['#26100a', '#6b3419', '#c97f45'],
};
function Pipe({ d, w, c = 'iron' }) {
  const [dark, base, light] = PAINT[c];
  return (
    <g fill="none">
      <path d={d} stroke={dark} strokeWidth={w} />
      <path d={d} stroke={base} strokeWidth={w * 0.72} />
      <path d={d} stroke={light} strokeWidth={Math.max(1.5, w * 0.16)} strokeOpacity=".55" transform={`translate(${-w * 0.15} ${-w * 0.15})`} />
    </g>
  );
}
function Flange({ x, y, w, v }) {
  const [W, H] = v ? [w + 16, 12] : [12, w + 16];
  return (
    <g>
      <rect x={x - W / 2} y={y - H / 2} width={W} height={H} rx="2" fill="#3b3631" stroke="#141211" />
      {(v ? [[-W / 2 + 4, 0], [W / 2 - 4, 0]] : [[0, -H / 2 + 4], [0, H / 2 - 4]]).map(([dx, dy], i) => <circle key={i} cx={x + dx} cy={y + dy} r="2.5" fill="#7a7068" />)}
    </g>
  );
}
// main runs (photo): thin + medium top lines, heavy main, lower rust line, blue conduit
const MAIN = [
  { d: route([[-10, 52], [1210, 52]]), w: 14, c: 'steel' },
  { d: route([[-10, 92], [1210, 92]]), w: 30, c: 'iron' },
  { d: route([[-10, 250], [1210, 250]]), w: 46, c: 'iron' },
  { d: route([[-10, 470], [1210, 470]]), w: 36, c: 'rust' },
  { d: route([[-10, 575], [1210, 575]]), w: 10, c: 'blue' },
];
const DROPS = [
  { d: route([[70, -10], [70, 610]]), w: 22, c: 'iron' },
  { d: route([[1130, -10], [1130, 610]]), w: 26, c: 'rust' },
  { d: route([[200, 273], [200, 452]]), w: 20, c: 'iron' },
  { d: route([[1000, 273], [1000, 452]]), w: 18, c: 'steel' },
  { d: route([[470, 107], [470, 150]]), w: 12, c: 'iron' },
  { d: route([[860, 107], [860, 162]]), w: 12, c: 'iron' },
];
// copper bundle: down, right, down again with nested (concentric) bends — the poster S-curve
const BUNDLE = Array.from({ length: 5 }, (_, i) => route(
  [[290 + i * 16, -10], [290 + i * 16, 300 + (4 - i) * 16], [520 + i * 16, 300 + (4 - i) * 16], [520 + i * 16, 610]],
  [20 + (4 - i) * 16, 20 + i * 16],
));
// diagonal bundle at 45°, painted blue, climbing into the main line
const DIAG = Array.from({ length: 4 }, (_, i) => route([[720 + i * 16, 610], [720 + i * 16, 540], [900 + i * 16, 360], [900 + i * 16, 273]], 30));
const FLANGES = [
  { x: 230, y: 92, w: 30 }, { x: 860, y: 92, w: 30 }, { x: 400, y: 250, w: 46 }, { x: 760, y: 250, w: 46 },
  { x: 600, y: 470, w: 36 }, { x: 330, y: 470, w: 36 }, { x: 70, y: 200, w: 22, v: 1 }, { x: 70, y: 520, w: 22, v: 1 },
  { x: 1130, y: 150, w: 26, v: 1 }, { x: 1130, y: 520, w: 26, v: 1 }, { x: 200, y: 290, w: 20, v: 1 }, { x: 1000, y: 290, w: 18, v: 1 },
];
// valve stations: wheel (x, y, r), caged bulb (bx, by), brass tag (tx, ty)
const ST = {
  drums: { x: 200, y: 360, r: 36, bx: 256, by: 318, tx: 214, ty: 404 },
  hammer: { x: 470, y: 150, r: 24, bx: 508, by: 128, tx: 484, ty: 176 },
  pump: { x: 640, y: 340, r: 40, bx: 700, by: 300, tx: 654, ty: 390 },
  boiler: { x: 1000, y: 470, r: 36, bx: 948, by: 428, tx: 1012, ty: 516 },
  whistle: { x: 1130, y: 350, r: 28, bx: 1080, by: 318, tx: 1004, ty: 388 },
  guitar: { x: 860, y: 162, r: 26, bx: 904, by: 138, tx: 874, ty: 180 },
  tubes: { x: 552, y: 420, r: 26, bx: 600, by: 392, tx: 414, ty: 400 },
  steam: { x: 70, y: 330, r: 30, bx: 118, by: 296, tx: 34, ty: 376 },
};
const STATIONS = VOICES.map((v) => ({ ...v, ...ST[v.id] }));
const INITIAL = {
  section: 'intro', bar: 0, bars: 8, bpm: 70, rust: 0.15, pressure: 0.3, loop: 0, pending: null,
  running: false, bursts: 0, valves: Object.fromEntries(VOICES.map((v) => [v.id, true])),
};
const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Gauge({ value, label, readout, red = 0.8 }) {
  const a = -135 + Math.max(0, Math.min(1, value)) * 270;
  const arc = (from, to, r) => {
    const p = (v) => { const ang = ((-135 + v * 270 - 90) * Math.PI) / 180; return [80 + r * Math.cos(ang), 80 + r * Math.sin(ang)]; };
    const [x1, y1] = p(from); const [x2, y2] = p(to);
    return `M${x1} ${y1} A${r} ${r} 0 ${(to - from) * 270 > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  };
  return (
    <figure className="gauge">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="76" fill="url(#brass)" />
        <circle cx="80" cy="80" r="66" fill="#e6dfcc" />
        <path d={arc(red, 1, 58)} stroke="#9b2a20" strokeWidth="8" fill="none" />
        {Array.from({ length: 11 }, (_, i) => {
          const ang = ((-135 + i * 27 - 90) * Math.PI) / 180;
          return <line key={i} x1={80 + 62 * Math.cos(ang)} y1={80 + 62 * Math.sin(ang)} x2={80 + 52 * Math.cos(ang)} y2={80 + 52 * Math.sin(ang)} stroke="#2a2622" strokeWidth={i % 5 ? 1.5 : 3} />;
        })}
        <g style={{ transform: `rotate(${a}deg)`, transformOrigin: '80px 80px', transition: reduced ? 'none' : 'transform .25s' }}>
          <path d="M78 84 L80 24 L82 84 Z" fill="#9b2a20" />
        </g>
        <circle cx="80" cy="80" r="7" fill="#2a2622" />
        <path d="M30 50 Q80 20 130 50" stroke="#fff" strokeOpacity=".25" strokeWidth="6" fill="none" />
      </svg>
      <figcaption><b>{readout}</b><span>{label}</span></figcaption>
    </figure>
  );
}

export default function App() {
  const eng = useRef(null);
  const [snap, setSnap] = useState(INITIAL);
  const [lit, setLit] = useState({});
  const [heat, setHeat] = useState(0);
  const [thump, setThump] = useState(false);
  const [err, setErr] = useState('');

  const ensure = useCallback(async () => {
    if (!eng.current) { eng.current = createEngine(); eng.current.subscribe(setSnap); }
    await eng.current.unlock();
    return eng.current;
  }, []);

  const run = (fn) => async () => {
    try { setErr(''); fn(await ensure()); } catch (e) { setErr('Audio could not start in this browser. Try clicking again.'); }
  };

  // bulbs, heat and vibration follow the audio clock; only re-render when something changed
  useEffect(() => {
    let raf; let last = 0; let h = 0; let prevKey = ''; let prevHeat = -1; let prevThump = false;
    const loop = (ts) => {
      raf = requestAnimationFrame(loop);
      if (ts - last < 33) return;
      last = ts;
      const e = eng.current;
      if (!e) return;
      const now = e.now();
      const L = {};
      let key = '';
      for (const v of VOICES) {
        const t = e.lastHit[v.id];
        L[v.id] = t > 0 && now >= t && now - t < 0.14;
        key += L[v.id] ? '1' : '0';
      }
      if (key !== prevKey) { prevKey = key; setLit(L); }
      const target = e.state.running && e.state.section === 'climax' ? 1 : 0;
      h += (target - h) * (target ? 0.02 : 0.005);
      if (h < 0.005) h = 0;
      const hq = Math.round(h * 50) / 50;
      if (hq !== prevHeat) { prevHeat = hq; setHeat(hq); }
      const k = e.lastHit.drums;
      const th = !reduced && k > 0 && now >= k && now - k < 0.08;
      if (th !== prevThump) { prevThump = th; setThump(th); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // play the theme yourself
  useEffect(() => {
    const down = async (ev) => {
      if (ev.repeat || ev.metaKey || ev.ctrlKey) return;
      const k = ev.key.toLowerCase();
      const i = KEYS.indexOf(k);
      if (i < 0 && !['z', 'x', 'c', 'v', 'b'].includes(k)) return;
      try { const e = await ensure(); if (i >= 0) e.playKey(i); else e.hit(k); } catch (_) { /* needs a click first */ }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [ensure]);

  const sec = SECTIONS[snap.section];
  const rustSlope = 0.08 + snap.rust * 1.5;
  const jitter = thump ? 1.5 : 0;

  return (
    <main>
      <header className="band head">
        <div>
          <h1>MANIFOLD</h1>
          <p className="sub">A self-playing industrial synth. Eight machine voices run one shift at a rusted plant, then the night crew starts it again.</p>
        </div>
        <div className="status" aria-live="polite">
          <button className={'power' + (snap.running ? ' on' : '')} onClick={run((e) => (snap.running ? e.stop() : e.start()))}>
            {snap.running ? 'Stop the shift' : 'Start the shift'}
          </button>
          <p>
            {snap.running
              ? <>Shift {snap.loop} · <b>{sec.label}</b> · bar {Math.min(snap.bar + 1, snap.bars)} of {snap.bars} · {snap.bpm} BPM</>
              : 'Machine idle. Turn on sound, then start.'}
          </p>
          {err && <p className="err">{err}</p>}
        </div>
      </header>

      <section className="wall" aria-label="The machine wall">
        <svg viewBox="0 0 1200 600" role="img" aria-label="A concrete wall of rusted pipes and bundles with eight valve wheels, one per voice">
          <defs>
            <linearGradient id="heatH" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#c9a35a" /><stop offset=".5" stopColor="#8a5a8c" /><stop offset="1" stopColor="#3f5f9a" />
            </linearGradient>
            <radialGradient id="brass" cx=".35" cy=".3" r=".8">
              <stop offset="0" stopColor="#e2c47f" /><stop offset=".6" stopColor="#9a7638" /><stop offset="1" stopColor="#4d3a1a" />
            </radialGradient>
            <radialGradient id="glow"><stop offset="0" stopColor="#ffb347" stopOpacity=".55" /><stop offset="1" stopColor="#ffb347" stopOpacity="0" /></radialGradient>
            <filter id="grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7" />
              <feColorMatrix values="0 0 0 0 .18  0 0 0 0 .16  0 0 0 0 .14  0 0 0 .6 -.14" />
            </filter>
            <filter id="stain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency=".004 .018" numOctaves="3" seed="4" />
              <feColorMatrix values="0 0 0 0 .3  0 0 0 0 .24  0 0 0 0 .17  2.2 0 0 0 -1" />
            </filter>
            <filter id="rust" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency=".018 .11" numOctaves="5" seed="11" result="n" />
              <feColorMatrix in="n" values=".5 0 0 0 .32  .25 0 0 0 .1  .05 0 0 0 .04  3.4 0 0 0 -1.5" result="r" />
              <feComposite in="r" in2="SourceAlpha" operator="in" result="rm" />
              <feComponentTransfer in="rm" result="ra"><feFuncA type="linear" slope={rustSlope} /></feComponentTransfer>
              <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="ra" /></feMerge>
            </filter>
          </defs>

          <rect width="1200" height="600" className="concrete" />
          <rect width="1200" height="600" filter="url(#stain)" />
          <rect width="1200" height="600" filter="url(#grain)" />
          {[150, 300, 450].map((y) => <line key={y} x1="0" x2="1200" y1={y} y2={y} className="seam" />)}
          {[150, 450, 750, 1050].map((x) => [75, 225, 375, 525].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r="4" className="tie" />))}
          <text x="610" y="190" className="tag" transform="rotate(-6 610 190)">SHIFT {String(Math.max(snap.loop, 1)).padStart(2, '0')}</text>
          <text x="250" y="545" className="tag small" transform="rotate(4 250 545)">R_99</text>
          {Array.from({ length: Math.min(snap.bursts, 6) }, (_, i) => (
            <path key={i} d={`M${384 + i * 7} 272 q5 ${50 + i * 12} -3 ${100 + i * 20} q-4 16 4 0 q7 -${60 + i * 10} 7 -${100 + i * 20}z`} fill="#7b3b18" opacity=".55" />
          ))}

          <g filter="url(#rust)">
            {MAIN.slice(0, 3).map((p, i) => <Pipe key={i} {...p} />)}
            {DROPS.map((p, i) => <Pipe key={i} {...p} />)}
            {MAIN.slice(3).map((p, i) => <Pipe key={i} {...p} />)}
            {DIAG.map((d, i) => <Pipe key={i} d={d} w={12} c="blue" />)}
            {BUNDLE.map((d, i) => <Pipe key={i} d={d} w={10} c="copper" />)}
            {FLANGES.map((f, i) => <Flange key={i} {...f} />)}
            {[[200, 250], [1000, 250], [916, 250], [470, 92], [70, 470], [1130, 250]].map(([x, y], i) => <rect key={i} x={x - 16} y={y - 6} width="32" height="12" rx="2" fill="#2c2825" />)}
          </g>
          <text x="500" y="257" className="paint">PRESSURE LINE 0054 ▸</text>
          <g opacity={heat * 0.6} style={{ mixBlendMode: 'color' }} fill="none" stroke="url(#heatH)">
            <path d={MAIN[2].d} strokeWidth="46" />
            <path d={MAIN[1].d} strokeWidth="30" />
            {DIAG.map((d, i) => <path key={i} d={d} strokeWidth="12" />)}
          </g>

          {STATIONS.map((s) => {
            const open = snap.valves[s.id];
            const on = lit[s.id] && open;
            const shake = on && !reduced ? `translate(${((Math.random() - 0.5) * 3).toFixed(1)} ${((Math.random() - 0.5) * 3 + jitter).toFixed(1)})` : '';
            const toggle = () => run((e) => e.setValve(s.id, !open))();
            const spokes = s.r > 30 ? 5 : 4;
            return (
              <g key={s.id} className="station" role="button" tabIndex="0" aria-pressed={open}
                aria-label={`${s.name} valve, ${open ? 'open' : 'shut'}`}
                onClick={toggle} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } }}>
                <circle cx={s.x} cy={s.y} r={s.r + 26} fill="transparent" />
                <line x1={s.x} y1={s.y} x2={s.tx + 46} y2={s.ty} stroke="#4a423b" strokeWidth="1.5" strokeDasharray="3 2" />
                {on && <circle cx={s.bx} cy={s.by} r="46" fill="url(#glow)" />}
                <rect x={s.bx - 4} y={s.by + 12} width="8" height="10" fill="#2c2825" />
                <circle cx={s.bx} cy={s.by} r="10" fill={on ? '#ffc061' : open ? '#6d5536' : '#3a3129'} />
                {[-7, 0, 7].map((d) => <line key={d} x1={s.bx + d} y1={s.by - 12} x2={s.bx + d} y2={s.by + 12} stroke="#1e1b18" strokeWidth="1.6" />)}
                <circle cx={s.bx} cy={s.by} r="12" fill="none" stroke="#1e1b18" strokeWidth="2" />
                <rect x={s.x - 12} y={s.y - 12} width="24" height="24" rx="4" fill="#2c2825" />
                <g transform={shake}>
                  <g className="wheel" style={{ transform: `rotate(${open ? 0 : 90}deg)`, transformOrigin: `${s.x}px ${s.y}px` }}>
                    <circle cx={s.x} cy={s.y} r={s.r} fill="none" stroke="#5e1b15" strokeWidth={s.r / 4} />
                    <circle cx={s.x} cy={s.y} r={s.r} fill="none" stroke="#8f2a20" strokeWidth={s.r / 6} strokeDasharray="38 9 22 6 50 12" />
                    {Array.from({ length: spokes }, (_, k) => (360 / spokes) * k).map((d) => (
                      <line key={d} x1={s.x} y1={s.y} x2={s.x + s.r * Math.cos((d * Math.PI) / 180)} y2={s.y + s.r * Math.sin((d * Math.PI) / 180)} stroke="#7d241c" strokeWidth={s.r / 7} />
                    ))}
                    <circle cx={s.x} cy={s.y} r={s.r / 4} fill="#3a3330" />
                  </g>
                </g>
                <g transform={`rotate(${s.x % 3 === 0 ? 3 : -3} ${s.tx + 46} ${s.ty})`}>
                  <rect x={s.tx} y={s.ty} width="92" height="40" rx="3" fill="url(#brass)" stroke="#3d2e14" />
                  <circle cx={s.tx + 46} cy={s.ty + 5} r="2" fill="#3d2e14" />
                  <text x={s.tx + 46} y={s.ty + 22} className="brass">{s.name}</text>
                  <text x={s.tx + 46} y={s.ty + 35} textLength="84" lengthAdjust="spacingAndGlyphs" className={'code' + (open ? '' : ' shut')}>{s.code} · {open ? 'OPEN' : 'SHUT'}</text>
                </g>
              </g>
            );
          })}

          {snap.bursts > 0 && !reduced && (
            <g key={snap.bursts} className="puff">
              {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={400 + (i - 2) * 20} cy={240 - i * 5} r={16 + i * 6} style={{ animationDelay: i * 0.08 + 's' }} />)}
            </g>
          )}
        </svg>
      </section>

      <section className="band form" aria-label="Form of the piece">
        <ol>
          {FORM_ORDER.map((k) => (
            <li key={k} className={(snap.running && snap.section === k ? 'now' : '') + (snap.pending === k ? ' next' : '')}>
              <b>{SECTIONS[k].name}</b><span>{SECTIONS[k].label}</span>
              {snap.running && snap.section === k && <i style={{ width: `${((snap.bar + 1) / snap.bars) * 100}%` }} />}
            </li>
          ))}
        </ol>
        <p className="hint">Outro picks a bridge at random: night watch returns to the intro, maintenance skips straight back to production. More rust makes maintenance likelier.</p>
      </section>

      <section className="band deck">
        <div className="ctl">
          <Gauge value={(snap.bpm - 50) / 100} red={0.82} readout={`${snap.bpm} BPM`} label="Line speed" />
          <label htmlFor="pressure">Pressure lever</label>
          <input id="pressure" type="range" min="0" max="1" step="0.01" value={snap.pressure}
            onChange={(ev) => { const v = +ev.target.value; setSnap((s) => ({ ...s, pressure: v })); run((e) => e.setPressure(v))(); }} />
          <small>Drives the boiler harder. Above 85% the production section skips ahead to the build.</small>
        </div>
        <div className="ctl">
          <Gauge value={snap.rust} red={0.7} readout={`${Math.round(snap.rust * 100)}%`} label="Rust" />
          <label htmlFor="rust">Rust</label>
          <input id="rust" type="range" min="0" max="1" step="0.01" value={snap.rust}
            onChange={(ev) => { const v = +ev.target.value; setSnap((s) => ({ ...s, rust: v })); run((e) => e.setRust(v))(); }} />
          <small>Crackle, dropped hits, pitch drift and bit-crush. It also rises by itself with every shift.</small>
        </div>
        <div className="ctl actions">
          <button className="estop" onClick={run((e) => e.jump('outro'))} disabled={!snap.running}>Emergency stop</button>
          <small>Shuts the plant down at the next bar.</small>
          <button className="plate" onClick={run((e) => e.jump('bridge2'))} disabled={!snap.running}>Call maintenance</button>
          <small>Cuts to bridge 2 at the next bar.</small>
          <button className="plate" onClick={run((e) => e.jump('climax'))} disabled={!snap.running}>Overload now</button>
          <small>Jumps to the climax at the next bar.</small>
        </div>
      </section>

      <section className="band keys" aria-label="Play the theme yourself">
        <h2>Play the theme yourself</h2>
        <p className="hint">Keys A to K play E phrygian on the whistle. Z, X and C hit kick, snare and pipe. V rings an open power chord on the guitar, B palm-mutes it. The theme: E G F E D E, then B♭ A G F E.</p>
        <div className="row">
          {KEYS.map((k, i) => (
            <button key={k} className="key" onPointerDown={run((e) => e.playKey(i))}><b>{KEY_NAMES[i]}</b><span>{k.toUpperCase()}</span></button>
          ))}
          {[['z', 'Kick'], ['x', 'Snare'], ['c', 'Pipe'], ['v', 'Chord'], ['b', 'Chug']].map(([k, n]) => (
            <button key={k} className="key pad" onPointerDown={run((e) => e.hit(k))}><b>{n}</b><span>{k.toUpperCase()}</span></button>
          ))}
        </div>
      </section>
    </main>
  );
}
