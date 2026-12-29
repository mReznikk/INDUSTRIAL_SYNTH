import { useEffect, useState } from 'react';
import { Dialogue, prefersReduced } from '../ui/Ink.jsx';
import { useEntrance } from './Gate.jsx';
import { Dossier, Mark } from '../ui/Collage.jsx';

const END_LINES = {
  industrial: {
    listen: "That's the shift. Pump's cooling. Same time tomorrow.",
    operate: 'Line stopped. Not bad for your first time on the valves.',
  },
  techno: {
    listen: 'Lights out. Conveyor stopped at 05:59. Go home.',
    operate: 'Generators off. You kept the line alive all night.',
  },
};

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// counts up from 0 to the value, then stops (1, 2, 3 … 4)
function CountUp({ value, format = (v) => String(v), delay = 0, ms = 1300 }) {
  const [v, setV] = useState(prefersReduced ? value : 0);
  useEffect(() => {
    if (prefersReduced) { setV(value); return undefined; }
    let raf; let t0;
    const step = (ts) => {
      if (t0 === undefined) t0 = ts + delay;
      const k = Math.min(1, Math.max(0, (ts - t0) / ms));
      setV(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, delay, ms]);
  return <>{format(v)}</>;
}

export function EndCard({ track, snap, seconds, onOther, onGate }) {
  const shown = useEntrance(2200); // the report first, then the foreman
  const stats = [
    ['Run time', seconds, fmt],
    ['Pipe bursts', snap.bursts],
    ['Re-patches', snap.patches],
    ['Rust', Math.round(snap.rust * 100), (v) => `${v}%`],
    ['Laps', snap.cycle + 1],
  ];
  const night = track.id === 'techno';
  return (
    <section className="endcard" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <Dossier kind="end" night={night} />
      <div className="end-inner">
        <p className="form-no" aria-hidden="true">FORM 54-R</p>
        <h2 id="end-title" className="grunge">{track.endCaption}</h2>
        <dl className="report">
          {stats.map(([label, value, format], i) => (
            <div key={label}><dt>{label}</dt><dd><CountUp value={value} format={format} delay={300 + i * 180} /></dd></div>
          ))}
        </dl>
        <div className="filed">
          <Mark img="dot7" className="filed-glyph" />
          <p className="filed-stamp" aria-hidden="true">{night ? 'Lights out' : 'Shift complete'}</p>
        </div>
        <div className="end-actions">
          <button className="clock-in" onClick={onOther}>{night ? 'Go to day shift' : 'Go to night shift'}</button>
          <button className="ghost" onClick={onGate}>Back to the gate</button>
        </div>
      </div>
      <div className={'vn' + (shown ? ' in' : '')}>
        <Dialogue text={shown ? END_LINES[track.id][snap.mode] : ''} night={night} />
      </div>
    </section>
  );
}
