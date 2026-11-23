import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function localRepoRawPlugin(): Plugin {
  return {
    name: 'local-repo-raw',
    configureServer(server) {
      server.middlewares.use('/repo-raw', (req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0];
        const decoded = decodeURIComponent(cleanUrl).replace(/^\/+/, '');
        if (!decoded.startsWith('rules/') && !decoded.startsWith('source/')) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        const resolved = path.resolve(repoRoot, decoded);
        if (!resolved.startsWith(repoRoot + path.sep) || !fs.existsSync(resolved)) {
          res.statusCode = 404;
          res.end('Not Found');
          return;
        }
        if (resolved.endsWith('.json')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        } else if (resolved.endsWith('.srs')) {
          res.setHeader('Content-Type', 'application/octet-stream');
        } else {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        }
        fs.createReadStream(resolved).pipe(res);
      });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  plugins: [react(), tailwindcss(), localRepoRawPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
