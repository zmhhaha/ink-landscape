import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const server = createServer(async (req, res) => {
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await readFile(new URL('./studio.html', import.meta.url)));
    } else if (path === '/layers.json') {
      const layers = await readFile(new URL('./layers.json.gz', import.meta.url));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }).end(layers);
    } else if (/^\/dist\/[a-z-]+\.js$/.test(path) ||
        /^\/(gallop|ground|legs|tail|neck|haunch|barrel|head|mane|accents|brush|paper)\.mjs$/.test(path)) {
      const file = (path.startsWith('/dist/') ? '../..' : '.') + path;
      res.setHeader('Content-Type', 'text/javascript');
      res.end(await readFile(new URL(file, import.meta.url)));
    } else {
      res.writeHead(404).end();
    }
  } catch {
    res.writeHead(404).end();
  }
});

server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('Frozen layers:', url);
  console.log('Rebuild from source:', url + '?source');
});
