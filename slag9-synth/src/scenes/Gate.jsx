import { useEffect, useState } from 'react';
import { Dialogue, prefersReduced } from '../ui/Ink.jsx';
import { Dossier, Mark, Hf } from '../ui/Collage.jsx';

const GATE_LINES = {
  industrial: {
    listen: 'Morning. Line 0054 is cold. Sit back and watch the crew run a full shift.',
    operate: 'Morning. Line 0054 is cold. The valves are yours today.',
  },
  techno: {
    listen: 'Night shift. Generators are dead. Watch the crew bring them up.',
    operate: 'Night shift. Generators are dead. Your switchboard, your levers.',
  },
};

// each shift has its own picture, built from the kit
function ShiftArt({ night }) {
  if (night) {
    return (
      <span className="shift-art art-night" aria-hidden="true">
        <Mark img="orbit" className="a-orbit" />
        <Mark img="vortex" className="a-vortex" />
        <Mark img="robot" className="a-robot" />
        <Mark img="wave1" className="a-wave" />
        <Mark img="dot7" className="a-dot7" />
        <i className="a-led" /><i className="a-led b" />
      </span>
    );
  }
  return (
    <span className="shift-art art-day" aria-hidden="true">
      <Mark img="pipes5" className="a-pipes" />
      <Mark img="sun" className="a-sun" />
      <Mark img="halftone" className="a-half" />
      <Mark img="cross" className="a-cross" />
    </span>
  );
}

// Visual-novel entrance: the screen first, then the character slides in over it
export function useEntrance(delay = 900) {
  const [shown, setShown] = useState(prefersReduced);
  useEffect(() => {
    if (prefersReduced) return undefined;
    const id = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(id);
  }, [delay]);
  return shown;
}

export function Gate({ tracks, trackId, setTrackId, mode, setMode, onStart, busy, error }) {
  const shown = useEntrance(1000);
  const night = trackId === 'techno';
  return (
    <main className="gate">
      <Dossier kind="gate" night={night} />

      <header className="masthead">
        <Mark img="dotwave" className="mast-glyph" />
        <h1 className="mast-word grunge" aria-label="SLAG-9"><span aria-hidden="true">SL/\G-<span className="nine grunge">G</span></span></h1>
        <Hf part="bar" className="mast-bar" />
      </header>

      <section className="gate-pick" aria-label="Choose a shift and a mode">
        <div className="shifts" role="radiogroup" aria-label="Shift">
          {Object.values(tracks).map((tr) => (
            <button key={tr.id} role="radio" aria-checked={trackId === tr.id} className={'shift' + (trackId === tr.id ? ' on' : '') + (tr.id === 'techno' ? ' night' : '')} onClick={() => setTrackId(tr.id)}>
              <ShiftArt night={tr.id === 'techno'} />
              <span className="shift-name"><b>{tr.shift}</b><span>{tr.title}</span></span>
              {trackId === tr.id && <span className="on-duty" aria-hidden="true">ON DUTY</span>}
            </button>
          ))}
        </div>
        <div className="modes" role="radiogroup" aria-label="Mode">
          {[['listen', 'Listen'], ['operate', 'Operate']].map(([id, label]) => (
            <button key={id} role="radio" aria-checked={mode === id} className={'mode' + (mode === id ? ' on' : '')} onClick={() => setMode(id)}>
              {label}
            </button>
          ))}
          <button className="clock-in" onClick={onStart} disabled={busy}>
            {busy ? 'Starting…' : <>Clock in<Mark img="pxarrow" className="btn-ico" /></>}
          </button>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
      </section>

      <div className={'vn' + (shown ? ' in' : '')}>
        <Dialogue text={shown ? GATE_LINES[trackId][mode] : ''} night={night} />
      </div>
    </main>
  );
}
