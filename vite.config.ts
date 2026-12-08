import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Demo / preview application (what Vercel deploys).
// `index.html`          – component shown in a page styled like generalorbit.com
// `embed-test.html`     – plain-HTML page that loads only the embeddable bundle
export default defineConfig({
  plugins: [react()],
  // Relative asset URLs so the preview works from any path (Vercel, static hosts).
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: 'index.html',
        embedTest: 'embed-test.html',
      },
    },
  },
});
