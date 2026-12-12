import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { URL } from 'node:url';

const fuente = readFileSync(new URL('../game/visual/lumbre.js', import.meta.url), 'utf8');
function cargar(inicial = null) {
  const memoria = new Map([['arte1', inicial]]);
  const entorno = {
    document: { querySelectorAll: () => [] },
    guardadoLeer: k => memoria.get(k),
    guardadoPoner: (k, v) => memoria.set(k, v),
    ESTILO: { capas: false },
    CALOR: { on: false },
    proto: () => {},
    clamp: (v, a, b) => Math.max(a, Math.min(v, b))
  };
  return {
    ...runInNewContext(
      fuente + '\n;({lumbreActiva,lumbreElegir,lumbreDibujar,lumbreMaterial,lumbrePaleta,LUMBRE_TINTAS})',
      entorno
    ),
    entorno,
    memoria
  };
}
test('Lumbre se guarda en equipo y cede a las vistas de diagnóstico', () => {
  const a = cargar();
  assert.equal(a.lumbreActiva(), false);
  a.lumbreElegir(true);
  assert.equal(a.memoria.get('arte1'), 'lumbre');
  assert.equal(cargar(a.memoria.get('arte1')).lumbreActiva(), true);
  a.entorno.CALOR.on = true;
  assert.equal(a.lumbreActiva(), false);
  a.entorno.CALOR.on = false;
  a.entorno.ESTILO.capas = true;
  assert.equal(a.lumbreActiva(), false);
  a.lumbreElegir(false);
  assert.equal(a.memoria.get('arte1'), 'original');
});
test('Lumbre comparte 48 tintas, añade acentos sin repetir y respeta la paleta fuente', () => {
  const a = cargar('lumbre'),
    pal = Object.freeze(Array.from({ length: 64 }, (_, i) => i * 27519));
  const salida = a.lumbrePaleta(pal);
  assert.equal(a.LUMBRE_TINTAS.length, 48);
  assert.equal(new Set(salida).size, 64);
  assert.ok(salida.slice(48).every(c => pal.includes(c)));
  assert.equal(a.lumbrePaleta(pal), salida);
  const mundo = { pal };
  assert.throws(
    () =>
      a.lumbreDibujar(
        {
          render(w) {
            assert.equal(w.pal, salida);
            throw Error('interrupción');
          }
        },
        mundo,
        {}
      ),
    /interrupción/
  );
  assert.equal(mundo.pal, pal);
  a.lumbreElegir(false);
  a.lumbreDibujar(
    {
      render(w) {
        assert.equal(w.pal, pal);
      }
    },
    mundo,
    {}
  );
});
test('La copa conserva el tronco, y una marca de agua prevalece sobre el material', () => {
  const a = cargar(),
    datos = new Float32Array(48);
  const p = { datos, n: 3, cat: 'árbol', opc: {}, caja: { min: [0, 0, 0], max: [1, 4, 1] } };
  datos[7] = 0x123484;
  datos[23] = datos[39] = 0x048405;
  datos[17] = 2;
  datos[33] = 4;
  a.lumbreMaterial(p);
  assert.deepEqual([datos[12], datos[28], datos[44]], [0, -73.5, -74]);
  p.opc = { marca: -72, material: 'latón' };
  datos[12] = -72;
  a.lumbreMaterial(p);
  assert.equal(datos[12], -72);
});
test('Las ramas giran y escalan en una celda sin sumar dos veces la traslación', () => {
  const a = cargar();
  a.entorno.PACK = Array.from({ length: 13 }, (_, i) => 1234 + i);
  a.entorno.smooth01 = t => t * t * (3 - 2 * t);
  const datos = new Float32Array(16);
  datos[0] = 1;
  datos[1] = 0.5;
  datos[7] = a.entorno.PACK[10];
  a.lumbreMaterial({
    datos,
    n: 1,
    cat: 'árbol',
    opc: { material: 'conífera' },
    caja: { min: [0, 0, 0], max: [1, 1, 1] }
  });
  assert.equal(datos[12], -77.5);
  assert.ok(datos[13] > 0);
  const terreno = readFileSync(new URL('../game/mundo/terreno-puro.js', import.meta.url), 'utf8');
  const copiar = runInNewContext(terreno + '\n;splatsCopiar');
  const copia = new Float32Array(16);
  copiar(datos, 1, copia, 0, [0, 0, 2, 0, 2, 0, -2, 0, 0], [100, 20, 80], 1, 0);
  assert.deepEqual([...copia.slice(0, 3)], [100, 21, 78]);
  assert.equal(copia[12], -77.5);
  assert.equal(copia[15], -2 * datos[13]);
});
test('Las vistas giratorias cierran la vuelta y el contorno no se propaga', () => {
  const texto = readFileSync(new URL('../game/ui/iconos-voxel.js', import.meta.url), 'utf8');
  const { voxIndice, voxRecortar } = runInNewContext(texto + '\n;({voxIndice,voxRecortar})', {
    TAU: Math.PI * 2,
    clamp: (v, a, b) => Math.max(a, Math.min(v, b))
  });
  for (const n of [80, 144]) {
    assert.equal(voxIndice((-2 * Math.PI) / n, n), n - 1);
    assert.equal(voxIndice(2 * Math.PI, n), 0);
    assert.equal(voxIndice(Math.PI / 2, n), n / 4);
  }
  const pixels = new Uint8ClampedArray(5 * 5 * 4);
  pixels[4 * 10 + 3] = 255;
  voxRecortar(pixels, 5);
  assert.deepEqual(
    [...pixels].flatMap((a, k) => (k % 4 === 3 && a ? [k >> 2] : [])),
    [5, 10, 11, 15]
  );
});
