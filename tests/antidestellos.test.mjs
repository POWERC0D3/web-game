import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlicker } from '../engine/src/webgl/isla-flicker.mjs';

test('Antidestellos cambia de ventana sin realimentar ni reutilizar muestras después de cortes', () => {
  let samples;
  const filtro = createFlicker({
    target: () => ({
      textures: [{}],
      resize(w, h) {
        this.width = w;
        this.height = h;
      }
    }),
    program: () => ({}),
    textureUnit: (_unit, tex) => assert.ok(tex),
    fullscreen: (_shader, _out, _w, _h, opts) => {
      samples = opts.samples;
    }
  });
  function paso(corto = false, cut = false, w = 640) {
    filtro.begin(w, 400, cut);
    filtro.finish(null, {}, w, 400, corto);
    return samples;
  }
  assert.deepEqual(
    Array.from({ length: 6 }, () => paso(true)),
    [1, 1, 3, 3, 3, 3]
  );
  assert.equal(paso(), 5);
  assert.equal(paso(true), 3);
  assert.equal(paso(false, true), 1);
  paso();
  paso();
  assert.equal(paso(false, false, 800), 1);
  filtro.clear();
  assert.equal(paso(), 1);
});
