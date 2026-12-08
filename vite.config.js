import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USER_DATA_PATH = path.resolve(__dirname, 'user-data.json');

function createUserDataMiddleware() {
  return (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/api/user-data') {
      next();
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      try {
        if (!fs.existsSync(USER_DATA_PATH)) {
          res.statusCode = 200;
          res.end('{}');
          return;
        }
        const raw = fs.readFileSync(USER_DATA_PATH, 'utf8');
        // Validate JSON before returning
        JSON.parse(raw);
        res.statusCode = 200;
        res.end(raw);
      } catch (err) {
        res.statusCode = 200;
        res.end('{}');
      }
      return;
    }

    if (req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const tmpPath = `${USER_DATA_PATH}.tmp`;
          fs.writeFileSync(tmpPath, JSON.stringify(parsed, null, 2), 'utf8');
          fs.renameSync(tmpPath, USER_DATA_PATH);
          res.statusCode = 200;
          res.end('{"ok":true}');
        } catch (err) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: err.message || 'Invalid JSON' }));
        }
      });
      return;
    }

    res.statusCode = 405;
    res.end('{"error":"Method not allowed"}');
  };
}

function localUserDataPlugin() {
  return {
    name: 'underpants-local-user-data',
    configureServer(server) {
      server.middlewares.use(createUserDataMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createUserDataMiddleware());
    },
  };
}

export default defineConfig({
  plugins: [react(), localUserDataPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
