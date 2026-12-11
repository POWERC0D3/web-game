import { createRenderer } from './engine/webgl.mjs';
// lo compartido con el servidor (compartido/: sin DOM ni nada del juego)
import { azar, azarHash, azarElegir, azarPesos } from './compartido/azar.js';
import { crearReloj, diaEn, climaEn, EPOCA, DIA_MS, CLIMA_MS } from './compartido/reloj.js';
import * as CUANT from './compartido/cuantizar.js';
import * as PROTOCOLO from './compartido/protocolo.js';
import { TIPOS_PUERTA, sorteoPuerta } from './compartido/instancias.js';
import * as MOBC from './compartido/mobs.js';

/* Isla flotante: demo jugable sobre Ink Studio (MIT, Silicon Jungle).
   Mundo esculpido con SDF + splats, luces de paleta (K.light), viento, lluvia, nubes,
   aparición/desaparición del mundo alrededor del personaje y sonido sintetizado. */
const K = KIT,
  PL = PixelLook;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const norm = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let rs = 7;
const rnd = () => {
  rs |= 0;
  rs = (rs + 0x6d2b79f5) | 0;
  let t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rotM = (ax, an) => {
  const [x, y, z] = norm(ax),
    c = Math.cos(an),
    s = Math.sin(an),
    t = 1 - c;
  return [
    t * x * x + c,
    t * x * y - s * z,
    t * x * z + s * y,
    t * x * y + s * z,
    t * y * y + c,
    t * y * z - s * x,
    t * x * z - s * y,
    t * y * z + s * x,
    t * z * z + c
  ];
};
const mul = (A, B) => {
  const C = new Array(9);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return C;
};
const mv = (A, v) => [
  A[0] * v[0] + A[1] * v[1] + A[2] * v[2],
  A[3] * v[0] + A[4] * v[1] + A[5] * v[2],
  A[6] * v[0] + A[7] * v[1] + A[8] * v[2]
];

const hash = (a, b) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const scaleM = (A, k) => A.map(v => v * k);
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const FONT = {
  0: '111101101101111',
  1: '010110010010111',
  2: '111001111100111',
  3: '111001111001111',
  4: '101101111001001',
  5: '111100111001111',
  6: '111100111101111',
  7: '111001001001001',
  8: '111101111101111',
  9: '111101111001111'
};
