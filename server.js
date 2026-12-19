// Kleiner lokaler Testserver (nur für Ihren PC, ohne Zusatzpakete).
// Start: im Ordner "Tagesplan App" ->  node server.js   ->  http://localhost:8000
// Beenden: im Fenster Strg + C drücken.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8000;
const WURZEL = __dirname;
const TYPEN = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

http.createServer((req, res) => {
  let pfad = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pfad.endsWith('/')) pfad += 'index.html';
  const datei = path.normalize(path.join(WURZEL, pfad));
  if (!datei.startsWith(WURZEL) || path.basename(datei) === 'server.js') {
    res.writeHead(403); res.end('Verboten'); return;
  }
  fs.readFile(datei, (err, inhalt) => {
    if (err) { res.writeHead(404); res.end('Nicht gefunden'); return; }
    res.writeHead(200, {
      'Content-Type': TYPEN[path.extname(datei).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(inhalt);
  });
}).listen(PORT, 'localhost', () => {
  console.log(`Tagesplan-Fotos läuft:  http://localhost:${PORT}`);
  console.log('Beenden mit Strg + C');
});
