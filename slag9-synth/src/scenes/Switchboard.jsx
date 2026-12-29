import { useState } from 'react';
import { route } from '../ui/Ink.jsx';
import { BUSES } from '../engine/core.js';

const SB_VX = (i) => 178 + i * 121;
const SB_VY = 196;
const SB_BY = 498;
const SB_SOCKETS = [...BUSES, { id: 'none', label: 'PARK', note: 'Unplugged: silent' }];
const SB_BX = (k) => 210 + k * 195;

// decorative PCB traces inside the box (fixed, so the drawing stays put)
const SB_TRACES = [
  [[90, 300], [160, 300], [190, 330], [330, 330]], [[90, 316], [150, 316], [180, 346], [300, 346]],
  [[1110, 290], [1010, 290], [980, 320], [900, 320]], [[1110, 306], [1020, 306], [990, 336], [930, 336]],
  [[502, 596], [502, 566], [522, 546]], [[697, 596], [697, 570], [677, 550]],
];
const SB_PADS = [[330, 330], [300, 346], [900, 320], [930, 336], [522, 546], [677, 550]];

function cablePath(x1, y1, x2, y2, sag) {
  return `M${x1} ${y1} C${x1} ${y1 + 150 + sag} ${x2} ${y2 - 120 + sag * 0.4} ${x2} ${y2}`;
}

export function Switchboard({ track, snap, lit, onPatch, readOnly }) {
  const [sel, setSel] = useState(null);
  const counts = {};
  const slot = {};
  track.voices.forEach((v) => { const b = snap.patch[v.id]; slot[v.id] = counts[b] || 0; counts[b] = (counts[b] || 0) + 1; });

  const pickVoice = (id) => { if (!readOnly) setSel(sel === id ? null : id); };
  const pickSocket = (bus) => { if (!readOnly && sel) { onPatch(sel, bus); setSel(null); } };
  const keyAct = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

  return (
    <section className="scene switch" aria-label="Switchboard">
      <svg viewBox="0 90 1200 540" role="img" aria-label="Switchboard: patch each voice into an effect bus">

        {/* the box */}
        <rect x="60" y="110" width="1080" height="500" rx="46" fill="var(--paper)" stroke="var(--ink)" strokeWidth="7" />
        <rect x="76" y="126" width="1048" height="468" rx="34" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
        <rect x="40" y="250" width="22" height="60" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="40" y="380" width="22" height="60" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" />
        {SB_TRACES.map((p, k) => <path key={k} d={route(p, 22)} stroke="var(--ink)" strokeWidth="5" fill="none" opacity=".55" />)}
        {SB_PADS.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="7" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" opacity=".55" />)}
        <rect x="96" y="560" width="76" height="26" fill="url(#dots)" opacity=".5" />

        {/* cables (drawn under the jacks) */}
        {track.voices.map((v, i) => {
          const bus = snap.patch[v.id];
          const k = SB_SOCKETS.findIndex((b) => b.id === bus);
          const x1 = SB_VX(i); const y1 = SB_VY + 22;
          const x2 = SB_BX(k) + (slot[v.id] - (counts[bus] - 1) / 2) * 12; const y2 = SB_BY - 24;
          const d = cablePath(x1, y1, x2, y2, (i % 3) * 18);
          const on = lit[v.id] && snap.valves[v.id] && bus !== 'none';
          return (
            <g key={v.id} className={'cable' + (on ? ' on' : '') + (sel === v.id ? ' sel' : '')}>
              <path d={d} stroke="var(--ink)" strokeWidth="11" fill="none" />
              <path d={d} stroke="var(--paper)" strokeWidth="6" fill="none" />
              <path d={d} className="core" strokeWidth="2" fill="none" strokeDasharray={bus === 'none' ? '3 5' : 'none'} />
            </g>
          );
        })}

        {/* voice jacks (top row) */}
        {track.voices.map((v, i) => {
          const x = SB_VX(i); const on = lit[v.id] && snap.valves[v.id];
          return (
            <g key={v.id} className={'jack' + (sel === v.id ? ' sel' : '') + (on ? ' on' : '') + (readOnly ? ' ro' : '')}
              role="button" tabIndex={readOnly ? -1 : 0} aria-pressed={sel === v.id}
              aria-label={`${v.name} line, patched to ${snap.patch[v.id]}. Select, then choose a socket.`}
              onClick={() => pickVoice(v.id)} onKeyDown={keyAct(() => pickVoice(v.id))}>
              <rect x={x - 46} y={SB_VY - 62} width="92" height="96" fill="transparent" />
              <text x={x} y={SB_VY - 32} textAnchor="middle" className="jack-name" style={{ fontSize: v.name.length > 8 ? 12 : 15 }}
                {...(v.name.length > 9 ? { textLength: 104, lengthAdjust: 'spacingAndGlyphs' } : {})}>{v.name}</text>
              <circle cx={x} cy={SB_VY} r="19" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" />
              <circle cx={x} cy={SB_VY} r="9" className="hole" stroke="var(--ink)" strokeWidth="2" />
              <rect x={x + 22} y={SB_VY - 22} width="8" height="8" className="lamp" stroke="var(--ink)" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* bus sockets (bottom row) */}
        {SB_SOCKETS.map((b, k) => {
          const x = SB_BX(k);
          const armed = sel && !readOnly;
          return (
            <g key={b.id} className={'socket' + (armed ? ' armed' : '') + (readOnly ? ' ro' : '')}
              role="button" tabIndex={armed ? 0 : -1} aria-label={`${b.label} socket: ${b.note}`}
              onClick={() => pickSocket(b.id)} onKeyDown={keyAct(() => pickSocket(b.id))}>
              <rect x={x - 70} y={SB_BY - 40} width="140" height="104" fill="transparent" />
              <rect x={x - 56} y={SB_BY - 26} width="112" height="34" rx="6" fill={b.id === 'none' ? 'url(#hatch)' : 'var(--paper)'} stroke="var(--ink)" strokeWidth="4" />
              {[-34, -12, 12, 34].map((o) => <circle key={o} cx={x + o} cy={SB_BY - 9} r="5" fill="var(--ink)" />)}
              <text x={x} y={SB_BY + 34} textAnchor="middle" className="sock-label">{b.label}</text>
            </g>
          );
        })}
      </svg>
      {!readOnly && sel && <p className="scene-hint" aria-live="polite">Now pick a socket</p>}
    </section>
  );
}
