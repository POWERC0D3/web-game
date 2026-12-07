// Junta los archivos de game/ en game-app.mjs (lo que carga index.html).
// Cada línea «//@include ruta» se sustituye por el contenido de ese archivo (ruta relativa al que la incluye).
// Uso: node scripts/build.mjs          → genera una vez
//      node scripts/build.mjs --watch  → vuelve a generar al guardar cualquier archivo de game/
import { readFileSync, writeFileSync, watch } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = join(ROOT, 'game', 'main.js');
const OUT = join(ROOT, 'game-app.mjs');
const HEADER = '// GENERADO por scripts/build.mjs a partir de game/ — no edites este archivo, edita game/.\n';

function expand(file, seen = []) {
  if (seen.includes(file)) throw new Error('Inclusión circular: ' + [...seen, file].join(' → '));
  const out = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*\/\/@include\s+(\S+)\s*$/);
    if (m) out.push(expand(join(dirname(file), m[1]), [...seen, file]).replace(/\n$/, ''));
    else out.push(line);
  }
  return out.join('\n');
}

export function build({ quiet = false } = {}) {
  const body = expand(ENTRY)
    .split('\n')
    .filter((l, i) => !(i < 3 && l.startsWith('// ')))
    .join('\n');
  writeFileSync(OUT, HEADER + body);
  if (!quiet) console.log(`game-app.mjs generado (${body.split('\n').length} líneas)`);
  return body;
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
