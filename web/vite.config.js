import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/* The one icon set. The line icons live in ICONS at the top of
   dbbackend/public/app.js; this hands that very object to the React side as
   `virtual:dalia-icons`, read from the file at build time, so the two apps
   draw every icon from the same paths and can never drift apart. */
const APP_JS = fileURLToPath(new URL('../dbbackend/public/app.js', import.meta.url));
function daliaIcons() {
  const ID = 'virtual:dalia-icons';
  return {
    name: 'dalia-icons',
    resolveId: (id) => (id === ID ? '\0' + ID : null),
    load(id) {
      if (id !== '\0' + ID) return null;
      this.addWatchFile(APP_JS);
      const src = readFileSync(APP_JS, 'utf8');
      const m = /\nconst ICONS = (\{[\s\S]*?\n\});/.exec(src);
      if (!m) throw new Error('ICONS not found in dbbackend/public/app.js');
      // an object literal of plain strings: evaluated here, at build time only
      const icons = Function('"use strict";return (' + m[1] + ');')();
      return 'export default ' + JSON.stringify(icons) + ';';
    },
  };
}

/* The build lands inside the server's own public folder, so the studio keeps
   serving plain files exactly as it does today — no build step on deploy, and
   nothing about how the app is put live has to change.
   `/next/` is the new app's own corner: the old one goes on serving `/`
   untouched until every screen here has proved itself. */
export default defineConfig({
  plugins: [react(), daliaIcons()],
  base: '/next/',
  build: {
    outDir: '../dbbackend/public/next',
    emptyOutDir: true,
    // Plain names rather than hashed ones: the files are committed, and a new
    // hash on every build would leave the repository littered with dead bundles.
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
  server: { proxy: { '/api': 'http://localhost:4510', '/uploads': 'http://localhost:4510' } },
});
