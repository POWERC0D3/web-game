// Servidor de desarrollo: sirve el juego en http://localhost:8000 y deja que el editor guarde los mundos en la carpeta
// del proyecto (PUT /__guardar/mundos/...). Solo escucha en este ordenador. Uso: npm run serve [-- puerto]
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = +process.argv[2] || 8000;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2'
};
// lo que se puede escribir: mundos/indice.json y mundos/<nombre>/<archivo> (nombres sencillos, sin subir de carpeta)
const GUARDABLE = /^mundos\/(indice\.json|[a-z0-9][a-z0-9_-]{0,31}\/(mundo\.json|r-?\d+_-?\d+\.icr))$/;
const MAX = 64 * 1024 * 1024;

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'PUT' && url.startsWith('/__guardar/')) {
    const ruta = url.slice('/__guardar/'.length);
    if (!GUARDABLE.test(ruta)) return fin(res, 403, 'No se puede guardar ahí.');
    const partes = [];
    let largo = 0;
    req.on('data', b => {
      largo += b.length;
      if (largo > MAX) req.destroy();
      else partes.push(b);
    });
    req.on('end', () => {
      const f = join(ROOT, ...ruta.split('/'));
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, Buffer.concat(partes));
      console.log('guardado', ruta, largo, 'B');
      fin(res, 200, 'ok');
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return fin(res, 405, 'No.');
  let f = normalize(join(ROOT, url));
  if (!f.startsWith(ROOT + sep) && f !== ROOT) return fin(res, 403, 'No.');
  try {
    if (statSync(f).isDirectory()) f = join(f, 'index.html');
    const datos = readFileSync(f);
    res.writeHead(200, {
      'Content-Type': TIPOS[extname(f)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? undefined : datos);
  } catch (e) {
    fin(res, 404, 'No está.');
  }
}).listen(PUERTO, '127.0.0.1', () => console.log(`Isla flotante en http://localhost:${PUERTO}/ (Ctrl+C para parar)`));

function fin(res, codigo, texto) {
  res.writeHead(codigo, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(texto);
}
