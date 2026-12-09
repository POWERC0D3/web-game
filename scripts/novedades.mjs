// Las novedades de la pantalla de carga, sacadas de los commits (estilo notas de parche):
// cuenta el título de cada commit y sus líneas «- Etiqueta: texto» si empiezan por una etiqueta conocida; si no llegan
// a MAX, se completan con las líneas «- Etiqueta: texto» de CHANGELOG.md (de arriba abajo).
// Escribe carga/novedades.json (generado: no se sube). Lo llama build.mjs; también se puede usar solo:
//   node scripts/novedades.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'carga', 'novedades.json');
const ETIQUETAS = ['New', 'Fix', 'Buff', 'Nerf', 'Change', 'Perf', 'Visual', 'Audio', 'UI'];
const LINEA = new RegExp(`^(?:- )?(${ETIQUETAS.join('|')}):\\s*(.+?)\\s*$`);
const MAX = 14;
const LARGO = 80; // letras como mucho por frase (más largas se cortan por una palabra, con «…»)
// una línea con varias etiquetas pegadas («New: … Change: …») son varias novedades
const TROZOS = new RegExp(`\\s+(?=(?:${ETIQUETAS.join('|')}):\\s)`);
const corta = t => {
  if (t.length <= LARGO) return t;
  const c = t.slice(0, LARGO - 1),
    sp = c.lastIndexOf(' ');
  return c.slice(0, sp > LARGO * 0.6 ? sp : c.length).replace(/[\s,.;:(]+$/, '') + '…';
};

export function novedades({ quiet = false } = {}) {
  let log;
  try {
    // %x1e separa commits, %x1f separa el título del cuerpo
    log = execFileSync('git', ['log', '-300', '--format=%s%x1f%b%x1e'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch {
    if (!quiet) console.log('novedades: sin git, se deja carga/novedades.json como estaba');
    return null;
  }
  const lineas = [],
    vistas = new Set();
  for (const commit of log.split('\x1e')) {
    const [titulo = '', cuerpo = ''] = commit.trim().split('\x1f');
    for (const l of [titulo, ...cuerpo.split('\n')].flatMap(l => l.split(TROZOS))) {
      const m = l.trim().match(LINEA);
      if (!m || vistas.has(m[2])) continue;
      vistas.add(m[2]);
      lineas.push({ e: m[1], t: corta(m[2]) });
    }
    if (lineas.length >= MAX) break;
  }
  try {
    for (const l of readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').split(/\r?\n/)) {
      if (lineas.length >= MAX) break;
      const m = l.startsWith('- ') && l.trim().match(LINEA);
      if (!m || vistas.has(m[2])) continue;
      vistas.add(m[2]);
      lineas.push({ e: m[1], t: corta(m[2]) });
    }
  } catch {
    /* sin CHANGELOG: solo los commits */
  }
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  writeFileSync(OUT, JSON.stringify({ version, lineas: lineas.slice(0, MAX) }, null, 1) + '\n');
  if (!quiet) console.log(`carga/novedades.json generado (${Math.min(MAX, lineas.length)} novedades)`);
  return lineas;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) novedades();
