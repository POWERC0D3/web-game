import { URL } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const generar = runInNewContext(
  readFileSync(new URL('../game/mundo/superficie-radial.js', import.meta.url), 'utf8') + '\nsuperficieRadial'
);
test('piel radial con normales exteriores y escala local en un elipsoide', () => {
  function modelo(escala) {
    const muestras = [];
    generar(
      300,
      (x, y, z) => [x * escala, 2 * y * escala, 3 * z * escala],
      (p, n, t, d) => {
        const normal = [d[0], d[1] / 2, d[2] / 3];
        assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-10);
        assert.ok(n.every((v, i) => Math.abs(v - normal[i] / Math.hypot(...normal)) < 1e-9));
        assert.ok(t > 0);
        muestras.push([...p, t]);
      }
    );
    return muestras;
  }
  const a = modelo(1);
  assert.equal(new Set(a.map(p => p.join(','))).size, 300);
  assert.deepEqual(a, modelo(1));
  assert.deepEqual(
    modelo(2),
    a.map(p => p.map(x => 2 * x))
  );
});
test('rechaza una parametrización sin área', () => {
  assert.throws(
    () =>
      generar(
        30,
        () => [0, 0, 0],
        () => {}
      ),
    /degenerada/
  );
});
