import { route } from '../ui/Ink.jsx';

// Geometry of the hall: 8 thick branch pipes from the header through a valve down
// to the collector, bent like PCB traces / the poster bundles.
const HALL_X = (i) => 92 + i * 145;
const HALL_VY = (i) => (i % 2 ? 300 : 228);
// flanges go halfway between neighbouring branches, so nothing overlaps
const HEADER_FLANGES = [1, 3, 5].map((i) => (HALL_X(i) + HALL_X(i + 1)) / 2);
const COLLECTOR_FLANGES = [1, 3, 5].map((i) => (HALL_X(i) + HALL_X(i + 1)) / 2 + 52);
function hallPipe(i) {
  const x = HALL_X(i);
  return route([[x, 120], [x, 420 - i * 3], [x + 52, 472 - i * 3], [x + 52, 540]], 34);
}

function Pipe({ d, w, rust = 0 }) {
  return (
    <g className="pipe" fill="none">
      <path d={d} stroke="var(--ink)" strokeWidth={w} />
      <path d={d} stroke="var(--paper)" strokeWidth={w - 7} />
      <path d={d} stroke="url(#hatch)" strokeWidth={(w - 7) * 0.4} transform={`translate(${w * 0.16} ${w * 0.1})`} />
      <path d={d} stroke="url(#rustTex)" strokeWidth={w - 7} opacity={Math.min(0.95, rust * 1.5)} className="rust" />
      <path d={d} className="flow" stroke="var(--ink)" strokeWidth="3" strokeDasharray="3 12" />
    </g>
  );
}

function Flange({ x, y, w, vertical }) {
  const [W, H] = vertical ? [w + 20, 13] : [13, w + 20];
  return (
    <g>
      <rect x={x - W / 2} y={y - H / 2} width={W} height={H} fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
      {(vertical ? [-W / 2 + 5, W / 2 - 5] : [-H / 2 + 5, H / 2 - 5]).map((o, k) => (
        <circle key={k} cx={vertical ? x + o : x} cy={vertical ? y : y + o} r="2.4" fill="var(--ink)" />
      ))}
    </g>
  );
}

export function Hall({ track, snap, lit, heat, onValve, readOnly }) {
  const night = track.id === 'techno';
  return (
    <section className="scene hall" aria-label="Machine hall">
      <svg viewBox="0 0 1200 590" role="img" aria-label={`Machine hall: ${track.voices.length} pipes with valves, one per voice`}>

        {/* layer 1: the branch pipes, behind the two main pipes */}
        {track.voices.map((v, i) => (
          <g key={v.id} className={'station-pipe' + (lit[v.id] && snap.valves[v.id] ? ' on' : '')}>
            <Pipe d={hallPipe(i)} w={30} rust={snap.rust} />
          </g>
        ))}

        {/* layer 2: header and collector in front; flanges sit in the gaps between branches */}
        <Pipe d={route([[-10, 120], [1210, 120]])} w={62} rust={snap.rust} />
        <Pipe d={route([[100, 540], [1210, 540]])} w={50} rust={snap.rust} />
        <rect x="0" y="89" width="1200" height="62" fill="url(#hatchWide)" opacity={heat * 0.8} />
        {HEADER_FLANGES.map((x) => <Flange key={x} x={x} y={120} w={62} />)}
        {COLLECTOR_FLANGES.map((x) => <Flange key={x} x={x} y={540} w={50} />)}
        {/* collars where each branch leaves the header */}
        {track.voices.map((v, i) => <Flange key={v.id} x={HALL_X(i)} y={166} w={30} vertical />)}

        {/* layer 2: valves, lamps and name plates (the clickable part) */}
        {track.voices.map((v, i) => {
          const x = HALL_X(i); const vy = HALL_VY(i);
          const open = snap.valves[v.id];
          const on = lit[v.id] && open;
          const toggle = () => { if (!readOnly) onValve(v.id, !open); };
          return (
            <g key={v.id} className={'station' + (on ? ' on' : '') + (open ? '' : ' shut') + (readOnly ? ' ro' : '')}
              role="button" tabIndex={readOnly ? -1 : 0} aria-pressed={open} aria-disabled={readOnly}
              aria-label={`${v.name} valve, ${open ? 'open' : 'shut'}`}
              onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}>
              <circle cx={x} cy={vy} r="56" fill="transparent" />
              <rect x={x - 20} y={vy - 20} width="40" height="40" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
              <g className="wheel" style={{ transform: `rotate(${open ? 0 : 90}deg)`, transformOrigin: `${x}px ${vy}px` }}>
                <circle cx={x} cy={vy} r="38" fill={open ? 'none' : 'url(#hatch)'} stroke="var(--ink)" strokeWidth="7" />
                <circle cx={x} cy={vy} r="30" fill="none" stroke="var(--ink)" strokeWidth="1.2" />
                {[0, 72, 144, 216, 288].map((a) => (
                  <line key={a} x1={x} y1={vy} x2={x + 36 * Math.cos((a * Math.PI) / 180)} y2={vy + 36 * Math.sin((a * Math.PI) / 180)} stroke="var(--ink)" strokeWidth="4" />
                ))}
                <circle cx={x} cy={vy} r="8" fill="var(--ink)" />
              </g>
              <rect x={x + 32} y={vy - 52} width="16" height="16" className="lamp" stroke="var(--ink)" strokeWidth="2.5" />
              <g transform={`translate(${x} ${vy + 64})`}>
                <rect x="-62" y="-17" width="124" height="34" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
                <text y="6" textAnchor="middle" className="plate" style={{ fontSize: v.name.length > 9 ? 13 : 17 }}
                  {...(v.name.length > 10 ? { textLength: 112, lengthAdjust: 'spacingAndGlyphs' } : {})}>{v.name}</text>
              </g>
            </g>
          );
        })}
        {night && <circle cx="1176" cy="200" r="7" className="beacon" />}
      </svg>
    </section>
  );
}
