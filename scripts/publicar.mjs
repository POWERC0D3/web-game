// Prepara la carpeta publicar/ con lo que se sube al artifact de claude.ai.
// En el artifact el motor vive en la raíz (src/, dist/, webgl.mjs…), no en engine/, así que aquí se
// reescriben esas rutas. Uso: node scripts/publicar.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'publicar');

build({ quiet: true });
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
const sinMotor = s => s.replaceAll('./engine/', './');
writeFileSync(join(OUT, 'index.html'), sinMotor(readFileSync(join(ROOT, 'index.html'), 'utf8')));
writeFileSync(
  join(OUT, 'game-app.mjs'),
  sinMotor(readFileSync(join(ROOT, 'game-app.mjs'), 'utf8')).replace(/\n\/\/# sourceMappingURL=.*\n?$/, '\n')
);
cpSync(join(ROOT, 'styles'), join(OUT, 'styles'), { recursive: true });
cpSync(join(ROOT, 'compartido'), join(OUT, 'compartido'), { recursive: true }); // (lo importa game-app.mjs)
if (existsSync(join(ROOT, 'vendor'))) cpSync(join(ROOT, 'vendor'), join(OUT, 'vendor'), { recursive: true }); // (el cliente de Colyseus)
cpSync(join(ROOT, 'carga'), join(OUT, 'carga'), { recursive: true });
// los mundos guardados con el editor (si hay)
if (existsSync(join(ROOT, 'mundos'))) cpSync(join(ROOT, 'mundos'), join(OUT, 'mundos'), { recursive: true });
cpSync(join(ROOT, 'engine'), OUT, { recursive: true, filter: f => !/(LICENSE|\.patch)$/.test(f) });
console.log('Listo en publicar/: se sube su contenido tal cual al artifact.');
