import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwind(), {
    // Every build gets its own offline cache, so installed phones always pick up the new version.
    name: 'stamp-service-worker',
    async closeBundle() {
      const fs = await import('node:fs/promises');
      const sw = await fs.readFile('dist/sw.js', 'utf8').catch(() => '');
      if (sw) await fs.writeFile('dist/sw.js', sw.replace('__BUILD__', Date.now().toString(36)));
    },
  }],
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
});
