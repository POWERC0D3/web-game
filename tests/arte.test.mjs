import { URL } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// El juego concatena los archivos. Este contexto tampoco ofrece DOM ni globales de Ink.
const codigo = ['terreno-puro', 'luz-campo']
  .map(n => readFileSync(new URL('../game/mundo/' + n + '.js', import.meta.url), 'utf8'))
  .join('\n');
const { tpCelda, tpSombras, tpTono, tpCopa } = runInNewContext(codigo + '\n;({tpCelda,tpSombras,tpTono,tpCopa})');

const { adelantoGiro } = runInNewContext(
  readFileSync(new URL('../game/visual/orden.js', import.meta.url), 'utf8') + '\n;({adelantoGiro})'
);
test('el adelanto se ajusta al ritmo del orden y se reinicia al frenar o invertir', () => {
  const estado = {};
  const paso = (g, recibido = true, activo = true) => adelantoGiro(estado, g, recibido, activo);
  assert.equal(paso(0), 1.5);
  for (let i = 1; i <= 60; i++) paso(0.01, i % 3 === 0);
  assert.ok(estado.factor > 2.95 && estado.factor <= 3);
  assert.equal(paso(-0.02), 1.5);
  for (let i = 0; i < 60; i++) paso(-0.02);
  assert.ok(estado.factor >= 1 && estado.factor < 1.01);
  assert.equal(paso(0), 1.5);
  assert.equal(paso(0.4), 1.5);
  assert.equal(paso(0.02, true, false), 1.5);
});

test('la máscara coincide en los dos lados de una costura de terreno', () => {
  const sellos = [
    [15.9, 8, 1.3, 0.65, 0.85, 0.7],
    [16.4, 8.5, 2, 2, 0.4, 1]
  ];
  const a = tpSombras(0, 0, 16, sellos),
    b = tpSombras(16, 0, 16, sellos);
  for (let i = 0; i < 129; i++) assert.equal(a(16, i / 8), b(16, i / 8));
  assert.ok(a(16, 8) > 0.7);
  assert.equal(a(12, 8), 0);
  assert.equal(tpSombras(0, 0, 16, [])(0, 0), 0);
});

test('la marca de flor sobrevive al búfer Float32 sin alterar la sombra ni el tono', () => {
  for (const flor of [false, true])
    for (const sombra of [0, 0.5, 1])
      for (const tono of [0, 1, 1.75, 2]) {
        const dato = -Math.fround(tpTono(sombra, tono, flor)) - 1;
        assert.equal(dato >= 65536, flor);
        assert.equal(dato % 256, Math.round(sombra * 255));
        assert.equal((dato >> 8) & 255, Math.min(255, tono * 128));
      }
});

test('el sol de la copa se queda en el mundo al rotar y escalar el prototipo', () => {
  const d = new Float32Array(32),
    hojas = [1, 2, 3, 4, 5, 6, 7, 8];
  d[0] = 1;
  d[7] = 3;
  d[23] = 42;
  const tono = (co, si) => {
    const D = d.slice();
    tpCopa({ A: [co, 0, si, 0, 1, 0, -si, 0, co], d, n: 2, hojas, copa: [[0, 0, 0, 1, 1, 1]] }, D, 0, [1, 0, 0]);
    assert.equal(D[23], 42);
    return D[7];
  };
  assert.ok(tono(1, 0) > tono(-1, 0));
  assert.equal(tono(1, 0), tono(2, 0));
  assert.equal(d[7], 3);
});

test('el sombreado de celda es determinista y conserva posiciones, color base y agua', () => {
  const entrada = {
    N: 2,
    paso: 1,
    alt: new Float32Array(49),
    mat: new Uint8Array(49),
    lat: 0.25,
    hierba: 0.25,
    x0: 0,
    z0: 0,
    ix0: 0,
    iz0: 0,
    hx0: 0,
    hz0: 0,
    agua: new Float32Array([0.3, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN]),
    aguaCol: [5, 6, 7],
    mats: [{ suelo: [0], hierba: 1, hierbaRampa: [0, 1], flores: 1, florRampa: [1] }],
    pal: [0x183000, 0x378030],
    sol: [0, 1, 0],
    piezas: []
  };
  const a = tpCelda(entrada);
  entrada.sombras = [[1, 1, 2, 2, 1, 0]];
  const b = tpCelda(entrada);
  assert.ok(b.agua > 0 && b.hierba > 0 && b.suelo > 0);
  assert.deepEqual(tpCelda(entrada).datos, b.datos);
  assert.equal(a.n, b.n);
  for (let i = 0; i < a.datos.length; i++) {
    if (i % 16 !== 13 || a.datos[i - 1] === -72) assert.equal(a.datos[i], b.datos[i]);
    assert.ok(Number.isFinite(b.datos[i]));
  }
});

test('dos hojas a lados opuestos de la unión no saltan entre luz y sombra', () => {
  const d = new Float32Array(32);
  const hojas = Array.from({ length: 8 }, (_, i) => (10 + 30 * i) * 0x010101);
  d[0] = -0.001;
  d[16] = 0.001;
  d[7] = d[23] = hojas[2];
  const copa = [
    [-0.75, 0, 0, 1, 1, 1],
    [0.75, 0, 0, 1, 1, 1]
  ];
  const p = { A: [1, 0, 0, 0, 1, 0, 0, 0, 1], n: 2, d, hojas, copa };
  const out = d.slice();
  tpCopa(p, out, 0, [1, 0, 0]);
  assert.notEqual(out[7], d[7]);
  for (const shift of [0, 8, 16]) {
    assert.ok(Math.abs(((out[7] >> shift) & 255) - ((out[23] >> shift) & 255)) <= 5);
  }
  const reversed = d.slice();
  tpCopa({ ...p, copa: [...copa].reverse() }, reversed, 0, [1, 0, 0]);
  assert.deepEqual(reversed, out);
});
