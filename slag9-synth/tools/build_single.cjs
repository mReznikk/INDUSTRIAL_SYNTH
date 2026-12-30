// Builds one playable HTML file from src/ (React + Tone from CDN, JSX precompiled).
const fs = require('fs');
const favicon = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(fs.readFileSync(__dirname + '/../public/favicon.svg', 'utf8').trim())}"><link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,${fs.readFileSync(__dirname + '/../public/favicon-32.png').toString('base64')}">`;
const ts = require('typescript');
const FILES = ['engine/voice-data.js', 'engine/core.js', 'engine/industrial.js', 'engine/techno.js', 'ui/assets.js', 'ui/Collage.jsx', 'ui/Ink.jsx',
  'scenes/Gate.jsx', 'scenes/Hall.jsx', 'scenes/Switchboard.jsx', 'scenes/Control.jsx', 'scenes/EndCard.jsx', 'App.jsx'];
const strip = (s) => s.replace(/^import .*$/gm, '').replace(/^export default /gm, '').replace(/^export /gm, '');
const src = 'const { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } = React;\n'
  + FILES.map((f) => `// ---- ${f}\n` + strip(fs.readFileSync('src/' + f, 'utf8'))).join('\n');
const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 } });
const js = out.outputText.replace(/^"use strict";?/m, '');
const FONTS = 'https://fonts.googleapis.com/css2?family=Michroma&family=IBM+Plex+Mono:wght@400;500;600&display=swap';
const html = `<!DOCTYPE html>
<html lang="en" data-shift="day">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${favicon}<title>SL/\\G-9 · industrial synth</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="${FONTS}" rel="stylesheet">
<style>
${fs.readFileSync('src/styles.css', 'utf8')}
#boot{padding:40px;font:500 16px var(--mono)}
</style>
</head>
<body>
<div id="root"><p id="boot">SL/\\G-9 · warming up the line…</p></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
<script src="https://unpkg.com/tone@14.8.49/build/Tone.js"></script>
<script>
{
${js}
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
}
</script>
</body>
</html>
`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log('built dist/index.html', html.length, 'bytes');
