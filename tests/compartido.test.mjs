// Pruebas de compartido/ (azar, reloj, cuantización y protocolo). Uso: npm test  (node --test, sin navegador)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { azar, azarHash, azarPesos, azarElegir } from '../compartido/azar.js';
import { crearReloj, diaEn, climaEn, EPOCA, DIA_MS, CLIMA_MS, CLIMA_PESOS } from '../compartido/reloj.js';
import {
  cuantPos,
  descuantPos,
  cuantGiro,
  descuantGiro,
  cuantFase,
  cuantEstado,
  descuantEstado
} from '../compartido/cuantizar.js';
import {
  codificarEstado,
  decodificarEstado,
  codificarFoto,
  decodificarFoto,
  hora32,
  nombreValido,
  MSG
} from '../compartido/protocolo.js';

test('azar: mismas claves, misma serie; claves distintas, serie distinta', () => {
  const a = azar(7, 'puerta', 'p1'),
    b = azar(7, 'puerta', 'p1'),
    c = azar(7, 'puerta', 'p2');
  const A = Array.from({ length: 50 }, a),
    B = Array.from({ length: 50 }, b),
    C = Array.from({ length: 50 }, c);
  assert.deepEqual(A, B);
  assert.notDeepEqual(A, C);
  for (const x of A) assert.ok(x >= 0 && x < 1);
});
test('azar: el separador cuenta y los números no son textos', () => {
  assert.notEqual(azarHash('ab', 'c'), azarHash('a', 'bc'));
  assert.notEqual(azarHash(1), azarHash('1'));
  assert.equal(azarHash(1, 'x'), azarHash(1, 'x'));
  // valor fijo: si cambia, cambian todas las puertas y climas ya vistos
  assert.equal(azarHash(1, 'clima', 0), 3773058069);
});
test('azar: reparto parejo y pesos', () => {
  const r = azar(1, 'reparto'),
    cubos = new Array(10).fill(0);
  for (let i = 0; i < 20000; i++) cubos[Math.floor(r() * 10)]++;
  for (const n of cubos) assert.ok(n > 1700 && n < 2300, `cubo ${n}`);
  const q = azar(2, 'pesos'),
    cuenta = { a: 0, b: 0 };
  for (let i = 0; i < 10000; i++) cuenta[azarPesos(q, { a: 3, b: 1 })]++;
  assert.ok(cuenta.a / cuenta.b > 2.6 && cuenta.a / cuenta.b < 3.4);
  assert.ok(['x', 'y'].includes(azarElegir(q, ['x', 'y'])));
});

test('reloj: sin servidor vale la hora local; con muestras, el desfase', () => {
  let local = 1000;
  const r = crearReloj(() => local);
  assert.equal(r.ahora(), 1000);
  // el servidor va 5000 ms por delante; ida y vuelta de 100 ms
  r.muestra(1000, 6050, 1100);
  assert.equal(r.desfase, 5000);
  // una muestra peor (ida y vuelta larga) no estropea la buena
  r.muestra(2000, 7600, 2400);
  assert.equal(r.desfase, 5000);
  local = 3000;
  assert.equal(r.ahora(), 8000);
});
test('reloj: hora del día y clima, funciones del tiempo', () => {
  assert.equal(diaEn(EPOCA), 0);
  assert.equal(diaEn(EPOCA + DIA_MS / 4), 0.25);
  assert.ok(Math.abs(diaEn(EPOCA - DIA_MS / 4) - 0.75) < 1e-9);
  const t = EPOCA + 123456789;
  assert.deepEqual(climaEn(5, t), climaEn(5, t));
  const vistos = new Set();
  let mojados = 0;
  for (let k = 0; k < 2000; k++) {
    const c = climaEn(5, EPOCA + k * CLIMA_MS + 1);
    vistos.add(c.estado);
    assert.ok(c.estado in CLIMA_PESOS);
    assert.ok(c.desde <= EPOCA + k * CLIMA_MS + 1 && c.hasta > EPOCA + k * CLIMA_MS + 1);
    const antes = climaEn(5, EPOCA + (k - 1) * CLIMA_MS + 1).estado,
      mojado = s => s === 'lluvia' || s === 'tormenta';
    if (mojado(c.estado)) {
      mojados++;
      assert.ok(!mojado(antes), 'dos tramos mojados seguidos');
    }
  }
  assert.equal(vistos.size, 6);
  assert.ok(mojados > 50 && mojados < 400, `mojados ${mojados}`);
});

test('cuantizar: posición al centímetro, giro y estado', () => {
  for (const m of [0, 1.234, -987.654, 4999.99]) assert.ok(Math.abs(descuantPos(cuantPos(m)) - m) <= 0.005);
  for (const a of [0, 1, -1, 3, -3, 6.2]) {
    const d = descuantGiro(cuantGiro(a)),
      dif = Math.atan2(Math.sin(d - a), Math.cos(d - a));
    assert.ok(Math.abs(dif) <= Math.PI / 256 + 1e-9, `giro ${a} → ${d}`);
  }
  assert.ok(cuantFase(1e6) >= 0 && cuantFase(1e6) < 256);
  assert.deepEqual(descuantEstado(cuantEstado('planea', { suelo: false, agua: true })), {
    anim: 'planea',
    suelo: false,
    agua: true,
    golpe: false,
    tp: false
  });
});

test('protocolo: estado y foto van y vuelven', () => {
  const p = { x: 12.34, y: -5.5, z: 6012.01, giro: 200, estado: 17, fase: 99 };
  const b = codificarEstado(70000, p, EPOCA + 5e9 + 7);
  assert.equal(b.byteLength, 22);
  assert.equal(b[0], MSG.ESTADO);
  const e = decodificarEstado(b);
  assert.deepEqual(e, { sec: 70000 & 0xffff, t32: e.t32, ...p });
  assert.equal(hora32(e.t32, EPOCA + 5e9), EPOCA + 5e9 + 7);
  assert.equal(decodificarEstado(b.subarray(0, 10)), null);
  const lista = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, ...p, x: p.x + i, tc: EPOCA + 5e9 - 30 - i }));
  const f = codificarFoto(EPOCA + 5e9, lista);
  assert.equal(f.byteLength, 6 + 15 * 19);
  const d = decodificarFoto(f);
  assert.equal(d.lista.length, 15);
  const { tc, ...sinHora } = lista[3];
  assert.deepEqual(d.lista[3], { ...sinHora, antes: 33 });
  assert.equal(hora32(d.t32, EPOCA + 5e9 + 1234) - d.lista[3].antes, tc);
  assert.equal(decodificarFoto(f.subarray(0, 20)), null);
});
test('protocolo: nombres', () => {
  for (const n of ['Ana', 'jugador_1', 'Ñoño', 'abcdefghijklmnop']) assert.ok(nombreValido(n), n);
  for (const n of ['ab', 'abcdefghijklmnopq', 'a b c', '<b>x</b>', '', null]) assert.ok(!nombreValido(n), String(n));
});
