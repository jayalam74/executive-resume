import { copyFileSync, existsSync } from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

// Plain static preview tooling only. The site itself is HTML/CSS/JS.
const port = Number(process.env.PORT || 5173);
const basePath = process.env.BASE_PATH || '/';
const root = path.resolve(import.meta.dirname);
const outDir = path.resolve(root, 'dist/public');

export default defineConfig(({ command }) => ({
  // Dev server honours BASE_PATH for the workflow; static build uses relative paths.
  base: command === 'serve' ? basePath : './',
  root,
  plugins: [
    {
      name: 'copy-runtime-files',
      closeBundle() {
        for (const f of ['facts.json', 'ambassador.js']) {
          const src = path.resolve(root, f);
          if (existsSync(src)) copyFileSync(src, path.resolve(outDir, f));
        }
      },
    },
  ],
  build: { outDir, emptyOutDir: true },
  server: { port, strictPort: true, host: '0.0.0.0', allowedHosts: true },
  preview: { port, host: '0.0.0.0', allowedHosts: true },
}));
