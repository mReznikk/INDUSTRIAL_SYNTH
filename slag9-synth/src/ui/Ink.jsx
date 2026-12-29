import { useEffect, useState } from 'react';
import { HfSheet, Mark, RUST_TEX } from './Collage.jsx';

// Shared ink-and-paper drawing pieces: patterns, gauges, the foreman, typed text.

export const prefersReduced = typeof window !== 'undefined' && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Rounded-corner route through points (PCB-trace style). r: one radius or one per corner.
export function route(pts, r = 22) {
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

// Patterns every scene can use (fill="url(#dots)" etc.)
export function InkDefs() {
  return (
    <>
    <HfSheet />
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <pattern id="rustTex" width="420" height="275" patternUnits="userSpaceOnUse">
          <image href={RUST_TEX} width="420" height="275" preserveAspectRatio="none" />
        </pattern>
        <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.3" fill="var(--ink)" />
        </pattern>
        <pattern id="dotsFine" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" fill="var(--ink)" />
        </pattern>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="var(--ink)" strokeWidth="1.4" />
        </pattern>
        <pattern id="hatchWide" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="var(--ink)" strokeWidth="1" />
        </pattern>
        <pattern id="checker" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="var(--ink)" /><rect x="4" y="4" width="4" height="4" fill="var(--ink)" />
        </pattern>
        <radialGradient id="fadeR"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
        <mask id="halftoneDisc"><rect x="-1" y="-1" width="3" height="3" fill="url(#fadeR)" /></mask>
        <pattern id="dotsGray" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1.8" fill="var(--gray)" />
        </pattern>
        {/* rubber-stamp ink: pitted by fine noise, edges wobbled by coarse noise */}
        <filter id="stampInk" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.05" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="pitted" />
          <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="11" result="w" />
          <feDisplacementMap in="pitted" in2="w" scale="4" />
        </filter>
        <filter id="roughen" x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" />
        </filter>
      </defs>
    </svg>
    </>
  );
}

// Paper grain over the whole app
export function Grain() {
  return (
    <svg className="grain" aria-hidden="true">
      <filter id="grainF"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="9" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 -.18" /></filter>
      <rect width="100%" height="100%" filter="url(#grainF)" />
    </svg>
  );
}

// Typewriter text: retypes whenever `text` changes
export function Typer({ text, speed = 22, className }) {
  const [n, setN] = useState(prefersReduced ? (text || '').length : 0);
  useEffect(() => {
    if (prefersReduced) { setN((text || '').length); return undefined; }
    setN(0);
    let i = 0;
    const id = setInterval(() => { i += 1; setN(i); if (i >= (text || '').length) clearInterval(id); }, speed);
    return () => clearInterval(id);
  }, [text, speed]);
  const shown = (text || '').slice(0, n);
  return (
    <span className={className} aria-live="polite">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown}{n < (text || '').length ? <i className="caret">▌</i> : null}</span>
    </span>
  );
}

// Ink gauge: value 0..1, red-zone from `red`
export function InkGauge({ value, label, readout, red = 0.8, size = 150 }) {
  const v = Math.max(0, Math.min(1, value));
  const ang = (x) => ((-135 + x * 270 - 90) * Math.PI) / 180;
  const pt = (x, r) => [75 + r * Math.cos(ang(x)), 75 + r * Math.sin(ang(x))];
  const [rx1, ry1] = pt(red, 56); const [rx2, ry2] = pt(1, 56);
  return (
    <figure className="gauge" style={{ width: size }}>
      <svg viewBox="0 0 150 150" width={size} height={size} aria-hidden="true">
        <circle cx="75" cy="75" r="70" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" />
        <circle cx="75" cy="75" r="63" fill="none" stroke="var(--ink)" strokeWidth="1" />
        <path d={`M${rx1} ${ry1} A56 56 0 0 1 ${rx2} ${ry2}`} stroke="url(#hatch)" strokeWidth="12" fill="none" />
        {Array.from({ length: 28 }, (_, i) => {
          const x = i / 27; const [a, b] = pt(x, 60); const [c, d] = pt(x, i % 9 === 0 ? 46 : 52);
          return <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="var(--ink)" strokeWidth={i % 9 === 0 ? 2.5 : 1} />;
        })}
        <circle cx="75" cy="75" r="24" fill="url(#dotsFine)" opacity=".5" />
        <g style={{ transform: `rotate(${-135 + v * 270}deg)`, transformOrigin: '75px 75px', transition: prefersReduced ? 'none' : 'transform .3s' }}>
          <path d="M73 80 L75 20 L77 80 Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1" />
        </g>
        <circle cx="75" cy="75" r="6" fill="var(--ink)" />
      </svg>
      <figcaption><b>{readout}</b><span>{label}</span></figcaption>
    </figure>
  );
}

// The foreman: a dithered photo portrait, printed in the current ink
export function Foreman() {
  return (
    <div className="foreman" role="img" aria-label="The foreman">
      <Mark img="bust" className="bust" />
    </div>
  );
}

// Dialogue box in visual-novel style
export function Dialogue({ who = 'FOREMAN', role = 'Line 0054', text, night, children }) {
  return (
    <div className="dialogue">
      <Foreman night={night} />
      <div className="dialogue-body">
        <p className="who"><b>{who}</b></p>
        <p className="line"><Typer text={text} speed={20} /></p>
        {children}
      </div>
    </div>
  );
}
