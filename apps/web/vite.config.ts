import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkgJson from '../../packages/json-pulse/package.json';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __JSON_PULSE_VERSION__: JSON.stringify(pkgJson.version),
  },
  server: {
    port: 4173,
    strictPort: false,
  },
});
