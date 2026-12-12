import { URL } from 'node:url';
import { createIslaHistory } from '../engine/src/webgl/isla-history.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { performance } from 'node:perf_hooks';

function cargar(nombre, self) {
  const url = new URL('../engine/src/webgl/parallel-sort-' + nombre + '.mjs', import.meta.url);
  runInNewContext(readFileSync(url, 'utf8'), { self, performance });
  return data => self.onmessage({ data });
}

// Los mensajes se encolan para que la entrega de las respuestas respete las fases.
function ordenar(xyza, fija, cull, useAlpha) {
  const cola = [];
  let resultado;
  const enviar = cargar('coordinator', { postMessage: m => (resultado = m) });
  const ports = Array.from({ length: 4 }, () => {
    const a = { postMessage: m => cola.push(() => b.onmessage({ data: m })) };
    const b = { postMessage: m => cola.push(() => a.onmessage({ data: m })) };
    cargar('worker', {})({ type: 'port', port: b });
    return a;
  });
  enviar({ type: 'ports', ports });
  enviar({ type: 'init', total: xyza.length / 4, xyza });
  const view = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0];
  enviar({ type: 'job', job: 1, view, fija, cull, useAlpha });
  while (cola.length) cola.shift()();
  return [...resultado.order];
}

test('la ordenación rápida conserva los empates, el recorte y los trabajadores vacíos', () => {
  const cull = { tx: 1, ty: 1, mg: 0, ranges: [], r2: 0 };
  const datos = new Float32Array(2501 * 4);
  for (let i = 0; i < 2501; i++) datos.set([i % 7, i % 5, -(i % 27), i % 4 && i < 2048 ? 1 : 0], i * 4);
  for (const filtro of [null, cull])
    for (const alfa of [true, false])
      assert.deepEqual(ordenar(datos, 2, filtro, alfa), ordenar(datos, 1, filtro, alfa));
  const pocos = new Float32Array([0, 0, -2, 1, 0, 0, -2, 1, 0, 0, -4, 1]);
  for (const modo of [0, 1, 2]) assert.deepEqual(ordenar(pocos, modo, cull, true), [2, 0, 1]);
  assert.deepEqual(ordenar(new Float32Array(512 * 4), 2, cull, true), []);
});

test('la predicción amplia respeta los cortes y el máximo angular', () => {
  const { adelantoGiro, prediccionLimitada } = runInNewContext(
    readFileSync(new URL('../game/visual/orden.js', import.meta.url), 'utf8') +
      '\n;({adelantoGiro, prediccionLimitada})'
  );
  const estado = {};
  adelantoGiro(estado, 0, false, true, true);
  for (let i = 1; i <= 120; i++) adelantoGiro(estado, 0.006, i % 5 === 0, true, true);
  assert.ok(estado.factor > 6.9 && estado.factor <= 7);
  assert.equal(prediccionLimitada(0.02, 7, true), 5);
  assert.equal(prediccionLimitada(-0.02, 7, true), 5);
  assert.equal(prediccionLimitada(1, 7, true), 0);
  assert.equal(adelantoGiro(estado, -0.006, true, true, true), 1.5);
});

test('el filtro corta el historial al frenar, redimensionar o saltar de cámara', () => {
  const validos = [];
  const historia = createIslaHistory({
    program: () => ({}),
    textureUnit() {},
    target: () => ({
      textures: [1, 2],
      resize(width, height) {
        Object.assign(this, { width, height });
      }
    }),
    fullscreen: (shader, dest, w, h, valores) => validos.push(valores.u_valid)
  });
  const pintar = (x, width = 640, corte = false) =>
    historia.draw(
      { width, height: 400, textures: [1, 2, 3] },
      { eye: [x, 0, 0], tangent: 1, aspect: width / 400 },
      [],
      corte,
      true
    );
  pintar(0);
  pintar(0.1);
  pintar(10);
  pintar(10, 800);
  pintar(10, 800, true);
  pintar(10, 800);
  historia.clear();
  pintar(10, 800);
  assert.deepEqual(validos, [false, true, false, false, false, true, false]);
});
