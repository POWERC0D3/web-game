import { URL } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const fuente = nombre => readFileSync(new URL('../game/combate/' + nombre + '.js', import.meta.url), 'utf8');
function combate() {
  const golpes = [],
    vacio = () => {},
    G = { fx0: 3072, D: new Float32Array(3073 * 16), stage: { rows: new Uint8Array(7) } };
  const juego = runInNewContext(
    fuente('catalogo-habilidades') +
      '\n' +
      fuente('formas-magicas') +
      '\n;({PRESETS,ABIL,magiaLanzar,magiaPaso,trazosFin})',
    {
      CHI: 0,
      CHARS: [{ id: 'mago' }],
      guardadoLeer: () => null,
      LZ: { x: 0, y: 0, z: 0 },
      ABX: {},
      HOL: { shake: 0 },
      LZ_K: 1,
      G,
      TAU: Math.PI * 2,
      cdOk: () => true,
      fwd: () => [0, 1],
      objDestino: () => [0, 4],
      groundAt: () => 0,
      lerp: (a, b, u) => a + (b - a) * u,
      clamp: (v, a, b) => Math.max(a, Math.min(v, b)),
      smooth01: v => Math.max(0, Math.min(1, v)),
      Snd: { tone: vacio, burst: vacio },
      pulse: vacio,
      mobGolpe: (p, r, d) => golpes.push(d),
      mobGolpeLinea: (p, q, r, d) => golpes.push(d)
    }
  );
  return { ...juego, G, golpes };
}
test('ocho definitivas distintas y huecos del grimorio válidos', () => {
  const { PRESETS, ABIL } = combate();
  assert.equal(new Set(Object.values(PRESETS).map(p => p.X)).size, 8);
  for (const p of Object.values(PRESETS)) for (const [slot, id] of Object.entries(p)) assert.equal(ABIL[id].slot, slot);
});
test('avisos antes del impacto, mismos golpes con saltos de tiempo y sin splats residuales', () => {
  const casos = {
    zenit: [7],
    cristal: [3, 3, 3],
    ariete: [6],
    micelio: [3, 3, 3],
    ocaso: [1, 1, 6],
    charcos: [4, 4, 4],
    falla: [5, 5, 5, 5],
    aurora: [4, 4],
    burbuja: [3],
    ascua: [3],
    seda: [2]
  };
  for (const [id, esperado] of Object.entries(casos))
    for (const dt of [0.033, 0.67]) {
      const { G, golpes, magiaLanzar, magiaPaso, trazosFin } = combate();
      magiaLanzar(id);
      magiaPaso(0.15);
      trazosFin();
      assert.equal(golpes.length, 0, id);
      assert.ok(G.D[3] > 0, id);
      for (let t = 0; t < 3; t += dt) {
        magiaPaso(dt);
        trazosFin();
      }
      assert.deepEqual(golpes, esperado, id);
      assert.ok(G.D.every(Number.isFinite), id);
      for (let i = 3; i < G.D.length; i += 16) assert.equal(G.D[i], 0, id);
    }
});
