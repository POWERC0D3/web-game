import test from 'node:test';
import assert from 'node:assert/strict';
import { createSplatPairs } from '../engine/src/webgl/isla-pairs.mjs';
function escena() {
  const update = createSplatPairs(),
    d = new Float32Array(32);
  for (const i of [0, 16]) {
    d[i + 2] = -2;
    d[i + 3] = 2;
    d[i + 4] = d[i + 8] = d[i + 10] = 0.01;
  }
  d[7] = 255;
  d[23] = 255 << 16;
  const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return { d, paso: front => new Map(update(d, 2, [1 - front, front], { view, projection: view }, 640, 400)) };
}
test('tres inversiones acercan ambos colores y el orden estable los recupera', () => {
  const { paso, d } = escena(),
    original = d.slice();
  for (const i of [0, 0, 1, 1, 0]) assert.equal(paso(i).size, 0);
  const tonos = [1, 0, 1, 0, 1].map(i => {
    const t = paso(i);
    assert.equal(t.get(0), t.get(1));
    return t.get(0) & 255;
  });
  assert.deepEqual(tonos, [204, 153, 128, 128, 128]);
  for (let i = 0; i < 8; i++) paso(1);
  assert.equal(paso(1).size, 0);
  assert.deepEqual(d, original);
});
test('un cruce, splats distantes o una fila reciclada no disparan el degradado', () => {
  const { paso, d } = escena();
  for (const i of [0, 1, 1, 1, 1, 1, 1, 0, 1]) assert.equal(paso(i).size, 0);
  d[7] = 128;
  assert.equal(paso(0).size, 0);
  d[18] = -8;
  for (const i of [1, 0, 1, 0, 1]) assert.equal(paso(i).size, 0);
});

test('un desplazamiento de la cámara conserva las parejas y retirar un splat las reinicia', () => {
  const update = createSplatPairs();
  const { d } = escena();
  const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const paso = order => {
    view[12] += 0.05;
    return update(d, 2, order, { view, projection: view }, 640, 400).size;
  };
  assert.deepEqual([[0, 1], [1, 0], [0, 1], [1, 0], [1], [1, 0], [0, 1]].map(paso), [0, 0, 0, 2, 0, 0, 0]);
});
