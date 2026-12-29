import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import { createEngine } from './engine/core.js';
import { INDUSTRIAL } from './engine/industrial.js';
import { TECHNO } from './engine/techno.js';
import { InkDefs, Grain, prefersReduced } from './ui/Ink.jsx';
import { Gate } from './scenes/Gate.jsx';
import { Hall } from './scenes/Hall.jsx';
import { Switchboard } from './scenes/Switchboard.jsx';
import { Control } from './scenes/Control.jsx';
import { EndCard } from './scenes/EndCard.jsx';
import { Dossier, Hf, Mark } from './ui/Collage.jsx';

const TRACKS = { industrial: INDUSTRIAL, techno: TECHNO };
const SCENES = [['hall', 'Machine hall'], ['switch', 'Switchboard'], ['control', 'Control room']];
const SCENE_ICON = { hall: 'pipe1', switch: 'cross', control: 'pxring' };
const D2R = Math.PI / 180;

// The plant is one room. The hall is the far wall, the switchboard the left wall,
// the control desk tilts up below the camera. A panel is placed by `panel`; the camera
// looks straight at it with the inverse transform, so the active panel sits flat and sharp.
function poseOf(id, W, H) {
  if (id === 'switch') {
    const a = 64; const cx = -W / 2 - (W / 2) * Math.cos(a * D2R); const cz = (W / 2) * Math.sin(a * D2R);
    return { panel: `translate3d(${cx}px,0px,${cz}px) rotateY(${a}deg)`, cam: { ax: 0, ay: -a, x: -cx, y: 0, z: -cz } };
  }
  if (id === 'control') {
    const b = 58; const cy = H / 2 + (H / 2) * Math.cos(b * D2R); const cz = (H / 2) * Math.sin(b * D2R);
    return { panel: `translate3d(0px,${cy}px,${cz}px) rotateX(${b}deg)`, cam: { ax: -b, ay: 0, x: 0, y: -cy, z: -cz } };
  }
  return { panel: 'translate3d(0px,0px,0px)', cam: { ax: 0, ay: 0, x: 0, y: 0, z: 0 } };
}
const camCss = (p, zoom = 0) => `translateZ(${zoom}px) rotateX(${p.ax}deg) rotateY(${p.ay}deg) translate3d(${p.x}px,${p.y}px,${p.z}px)`;

// CCTV static, drawn once
let NOISE = '';
function noiseTile() {
  if (NOISE || typeof document === 'undefined') return NOISE;
  const c = document.createElement('canvas'); c.width = 180; c.height = 180;
  const g = c.getContext('2d'); const img = g.createImageData(180, 180);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); NOISE = c.toDataURL();
  return NOISE;
}

