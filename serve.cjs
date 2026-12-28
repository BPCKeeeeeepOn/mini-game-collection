'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const port = Number(process.env.PORT || 65435);
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
// Only the library, launch files and their covers are served.
const catalog = new Set(['index.html', '撸串儿啦/preview/review.html', '五味游乐场/site/index.html']);
for (const match of page.matchAll(/(?:src|href)="([^"]+\.(?:html|jpg))"/g)) catalog.add(match[1]);
const host = '127.0.0.1';
http.createServer((req, res) => {
  let key;
  try {
    key = decodeURIComponent(req.url.split('?')[0].slice(1)) || 'index.html';
  } catch (_) {
    res.writeHead(400).end();
    return;
  }
  if (key === 'favicon.ico') return res.writeHead(204).end();
  if (!catalog.has(key) || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
  const file = path.join(__dirname, key);
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': key.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8',
    'Content-Length': fs.statSync(file).size,
    'Cache-Control':'no-store'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}).listen(port, host, () => console.log('http://' + host + ':' + port + '/'));
