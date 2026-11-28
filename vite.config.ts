import { defineConfig } from 'vite';

// PolyPulse — Even Hub G2 app (576x288, monochrome).
// Dev server di http://localhost:5173, diarahkan ke simulator via:
//   evenhub-simulator http://localhost:5173
// Backend proxy (Gamma API + Telegram) jalan terpisah di :3001 (npm run server).
export default defineConfig({
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
});
