import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: the GitHub Pages path of this repository (https://mreznikk.github.io/INDUSTRIAL_SYNTH/)
export default defineConfig({
  plugins: [react()],
  base: '/INDUSTRIAL_SYNTH/',
});
