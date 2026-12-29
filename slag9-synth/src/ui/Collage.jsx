import { FONT_ENFONIX, IMG, IMG_ASPECT, TEX, HF_CROPS, HF_SHEET } from './assets.js';

// Decoration made from the supplied kit: HUD vector parts (HAILFOUNDERS sheet), dithered
// portraits, the globe, halftone and dot glyphs, and the scanned textures. Everything is
// recoloured through masks/currentColor, so day and night use the same pieces.

const ASPECT = { globe: 520 / 424, halftone: 900 / 129, bust: 420 / 407, faces: 700 / 442, dotwave: 420 / 168, dot7: 1, pxarrow: 120 / 76, ...IMG_ASPECT };

// fonts and textures go in once, as CSS variables
if (typeof document !== 'undefined' && !document.getElementById('mf-assets')) {
  const st = document.createElement('style');
  st.id = 'mf-assets';
  // the demo font draws a watermark for digits, so digits fall through to the next font
  st.textContent = `@font-face{font-family:'Enfonix';src:url(${FONT_ENFONIX}) format('woff');font-display:block;unicode-range:U+0020-002F,U+003A-10FFFF}
:root{--tex-splat:url(${TEX.splat});--tex-splat-inv:url(${TEX.splat_inv});--tex-paper:url(${TEX.paper});--tex-paper-dark:url(${TEX.paper_dark});--tex-edge:url(${TEX.edge});--tex-marble:url(${TEX.marble});--tex-rust:url(${TEX.rust})}`;
  document.head.appendChild(st);
}

export const RUST_TEX = TEX.rust;

// the whole vector sheet as one symbol; parts are windows into it
export function HfSheet() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="hf" viewBox="0 0 2377 6355" dangerouslySetInnerHTML={{ __html: HF_SHEET.replaceAll('<path ', '<path vector-effect="non-scaling-stroke" ') }} />
    </svg>
  );
}

export function Hf({ part, className = '', style }) {
  return (
    <svg className={'hf ' + className} viewBox={HF_CROPS[part]} style={style} aria-hidden="true">
      <use href="#hf" width="2377" height="6355" />
    </svg>
  );
}

// a supplied bitmap shape, tinted with the current ink colour
export function Mark({ img, className = '', style }) {
  return (
    <i className={'mark ' + className} aria-hidden="true"
      style={{ aspectRatio: String(ASPECT[img]), WebkitMaskImage: `url(${IMG[img]})`, maskImage: `url(${IMG[img]})`, ...style }} />
  );
}

// placement helpers for the background layers (positions in % of the screen)
const at = (x, y, w, rot = 0, extra = {}) => ({ left: x + '%', top: y + '%', width: w, transform: rot ? `rotate(${rot}deg)` : undefined, ...extra });

function GateLayer({ night }) {
  return (
    <>
      <Mark img="faces" className="ink photo" style={at(3, 33, 'min(28vw,430px)', -1.5)} />
      <Hf part="traceL" className="ov" style={at(30, 26, 'min(28vw,420px)')} />
      <Mark img="globe" className="ink" style={at(36, 52, 'min(13vw,210px)')} />
      <Hf part="ring" className="ov" style={at(18, 40, 'min(16vw,250px)')} />
      <Mark img={night ? 'orbit' : 'rings'} className="ov spin-slow" style={at(55, 60, 'min(17vw,260px)')} />
      <Mark img="lensline" className="ov" style={at(4, 24, 'min(20vw,300px)')} />
      <Mark img="cross" className="ink" style={at(72, 73, 'min(4vw,60px)')} />
      <Mark img={night ? 'wave3' : 'wave1'} className="ov" style={at(78, 66, 'min(14vw,210px)')} />
      <Hf part="chip" className="ink" style={at(4, 74, 'min(12vw,180px)')} />
      <Mark img="halftone" className="ov" style={at(26, 80, 'min(30vw,460px)')} />
      <Mark img="dot7" className="ink" style={at(48, 70, 'min(4vw,62px)')} />
      <Hf part="hudR" className="ov" style={at(93, 8, 'min(6vw,90px)')} />
      <Hf part="header" className="ov" style={at(58, 88, 'min(22vw,320px)')} />
      <span className="tag" style={at(36, 76, 'auto')}>K.®054 / PLANT</span>
    </>
  );
}

function HallLayer({ night }) {
  return (
    <>
      <Hf part="traceR" className="ov" style={at(70, 2, 'min(22vw,320px)')} />
      <Mark img="wave1" className="ov" style={at(22, 5, 'min(12vw,170px)')} />
      <Mark img={night ? 'atom' : 'pxring'} className="ov" style={at(91, 74, 'min(6vw,90px)')} />
      <Hf part="strip" className="ov" style={at(0.5, 30, 'min(2.6vw,40px)')} />
      <Mark img="halftone" className="ov" style={at(4, 90, 'min(18vw,260px)')} />
      <Hf part="chip" className="ov" style={at(78, 92, 'min(9vw,130px)')} />
    </>
  );
}

function SwitchLayer({ night }) {
  return (
    <>
      <Hf part="traceM" className="ov" style={at(66, 1, 'min(26vw,380px)')} />
      <Mark img="wave3" className="ov" style={at(24, 3, 'min(14vw,200px)')} />
      <Hf part="header" className="ov" style={at(4, 92, 'min(16vw,230px)')} />
      <Mark img={night ? 'orbit' : 'rings'} className="ov spin-slow" style={at(87, 78, 'min(9vw,130px)')} />
      <Mark img="cross" className="ov" style={at(2, 6, 'min(3vw,44px)')} />
    </>
  );
}

function ControlLayer({ night }) {
  return (
    <>
      <Hf part="slider" className="ov" style={at(60, 3, 'min(20vw,280px)')} />
      <Mark img="pxring" className="ov" style={at(30, 2.5, 'min(3vw,44px)')} />
      <Mark img={night ? 'robot' : 'sun'} className="ov" style={at(36, 2, 'min(3.4vw,50px)')} />
      <Hf part="module" className="ov" style={at(92, 90, 'min(5vw,80px)')} />
    </>
  );
}

function EndLayer({ night }) {
  return (
    <>
      <Hf part="ring" className="ov" style={at(76, 46, 'min(16vw,240px)')} />
      <Mark img={night ? 'vortex' : 'sun'} className="ov spin-slow" style={at(60, 12, 'min(18vw,280px)')} />
      <Mark img={night ? 'orbit' : 'atom'} className="ov" style={at(82, 64, 'min(12vw,180px)')} />
      <Mark img="globe" className="ink" style={at(86, 6, 'min(9vw,140px)')} />
      <Hf part="traceR" className="ov" style={at(56, 70, 'min(26vw,380px)')} />
      <Mark img="halftone" className="ov" style={at(4, 4, 'min(24vw,360px)')} />
      <Mark img="wave3" className="ov" style={at(40, 62, 'min(14vw,210px)')} />
    </>
  );
}

const LAYERS = { gate: GateLayer, hall: HallLayer, switch: SwitchLayer, control: ControlLayer, end: EndLayer };

export function Dossier({ kind, night }) {
  const L = LAYERS[kind];
  return <div className={'dossier d-' + kind} aria-hidden="true"><L night={night} /></div>;
}