function Plant({ scene, night, children, vox }) {
  const vpRef = useRef(null); const rigRef = useRef(null);
  const poseRef = useRef(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [fx, setFx] = useState('');
  // settled: the camera has landed. The station in view is then laid flat on the screen and the walls
  // out of shot are hidden, so clicks and text behave exactly as on a flat page (3D hit-testing of a
  // turned wall is unreliable in browsers). The room only exists in 3D while the camera moves.
  const [settled, setSettled] = useState(true);
  const { W, H } = size;

  useLayoutEffect(() => {
    const el = vpRef.current;
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }));
    ro.observe(el);
    setSize({ W: el.clientWidth, H: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = rigRef.current;
    if (!el || !W) return undefined;
    const to = poseOf(scene, W, H).cam;
    const from = poseRef.current;
    el.getAnimations().forEach((a) => a.cancel());
    el.style.transform = 'none';
    let t1; let t2;
    if (from && from.id !== scene && from.W === W && from.H === H && !prefersReduced) {
      setSettled(false); // back into 3D for the move (re-renders before the next paint)
      const mid = { ax: (from.ax + to.ax) / 2, ay: (from.ay + to.ay) / 2, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 };
      el.animate([
        { transform: camCss(from), easing: 'cubic-bezier(.55,0,.75,.4)' },
        { transform: camCss(mid, -Math.max(W, H) * 0.85), offset: 0.5, easing: 'cubic-bezier(.2,.6,.4,1)' },
        { transform: camCss(to) },
      ], { duration: 1150 }).onfinish = () => setSettled(true);
      setFx('moving');
      t1 = setTimeout(() => setFx('flash'), 1000);
      t2 = setTimeout(() => setFx(''), 1320);
    }
    poseRef.current = { ...to, id: scene, W, H };
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [scene, W, H]);

  const camNo = SCENES.findIndex(([id]) => id === scene) + 1;

  return (
    <div className={'plant ' + fx} ref={vpRef}>
      <div className="look">
        <div className="rig" ref={rigRef}>
          {W > 0 && SCENES.map(([id]) => (
            <div key={id} className={'panel p-' + id + (id === scene ? ' active' : '')}
              style={settled ? (id === scene ? { transform: 'none' } : { transform: poseOf(id, W, H).panel, visibility: 'hidden' }) : { transform: poseOf(id, W, H).panel }}
              ref={(el) => { if (el) el.inert = id !== scene; }} aria-hidden={id !== scene}>
              <Dossier kind={id} night={night} />
              {children(id)}
            </div>
          ))}
        </div>
      </div>
      <div className="static" style={{ backgroundImage: `url(${noiseTile()})` }} aria-hidden="true" />
      <Hf part="hudR" className="feed-r" />
      <Hf part="strip" className="feed-l" />
      <p className="camtag" aria-live="polite"><i aria-hidden="true" />CAM 0{camNo}<span>{SCENES[camNo - 1][1]}</span></p>
      <Subtitles text={vox} />
    </div>
  );
}

function Timeline({ track, snap }) {
  const total = track.order.reduce((a, k) => a + track.sections[k].bars, 0);
  return (
    <ol className="timeline" aria-label="Form of the piece">
      {track.order.map((k, i) => {
        const s = track.sections[k];
        const now = snap.section === k;
        const pct = now ? Math.min(100, ((snap.bar + 1) / s.bars) * 100) : 0;
        return (
          <li key={k} style={{ flexGrow: s.bars / total }} className={(now ? 'now' : '') + (snap.pending === k ? ' next' : '')}>
            {now && <Mark img="pxarrow" className="tl-ico" />}<span className="nm">{s.label}</span>
            {now && <i style={{ width: pct + '%' }} />}
          </li>
        );
      })}
    </ol>
  );
}

// Robot subtitles as kinetic type: each word slams in on its own ink strip, the last in pink
function Subtitles({ text }) {
  if (!text) return null;
  const words = text.split(' ');
  return (
    <div className="subs" key={text} aria-live="polite">
      {words.map((w, i) => (
        <span key={i} className={i === words.length - 1 ? 'last' : ''} style={{ animationDelay: `${i * 70}ms` }}>{w}</span>
      ))}
    </div>
  );
}

export default function App() {
  const [trackId, setTrackId] = useState('industrial');
  const [mode, setMode] = useState('listen');
  const [screen, setScreen] = useState('gate');
  const [snap, setSnap] = useState(null);
  const [scene, setScene] = useState('hall');
  const [lit, setLit] = useState({});
  const [heat, setHeat] = useState(0);
  const [secs, setSecs] = useState(0);
  const [clockedOut, setClockedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const eng = useRef(null);
  const ctxRef = useRef(null);

  const track = TRACKS[trackId];
  const readOnly = mode === 'listen';

  useEffect(() => { document.documentElement.dataset.shift = trackId === 'techno' ? 'night' : 'day'; }, [trackId]);

  // each run gets its own audio context, so switching shifts leaves nothing behind
  const teardown = useCallback(() => {
    const e = eng.current; const c = ctxRef.current;
    eng.current = null; ctxRef.current = null;
    if (e) { try { e.stop(); e.dispose(); } catch (_) { /* already stopped */ } }
    if (c) { c.close().catch(() => {}).finally(() => { try { c.dispose(); } catch (_) { /* gone */ } }); }
  }, []);

  const start = useCallback(async (tid, md) => {
    setBusy(true); setError('');
    try {
      teardown();
      const c = new Tone.Context({ latencyHint: 'interactive', lookAhead: 0.1 });
      Tone.setContext(c);
      ctxRef.current = c;
      const e = createEngine(TRACKS[tid], { mode: md });
      eng.current = e;
      e.subscribe(setSnap);
      await e.unlock();
      e.start();
      setTrackId(tid); setMode(md); setScene('hall'); setClockedOut(false); setSecs(0);
      setScreen('run');
    } catch (err) {
      console.error(err);
      setError('The audio could not start. Click again, or try another browser.');
    }
    setBusy(false);
  }, [teardown]);

  useEffect(() => () => teardown(), [teardown]);

  // Listen mode: the view moves to wherever the crew is working (you can still look around;
  // it moves again at the crew's next stop)
  useEffect(() => {
    if (snap && mode === 'listen' && snap.scene) setScene(snap.scene);
  }, [snap?.scene, mode]);

  // lamps, heat and the clock follow the audio clock; re-render only on change
  useEffect(() => {
    let raf; let last = 0; let h = 0; let prevKey = ''; let prevHeat = -1; let prevSec = -1;
    const loop = (ts) => {
      raf = requestAnimationFrame(loop);
      if (ts - last < 33) return;
      last = ts;
      const e = eng.current;
      if (!e) return;
      const now = e.now();
      const L = {}; let key = '';
      for (const v of e.track.voices) {
        const t = e.lastHit[v.id];
        L[v.id] = t > 0 && now >= t && now - t < 0.13;
        key += L[v.id] ? '1' : '0';
      }
      if (key !== prevKey) { prevKey = key; setLit(L); }
      const hot = e.state.running && (e.state.section === 'climax' || e.state.section === 'drop') ? 1 : 0;
      h += (hot - h) * (hot ? 0.03 : 0.01);
      if (h < 0.01) h = 0;
      const hq = Math.round(h * 20) / 20;
      if (hq !== prevHeat) { prevHeat = hq; setHeat(hq); }
      const sNow = e.state.running ? Math.floor(e.elapsed()) : prevSec;
      if (sNow !== prevSec) { prevSec = sNow; setSecs(sNow); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const goScene = (id) => setScene(id);

  // keyboard: 1-3 scenes; in Operate A-K play the theme, Z X C V B hit
  useEffect(() => {
    const down = (ev) => {
      if (screen !== 'run' || ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.target && ['INPUT', 'TEXTAREA'].includes(ev.target.tagName) && ev.target.type !== 'range' && ev.target.type !== 'checkbox') return;
      const k = ev.key.toLowerCase();
      const si = ['1', '2', '3'].indexOf(k);
      if (si >= 0) { goScene(SCENES[si][0]); return; }
      const onRange = ev.target && ev.target.type === 'range';
      const arrow = { arrowleft: scene === 'hall' ? 'switch' : null, arrowright: scene === 'switch' ? 'hall' : null,
        arrowdown: scene === 'hall' ? 'control' : null, arrowup: scene === 'control' ? 'hall' : null }[k];
      if (arrow && !onRange) { ev.preventDefault(); goScene(arrow); return; }
      const e = eng.current;
      if (!e || mode !== 'operate') return;
      const i = 'asdfghjk'.indexOf(k);
      if (i >= 0) e.key(i); else if ('zxcvbn'.includes(k) && k.length === 1) e.hit(k);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  });

  if (screen === 'gate' || !snap) {
    return (
      <>
        <InkDefs /><Grain />
        <Gate tracks={TRACKS} trackId={trackId} setTrackId={setTrackId} mode={mode} setMode={setMode}
          onStart={() => start(trackId, mode)} busy={busy} error={error} />
      </>
    );
  }

  const e = eng.current;
  const ended = snap.ended || clockedOut;
  const sceneProps = { track, snap, lit, heat, readOnly };

  return (
    <>
      <InkDefs /><Grain />
      <div className="run">
        <header className="hud">
          <span className="hud-id"><b className="hud-brand grunge" aria-label="SLAG-9"><span aria-hidden="true">SL/\G-<span className="nine grunge">G</span></span></b><Mark img="wave1" className={'hud-meter' + (Object.values(lit).some(Boolean) ? ' hot' : '')} /></span>
          <nav className="tabs" aria-label="Scenes">
            {SCENES.map(([id, label]) => (
              <button key={id} className={scene === id ? 'on' : ''} aria-current={scene === id ? 'page' : undefined} onClick={() => goScene(id)}>
                <Mark img={SCENE_ICON[id]} className={'tab-ico i-' + id} />{label}
              </button>
            ))}
          </nav>
          <button className="ghost small" onClick={() => { e?.stop(); setClockedOut(true); }} disabled={ended}>Clock out<Mark img="pxarrow" className="btn-ico" /></button>
        </header>

        <Plant scene={scene} night={trackId === 'techno'} vox={snap.vox}>
          {(id) => (
            <>
              {id === 'hall' && <Hall {...sceneProps} onValve={(vid, open) => e?.setValve(vid, open)} />}
              {id === 'switch' && <Switchboard {...sceneProps} onPatch={(vid, bus) => e?.setPatch(vid, bus)} />}
              {id === 'control' && (
                <Control {...sceneProps}
                  onJump={(k) => e?.jump(k)} onPressure={(p) => e?.setPressure(p)} onRust={(r) => e?.setRust(r)}
                  onLoop={(on) => e?.setLoop(on)} onKey={(i) => e?.key(i)} onHit={(k) => e?.hit(k)} onEstop={() => e?.jump('outro')} />
              )}
            </>
          )}
        </Plant>

        <footer className="foot">
          <Mark img="wave3" className="foot-wave" />
          <Timeline track={track} snap={snap} />
        </footer>

        {ended && (
          <EndCard track={track} snap={snap} seconds={secs}
            onOther={() => start(trackId === 'techno' ? 'industrial' : 'techno', mode)}
            onGate={() => { teardown(); setScreen('gate'); setSnap(null); }} />
        )}
      </div>
    </>
  );
}
