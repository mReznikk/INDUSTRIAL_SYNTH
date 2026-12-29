import { InkGauge } from '../ui/Ink.jsx';

function Lever({ id, label, value, onChange, disabled }) {
  return (
    <div className="lever">
      <label htmlFor={id}>{label}</label>
      <div className="lever-slot">
        <input id={id} type="range" min="0" max="1" step="0.01" value={value} disabled={disabled}
          onChange={(e) => onChange(+e.target.value)} aria-valuetext={`${Math.round(value * 100)}%`} />
      </div>
      <b>{Math.round(value * 100)}%</b>
    </div>
  );
}

export function Control({ track, snap, readOnly, onJump, onPressure, onRust, onLoop, onKey, onHit, onEstop }) {
  const sec = track.sections[snap.section];
  return (
    <section className="scene control" aria-label="Control room">
      {readOnly && <p className="stamp" aria-label="Autopilot is running this shift">AUTOPILOT</p>}

      <div className="ctl-grid">
        <div className="ctl-gauges">
          <InkGauge value={(snap.bpm - 50) / 100} red={0.82} readout={`${snap.bpm} BPM`} label="Line speed" />
          <InkGauge value={snap.rust} red={0.7} readout={`${Math.round(snap.rust * 100)}%`} label="Rust" />
        </div>

        <div className="ctl-levers">
          <Lever id="pressure" label="Pressure" value={snap.pressure} disabled={readOnly} onChange={onPressure} />
          <Lever id="rust" label="Rust" value={snap.rust} disabled={readOnly} onChange={onRust} />
        </div>

        <div className="ctl-form">
          <h3>Form board</h3>
          <ol>
            {track.order.map((k, i) => {
              const s = track.sections[k];
              const now = snap.section === k;
              return (
                <li key={k}>
                  <button className={(now ? 'now' : '') + (snap.pending === k ? ' next' : '')} disabled={readOnly} onClick={() => onJump(k)}
                    aria-current={now ? 'step' : undefined}>
                    <span className="nm"><b>{s.label}</b></span>
                  </button>
                </li>
              );
            })}
          </ol>
          <label className="loop">
            <input type="checkbox" checked={snap.loop} onChange={(e) => onLoop(e.target.checked)} disabled={readOnly} />
            <span>Loop after shutdown</span>
          </label>
        </div>

        <div className="ctl-stop">
          <button className="estop" onClick={onEstop} disabled={readOnly} aria-label="Emergency stop: jump to the outro">
            <span>EMERGENCY<br />STOP</span>
          </button>
        </div>
      </div>

      {!readOnly && (
        <div className="keys" aria-label="Play it yourself">
          <div className="key-row">
            {track.keys.notes.map((n, i) => (
              <button key={i} className="key" onPointerDown={() => onKey(i)} onKeyDown={(e) => { if (e.key === 'Enter') onKey(i); }}>
                <b>{n}</b>
              </button>
            ))}
            {track.keys.hits.map(([k, n]) => (
              <button key={k} className="key pad" onPointerDown={() => onHit(k)} onKeyDown={(e) => { if (e.key === 'Enter') onHit(k); }}>
                <b>{n}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
