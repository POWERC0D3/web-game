// Junta los archivos de game/ en game-app.mjs (lo que carga index.html) y genera game-app.mjs.map,
// para que los errores del navegador señalen el archivo y la línea reales de game/.
// Cada línea «//@include ruta» se sustituye por el contenido de ese archivo (ruta relativa al que la incluye).
// Uso: node scripts/build.mjs          → genera una vez
//      node scripts/build.mjs --watch  → vuelve a generar al guardar cualquier archivo de game/
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, watch } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { novedades } from './novedades.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = join(ROOT, 'game', 'main.js');
const OUT = join(ROOT, 'game-app.mjs');
const HEADER = '// GENERADO por scripts/build.mjs a partir de game/ — no edites este archivo, edita game/.';

// devuelve las líneas resultantes, cada una con su origen [archivo, línea]
function expand(file, seen = []) {
  if (seen.includes(file)) throw new Error('Inclusión circular: ' + [...seen, file].join(' → '));
  const out = [];
  const lines = readFileSync(file, 'utf8').replace(/\n$/, '').split('\n');
  lines.forEach((line, i) => {
    const m = line.match(/^\s*\/\/@include\s+(\S+)\s*$/);
    if (m) out.push(...expand(join(dirname(file), m[1]), [...seen, file]));
    else out.push({ text: line, file, line: i });
  });
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const vlq = n => {
  let v = n < 0 ? (-n << 1) | 1 : n << 1,
    s = '';
  do {
    let d = v & 31;
    v >>>= 5;
    if (v) d |= 32;
    s += B64[d];
  } while (v);
  return s;
};

export function build({ quiet = false } = {}) {
  const lines = expand(ENTRY).filter(l => !(l.file === ENTRY && l.text.startsWith('// ')));
  const sources = [...new Set(lines.map(l => l.file))];
  let prevSrc = 0,
    prevLine = 0;
  const mappings = [''].concat(
    lines.map(l => {
      const s = sources.indexOf(l.file),
        seg = vlq(0) + vlq(s - prevSrc) + vlq(l.line - prevLine) + vlq(0);
      prevSrc = s;
      prevLine = l.line;
      return seg;
    })
  );
  const map = {
    version: 3,
    file: 'game-app.mjs',
    sources: sources.map(f => relative(ROOT, f)),
    sourceRoot: './',
    mappings: mappings.join(';')
  };
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  let commit = '';
  try {
    commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch (e) {
    commit = '?';
  }
  // la primera línea lleva también la versión del juego (VERSION_JUEGO) y el commit (COMMIT_JUEGO, para /debug), así el mapa de fuentes no se mueve
  writeFileSync(
    OUT,
    [
      `const VERSION_JUEGO = '${version}', COMMIT_JUEGO = '${commit}'; ${HEADER}`,
      ...lines.map(l => l.text),
      '//# sourceMappingURL=game-app.mjs.map',
      ''
    ].join('\n')
  );
  writeFileSync(OUT + '.map', JSON.stringify(map));
  // el cliente de Colyseus para el navegador (lo carga game/red/red.js al conectar): de node_modules a vendor/
  const sdk = join(ROOT, 'node_modules', '@colyseus', 'sdk', 'dist', 'colyseus.js');
  if (existsSync(sdk)) {
    mkdirSync(join(ROOT, 'vendor'), { recursive: true });
    copyFileSync(sdk, join(ROOT, 'vendor', 'colyseus.js'));
  }
  novedades({ quiet });
  if (!quiet) console.log(`game-app.mjs generado (${lines.length} líneas de ${sources.length} archivos)`);
  return lines;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build();
  if (process.argv.includes('--watch')) {
    let t = 0;
    watch(join(ROOT, 'game'), { recursive: true }, () => {
      clearTimeout(t);
      t = setTimeout(() => {
        try {
          build();
        } catch (e) {
          console.error(e.message);
        }
      }, 80);
    });
    console.log('Vigilando game/ …');
  }
}
