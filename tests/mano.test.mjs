import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import assert from 'node:assert/strict';
import {
  mobNuevo,
  mobOpciones,
  mobPaso,
  mobEstCodigo,
  MOB_ESTADOS,
  manoFase,
  mobEmpujon,
  mobsSeparar
} from '../compartido/mobs.js';
const crear = () => mobNuevo('mano', [0, 0, 0], mobOpciones('mano'));
const jugador = (x, z) => ({ cerca: () => ({ x, z, d: Math.hypot(x, z) }) });
function avanzar(m, n, ctx = jugador(0, 8)) {
  const est = new Set();
  for (let i = 0; i < n; i++) {
    mobPaso(m, 0.05, ctx);
    assert.ok(MOB_ESTADOS.includes(mobEstCodigo(m)));
    est.add(m.est);
  }
  return [...est];
}
test('la Mano permanece neutral con un jugador al lado y está anclada', () => {
  const m = crear();
  assert.deepEqual(avanzar(m, 800, jugador(1, 0)), ['quieto']);
  mobEmpujon(m, [1, 0], 8);
  mobsSeparar([m, crear()]);
  assert.deepEqual(m.pos, [0, 0, 0]);
  assert.deepEqual(m.vel, [0, 0, 0]);
  m.vida--;
  assert.deepEqual(avanzar(m, 80, jugador(1, 0)), ['despertar', 'respiro', 'presa']);
});
test('la Mano añade patrones al perder vida y la muerte interrumpe el ciclo', () => {
  const m = crear();
  for (const [fase, hp, nombres] of [
    [1, 119, ['laser', 'palmazo']],
    [2, 60, ['salva', 'palmazo', 'laser']],
    [3, 15, ['eclipse', 'salva', 'laser', 'palmazo']]
  ]) {
    m.vida = hp;
    assert.equal(manoFase(m), fase);
    const est = avanzar(m, 520);
    for (const nombre of nombres) assert.ok(est.includes(nombre));
    if (fase < 3) assert.ok(!est.includes('eclipse'));
  }
  m.vida = 0;
  assert.deepEqual(avanzar(m, 180), ['derrumbe']);
  assert.equal(mobPaso(m, 4, jugador(0, 8)), 'fuera');
});
test('el rayo deja de seguir al objetivo antes del disparo', () => {
  const m = crear();
  m.vida = 110;
  m.est = 'laser';
  m.t = 2.1;
  avanzar(m, 10, jugador(6, 0));
  assert.equal(m.giro, 0);
});

const script = readFileSync(new URL('../game/mundo/mob-mano.js', import.meta.url), 'utf8');
function cliente(vars) {
  const vacio = () => {};
  return runInNewContext(script + '\n;({manoOnda,manoRestaurar,manoZona,manoExtraer})', {
    PA: {},
    proto: vacio,
    mobTipo: vacio,
    espacioMarcar: vacio,
    terClave: () => 0,
    TER_CELDA: 16,
    clamp: (v, a, b) => Math.max(a, Math.min(v, b)),
    burst: vacio,
    Snd: { tone: vacio },
    toast: vacio,
    llavesHud: vacio,
    ...vars
  });
}
test('la onda deforma la cuña y restaura el terreno sin escribir sobre celdas recicladas', () => {
  const D = new Float32Array(48);
  D[2] = 4;
  D[18] = -4;
  D[32] = 12;
  D[34] = 4;
  const original = D.slice(),
    c = { cx: 0, cz: 0, estado: 'lista', i0: 0, n: 3, cuenta: { suelo: 3, agua: 0, hierba: 0 } };
  const M = { T: { x: 0, z: 0, celdas: new Map([[0, c]]) } };
  const { manoOnda, manoRestaurar } = cliente({ G: { D } });
  const ola = () => manoOnda(M, { pos: [0, 0, 0] }, 4, 0, 1);
  ola();
  assert.ok(D[1] > 0.7);
  assert.equal(D[17], 0);
  assert.equal(D[33], 0);
  manoRestaurar(M);
  assert.deepEqual(D, original);
  ola();
  c.cuenta = { ...c.cuenta };
  D[1] = 99;
  manoRestaurar(M);
  assert.equal(D[1], 99);
});
test('la gema exige cercanía, muerte y una victoria nueva', () => {
  let guardado = { n: 2 };
  const jefe = { muerto: false, turno: 'partida-3' },
    M = { jefe, premio: [0, 1, 0] },
    hero = { x: 0, y: 0, z: 0, ground: true };
  const { manoExtraer, manoZona } = cliente({
    ARTE: { mapas: { huerto: M } },
    hero,
    VIDA: {},
    ZONA: { actual: 'huerto' },
    guardadoJSON: () => guardado,
    guardadoPoner: (_, v) => {
      guardado = v;
    }
  });
  assert.equal(manoZona(), null);
  jefe.muerto = true;
  hero.x = 4;
  manoExtraer();
  assert.equal(guardado.n, 2);
  hero.x = 0;
  assert.equal(manoZona(), null);
  M.apoyo = { base: [0, 0, 0], h: new Float32Array(128 * 128) };
  hero.ground = false;
  assert.equal(manoZona(), null);
  hero.ground = true;
  assert.equal(manoZona(), 'meridiano');
  manoExtraer();
  manoExtraer();
  assert.equal(guardado.n, 3);
  M.jefe = { ...jefe };
  M.premio = [0, 1, 0];
  manoExtraer();
  assert.equal(guardado.n, 3);
});
