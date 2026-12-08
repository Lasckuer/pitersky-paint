import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const port = Number(process.env.PORT || 4173);

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function readBody(req, maxBytes = 40 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  // Local admin API endpoints (bound strictly to 127.0.0.1)
  if (urlPath === '/api/ping' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, local: true });
  }

  if (urlPath === '/api/save' && req.method === 'POST') {
    try {
      const raw = await readBody(req);
      const { gallery, uploads = [], deletions = [] } = JSON.parse(raw);
      if (!gallery || !Array.isArray(gallery.videos)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid gallery payload' });
      }

      const assetsRoot = path.resolve(siteDir, 'assets');
      for (const up of uploads) {
        const target = path.resolve(siteDir, String(up.path || '').replace(/^\/+/, ''));
        if (!target.startsWith(assetsRoot + path.sep)) {
          return sendJson(res, 400, { ok: false, error: `Invalid upload path: ${up.path}` });
        }
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, Buffer.from(up.base64, 'base64'));
      }

      for (const del of deletions) {
        const target = path.resolve(siteDir, String(del || '').replace(/^\/+/, ''));
        if (target.startsWith(assetsRoot + path.sep) && fs.existsSync(target) && fs.statSync(target).isFile()) {
          fs.unlinkSync(target);
        }
      }

      const jsonText = JSON.stringify(gallery, null, 2) + '\n';
      fs.writeFileSync(path.join(siteDir, 'data', 'gallery.json'), jsonText, 'utf8');
      fs.writeFileSync(
        path.join(siteDir, 'data', 'gallery-data.js'),
        `window.GALLERY_DATA = ${jsonText.trimEnd()};\n`,
        'utf8'
      );

      return sendJson(res, 200, { ok: true, savedUploads: uploads.length });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.resolve(siteDir, rel);
  if (!full.startsWith(siteDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': mime[path.extname(full).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(full).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Питерский Paint: http://127.0.0.1:${port}`);
  console.log(`Админ-панель:    http://127.0.0.1:${port}/admin.html`);
});
