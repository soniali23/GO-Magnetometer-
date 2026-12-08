import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Standalone embeddable widget build.
// Produces a single self-contained script (UI runtime bundled inside, styles
// inlined and injected into a Shadow DOM), so the host site needs no build step.
//
// Runtime: the component is written against the React API. For the embed only,
// React is aliased to Preact's compatibility layer (~4 kB gz instead of ~60 kB),
// which keeps the marketing page fast. Set EMBED_RUNTIME=react to bundle real
// React instead (identical behaviour, larger file).
const usePreact = process.env.EMBED_RUNTIME !== 'react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: usePreact
      ? [
          { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
          { find: /^react-dom$/, replacement: 'preact/compat' },
          { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
          { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/jsx-runtime' },
          { find: /^react$/, replacement: 'preact/compat' },
        ]
      : [],
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist-embed',
    emptyOutDir: true,
    sourcemap: true,
    minify: true,
    cssCodeSplit: false,
    lib: {
      entry: 'src/embed/index.tsx',
      name: 'GeneralOrbitMagnetometer',
      formats: ['iife', 'es'],
      fileName: (format) =>
        format === 'iife' ? 'general-orbit-magnetometer.js' : 'general-orbit-magnetometer.esm.js',
    },
  },
});
