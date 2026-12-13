import { createFlicker } from '../engine/src/webgl/isla-flicker.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { URL } from 'node:url';

const src = readFileSync(new URL('../game/visual/estilo.js', import.meta.url), 'utf8');
const fase = runInNewContext(
  src.slice(src.indexOf('function faseDePixel('), src.indexOf('function t3Ajustar(')) + '\nfaseDePixel'
);
test('la rejilla sigue la traslación sin girar alrededor del origen mundial', () => {
  const c = { tx: -2805, ty: 13, tz: -2603, yaw: 0, pitch: 0 };
  const inicial = fase(null, c, 0.125, 'huerto');
  c.tx += 0.25;
  const paso = fase(inicial, c, 0.125, 'huerto');
  assert.equal(paso.a, 2);
  c.yaw = 1.4;
  c.pitch = 0.4;
  const giro = fase(paso, c, 0.125, 'huerto');
  assert.equal(giro.a, 2);
  assert.equal(giro.b, 0);
  assert.equal(fase(giro, c, 0.125, 'isla').a, 0);
  assert.equal(fase(giro, c, 0.25, 'huerto').a, 0);
  c.tz += 20;
  assert.equal(fase(giro, c, 0.125, 'huerto').a, 0);
});

test('antidestellos usa solo muestras recientes de la misma vista y resolución', () => {
  const muestras = [];
  const filtro = createFlicker({
    target: () => ({
      textures: [{}],
      resize(width, height) {
        Object.assign(this, { width, height });
      }
    }),
    program: () => ({}),
    textureUnit() {},
    fullscreen: (programa, salida, w, h, datos) => muestras.push(datos.samples)
  });
  const pintar = (w = 640, corte = false) => {
    filtro.begin(w, 400, corte);
    filtro.finish(null, {}, w, 400);
  };
  for (let i = 0; i < 6; i++) pintar();
  pintar(800);
  pintar(800);
  pintar(800);
  pintar(800, true);
  pintar(800);
  filtro.clear();
  pintar(800);
  assert.deepEqual(muestras, [1, 1, 3, 3, 5, 5, 1, 1, 3, 1, 1, 1]);
});
