import { createRenderer } from './webgl.mjs';

/* Isla flotante: demo jugable sobre Ink Studio (MIT, Silicon Jungle).
   Mundo esculpido con SDF + splats, luces de paleta (K.light), viento, lluvia, nubes,
   aparición/desaparición del mundo alrededor del personaje y sonido sintetizado. */
const K = KIT, PL = PixelLook;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let rs = 7; const rnd = () => { rs |= 0; rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rotM = (ax, an) => { const [x, y, z] = norm(ax), c = Math.cos(an), s = Math.sin(an), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const mul = (A, B) => { const C = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return C; };
const mv = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];

const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const scaleM = (A, k) => A.map(v => v * k);
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
/* la isla del teseracto (la escena que hicimos antes), flotando al este con su animación en bucle de 26 s */
const TESS_O = [3.6, -0.12, -2.3]; // el santuario de la isla principal
const TPAL = [0x000000, 0x07040f, 0x0e0a24, 0x17123a, 0x221a55, 0x2e2577, 0x3c339a, 0x4f47bd, 0x6a63d8, 0x8f8aec, 0xbcb8fa,
  0x1a0614, 0x34081f, 0x520c2c, 0x74123a, 0x9a1d45, 0xc22f42, 0xe04a2a, 0xf06a2a, 0xf88a34, 0xffaa48, 0xffc866, 0xffe39a, 0xfff6d6,
  0x3a0c2c, 0x5a1440, 0x7a1c56, 0xa02a6a, 0xffd040, 0xffb020, 0xc07018, 0xffffff, 0x2a1030, 0x451640, 0x0c0820];
let TMAP = null;
function tmapOf() { const ok = [...Array(64).keys()].filter(i => ![63, 8, 15, 42, 52, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].includes(i)); return TPAL.map(h => { const r = h >> 16, g = (h >> 8) & 255, b = h & 255; let best = 0, bd = 1e9; for (const i of ok) { const q = PAL[i], d = (r - (q >> 16)) ** 2 * 0.3 + (g - ((q >> 8) & 255)) ** 2 * 0.59 + (b - (q & 255)) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } } return best; }); }
function buildTessIsle(B, S, rig, P0) {
  TMAP = TMAP || tmapOf(); const P = i => P0(TMAP[i]);
  const saved = { amb: S.amb, sky: S.sky, sunK: S.sunK, sun: S.sun };
  Object.assign(S, { amb: 0.3, sky: 0.1, sunK: 1.0, sun: norm([0.15, 0.55, -0.82]) });
  const ta = B.count();
  const rockM = { r: [2, 3, 4, 5, 6, 7, 8] }, topM = { r: [4, 5, 6, 7, 8, 9] }, lava = { r: [16, 17, 18, 19, 20, 21], em: true }, crys = { r: [3, 5, 6, 8, 9, 10] }, pedM = { r: [5, 7, 8, 9, 10] };
  const chunks = [];
  const die0 = B.count();
  const t5 = (1 + Math.sqrt(5)) / 2;
  const IV0 = [[-1, t5, 0], [1, t5, 0], [-1, -t5, 0], [1, -t5, 0], [0, -1, t5], [0, 1, t5], [0, -1, -t5], [0, 1, -t5], [t5, 0, -1], [t5, 0, 1], [-t5, 0, -1], [-t5, 0, 1]].map(v => norm(v).map(c => c * 0.72));
  const IV = IV0;
  const IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const DC = [0, 1.75, 0];
  const faceIds = [];
  const Lm = norm([0.2, 0.5, 0.85]);
  rig.own('Tdie', () => {
    IF.forEach((f, fi) => {
      const [a, b, c] = f.map(i => IV[i]), nrm = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
      const n2 = nrm[0] * (a[0] + b[0] + c[0]) < 0 && nrm[1] * (a[1] + b[1] + c[1]) < 0 ? nrm : nrm;
      const lit = clamp(0.5 + 0.5 * (n2[0] * Lm[0] + n2[1] * Lm[1] + n2[2] * Lm[2]), 0, 1), col = P([5, 6, 7, 8, 9][Math.round(lit * 4)]);
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14 - i; j++) { const u = i / 14, v = j / 14, w = 1 - u - v; const p = [a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v]; faceIds.push(B.count()); B.disc(DC[0] + p[0], DC[1] + p[1], DC[2] + p[2], n2, 0.035, 0.012, col, 3, { em: true }); }
      const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      const ux = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), uy = cross(n2, ux);
      const num = String(fi + 1);
      [...num].forEach((ch, di) => { const g = FONT[ch]; for (let q = 0; q < 15; q++) if (g[q] === '1') { const gx = (q % 3) + di * 4 - (num.length * 4 - 1) / 2, gy = 2 - Math.floor(q / 3); const p = [cen[0] + ux[0] * gx * 0.028 + uy[0] * gy * 0.028 + n2[0] * 0.012, cen[1] + ux[1] * gx * 0.028 + uy[1] * gy * 0.028 + n2[1] * 0.012, cen[2] + ux[2] * gx * 0.028 + uy[2] * gy * 0.028 + n2[2] * 0.012]; faceIds.push(B.count()); B.disc(DC[0] + p[0], DC[1] + p[1], DC[2] + p[2], n2, 0.017, 0.006, P(28), 3, { em: true }); } });
    });
    const done = new Set();
    for (const f of IF) for (let e = 0; e < 3; e++) { const a = f[e], b = f[(e + 1) % 3], key = Math.min(a, b) + ',' + Math.max(a, b); if (done.has(key)) continue; done.add(key); for (let s = 0; s <= 18; s++) { const u = s / 18, p = IV[a].map((v, k) => v + (IV[b][k] - v) * u); B.iso(DC[0] + p[0] * 1.01, DC[1] + p[1] * 1.01, DC[2] + p[2] * 1.01, 0.02, P(s % 6 === 0 ? 22 : 28), 3, { em: true, nd: true }); } }
  });
  const tess0 = B.count(), TV = [], TE = [];
  for (let i = 0; i < 16; i++) TV.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) TE.push([i, j]); }
  const EPN = 22;
  for (const e of TE) for (let s = 0; s < EPN; s++) B.iso(0, -50, 0, 0.022, P(s % 7 === 0 ? 31 : 28), 3, { em: true, nd: true });
  const tessFace0 = B.count();
  const innerFaces = [];
  for (let ax = 0; ax < 3; ax++) for (const sgn of [-1, 1]) { const vs = []; for (let i = 0; i < 16; i++) if (TV[i][3] === -1 && TV[i][ax] === sgn) vs.push(i); const o = [0, 1, 2].filter(k => k !== ax); vs.sort((p, q) => (TV[p][o[0]] - TV[q][o[0]]) * 2 + (TV[p][o[1]] - TV[q][o[1]])); innerFaces.push(vs); }
  for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) B.iso(0, -50, 0, 0.03, P((i + j) % 4 === 0 ? 20 : 18), 1.3, { em: true, nd: true });
  const tess1 = B.count();
  const ray0 = B.count(), rays = [];
  for (let k = 0; k < 44; k++) { const a = k / 44 * TAU + rnd() * 0.1, el = (rnd() - 0.4) * 0.9; rays.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el), 0.6 + rnd() * 0.8]); for (let s = 0; s < 26; s++) B.iso(0, -50, 0, 0.03, P(s < 6 ? 31 : s < 14 ? 22 : 28), 3, { em: true, nd: true }); }
  const dust0 = B.count(), dust = [];
  for (let n = 0; n < 900; n++) { dust.push([0.4 + Math.pow(rnd(), 0.7) * 2.6, rnd() * TAU, rnd() * 2.2 - 0.3, 0.3 + rnd() * 0.9, rnd()]); B.iso(0, -50, 0, 0.012, P(rnd() < 0.6 ? 28 : rnd() < 0.5 ? 22 : 19), 3, { em: true, nd: true }); }
  const com0 = B.count(), comets = [];
  for (let c = 0; c < 12; c++) { comets.push([2.2 + rnd() * 2.2, rnd() * TAU, (rnd() - 0.5) * 1.1, 0.4 + rnd() * 0.5, rnd() < 0.5 ? 1 : -1]); for (let s = 0; s < 34; s++) B.iso(0, -50, 0, 0.02, P(s < 3 ? 22 : s < 10 ? 19 : s < 20 ? 16 : 14), 3, { em: true, nd: true }); }
  Object.assign(S, saved);
  return { ta, tb: B.count(), chunks, faceIds, DC, tess0, tess1, TV, TE, EPN, innerFaces, ray0, rays, dust0, dust, com0, comets };
}
/* ---------------- paleta ---------------- */
const PAL = [
  0x000000,
  0x15121f, 0x221d33, 0x2f2947, 0x3e375c, 0x524a73, 0x6a628c, 0x857ea6, 0x0d1f3a, // 1-8 (8 = agua) piedra índigo
  0x0b1416, 0x102020, 0x162c27, 0x1e3a2e, 0x2a4a34, 0x3a5e3c, 0x16365a, // 9-15 (15 = agua) hierba nocturna
  0x1a1218, 0x2a1c22, 0x3d2a2c, 0x553a36, // 16-19 tierra
  0x2b1a14, 0x45281a, // 20-21 madera
  0x141c46, 0x1f2f7a, 0x2d47b0, 0x4f74e0, // 22-25 capucha
  0x5a1228, 0x9a2235, 0xd84448, // 26-28 capa
  0x0c0814, // 29 cara
  0xff3b5c, 0xffb02e, 0xffe94a, 0x3cdc6e, 0x2ec8ff, 0x5a6bff, 0xb04dff, 0xff5ad6, // 30-37 vidriera
  0xfff6d8, 0xffffff, // 38-39
  0x4a0c3a, 0x6e1044, 0x24608a, 0xc4204a, 0xe23c48, 0xf05a3c, 0xf8823a, 0xffa83e, 0xffcc55, 0xfff0b0, // 40-49 disco
  0xffc94a, 0xff4fd8, 0x4aa3c4, // 50-52 oro, magenta, violeta
  0x2e2b48, 0x4a4670, 0x7c78a6, // 53-55 nubes y lluvia
  0x1f8fb0, 0x5ee6ff, // 56-57 cristal
  0xd8ccff, // 58 lavanda
  0x9a5a32, 0xffc070, // 59-60 farol
  0x6a2a8a, 0xb88ae8, // 61-62 violeta
  0xf09ab2 // 63 rosa cerdito
];
const GLASS = [30, 31, 32, 33, 34, 35, 36, 37];
const WATER = [1, 8, 15, 42, 52, 57, 39];
const PACK = PAL.map(h => ((h >> 16) & 255) + ((h >> 8) & 255) * 256 + (h & 255) * 65536);
const DR = [40, 40, 41, 41, 43, 44, 45, 46, 47, 48, 49, 38, 39, 39];

/* ---------------- forma de la isla ---------------- */
const LOBES = [[0, 0, 7.1, 5.6], [-4.0, -3.6, 4.1, 3.45], [4.5, -3.1, 3.9, 3.45], [3.6, 4.3, 3.9, 3.2], [-4.25, 3.6, 3.45, 3.2], [-7.4, 0.0, 2.75, 3.0], [7.6, 1.1, 2.55, 2.55], [-0.9, -7.2, 3.0, 2.1]];
const inIsland = (x, z, s = 1) => LOBES.some(([cx, cz, rx, rz]) => ((x - cx) / (rx * s)) ** 2 + ((z - cz) / (rz * s)) ** 2 < 1);
const GY = 0.15;
const C = [-3.3, GY, -2.6];          // capilla en ruinas
const T = [3.6, GY, -2.3];           // santuario del teseracto
const H = [4.8, 0.9, -10.4];          // agujero negro
const DC = [T[0], 1.6, T[2]];        // d20 flotante
const WIN = [C[0], 1.55, C[2] - 1.2], WR = 0.55;
const FLOOR = [C[0] + 0.1, GY + 0.035, C[2] + 0.35];
const TREES = [[-1.6, 2.2, 1.0], [4.9, 2.4, 1.15], [-5.2, 3.6, 1.2], [0.9, -4.3, 0.9], [-6.0, -1.6, 1.1], [6.1, -1.4, 1.0], [2.6, 5.4, 0.85], [-2.0, -5.8, 1.05], [-7.4, 1.6, 0.9], [5.6, 4.6, 1.1], [1.8, -6.6, 0.95], [-6.4, -3.6, 1.0]];
const BARE = [[1.8, -1.6, 1.15], [-5.6, -1.4, 0.9], [6.1, 0.0, 1.05], [2.3, 3.0, 0.85], [-8.2, 2.8, 0.95], [6.6, -5.2, 1.0], [-3.2, -7.6, 0.9], [-1.4, 1.2, 0.7]]; // calvas sin hierba
const bareAt = (x, z) => BARE.some(([bx, bz, r]) => { const a = Math.atan2(z - bz, x - bx); return Math.hypot(x - bx, z - bz) < r * (0.82 + 0.18 * Math.sin(a * 3 + bx) * Math.cos(a * 2 + bz)); });
const DEAD = [[2.0, 2.2], [-5.6, -4.4], [6.6, 3.2]];
/* río: polilínea, estanque al inicio y cascada al final (sale por el borde sur) */
const RIV = [[-7.0, -0.6], [-5.8, 0.9], [-4.4, 2.4], [-2.8, 3.5], [-1.1, 4.3], [-0.2, 5.0], [0.1, 6.0]];
const POND = [-7.0, -0.6, 1.45];
const RIVL = []; { let a = 0; for (let k = 0; k < RIV.length - 1; k++) { RIVL.push(a); a += Math.hypot(RIV[k + 1][0] - RIV[k][0], RIV[k + 1][1] - RIV[k][1]); } RIVL.push(a); }
function river(x, z) {
  let best = 1e9, bs = 0;
  for (let k = 0; k < RIV.length - 1; k++) { const [ax, az] = RIV[k], [bx, bz] = RIV[k + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez, u = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), dx = x - ax - ex * u, dz = z - az - ez * u, d = Math.hypot(dx, dz); if (d < best) { best = d; bs = RIVL[k] + u * Math.sqrt(L2); } }
  const hw = 0.42 + 0.1 * Math.sin(bs * 1.3), dp = Math.hypot(x - POND[0], z - POND[1]);
  if (dp < POND[2] && dp / POND[2] < best / hw) return { d: dp, s: 0, hw: POND[2], e: dp / POND[2] };
  return { d: best, s: bs, hw, e: best / hw };
}
const inWater = (x, z) => river(x, z).e < 0.92 && inIsland(x, z, 0.995);
const PUDDLES = [[1.5, 1.1, 0.26], [-1.8, 0.6, 0.2], [2.4, -0.5, 0.24], [-2.2, -0.5, 0.18], [0.9, -2.4, 0.28], [-5.0, -2.2, 0.22], [3.6, 2.0, 0.2]];
const ISLETS = [[-17.0, 4.5, 3.8, GY - 1.6, 'molino'], [16.1, -6.9, 3.7, GY - 2.4, 'hueso'], [4.5, 17.2, 3.9, GY - 3.0, 'pantano'], [14.1, 11.9, 3.6, GY - 1.2, 'circulo'], [-12.1, -13.0, 3.8, GY - 2.0, 'mano'], [-10.8, 16.4, 3.7, GY - 2.2, 'barro'], [2.6, -17.6, 3.9, GY - 1.4, 'agua']];
const ISLE_NAME = { molino: 'Isla del molino', hueso: 'Isla del hueso', pantano: 'Isla del pantano', circulo: 'Isla del círculo', mano: 'Isla de la mano', barro: 'Isla del barro', agua: 'Isla del agua' };
const ISLE_DESC = { molino: 'trigo, pacas y un molino azul', hueso: 'costillas de una bestia antigua', pantano: 'cabaña sobre pilotes y charcas', circulo: 'menhires alrededor de un cristal', mano: 'una mano de piedra que sale del suelo', barro: 'charcas de barro y una piara de cerditos', agua: 'una laguna con peces, patos y palmeras' };
const LAGOON = (() => { const [x, z, r, y] = ISLETS.find(i => i[4] === 'agua'); return { x: x + r * 0.18, z: z - r * 0.12, r: r * 0.46, y }; })();
const MUD = (() => { const [x, z, r, y] = ISLETS.find(i => i[4] === 'barro'); return { y, pools: [[x + 0.9, z - 0.7, 0.75], [x - 0.5, z - 1.5, 0.5], [x + 1.5, z + 0.9, 0.45], [x - 0.1, z + 0.7, 0.38]], pen: [x + 0.4, z - 0.4, r * 0.55] }; })();
const inLagoon = (x, z) => Math.hypot((x - LAGOON.x) / LAGOON.r, (z - LAGOON.z) / (LAGOON.r * 0.85)) < 0.9;
const inMud = (x, z) => MUD.pools.some(([px, pz, pr]) => Math.hypot(x - px, (z - pz) * 1.2) < pr * 0.9);
const CRE = [];
const ISLET_COLL = [];
const G_CASC = { i0: 0, i1: 0 }, G_CASC2 = { i0: 0, i1: 0 };
const SPAWN = [0.4, 2.2];
const G_ROCKS = [];
const MISTS = [[0.6, 1.4, 1.5], [-6.4, 0.6, 1.4], [3.0, 4.6, 1.2]];
const PATH = []; { const a = [0.4, 2.6]; for (const b of [[C[0] + 0.2, C[2] + 1.6], [T[0] - 0.5, T[2] + 1.4]]) { const n = 14; for (let i = 0; i <= n; i++) { const u = i / n; PATH.push([lerp(a[0], b[0], u) + Math.sin(u * 7 + b[0]) * 0.25, lerp(a[1], b[1], u) + Math.cos(u * 5) * 0.15]); } } }
const nearPath = (x, z, r) => PATH.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r);
// alturas de los muros laterales en ruinas (lz = z relativa a la capilla); el izquierdo es alto atrás y baja hacia la entrada
const smooth01c = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const WALL_L = lz => 0.45 + 1.5 * smooth01c((1.0 - lz) / 2.0) + 0.1 * Math.sin(lz * 7.3), WALL_R = lz => lz > -0.05 ? 0 : 0.28 + 0.85 * smooth01c((-0.1 - lz) / 1.1) + 0.08 * Math.sin(lz * 9.1);
const COLS = [[-0.85, -0.55, 1.75], [0.85, -0.55, 1.75], [-0.85, 0.6, 1.0], [0.85, 0.6, 1.75]];
const DEAD_TIPS = [], SPAWN_POSTS = [];
const inChapel = (x, z, m = 0) => x > C[0] - 1.65 - m && x < C[0] + 1.65 + m && z > C[2] - 1.45 - m && z < C[2] + 1.2 + m;

/* la vidriera: color por anillo y sector (también lo usan el haz y la proyección en el suelo) */
function glassAt(r, th) {
  const a = (th / TAU + 1) % 1;
  if (r < 0.17) return { c: r < 0.08 ? 45 : 39, lead: false };
  const rings = [0.17, 0.48, 0.78, 1.0];
  let ring = 0; while (ring < 3 && r > rings[ring + 1]) ring++;
  const nearRing = rings.some(b => Math.abs(r - b) < 0.035);
  const ns = ring === 0 ? 8 : ring === 1 ? 12 : 18, f = a * ns, sec = Math.floor(f), fr = f - sec;
  const lead = nearRing || fr < 0.08 || fr > 0.92 || r > 0.96;
  return { c: GLASS[(sec * 3 + ring * 5) % 8], lead };
}

function buildWorld() {
  rs = 2027;
  const B = makeBuilder(17, PAL), S = K.sculpt(makeSculpt(B)), rig = K.rig(B, S);
  const P = i => B.shade([0, 1, 0], [i], 0);
  Object.assign(S, { pixel: true, amb: 0.2, sky: 0.12, sunK: 0.6, sun: norm([-0.25, 0.75, -0.6]) });
  const stone = { r: [1, 2, 3, 4, 5, 6, 7] }, floorM = { r: [1, 2, 3, 4, 5] }, grassM = { r: [9, 10, 11, 12, 13, 14] }, earth = { r: [16, 17, 18, 19] };
  const wood = { r: [20, 21, 19] }, leaf = { r: [9, 10, 11, 12, 13, 14] }, crys = { r: [3, 56, 57], em: true }, rockU = { r: [1, 16, 17, 18, 19] };

  /* --- terreno --- */
  /* mini islas con estilos de las referencias: molino dorado, cráneo helado, pantano, círculo de piedra y ruinas verdes */
  const TH = { molino: { g: { r: [20, 21, 59, 59, 47] } }, hueso: { g: { r: [53, 54, 55, 58] } }, pantano: { g: { r: [9, 10, 11, 12] } }, circulo: { g: { r: [2, 3, 4, 5, 6] } }, mano: { g: { r: [10, 11, 12, 13, 14] } }, barro: { g: { r: [16, 17, 18, 20] } }, agua: { g: { r: [60, 49, 38, 49] } } };
  const bone = { r: [54, 55, 58, 39] }, blueSt = { r: [22, 23, 24, 25] }, woodM = { r: [20, 21, 59] }, greenSt = { r: [10, 11, 12, 13, 14] }, emAmb = { r: [59, 31, 60], em: true }, emCry = { r: [56, 57, 39], em: true };
  for (const [x, z, r, y, th] of ISLETS) {
    S.ball([x, y - 0.3, z], [r, 0.3, r * 0.9], TH[th].g, { res: 0.085 });
    // decoración extra repartida por la isla (ahora es mucho más grande), con la estética de cada una
    const spotX = (minR = 1.5) => { for (let k = 0; k < 40; k++) { const a = rnd() * TAU, d = minR + rnd() * (r * 0.82 - minR), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d * 0.9; if (Math.hypot(px - (x - r * 0.5), pz - (z + r * 0.35)) > 1.0 && !inLagoon(px, pz) && !inMud(px, pz) && !(th === 'barro' && Math.abs(Math.hypot(px - MUD.pen[0], pz - MUD.pen[1]) - MUD.pen[2]) < 0.25)) return [px, pz]; } return [x + r * 0.6, z]; };
    { const spot = spotX;
      const stoneR = { r: [3, 4, 5, 6, 7] };
      for (let k = 0; k < 7; k++) { const [px, pz] = spot(); const rr = 0.14 + rnd() * 0.2; S.ball([px, y + rr * 0.3, pz], [rr, rr * 0.7, rr * 0.9], th === 'molino' ? { r: [59, 20, 46] } : th === 'hueso' ? bone : th === 'pantano' ? { r: [9, 10, 11, 2] } : th === 'barro' ? { r: [16, 17, 20, 21] } : stoneR, { res: 0.035 }); }
      if (th === 'molino') { for (let k = 0; k < 5; k++) { const [px, pz] = spot(); S.lathe([px, y, pz], 0.22, [0.18, 0.16], { r: [46, 47, 48, 49] }, { res: 0.035 }); ISLET_COLL.push({ c: [px, pz, 0.2], top: y + 0.22 }); }
        for (let k = 0; k < 9; k++) { const a = -0.6 + k * 0.17, px = x + Math.cos(a) * r * 0.8, pz = z + Math.sin(a) * r * 0.72; S.tube([[px, y, pz], [px, y + 0.35, pz]], 0.025, 0.025, woodM, { res: 0.02 }); }
        for (let k = 0; k < 500; k++) { const a = rnd() * TAU, d = 1.4 + rnd() * (r * 0.75 - 1.4), px = x + Math.cos(a) * d, pz = z - Math.abs(Math.sin(a)) * d * 0.85; B.iso(px, y + 0.05 + rnd() * 0.22, pz, 0.03, P([47, 48, 49, 46][(rnd() * 4) | 0]), 2.4, {}); } }
      if (th === 'hueso') { // calaveras pequeñas (alguna con vela), huesos largos tirados y vértebras sueltas
        const skull = (px, pz, sc, ang, candle) => { const ca = Math.cos(ang), sa = Math.sin(ang), Q = (f, u, h) => [px + ca * f * sc - sa * u * sc, y + h * sc, pz + sa * f * sc + ca * u * sc];
          S.ball(Q(0, 0, 0.13), [0.14 * sc, 0.13 * sc, 0.13 * sc], bone, { res: 0.018 }); S.ball(Q(0.09, 0, 0.07), [0.08 * sc, 0.06 * sc, 0.09 * sc], bone, { res: 0.016 });
          for (const sd of [-1, 1]) S.ball(Q(0.115, sd * 0.055, 0.14), [0.035 * sc, 0.04 * sc, 0.035 * sc], { r: [29, 1] }, { res: 0.012 }); S.ball(Q(0.15, 0, 0.09), [0.02 * sc, 0.025 * sc, 0.015 * sc], { r: [29, 1] }, { res: 0.01 });
          for (let k = -2; k <= 2; k++) B.iso(...Q(0.155, k * 0.018, 0.045), 0.013 * sc, P(39), 2.6, {}); for (let k = 0; k < 6; k++) B.iso(...Q(-0.02 + k * 0.02, 0.07 - k * 0.012, 0.24), 0.008, P(2), 2.6, {});
          if (candle) { const c = Q(-0.02, 0, 0.25); S.tube([c, [c[0], c[1] + 0.1, c[2]]], 0.02, 0.02, { r: [38, 49] }, { res: 0.012 }); for (let k = 0; k < 3; k++) B.iso(c[0], c[1] + 0.1 + k * 0.012, c[2], 0.015 - k * 0.003, P(k ? 49 : 31), 2.6, { em: true }); for (let k = 0; k < 5; k++) B.iso(c[0] + (rnd() - 0.5) * 0.05, c[1] - 0.01 - rnd() * 0.08, c[2] + (rnd() - 0.5) * 0.05, 0.012, P(38), 2.6, {}); }
          ISLET_COLL.push({ c: [px, pz, 0.15 * sc], top: y + 0.27 * sc }); };
        for (let k = 0; k < 4; k++) { const [px, pz] = spot(); skull(px, pz, 0.9 + rnd() * 0.5, rnd() * TAU, k < 2); }
        for (let k = 0; k < 7; k++) { const [px, pz] = spot(1.2), a = rnd() * TAU, L = 0.2 + rnd() * 0.18, e = [Math.cos(a) * L, Math.sin(a) * L];
          S.tube([[px - e[0], y + 0.03, pz - e[1]], [px + e[0], y + 0.03, pz + e[1]]], 0.028, 0.024, bone, { res: 0.014 });
          for (const sd of [-1, 1]) for (const o of [-1, 1]) S.ball([px + sd * e[0] * 1.06 - o * e[1] * 0.12, y + 0.04, pz + sd * e[1] * 1.06 + o * e[0] * 0.12], [0.035, 0.035, 0.035], bone, { res: 0.013 }); }
        for (let k = 0; k < 10; k++) { const [px, pz] = spot(1.2); S.ball([px, y + 0.03, pz], [0.05, 0.035, 0.05], bone, { res: 0.014 }); B.iso(px, y + 0.08, pz, 0.018, P(55), 2.6, {}); } }
      if (th === 'pantano') { for (let k = 0; k < 4; k++) { const [px, pz] = spot(); const pr = 0.3 + rnd() * 0.3; for (let q = 0; q < 90; q++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * pr; B.disc(px + Math.cos(a) * d * 1.3, y + 0.03, pz + Math.sin(a) * d, [0, 1, 0], 0.04, 0.005, P(q % 3 ? 15 : 8), 2.2, {}); }
          for (let q = 0; q < 30; q++) { const a = rnd() * TAU, d = pr + rnd() * 0.15; for (let h2 = 0; h2 < 3; h2++) B.iso(px + Math.cos(a) * d * 1.3, y + 0.05 + h2 * 0.08, pz + Math.sin(a) * d, 0.03, P([9, 10, 11, 12][(rnd() * 4) | 0]), 2.4, {}); } }
        for (let k = 0; k < 2; k++) { const [px, pz] = spot(); S.tube([[px, y, pz], [px, y + 0.6, pz]], 0.025, 0.025, woodM, { res: 0.02 }); S.ball([px, y + 0.66, pz], [0.05, 0.07, 0.05], emAmb, { res: 0.02 }); } }
      if (th === 'circulo') { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + 0.2, px = x + Math.cos(a) * r * 0.7, pz = z + Math.sin(a) * r * 0.63, h = 0.6 + (k % 3) * 0.25; if (Math.hypot(px - (x - r * 0.5), pz - (z + r * 0.35)) < 1.0) continue; S.tube([[px, y, pz], [px, y + h, pz]], 0.15, 0.13, stone, { res: 0.035 }); ISLET_COLL.push({ c: [px, pz, 0.17], top: y + h }); } }
      if (th === 'mano') { for (let k = 0; k < 4; k++) { const [px, pz] = spot(1.8), h = 0.4 + rnd() * 0.5; S.tube([[px, y, pz], [px + (rnd() - 0.5) * 0.15, y + h, pz]], 0.09, 0.07, greenSt, { res: 0.025 }); S.ball([px, y + h, pz], [0.08, 0.06, 0.08], greenSt, { res: 0.02 }); ISLET_COLL.push({ c: [px, pz, 0.1], top: y + h }); } } }
    if (th === 'molino') { const tx = x + 0.35, tz = z - 0.3; S.lathe([tx, y, tz], 1.15, [0.34, 0.22], blueSt, { res: 0.04 }); S.lathe([tx, y + 1.15, tz], 0.36, [0.27, 0.02], woodM, { res: 0.035 });
      for (let b = 0; b < 4; b++) { const a = b / 4 * TAU; S.box([tx + Math.cos(a) * 0.38, y + 1.0 + Math.sin(a) * 0.38, tz + 0.3], [Math.abs(Math.cos(a)) * 0.3 + 0.05, Math.abs(Math.sin(a)) * 0.3 + 0.05, 0.015], woodM, { res: 0.025, tag: 'mill' + th }); }
      for (let k = 0; k < 3; k++) S.box([x - 0.5 + k * 0.32, y + 0.05, z + 0.45], [0.12, 0.06, 0.32], { r: [46, 47, 48, 49] }, { res: 0.035 });
      ISLET_COLL.push({ c: [tx, tz, 0.36], top: y + 1.5 }); }
    if (th === 'hueso') { // cráneo de bestia con cuernos, cuencas que brillan, dientes y mandíbula; y un costillar con su columna
      const cx = x + 0.15, cz = z - 0.35, bD = { r: [53, 54, 55, 58] }, holeM = { r: [29, 1, 2] };
      S.ball([cx, y + 0.48, cz], [0.42, 0.36, 0.38], bone, { res: 0.026 }); S.ball([cx + 0.24, y + 0.62, cz], [0.24, 0.1, 0.38], bone, { res: 0.024 });
      S.ball([cx + 0.6, y + 0.34, cz], [0.38, 0.17, 0.22], bone, { res: 0.024 }); S.ball([cx + 0.92, y + 0.3, cz], [0.12, 0.12, 0.17], bone, { res: 0.02 });
      for (const sd of [-1, 1]) { S.ball([cx + 0.38, y + 0.53, cz + sd * 0.19], [0.1, 0.1, 0.1], holeM, { res: 0.016 }); for (let k = 0; k < 4; k++) B.iso(cx + 0.44, y + 0.53 + (k % 2) * 0.02, cz + sd * 0.19 + (k > 1 ? 0.02 : -0.02), 0.028, P(k ? 57 : 39), 2.6, { em: true });
        S.ball([cx + 1.0, y + 0.34, cz + sd * 0.06], [0.04, 0.05, 0.035], holeM, { res: 0.012 });
        S.ball([cx - 0.02, y + 0.44, cz + sd * 0.36], [0.16, 0.14, 0.06], holeM, { res: 0.016 });
        S.tube([[cx + 0.05, y + 0.72, cz + sd * 0.26], [cx - 0.12, y + 0.98, cz + sd * 0.5], [cx - 0.45, y + 1.12, cz + sd * 0.62], [cx - 0.68, y + 1.38, cz + sd * 0.5], [cx - 0.72, y + 1.6, cz + sd * 0.36]], 0.1, 0.012, bD, { res: 0.02, bump: [0.012, 7] });
        for (let k = 0; k < 7; k++) { const tx = cx + 0.32 + k * 0.09; S.tube([[tx, y + 0.22, cz + sd * (0.17 - k * 0.012)], [tx + 0.01, y + 0.08, cz + sd * (0.16 - k * 0.012)]], 0.025, 0.006, { r: [58, 39] }, { res: 0.01 }); }
        S.tube([[cx - 0.05, y + 0.1, cz + sd * 0.3], [cx + 0.35, y + 0.06, cz + sd * 0.24], [cx + 0.85, y + 0.05, cz + sd * 0.15]], 0.06, 0.04, bone, { res: 0.018 });
        for (let k = 0; k < 6; k++) { const tx = cx + 0.4 + k * 0.08; S.tube([[tx, y + 0.08, cz + sd * (0.2 - k * 0.012)], [tx, y + 0.18, cz + sd * (0.2 - k * 0.012)]], 0.022, 0.005, { r: [58, 39] }, { res: 0.01 }); } }
      for (let k = 0; k < 40; k++) { const u = k / 40; B.iso(cx - 0.1 + u * 0.35, y + 0.82 - u * 0.12 + Math.sin(u * 20) * 0.012, cz + 0.08 + Math.sin(u * 7) * 0.05, 0.012, P(53), 2.6, {}); }
      for (let k = 0; k < 120; k++) { const a = rnd() * TAU, e = Math.sqrt(rnd()); B.iso(cx + Math.cos(a) * e * 0.35, y + 0.84 - e * 0.1, cz + Math.sin(a) * e * 0.33, 0.02, P(rnd() < 0.7 ? 39 : 58), 2.6, {}); }
      ISLET_COLL.push({ c: [cx + 0.1, cz, 0.45], top: y + 0.85 }, { c: [cx + 0.75, cz, 0.25], top: y + 0.48 });
      // costillar: columna medio enterrada con apófisis y costillas que se cierran en arco
      const sp0 = [x + 0.35, z + 1.25], sp1 = [x + 1.85, z + 0.55], NV = 11;
      for (let k = 0; k < NV; k++) { const u = k / (NV - 1), vx = lerp(sp0[0], sp1[0], u), vz = lerp(sp0[1], sp1[1], u) + Math.sin(u * 3) * 0.08, vy = y + 0.06 - u * 0.03;
        S.ball([vx, vy, vz], [0.075 - u * 0.025, 0.06, 0.075 - u * 0.025], bone, { res: 0.015 }); S.tube([[vx, vy + 0.04, vz], [vx - 0.02, vy + 0.16 - u * 0.05, vz]], 0.025, 0.008, bone, { res: 0.01 });
        if (k > 0 && k < 9) { const R = 0.55 - Math.abs(k - 3.5) * 0.06, dx = sp1[0] - sp0[0], dz = sp1[1] - sp0[1], dl = Math.hypot(dx, dz), nx = -dz / dl, nz = dx / dl;
          for (const sd of [-1, 1]) { const pts = []; for (let q = 0; q <= 6; q++) { const t2 = q / 6 * 0.88, lat = Math.sin(t2 * Math.PI) * R * 0.85 + (1 - t2) * 0.05, hh = (1 - Math.cos(t2 * Math.PI)) * 0.5 * R * 1.35; pts.push([vx + nx * sd * lat, vy + hh, vz + nz * sd * lat]); }
            S.tube(pts, 0.032, 0.014, bone, { res: 0.013 }); } } }
      ISLET_COLL.push({ c: [x + 1.1, z + 0.9, 0.35], top: y + 0.7 }); }
    if (th === 'pantano') { const hx = x + 0.3, hz = z - 0.35;
      for (const [sx, sz] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) S.tube([[hx + sx, y - 0.1, hz + sz], [hx + sx * 0.9, y + 0.45, hz + sz * 0.9]], 0.03, 0.03, woodM, { res: 0.02 });
      S.box([hx, y + 0.47, hz], [0.34, 0.03, 0.3], woodM, { res: 0.025 }); S.lathe([hx, y + 0.5, hz], 0.42, [0.26, 0.22], greenSt, { res: 0.03 }); S.lathe([hx, y + 0.92, hz], 0.55, [0.36, 0.02], { r: [9, 10, 11, 12] }, { res: 0.03 });
      S.tube([[hx, y + 1.42, hz], [hx + 0.12, y + 1.55, hz - 0.06], [hx + 0.2, y + 1.5, hz]], 0.03, 0.01, { r: [9, 10, 11] }, { res: 0.02 });
      S.box([hx, y + 0.7, hz + 0.24], [0.06, 0.08, 0.01], emAmb, { res: 0.015 }); S.box([hx + 0.2, y + 0.72, hz + 0.16], [0.05, 0.06, 0.01], emAmb, { res: 0.015 });
      ISLET_COLL.push({ box: [hx - 0.36, hx + 0.36, hz - 0.32, hz + 0.32], top: y + 0.5 }); }
    if (th === 'circulo') { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, px = x + Math.cos(a) * 0.95, pz = z + Math.sin(a) * 0.85, h = 0.5 + (k % 3) * 0.2; S.tube([[px, y, pz], [px, y + h, pz]], 0.13, 0.12, stone, { res: 0.03 }); ISLET_COLL.push({ c: [px, pz, 0.15], top: y + h }); }
      S.box([x, y + 0.18, z], [0.22, 0.18, 0.22], stone, { res: 0.03, rd: 0.02 }); S.tube([[x, y + 0.36, z], [x, y + 0.66, z]], 0.09, 0.01, emCry, { res: 0.02 }); ISLET_COLL.push({ c: [x, z, 0.28], top: y + 0.38 }); }
    if (th === 'mano') { for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI; S.box([x - 0.3 + Math.cos(a) * 0.75, y + Math.sin(a) * 1.05, z - 0.4], [0.1, 0.1, 0.12], greenSt, { res: 0.03 }); }
      S.box([x + 0.25, y + 0.45, z + 0.1], [0.2, 0.25, 0.07], greenSt, { res: 0.03 }); for (let f = 0; f < 4; f++) S.tube([[x + 0.12 + f * 0.09, y + 0.7, z + 0.1], [x + 0.1 + f * 0.11, y + 0.95 + (f % 2) * 0.08, z + 0.1]], 0.035, 0.03, greenSt, { res: 0.02 });
      S.ball([x + 0.25, y + 0.47, z + 0.17], [0.09, 0.09, 0.03], { r: [14, 58, 39] }, { res: 0.015 }); S.ball([x + 0.25, y + 0.47, z + 0.2], [0.04, 0.04, 0.01], emAmb, { res: 0.012 });
      for (const [cx, cz] of [[-0.8, 0.5], [0.9, -0.3]]) S.tube([[x + cx, y, z + cz], [x + cx, y + 0.35, z + cz]], 0.12, 0.11, greenSt, { res: 0.03 });
      ISLET_COLL.push({ c: [x + 0.25, z + 0.1, 0.25], top: y + 1.0 }); }
    if (th === 'barro') { // charcas de barro, corral de madera, abrevadero, pocilga y paja
      for (const [px, pz, pr] of MUD.pools) { for (let gz = -pr; gz <= pr; gz += 0.055) for (let gx = -pr * 1.2; gx <= pr * 1.2; gx += 0.055) { const e = Math.hypot(gx / 1.2, gz) / pr; if (e > 1.05) continue; const jx = px + gx + (rnd() - 0.5) * 0.03, jz = pz + gz / 1.2 + (rnd() - 0.5) * 0.03;
          B.disc(jx, y + 0.012, jz, [0, 1, 0], 0.045, 0.006, P(e > 0.85 ? (rnd() < 0.5 ? 18 : 20) : rnd() < 0.06 ? 19 : rnd() < 0.5 ? 16 : 17), 2.6, {}); if (e < 0.8 && rnd() < 0.015) B.iso(jx, y + 0.03, jz, 0.018, P(rnd() < 0.5 ? 19 : 59), 2.6, {}); }
        for (let q = 0; q < 26; q++) { const a = rnd() * TAU, d = pr * (1 + rnd() * 0.25); B.iso(px + Math.cos(a) * d * 1.2, y + 0.03, pz + Math.sin(a) * d, 0.03, P([20, 21, 17][(rnd() * 3) | 0]), 2.6, {}); } }
      const [pcx, pcz, pR] = MUD.pen, NP = 22, gapA = Math.atan2((z + r * 0.35) - pcz, (x - r * 0.5) - pcx);
      for (let k = 0; k < NP; k++) { const a = k / NP * TAU, a2 = (k + 1) / NP * TAU, da = Math.abs(((a - gapA + Math.PI * 3) % TAU) - Math.PI); if (da < 0.35) continue;
        const px = pcx + Math.cos(a) * pR, pz = pcz + Math.sin(a) * pR * 0.9, qx = pcx + Math.cos(a2) * pR, qz = pcz + Math.sin(a2) * pR * 0.9;
        S.tube([[px, y - 0.02, pz], [px, y + 0.34, pz]], 0.03, 0.026, woodM, { res: 0.02 }); ISLET_COLL.push({ c: [px, pz, 0.05], top: y + 0.34 });
        if (Math.abs(((a2 - gapA + Math.PI * 3) % TAU) - Math.PI) >= 0.35) for (const hh of [0.14, 0.28]) S.tube([[px, y + hh, pz], [qx, y + hh + (rnd() - 0.5) * 0.03, qz]], 0.017, 0.017, woodM, { res: 0.018 }); }
      { const tx = pcx + 0.5, tz = pcz + 0.9; S.box([tx, y + 0.08, tz], [0.32, 0.08, 0.12], woodM, { res: 0.025 }); for (let gx = -0.27; gx <= 0.27; gx += 0.04) for (let gz = -0.07; gz <= 0.07; gz += 0.04) B.disc(tx + gx, y + 0.165, tz + gz, [0, 1, 0], 0.03, 0.004, P(rnd() < 0.3 ? 52 : 56), 2.6, {}); ISLET_COLL.push({ box: [tx - 0.34, tx + 0.34, tz - 0.14, tz + 0.14], top: y + 0.17 }); }
      { const hx = x - 1.3, hz = z - 2.05; S.box([hx, y + 0.28, hz], [0.42, 0.28, 0.32], { r: [20, 21, 59, 19] }, { res: 0.03, rd: 0.02 }); S.lathe([hx, y + 0.56, hz], 0.32, [0.58, 0.02], { r: [46, 47, 48, 49] }, { res: 0.03 });
        S.box([hx + 0.1, y + 0.16, hz + 0.33], [0.13, 0.16, 0.01], { r: [1, 29] }, { res: 0.02 }); ISLET_COLL.push({ box: [hx - 0.44, hx + 0.44, hz - 0.34, hz + 0.34], top: y + 0.88 }); }
      for (let k = 0; k < 3; k++) { const [px, pz] = spotX(); S.lathe([px, y, pz], 0.2, [0.17, 0.15], { r: [46, 47, 48, 49] }, { res: 0.035 }); ISLET_COLL.push({ c: [px, pz, 0.18], top: y + 0.2 }); }
      for (let k = 0; k < 160; k++) { const [px, pz] = spotX(1.2); B.iso(px, y + 0.03 + rnd() * 0.06, pz, 0.024, P([47, 48, 49, 46, 13][(rnd() * 5) | 0]), 2.4, {}); } }
    if (th === 'agua') { // laguna transparente con fondo, corales, nenúfares, palmeras, muelle y cascadas
      const L = LAGOON;
      for (let gz = -L.r; gz <= L.r; gz += 0.05) for (let gx = -L.r; gx <= L.r; gx += 0.05) { const e = Math.hypot(gx / L.r, gz / (L.r * 0.85)); if (e > 1.06) continue; const jx = L.x + gx + (rnd() - 0.5) * 0.02, jz = L.z + gz + (rnd() - 0.5) * 0.02;
        B.disc(jx, y + 0.01, jz, [0, 1, 0], 0.042, 0.005, P(e > 0.93 ? (rnd() < 0.5 ? 38 : 49) : e > 0.8 ? 52 : e > 0.55 ? 15 : 8), 2.6, {});
        if (e < 0.94 && rnd() < 0.62) B.disc(jx, y + 0.06, jz, [0, 1, 0], 0.05, 0.004, P(rnd() < 0.06 ? 57 : e > 0.7 ? 52 : 56), 0.5, {}); }
      for (let q = 0; q < 70; q++) { const a = rnd() * TAU, e = Math.sqrt(rnd()) * 0.85; B.iso(L.x + Math.cos(a) * e * L.r, y + 0.065, L.z + Math.sin(a) * e * L.r * 0.85, 0.014, P(rnd() < 0.5 ? 39 : 57), 2.2, { em: true }); }
      for (let q = 0; q < 160; q++) { const a = rnd() * TAU, e = 0.96 + rnd() * 0.08; B.iso(L.x + Math.cos(a) * e * L.r, y + 0.05, L.z + Math.sin(a) * e * L.r * 0.85, 0.022, P(rnd() < 0.6 ? 39 : 57), 2.4, {}); }
      for (let c = 0; c < 9; c++) { const a = rnd() * TAU, e = 0.25 + rnd() * 0.55, cx = L.x + Math.cos(a) * e * L.r, cz = L.z + Math.sin(a) * e * L.r * 0.85, col = [30, 37, 46, 32, 51][c % 5];
        for (let q = 0; q < 14; q++) { const h = rnd() * 0.045; B.iso(cx + (rnd() - 0.5) * 0.1, y + 0.015 + h, cz + (rnd() - 0.5) * 0.1, 0.016, P(h > 0.03 ? 39 : col), 2.6, {}); } }
      for (let c = 0; c < 7; c++) { const a = rnd() * TAU, e = 0.3 + rnd() * 0.55, cx = L.x + Math.cos(a) * e * L.r, cz = L.z + Math.sin(a) * e * L.r * 0.85, pr = 0.07 + rnd() * 0.05;
        for (let q = 0; q < 30; q++) { const b = rnd() * TAU, d = Math.sqrt(rnd()) * pr; if (Math.abs(((b - a + 9 * Math.PI) % TAU) - Math.PI) < 0.25) continue; B.disc(cx + Math.cos(b) * d, y + 0.068, cz + Math.sin(b) * d, [0, 1, 0], 0.022, 0.004, P(rnd() < 0.5 ? 12 : 13), 2.6, {}); }
        if (c % 2 === 0) for (let q = 0; q < 6; q++) B.iso(cx + Math.cos(q) * 0.02, y + 0.09 + (q % 2) * 0.01, cz + Math.sin(q) * 0.02, 0.016, P(q < 5 ? 63 : 49), 2.6, {}); }
      { const a = -0.59, ca = Math.cos(a), sa = Math.sin(a); // canal hasta el borde y muelle
        for (let d = L.r * 0.9; d < r * 1.1; d += 0.05) for (let w = -0.16; w <= 0.16; w += 0.05) { const px = L.x + ca * d - sa * w, pz = L.z + sa * d * 0.85 + ca * w; if (Math.hypot(px - x, (pz - z) / 0.9) > r * 0.97) continue; B.disc(px, y + 0.02, pz, [0, 1, 0], 0.04, 0.005, P(Math.abs(w) > 0.12 ? 38 : rnd() < 0.15 ? 57 : 56), 2.6, {}); } }
      { const a = 2.2, ca = Math.cos(a), sa = Math.sin(a); for (let k = 0; k < 7; k++) { const d = L.r * 1.05 - k * 0.13, px = L.x + ca * d, pz = L.z + sa * d * 0.85; S.box([px, y + 0.1, pz], [0.18, 0.015, 0.05], woodM, { res: 0.02 }); }
        for (const sd of [-1, 1]) { const d = L.r * 0.3, px = L.x + ca * d - sa * sd * 0.17, pz = L.z + sa * d * 0.85 + ca * sd * 0.17; S.tube([[px, y - 0.05, pz], [px, y + 0.2, pz]], 0.022, 0.022, woodM, { res: 0.018 }); } }
      const palm = (px, pz, h, lean) => { const tip = [px + lean[0], y + h, pz + lean[1]], pts = []; for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push([px + lean[0] * u * u, y + h * u, pz + lean[1] * u * u]); }
        S.tube(pts, 0.065, 0.045, { r: [59, 21, 60, 59] }, { res: 0.022, bump: [0.012, 9] }); ISLET_COLL.push({ c: [px, pz, 0.08], top: y + h });
        for (let f = 0; f < 7; f++) { const a = f / 7 * TAU + rnd() * 0.3, fp = [tip]; for (let k = 1; k <= 5; k++) { const u = k / 5; fp.push([tip[0] + Math.cos(a) * 0.55 * u, tip[1] + 0.12 * u - 0.38 * u * u, tip[2] + Math.sin(a) * 0.55 * u]); }
          S.tube(fp, 0.05, 0.012, { r: [12, 13, 14, 33] }, { res: 0.018 }); }
        for (let k = 0; k < 3; k++) S.ball([tip[0] + Math.cos(k * 2.1) * 0.06, tip[1] - 0.06, tip[2] + Math.sin(k * 2.1) * 0.06], [0.04, 0.04, 0.04], { r: [20, 21] }, { res: 0.015 }); };
      for (let k = 0; k < 3; k++) { const [px, pz] = spotX(L.r + 0.2); const out = Math.atan2(pz - z, px - x); palm(px, pz, 1.2 + rnd() * 0.4, [Math.cos(out) * 0.35, Math.sin(out) * 0.35]); }
      for (let k = 0; k < 14; k++) { const a = rnd() * TAU, e = 1.02 + rnd() * 0.08, px = L.x + Math.cos(a) * e * L.r, pz = L.z + Math.sin(a) * e * L.r * 0.85, h = 0.25 + rnd() * 0.25; S.tube([[px, y, pz], [px + (rnd() - 0.5) * 0.06, y + h, pz]], 0.012, 0.006, { r: [12, 13, 33] }, { res: 0.012 }); if (k % 3 === 0) S.ball([px, y + h - 0.05, pz], [0.018, 0.04, 0.018], { r: [21, 59] }, { res: 0.012 }); }
      for (let k = 0; k < 5; k++) { const [px, pz] = spotX(); for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; for (let t2 = 0; t2 < 3; t2++) B.iso(px + Math.cos(a) * (0.02 + t2 * 0.025), y + 0.02, pz + Math.sin(a) * (0.02 + t2 * 0.025), 0.018, P(k % 2 ? 46 : 30), 2.6, {}); } }
      // cascadas por el canto: se animan cambiando el color (ver updateFauna)
      G_CASC.i0 = B.count();
      for (const a of [-0.59, 1.1, 3.6]) { const ca = Math.cos(a), sa = Math.sin(a), ex = x + ca * r * 0.97, ez = z + sa * r * 0.9 * 0.97, tx = -sa, tz = ca;
        for (let dy = 0; dy < 3.6; dy += 0.045) { const f = dy / 3.6, out = 0.06 + dy * dy * 0.025; for (let w = -0.16; w <= 0.16; w += 0.05) B.iso(ex + ca * out + tx * w * (1 + f * 0.6) + (rnd() - 0.5) * 0.02, y + 0.02 - dy, ez + sa * out + tz * w * (1 + f * 0.6) + (rnd() - 0.5) * 0.02, 0.034 + f * 0.02, P(56), 2.4 * (1 - f * 0.75), { nd: true }); } }
      G_CASC.i1 = B.count(); }
  }
  for (const [cx, cz, rx, rz] of LOBES) {
    S.ball([cx, GY - 0.32, cz], [rx, 0.32, rz], grassM, { res: 0.085 });
  }
  // plaza de inicio: círculo de losas radiales con una rosa de los vientos y mojones con runas
  { const [sx0, sz0] = SPAWN, R0 = 1.05, flag = { r: [4, 5, 6, 7, 55, 58] };
    S.box([sx0, GY - 0.03, sz0], [R0 + 0.05, 0.04, R0 + 0.05], { r: [2, 3, 4] }, { res: 0.05, rd: 0.04 });
    for (let ring = 0; ring < 4; ring++) { const r0 = 0.18 + ring * 0.23, n = 6 + ring * 6;
      for (let k = 0; k < n; k++) { const a0 = (k + (ring % 2) * 0.5) / n * TAU, a1 = a0 + TAU / n, planes = [{ n: [0, 1, 0], d: 0.02 }, { n: [0, -1, 0], d: 0.03 }], am = (a0 + a1) / 2, rm = r0 + 0.11;
        planes.push({ n: [Math.cos(am), 0, Math.sin(am)], d: 0.1 }, { n: [-Math.cos(am), 0, -Math.sin(am)], d: 0.1 }, { n: [-Math.sin(a0 + 0.04), 0, Math.cos(a0 + 0.04)].map(v => -v), d: rm * Math.sin(TAU / n / 2) - 0.012 }, { n: [-Math.sin(a1 - 0.04), 0, Math.cos(a1 - 0.04)], d: rm * Math.sin(TAU / n / 2) - 0.012 });
        S.poly([sx0 + Math.cos(am) * rm, GY - 0.002, sz0 + Math.sin(am) * rm], planes, flag, { res: 0.03, rd: 0.012 }); } }
    S.lathe([sx0, GY - 0.01, sz0], 0.035, [0.17, 0.16], { r: [5, 6, 7, 58] }, { res: 0.025 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, L = k % 2 ? 0.13 : 0.16; for (let q = 0; q < 8; q++) { const u = q / 8; B.iso(sx0 + Math.cos(a) * L * u, GY + 0.032, sz0 + Math.sin(a) * L * u, 0.016 * (1 - u * 0.6), P(k % 2 ? 50 : 51), 2.6, { em: k % 2 === 0 }); } }
    for (let k = 0; k < 120; k++) { const a = k / 120 * TAU; B.iso(sx0 + Math.cos(a) * (R0 + 0.02), GY + 0.03, sz0 + Math.sin(a) * (R0 + 0.02), 0.022, P(k % 3 ? 12 : 13), 2.6, {}); }
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU, px = sx0 + Math.cos(a) * (R0 + 0.12), pz = sz0 + Math.sin(a) * (R0 + 0.12); if (Math.abs(((a - Math.atan2(PATH[1][1] - sz0, PATH[1][0] - sx0) + 9 * Math.PI) % TAU) - Math.PI) < 0.5 || Math.abs(((a - Math.atan2(PATH[16][1] - sz0, PATH[16][0] - sx0) + 9 * Math.PI) % TAU) - Math.PI) < 0.5) continue;
      S.tube([[px, GY - 0.02, pz], [px, GY + 0.3, pz]], 0.08, 0.06, { r: [3, 4, 5, 6] }, { res: 0.025, bump: [0.01, 5] }); B.iso(px + Math.cos(a) * 0.065, GY + 0.22, pz + Math.sin(a) * 0.065, 0.02, P(36), 2.6, { em: true }); B.iso(px, GY + 0.33, pz, 0.03, P(12), 2.6, {}); SPAWN_POSTS.push([px, pz]); } }
  // caminos: losas irregulares de piedra clara, al tresbolillo, con juntas de musgo y un bordillo de guijarros
  { const flag = { r: [4, 5, 6, 7, 55, 58] }, segs = [PATH.slice(0, 15), PATH.slice(15)];
    const stone = (cx, cz, ang, rx, rz) => { const planes = [{ n: norm([(rnd() - 0.5) * 0.12, 1, (rnd() - 0.5) * 0.12]), d: 0.022 }, { n: [0, -1, 0], d: 0.03 }], ns = 7;
      for (let k = 0; k < ns; k++) { const th2 = ang + k / ns * TAU + (rnd() - 0.5) * 0.4, c2 = Math.cos(th2 - ang), s2 = Math.sin(th2 - ang); planes.push({ n: [Math.cos(th2), 0, Math.sin(th2)], d: Math.hypot(rx * c2, rz * s2) * (0.82 + rnd() * 0.18) }); }
      S.poly([cx, GY - 0.004, cz], planes, flag, { res: 0.032, rd: 0.014 }); };
    for (const seg of segs) { let row = 0;
      for (let i = 0; i < seg.length - 1; i++) { const a = seg[i], b = seg[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let u = 0; u < L; u += 0.19, row++) { const f = u / L, pm = seg[Math.max(0, i - 1)], pn = seg[Math.min(seg.length - 1, i + 2)];
          const cx = a[0] + (b[0] - a[0]) * f, cz = a[1] + (b[1] - a[1]) * f, tx = lerp(b[0] - pm[0], pn[0] - a[0], f), tz = lerp(b[1] - pm[1], pn[1] - a[1], f), tl = Math.hypot(tx, tz) || 1, dx = tx / tl, dz = tz / tl, nx = -dz, nz = dx, ang = Math.atan2(dz, dx);
          const lanes = row % 2 ? [-0.2, 0.0, 0.2] : [-0.3, -0.1, 0.1, 0.3];
          if (Math.hypot(cx - SPAWN[0], cz - SPAWN[1]) < 1.15) continue;
          for (const off of lanes) { if (rnd() < 0.07) continue; const w = row % 2 ? 0.092 : 0.082, o2 = off + (rnd() - 0.5) * 0.03, along = (rnd() - 0.5) * 0.03; stone(cx + nx * o2 + dx * along, cz + nz * o2 + dz * along, ang + (rnd() - 0.5) * 0.35, 0.085 + rnd() * 0.02, w + rnd() * 0.015); }
          for (let k = 0; k < 4; k++) { const o2 = (rnd() - 0.5) * 0.72; B.iso(cx + nx * o2 + dx * (rnd() - 0.5) * 0.18, GY + 0.008, cz + nz * o2 + dz * (rnd() - 0.5) * 0.18, 0.018, P([11, 12, 13, 33, 18][(rnd() * 5) | 0]), 2.6, {}); }
          for (const sd of [-1, 1]) { if (rnd() < 0.7) B.iso(cx + nx * sd * (0.42 + rnd() * 0.05), GY + 0.018, cz + nz * sd * (0.42 + rnd() * 0.05), 0.022 + rnd() * 0.014, P([4, 5, 6, 55][(rnd() * 4) | 0]), 2.6, {}); if (rnd() < 0.2) for (let q = 0; q < 4; q++) B.iso(cx + nx * sd * 0.47 + (rnd() - 0.5) * 0.05, GY + 0.03 + q * 0.025, cz + nz * sd * 0.47 + (rnd() - 0.5) * 0.05, 0.016, P(q > 2 && rnd() < 0.4 ? 32 : [12, 13, 14][q % 3]), 2.6, {}); } } } } }
  // tierra de las calvas: discos de tierra y alguna piedrecita
  for (const [bx, bz, br] of BARE) for (let z = bz - br; z <= bz + br; z += 0.065) for (let x = bx - br; x <= bx + br; x += 0.065) { const jx = x + (rnd() - 0.5) * 0.04, jz = z + (rnd() - 0.5) * 0.04; if (!bareAt(jx, jz) || !inIsland(jx, jz, 0.95) || river(jx, jz).e < 1.15) continue;
    B.disc(jx, GY + 0.012, jz, [0, 1, 0], 0.042, 0.006, P(rnd() < 0.05 ? 59 : rnd() < 0.35 ? 21 : rnd() < 0.85 ? 20 : 3), 2.6, {}); if (rnd() < 0.03) B.iso(jx, GY + 0.03, jz, 0.025, P([4, 5, 6][(rnd() * 3) | 0]), 2.6, {}); }

  /* --- capilla en ruinas: sillares de piedra uno a uno, fachada con rosetón y espadaña, arcos apuntados, altar con velas y hiedra --- */
  { const SETS = [{ r: [3, 4, 5, 6] }, { r: [4, 5, 6, 7] }, { r: [2, 3, 4, 5] }, { r: [4, 5, 6, 55] }, { r: [3, 4, 5, 18] }, { r: [4, 5, 6, 58] }], light = { r: [5, 6, 7, 55] }, dk = { r: [2, 3, 4] };
    const blk = (x, y, z, hx, hy, hz, m) => S.box([x, y, z], [hx * 0.95, hy * 0.9, hz], m || SETS[(rnd() * SETS.length) | 0], { res: 0.04, rd: 0.016 });
    const bz = C[2] - 1.4, wy = WIN[1], CH_ = 0.17;
    // basamento y suelo de baldosas a dos tonos con huecos de musgo
    S.box([C[0], GY - 0.035, C[2] - 0.1], [1.72, 0.06, 1.42], dk, { res: 0.05, rd: 0.02 });
    for (let k = 0; k < 30; k++) { const t2 = k / 30, per = 2 * (3.44 + 2.84), d = t2 * per; let x, z; if (d < 3.44) { x = -1.72 + d; z = 1.32; } else if (d < 3.44 + 2.84) { x = 1.72; z = 1.32 - (d - 3.44); } else if (d < 6.88 + 2.84) { x = 1.72 - (d - 6.28); z = -1.52; } else { x = -1.72; z = -1.52 + (d - 9.72); } blk(C[0] + x, GY - 0.005, C[2] + z, 0.12, 0.04, 0.1, light); }
    for (let gz = -1.2; gz <= 1.28; gz += 0.042) for (let gx = -1.68; gx <= 1.68; gx += 0.042) { const ti = Math.floor((gx + 2) / 0.24), tj = Math.floor((gz + 2) / 0.24), fx2 = ((gx + 2) / 0.24) % 1, fz2 = ((gz + 2) / 0.24) % 1, h = hash(ti * 7 + 3, tj * 13 + 5);
      const joint = fx2 < 0.1 || fz2 < 0.1; if (h < 0.07) { if (rnd() < 0.7) B.disc(C[0] + gx, GY + 0.024, C[2] + gz, [0, 1, 0], 0.03, 0.005, P([11, 12, 13, 33][(rnd() * 4) | 0]), 2.6, {}); continue; }
      B.disc(C[0] + gx, GY + 0.026, C[2] + gz, [0, 1, 0], 0.03, 0.005, P(joint ? (rnd() < 0.35 ? 12 : 2) : (ti + tj) % 2 ? (h < 0.5 ? 5 : 6) : (h < 0.5 ? 3 : 4)), 2.6, {}); }
    // fachada: sillares al tresbolillo, hastial a dos aguas y hueco del rosetón
    const top = dx => 2.15 + (1.45 - Math.abs(dx)) * 0.55;
    for (let row = 0, y = GY + 0.02; y < 3.0; row++, y += CH_) { let x = -1.45 - (row % 2) * 0.15;
      while (x < 1.45) { const w = 0.24 + rnd() * 0.12, xa = Math.max(x, -1.45), xb = Math.min(x + w, 1.45), cx = (xa + xb) / 2; x += w;
        if (xb - xa < 0.06 || y + CH_ > top(cx) + 0.02 || Math.hypot(cx, y + CH_ / 2 - wy) < WR + 0.1) continue; blk(C[0] + cx, y + CH_ / 2, bz, (xb - xa) / 2, CH_ / 2, 0.17); } }
    for (const sd of [-1, 1]) for (let d = 0; d <= 1.45; d += 0.13) blk(C[0] + sd * d, top(d) + 0.05, bz, 0.075, 0.05, 0.2, light); // albardilla del hastial
    for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; blk(C[0] + Math.cos(a) * (WR + 0.06), wy + Math.sin(a) * (WR + 0.06), bz + 0.03, 0.05, 0.05, 0.19, light); } // marco del rosetón
    const arch = (cx, cz, alongX, hw, ys, R, frac, z0, sz, m) => { const off = R - hw, a1 = Math.acos(off / R); // arco apuntado de dovelas (frac < 1 = arco roto)
      for (const sd of [-1, 1]) { const n = Math.ceil(R * (Math.PI - a1) / 0.1); for (let k = 0; k <= n; k++) { const u = k / n; if (u > frac && sd > 0) break; if (sd < 0 && frac < 1 && u > frac * 0.4) break; const an = Math.PI - u * (Math.PI - a1), px = sd * -(off + R * Math.cos(an)), py = ys + R * Math.sin(an);
          if (alongX) blk(cx + px, py, cz, 0.05, 0.05, sz, m); else blk(cx, py, cz + px, sz, 0.05, 0.05, m); } } };
    arch(C[0], bz + 0.05, true, WR + 0.2, wy, (WR + 0.2) * 1.6, 1, 0, 0.2, light); // guardapolvo sobre el rosetón
    // espadaña con campana en lo alto del hastial
    { const yb = top(0) + 0.1; for (const sd of [-1, 1]) blk(C[0] + sd * 0.24, yb + 0.25, bz, 0.07, 0.25, 0.12); blk(C[0], yb + 0.55, bz, 0.33, 0.05, 0.14, light); arch(C[0], bz, true, 0.17, yb + 0.32, 0.25, 1, 0, 0.1, light);
      S.lathe([C[0], yb + 0.6, bz], 0.22, [0.2, 0.02], { r: [2, 3, 4] }, { res: 0.035 }); S.tube([[C[0], yb + 0.82, bz], [C[0], yb + 1.0, bz]], 0.015, 0.015, { r: [50, 48] }, { res: 0.012 }); S.box([C[0], yb + 0.94, bz], [0.06, 0.012, 0.012], { r: [50, 48] }, { res: 0.012 });
      S.lathe([C[0], yb + 0.1, bz], 0.17, [0.1, 0.05], { r: [21, 59, 50, 48] }, { res: 0.02 }); S.ball([C[0], yb + 0.09, bz], [0.02, 0.02, 0.02], { r: [59, 21] }, { res: 0.012 }); }
    for (const sd of [-1, 1]) for (const dx of [0.95, 1.5]) { blk(C[0] + sd * dx, GY + 0.6, bz - 0.3, 0.12, 0.6, 0.16); blk(C[0] + sd * dx, GY + 1.45, bz - 0.25, 0.1, 0.25, 0.12); blk(C[0] + sd * dx, GY + 1.75, bz - 0.22, 0.09, 0.05, 0.1, light); } // contrafuertes
    // muros laterales en ruinas, con una ventana ojival en el izquierdo
    for (const sd of [-1, 1]) { const prof = sd < 0 ? WALL_L : WALL_R, xw = C[0] + sd * 1.6;
      for (let row = 0, y = GY + 0.02; y < 2.2; row++, y += CH_) { let lz = -1.22 - (row % 2) * 0.14;
        while (lz < 1.05) { const w = 0.24 + rnd() * 0.12, za = Math.max(lz, -1.22), zb = Math.min(lz + w, 1.05), cz = (za + zb) / 2; lz += w;
          if (zb - za < 0.06 || y + CH_ > GY + prof(cz) + 0.02) continue; if (sd < 0 && Math.abs(cz + 0.75) < 0.2 && y + CH_ / 2 > GY + 0.72 && y + CH_ / 2 < GY + 1.3 + (0.2 - Math.abs(cz + 0.75)) * 1.4) continue;
          blk(xw, y + CH_ / 2, C[2] + cz, 0.16, CH_ / 2, (zb - za) / 2); } } }
    arch(C[0] - 1.6, C[2] - 0.75, false, 0.2, GY + 1.12, 0.3, 1, 0, 0.17, light); for (const dz of [-0.95, -0.55]) for (let y = GY + 0.72; y < GY + 1.12; y += 0.1) blk(C[0] - 1.6, y + 0.05, C[2] + dz, 0.17, 0.05, 0.03, light);
    // columnas con basa, fuste y capitel; arcos que las unen (alguno roto) y tambores caídos
    for (const [px, pz, h] of COLS) { const cx = C[0] + px, cz = C[2] + pz;
      blk(cx, GY + 0.06, cz, 0.17, 0.06, 0.17, light); S.lathe([cx, GY + 0.12, cz], 0.07, [0.15, 0.12], light, { res: 0.03 });
      S.tube([[cx, GY + 0.18, cz], [cx, GY + h - 0.12, cz]], 0.105, 0.095, { r: [4, 5, 6, 7] }, { res: 0.035, bump: [0.008, 8] });
      if (h > 1.5) { S.lathe([cx, GY + h - 0.12, cz], 0.1, [0.1, 0.17], light, { res: 0.028 }); blk(cx, GY + h + 0.0, cz, 0.19, 0.03, 0.19, light); }
      else for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; B.iso(cx + Math.cos(a) * 0.08, GY + h - 0.1 + (k % 3) * 0.03, cz + Math.sin(a) * 0.08, 0.04, P([4, 5, 6][k % 3]), 2.6, {}); }
      for (let k = 0; k < 26; k++) { const u = k / 26, a = u * 9 + px; if (rnd() < 0.8) B.iso(cx + Math.cos(a) * 0.115, GY + 0.2 + u * (h - 0.4), cz + Math.sin(a) * 0.115, 0.03, P([11, 12, 13, 14, 37][(rnd() * 5) | 0]), 2.6, {}); } }
    const ys = GY + 1.78; arch(C[0], C[2] - 0.55, true, 0.85, ys, 1.1, 1, 0, 0.1, light); arch(C[0] + 0.85, C[2] + 0.025, false, 0.575, ys, 0.75, 1, 0, 0.1, light); arch(C[0] - 0.85, C[2] + 0.025, false, 0.575, ys, 0.75, 0.45, 0, 0.1, light); arch(C[0], C[2] + 0.6, true, 0.85, ys, 1.1, 0.4, 0, 0.1, light);
    S.tube([[C[0] - 0.55, GY + 0.1, C[2] + 0.95], [C[0] - 0.22, GY + 0.1, C[2] + 1.05]], 0.1, 0.1, { r: [4, 5, 6, 7] }, { res: 0.035 }); S.tube([[C[0] - 1.05, GY + 0.1, C[2] + 0.98], [C[0] - 1.2, GY + 0.1, C[2] + 1.2]], 0.1, 0.1, { r: [4, 5, 6, 7] }, { res: 0.035 });
    // altar con mantel y velas
    { const az = bz + 0.48; blk(C[0], GY + 0.26, az, 0.42, 0.24, 0.17); S.box([C[0], GY + 0.53, az], [0.48, 0.03, 0.22], light, { res: 0.03, rd: 0.01 }); S.box([C[0], GY + 0.565, az], [0.3, 0.008, 0.235], { r: [26, 27, 28] }, { res: 0.02 }); S.box([C[0], GY + 0.47, az + 0.236], [0.3, 0.09, 0.006], { r: [26, 27, 28] }, { res: 0.02 });
      for (let k = 0; k < 9; k++) B.iso(C[0] - 0.24 + k * 0.06, GY + 0.395, az + 0.24, 0.012, P(50), 3, {});
      for (const [dx, hh] of [[-0.36, 0.12], [-0.22, 0.17], [0.2, 0.1], [0.34, 0.15], [0.05, 0.08]]) { S.tube([[C[0] + dx, GY + 0.56, az - 0.06], [C[0] + dx, GY + 0.56 + hh, az - 0.06]], 0.02, 0.02, { r: [38, 49] }, { res: 0.012 }); B.iso(C[0] + dx, GY + 0.59 + hh, az - 0.06, 0.016, P(31), 2.6, { em: true }); B.iso(C[0] + dx, GY + 0.61 + hh, az - 0.06, 0.01, P(49), 2.6, { em: true }); }
      for (const sd of [-1, 1]) { const x2 = C[0] + sd * 0.75; S.tube([[x2, GY + 0.03, az], [x2, GY + 0.75, az]], 0.018, 0.014, { r: [21, 59, 50] }, { res: 0.014 }); S.lathe([x2, GY + 0.03, az], 0.05, [0.08, 0.02], { r: [21, 59, 50] }, { res: 0.015 }); S.lathe([x2, GY + 0.75, az], 0.03, [0.03, 0.06], { r: [59, 50, 48] }, { res: 0.012 });
        S.tube([[x2, GY + 0.78, az], [x2, GY + 0.9, az]], 0.022, 0.022, { r: [38, 49] }, { res: 0.012 }); B.iso(x2, GY + 0.93, az, 0.02, P(31), 2.6, { em: true }); B.iso(x2, GY + 0.955, az, 0.012, P(49), 2.6, { em: true }); } }
    // hiedra colgando de la fachada y de los muros, con alguna flor
    const ivy = (x, y, z, nx, nz, len) => { let px = x, py = y; for (let k = 0; k < len / 0.035; k++) { px += (rnd() - 0.5) * 0.03; py -= 0.035; for (let q = 0; q < 2; q++) B.iso(px + (rnd() - 0.5) * 0.06 + nx * 0.02, py, z + (rnd() - 0.5) * 0.06 * (nx ? 1 : 0) + nz * 0.02 + (nx ? 0 : 0), 0.022, P(rnd() < 0.05 ? 37 : [11, 12, 13, 14, 33][(rnd() * 5) | 0]), 2.6, {}); } };
    for (const dx of [-1.25, -0.95, 0.85, 1.2, -0.3]) ivy(C[0] + dx, top(dx) - 0.05, bz + 0.2, 0, 1, 0.6 + rnd() * 1.1);
    for (const lz of [-1.1, -0.35, 0.4]) ivy(C[0] - 1.42, GY + WALL_L(lz) - 0.02, C[2] + lz, 1, 0, 0.3 + rnd() * 0.6);
    for (const lz of [-1.0, -0.5]) ivy(C[0] + 1.42, GY + WALL_R(lz) - 0.02, C[2] + lz, -1, 0, 0.2 + rnd() * 0.4); }

  /* --- santuario del teseracto --- */
  // pedestal del dado: plataforma con sillares tallados, grada, columna con anillo de oro, cuenco y cuatro garras de cristal
  { const tx = T[0], tz = T[2], lightS = { r: [5, 6, 7, 55] }, darkS = { r: [2, 3, 4, 5] }, gold = { r: [21, 59, 50, 48] };
    S.lathe([tx, GY - 0.02, tz], 0.07, [1.0, 0.97], darkS, { res: 0.04 });
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; S.box([tx + Math.cos(a) * 0.98, GY + 0.03, tz + Math.sin(a) * 0.98], [0.11, 0.055, 0.11], k % 2 ? lightS : stone, { res: 0.03, rd: 0.02 }); }
    S.lathe([tx, GY + 0.05, tz], 0.1, [0.74, 0.7], lightS, { res: 0.035 });
    for (let k = 0; k < 96; k++) { const a = k / 96 * TAU; B.iso(tx + Math.cos(a) * 0.73, GY + 0.11, tz + Math.sin(a) * 0.73, 0.016, P(k % 6 ? 51 : 36), 2.6, { em: true }); }
    S.lathe([tx, GY + 0.15, tz], 0.08, [0.46, 0.36], stone, { res: 0.03 });
    S.tube([[tx, GY + 0.22, tz], [tx, GY + 0.5, tz]], 0.3, 0.26, { r: [4, 5, 6, 7] }, { res: 0.03, bump: [0.02, 8] });
    S.lathe([tx, GY + 0.33, tz], 0.04, [0.31, 0.31], gold, { res: 0.018 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; for (let q = 0; q < 4; q++) B.iso(tx + Math.cos(a) * 0.3, GY + 0.39 + q * 0.025, tz + Math.sin(a) * 0.3, 0.015, P(q % 2 ? 51 : 62), 2.6, { em: true }); }
    S.lathe([tx, GY + 0.5, tz], 0.1, [0.3, 0.48], lightS, { res: 0.028 }); S.lathe([tx, GY + 0.6, tz], 0.025, [0.49, 0.47], gold, { res: 0.016 });
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, d = Math.sqrt(rnd()) * 0.38; B.disc(tx + Math.cos(a) * d, GY + 0.6, tz + Math.sin(a) * d, [0, 1, 0], 0.05, 0.008, P(rnd() < 0.5 ? 61 : 36), 1.6, { em: true }); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), pts = [];
      for (let q = 0; q <= 5; q++) { const u = q / 5, r = 0.46 + Math.sin(u * Math.PI) * 0.12 - u * 0.18, h = GY + 0.6 + u * 0.55; pts.push([tx + ca * r, h, tz + sa * r]); }
      S.tube(pts, 0.05, 0.015, gold, { res: 0.016 }); const tp = pts[5]; S.tube([tp, [tp[0] - ca * 0.04, tp[1] + 0.16, tp[2] - sa * 0.04]], 0.04, 0.005, crys, { res: 0.014 }); } }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3, r = 1.25 + (k % 2) * 0.25, x = T[0] + Math.cos(a) * r, z = T[2] + Math.sin(a) * r, h = 0.45 + rnd() * 0.6; S.tube([[x, GY - 0.05, z], [x + (Math.cos(a)) * 0.15, GY + h, z + Math.sin(a) * 0.15]], 0.13 + rnd() * 0.05, 0.02, crys, { res: 0.04 }); }

  /* --- pinos oscuros, cada uno distinto --- */
  const pine = { r: [9, 10, 11, 12] }, bark = { r: [16, 20, 17, 21] }, deadM = { r: [16, 17, 18, 19] };
  for (const [x, z, sc] of TREES) {
    const h = (2.0 + rnd() * 1.1) * sc, lean = [(rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25];
    S.tube([[x, GY - 0.05, z], [x + lean[0], GY + h * 0.85, z + lean[1]]], 0.11 * sc + 0.03, 0.03, bark, { res: 0.045 });
    const tiers = 4 + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers, y = GY + h * (0.18 + f * 0.7), r = (0.62 - f * 0.44) * sc * (0.9 + rnd() * 0.25);
      S.lathe([x + lean[0] * f + (rnd() - 0.5) * 0.08, y, z + lean[1] * f + (rnd() - 0.5) * 0.08], h * 0.34 * (1 - f * 0.25), [r, 0.02], pine, { res: 0.09, bump: [0.07, 5] });
    }
  }
  for (const [x, z] of DEAD) {
    const h = 1.6 + rnd() * 0.6; S.tube([[x, GY - 0.05, z], [x + 0.1, GY + h, z - 0.05]], 0.1, 0.03, deadM, { res: 0.045 });
    for (let b = 0; b < 4; b++) { const a = rnd() * TAU, y = GY + h * (0.45 + b * 0.13), l = 0.5 - b * 0.08, ty = y + 0.25 + rnd() * 0.2; S.tube([[x + 0.03 * b, y, z], [x + Math.cos(a) * l, ty, z + Math.sin(a) * l]], 0.035, 0.008, deadM, { res: 0.035 }); if (b === 1 || b === 2) DEAD_TIPS.push([x + Math.cos(a) * l * 0.85, ty - 0.03, z + Math.sin(a) * l * 0.85]); }
  }
  const cap = K.light.capture(B, S);
  S.bake();
  /* --- farolillos colgando de las ramas de los árboles muertos (se balancean con el viento) --- */
  DEAD_TIPS.forEach(([x, y, z], k) => rig.own('lan' + k, () => { for (let q = 0; q < 8; q++) B.iso(x, y - q * 0.022, z, 0.008, P(q % 2 ? 4 : 50), 2.6, {});
    const cy = y - 0.26; for (const sd of [-1, 1]) for (const sz of [-1, 1]) for (let q = 0; q < 6; q++) B.iso(x + sd * 0.045, cy - 0.05 + q * 0.02, z + sz * 0.045, 0.011, P(1), 2.6, {});
    for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; B.iso(x + Math.cos(a) * 0.05, cy + 0.065, z + Math.sin(a) * 0.05, 0.016, P(q % 2 ? 2 : 50), 2.6, {}); B.iso(x + Math.cos(a) * 0.045, cy - 0.065, z + Math.sin(a) * 0.045, 0.014, P(2), 2.6, {}); }
    B.iso(x, cy + 0.085, z, 0.02, P(50), 2.6, {}); for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; B.iso(x + Math.cos(a) * 0.028, cy + (q % 3 - 1) * 0.02, z + Math.sin(a) * 0.028, 0.026, P(q % 3 ? 31 : 47), 2.4, { em: true }); } B.iso(x, cy, z, 0.03, P(49), 2.6, { em: true }); }));
  /* --- fauna de las islitas: cada bicho es una pieza del rig que se mueve entera (alas aparte) --- */
  CRE.length = 0;
  { const pinkM = { r: [63, 63, 63, 38] }, blk = { r: [1, 2, 29, 2] }, wht = { r: [38, 39, 39] };
    const at = (H, s) => (dx, dy, dz) => [H[0] + dx * s, H[1] + dy * s, H[2] + dz * s];
    const pig = (s, M, kind) => (H, tag) => { const A = at(H, s), o = { res: Math.max(0.015, 0.02 * s), tag };
      S.ball(A(0, 0.16, 0), [0.13 * s, 0.11 * s, 0.18 * s], M, o); S.ball(A(0, 0.19, 0.17), [0.09 * s, 0.085 * s, 0.08 * s], M, o);
      S.ball(A(0, 0.17, 0.245), [0.045 * s, 0.038 * s, 0.025 * s], kind === 'boar' || kind === 'boarlet' ? { r: [21, 59] } : { r: [63, 38] }, o);
      for (const sx of [-1, 1]) { S.ball(A(sx * 0.06, 0.265, 0.15), [0.03 * s, 0.038 * s, 0.012 * s], M, o); for (const sz of [-1, 1]) S.box(A(sx * 0.07, 0.045, sz * 0.1), [0.026 * s, 0.045 * s, 0.026 * s], M, o); }
      rig.own(tag, () => { for (const sx of [-1, 1]) { B.iso(...A(sx * 0.042, 0.225, 0.235), 0.014 * s, P(29), 3, {}); B.iso(...A(sx * 0.016, 0.17, 0.272), 0.01 * s, P(kind === 'pig' || kind === 'piglet' ? 26 : 1), 3, {}); }
        if (kind === 'boar') { for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) B.iso(...A(sx * 0.045, 0.15 + k * 0.014, 0.25 + k * 0.008), 0.011 * s, P(38), 3, {}); for (let k = 0; k < 12; k++) B.iso(...A(0, 0.275 + Math.sin(k / 11 * Math.PI) * 0.02, -0.15 + k * 0.03), 0.02 * s, P(k % 2 ? 1 : 20), 3, {}); }
        else if (kind === 'boarlet') { for (const sx of [-0.05, 0, 0.05]) for (let k = 0; k < 9; k++) B.iso(...A(sx, 0.265 - Math.abs(sx) * 0.4, -0.14 + k * 0.034), 0.016 * s, P(sx ? 60 : 38), 3, {}); }
        else for (let k = 0; k < 7; k++) { const a = k * 1.2; B.iso(...A(Math.cos(a) * 0.022, 0.22 + Math.sin(a) * 0.022, -0.185 - k * 0.005), 0.012 * s, P(63), 3, {}); } }); };
    const hen = (H, tag) => { const A = at(H, 1), o = { res: 0.015, tag };
      S.ball(A(0, 0.1, 0), [0.065, 0.065, 0.085], wht, o); S.ball(A(0, 0.18, 0.06), [0.04, 0.045, 0.04], wht, o); S.ball(A(0, 0.15, -0.08), [0.028, 0.06, 0.03], wht, o);
      for (const sx of [-1, 1]) S.tube([A(sx * 0.025, 0.05, 0), A(sx * 0.025, 0, 0.01)], 0.008, 0.008, { r: [47, 48] }, o);
      rig.own(tag, () => { for (let k = 0; k < 3; k++) B.iso(...A(0, 0.228 + k * 0.006, 0.045 + k * 0.016), 0.015, P(28), 3, {}); B.iso(...A(0, 0.177, 0.105), 0.014, P(47), 3, {}); B.iso(...A(0, 0.155, 0.094), 0.011, P(28), 3, {}); for (const sx of [-1, 1]) B.iso(...A(sx * 0.032, 0.192, 0.083), 0.009, P(29), 3, {}); }); };
    const crow = (H, tag) => { const A = at(H, 1), o = { res: 0.014, tag };
      S.ball(A(0, 0.09, 0), [0.05, 0.05, 0.085], blk, o); S.ball(A(0, 0.15, 0.065), [0.038, 0.038, 0.04], blk, o); S.box(A(0, 0.1, -0.1), [0.03, 0.008, 0.05], blk, o);
      for (const sx of [-1, 1]) S.tube([A(sx * 0.018, 0.045, 0), A(sx * 0.018, 0, 0.012)], 0.006, 0.006, { r: [4, 5] }, o);
      for (const sd of [-1, 1]) S.box(A(sd * 0.085, 0.1, -0.005), [0.05, 0.007, 0.055], { r: [1, 2, 53] }, { res: 0.013, tag: tag + (sd < 0 ? 'L' : 'R') });
      rig.own(tag, () => { for (let k = 0; k < 3; k++) B.iso(...A(0, 0.145, 0.1 + k * 0.014), 0.012 - k * 0.002, P(5), 3, {}); for (const sx of [-1, 1]) B.iso(...A(sx * 0.026, 0.16, 0.09), 0.008, P(50), 3, { em: true }); }); };
    const frog = (H, tag) => { const A = at(H, 1), o = { res: 0.014, tag }, g = { r: [12, 13, 33] };
      S.ball(A(0, 0.05, 0), [0.07, 0.045, 0.075], g, o); for (const sx of [-1, 1]) { S.ball(A(sx * 0.035, 0.09, 0.045), [0.022, 0.022, 0.022], { r: [33, 49] }, o); S.box(A(sx * 0.065, 0.025, -0.035), [0.025, 0.02, 0.045], g, o); S.box(A(sx * 0.045, 0.02, 0.06), [0.014, 0.02, 0.014], g, o); }
      rig.own(tag, () => { for (const sx of [-1, 1]) B.iso(...A(sx * 0.038, 0.1, 0.064), 0.011, P(29), 3, {}); for (let x2 = -0.04; x2 <= 0.04; x2 += 0.01) B.iso(...A(x2, 0.045, 0.074), 0.006, P(26), 3, {}); for (let k = 0; k < 5; k++) B.iso(...A((k - 2) * 0.022, 0.093, -0.02), 0.009, P(14), 3, {}); }); };
    const bunny = (H, tag) => { const A = at(H, 1), o = { res: 0.014, tag }, g = { r: [55, 7, 58] };
      S.ball(A(0, 0.08, 0), [0.06, 0.065, 0.08], g, o); S.ball(A(0, 0.14, 0.065), [0.042, 0.042, 0.045], g, o); S.ball(A(0, 0.1, -0.08), [0.025, 0.025, 0.025], { r: [39] }, o);
      for (const sx of [-1, 1]) S.tube([A(sx * 0.016, 0.17, 0.055), A(sx * 0.026, 0.27, 0.035)], 0.015, 0.011, g, o);
      rig.own(tag, () => { for (const sx of [-1, 1]) { B.iso(...A(sx * 0.03, 0.15, 0.1), 0.009, P(29), 3, {}); B.iso(...A(sx * 0.022, 0.22, 0.05), 0.008, P(63), 3, {}); } B.iso(...A(0, 0.13, 0.11), 0.008, P(63), 3, {}); }); };
    const fly = (c1, c2) => (H, tag) => { const A = at(H, 1); rig.own(tag, () => { for (let k = 0; k < 5; k++) B.iso(...A(0, 0, -0.03 + k * 0.014), 0.008, P(29), 3, {}); });
      for (const sd of [-1, 1]) rig.own(tag + (sd < 0 ? 'L' : 'R'), () => { for (let q = 0; q < 26; q++) { const u = rnd(), v = rnd() - 0.4, lx = sd * (0.008 + u * 0.06), lz = v * 0.07 * (1 - u * 0.3); B.iso(...A(lx, 0, lz), 0.013, P(u > 0.7 ? c2 : c1), 2.4, { em: true }); } }); };
    const fish = (M, big) => (H, tag) => { const k = big ? 1.4 : 1, A = at(H, k), o = { res: 0.011 * k, tag };
      S.ball(A(0, 0, 0), [0.028, 0.034, 0.075], M, o); S.ball(A(0, 0, -0.085), [0.005, 0.03, 0.022], M, o); S.ball(A(0, 0.033, -0.01), [0.004, 0.014, 0.03], M, o);
      rig.own(tag, () => { for (const sx of [-1, 1]) B.iso(...A(sx * 0.02, 0.01, 0.05), 0.007, P(29), 3, {}); if (!big && M.r[0] === 46) for (const zz of [0.03, -0.02]) for (let yy = -0.025; yy <= 0.025; yy += 0.01) for (const sx of [-1, 1]) B.iso(...A(sx * 0.024, yy, zz), 0.008, P(39), 3, {}); }); };
    const duck = (H, tag, mal) => { const A = at(H, 1), o = { res: 0.014, tag }, M = mal ? { r: [59, 21, 60] } : wht;
      S.ball(A(0, 0.04, 0), [0.07, 0.05, 0.1], M, o); S.ball(A(0, 0.11, 0.07), [0.035, 0.038, 0.038], mal ? { r: [13, 14, 33] } : wht, o); S.ball(A(0, 0.1, 0.112), [0.02, 0.008, 0.024], { r: [47, 48] }, o); S.ball(A(0, 0.07, -0.1), [0.025, 0.03, 0.03], M, o);
      rig.own(tag, () => { for (const sx of [-1, 1]) B.iso(...A(sx * 0.026, 0.12, 0.09), 0.008, P(29), 3, {}); }); };
    const turtle = (H, tag) => { const A = at(H, 1), o = { res: 0.016, tag };
      S.ball(A(0, 0.05, 0), [0.11, 0.06, 0.13], { r: [12, 13, 14] }, o); S.ball(A(0, 0.04, 0.15), [0.035, 0.032, 0.04], { r: [33, 14] }, o);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(A(sx * 0.1, 0.02, sz * 0.08), [0.04, 0.01, 0.025], { r: [14, 33] }, o);
      rig.own(tag, () => { for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; B.iso(...A(Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.07), 0.018, P(k % 2 ? 47 : 59), 3, {}); } B.iso(...A(0, 0.112, 0), 0.02, P(47), 3, {}); for (const sx of [-1, 1]) B.iso(...A(sx * 0.02, 0.05, 0.18), 0.007, P(29), 3, {}); }); };
    const spotIn = (cx, cz, R, I, avoidWet) => { for (let k = 0; k < 60; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R, px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d * 0.9; const [gx, gz] = [I[0] - I[2] * 0.5, I[1] + I[2] * 0.35]; if (Math.hypot(px - gx, pz - gz) < 0.9 || (avoidWet && (inLagoon(px, pz) || inMud(px, pz)))) continue; if (ISLET_COLL.some(c => c.c ? Math.hypot(px - c.c[0], pz - c.c[1]) < c.c[2] + 0.15 : px > c.box[0] - 0.1 && px < c.box[1] + 0.1 && pz > c.box[2] - 0.1 && pz < c.box[3] + 0.1)) continue; return [px, pz]; } return [cx, cz]; };
    const add = (kind, I, H, build, o = {}) => { const tag = 'cr' + CRE.length; build(H, tag); const c = { tag, kind, isl: I, home: H.slice(), pos: H.slice(), yaw: 0, tgt: null, t: rnd() * 3, st: 'ground', ph: rnd() * TAU, snd: 2 + rnd() * 8, hop: 0, ...o }; CRE.push(c); return c; };
    for (const I of ISLETS) { const [x, z, r, y, th] = I, B0 = [x, z, r * 0.7];
      if (th === 'molino') for (let k = 0; k < 4; k++) { const [px, pz] = spotIn(x, z, r * 0.7, I, true); add('hen', I, [px, y, pz], hen, { b: B0, sp: 0.35 }); }
      if (th === 'hueso') for (let k = 0; k < 3; k++) { const [px, pz] = spotIn(x, z, r * 0.65, I, true); add('crow', I, [px, y, pz], crow, { b: B0, sp: 0.5, hopper: true, wing: 0.035, wy: 0.1 }); }
      if (th === 'pantano') for (let k = 0; k < 4; k++) { const [px, pz] = spotIn(x, z, r * 0.7, I, false); add('frog', I, [px, y, pz], frog, { b: B0, sp: 0.6, hopper: true }); }
      if (th === 'circulo') for (let k = 0; k < 3; k++) { const [px, pz] = spotIn(x, z, r * 0.6, I, true); add('bunny', I, [px, y, pz], bunny, { b: B0, sp: 0.9, hopper: true }); }
      if (th === 'mano') for (let k = 0; k < 5; k++) { const [px, pz] = spotIn(x, z, r * 0.6, I, true); add('fly', I, [px, y + 0.5 + rnd() * 0.4, pz], fly(...[[37, 51], [57, 34], [32, 47], [51, 36], [33, 57]][k]), { wing: 0.004, wy: 0, R: 0.6 + rnd() * 1.3, w: (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.4), c: [px, pz] }); }
      if (th === 'barro') { const [pcx, pcz, pR] = MUD.pen, PB = [pcx, pcz, pR * 0.82];
        const ma = add('pig', I, [pcx + 0.5, y, pcz + 0.2], pig(1, pinkM, 'pig'), { b: PB, sp: 0.4 }); add('pig', I, [pcx - 0.6, y, pcz - 0.4], pig(1.05, pinkM, 'pig'), { b: PB, sp: 0.38 });
        for (let k = 0; k < 3; k++) add('piglet', I, [pcx + 0.5 + (k - 1) * 0.25, y, pcz - 0.15], pig(0.58, pinkM, 'piglet'), { b: PB, sp: 0.55, follow: ma, fo: [(k - 1) * 0.22, -0.35 - (k % 2) * 0.15] });
        const bo = add('boar', I, [x - 1.6, y, z + 0.6], pig(1.12, { r: [20, 21, 59, 21] }, 'boar'), { b: [x - 0.6, z + 0.6, r * 0.55], sp: 0.45 });
        for (let k = 0; k < 2; k++) add('boarlet', I, [x - 1.6 + (k - 0.5) * 0.3, y, z + 0.3], pig(0.55, { r: [59, 21, 59] }, 'boarlet'), { b: [x - 0.6, z + 0.6, r * 0.55], sp: 0.6, follow: bo, fo: [(k - 0.5) * 0.3, -0.35] }); }
      if (th === 'agua') { const L = LAGOON, LB = [L.x, L.z, L.r * 0.7];
        const FM = [{ r: [46, 47] }, { r: [34, 57] }, { r: [32, 48] }, { r: [46, 47] }, { r: [51, 37] }];
        for (let k = 0; k < 5; k++) add('fish', I, [L.x, y + 0.03, L.z], fish(FM[k], false), { R: L.r * (0.25 + k * 0.13), w: (k % 2 ? -1 : 1) * (0.6 + rnd() * 0.5), a: rnd() * TAU });
        for (let k = 0; k < 2; k++) add('jumper', I, [L.x, y - 0.3, L.z], fish({ r: [56, 57, 52] }, true), { st: 'wait', t: 1 + rnd() * 4 });
        for (let k = 0; k < 2; k++) { const a = rnd() * TAU; add('duck', I, [L.x + Math.cos(a) * L.r * 0.4, y + 0.04, L.z + Math.sin(a) * L.r * 0.3], (H, tag) => duck(H, tag, k === 1), { b: LB, sp: 0.18 }); }
        add('turtle', I, [L.x - L.r * 0.3, y - 0.01, L.z + L.r * 0.2], turtle, { b: LB, sp: 0.12 }); } } }
  S.bake();

  /* --- rocas facetadas (K.facets): caras planas de 3-4 tonos, nada de 'blobs' --- */
  const hexOf = i => '#' + PAL[i].toString(16).padStart(6, '0');
  const ROCKPAL = 'stone', MOSS = 'moss', mossM = { r: [2, 3, 10, 11, 12] };
  G_ROCKS.length = 0;
  const facetRock = (x, y, z, rx, ry, rz, pal, cell) => { if (DBG.noRocks) return;
    const n = 9 + ((rnd() * 4) | 0), planes = [{ n: [0, -1, 0], d: ry * 0.55 }];
    for (let k = 0; k < n; k++) { const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u * 0.6), nv = norm([Math.cos(a) * q, Math.abs(u) * 0.9 + 0.1, Math.sin(a) * q]); planes.push({ n: nv, d: Math.hypot(nv[0] * rx, nv[1] * ry, nv[2] * rz) * (0.82 + rnd() * 0.18) }); }
    S.poly([x, y, z], planes, pal === MOSS ? mossM : rockPretty, { res: Math.max(0.024, Math.min(rx, ry, rz) * 0.28), rd: Math.min(rx, ry, rz) * 0.12 });
    // musgo por encima y piedrecitas alrededor
    if (rx > 0.1) { for (let k = 0, n = (rx * 60) | 0; k < n; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * rx * 0.6; if (rnd() < (pal === MOSS ? 0.9 : 0.35)) B.iso(x + Math.cos(a) * d, y + ry * 0.55 + (1 - d / rx) * ry * 0.25, z + Math.sin(a) * d * (rz / rx), 0.02, P([11, 12, 13, 33][(rnd() * 4) | 0]), 2.6, {}); }
      for (let k = 0; k < 5; k++) { const a = rnd() * TAU, d = rx * (1.05 + rnd() * 0.5); B.iso(x + Math.cos(a) * d, GY + 0.02, z + Math.sin(a) * d, 0.02 + rnd() * 0.015, P([4, 5, 6, 55][(rnd() * 4) | 0]), 2.6, {}); } }
  };
  const rockPretty = { r: [3, 4, 5, 6, 7, 55] };
  const okSpot = (x, z, r) => inIsland(x, z, 0.9) && !inChapel(x, z, 0.4) && !nearPath(x, z, r + 0.25) && river(x, z).e > 1.3 + r && Math.hypot(x - T[0], z - T[2]) > 1.8 + r && !TREES.some(([a, b]) => Math.hypot(x - a, z - b) < r + 0.4) && Math.hypot(x - SPAWN[0], z - SPAWN[1]) > 1.2;
  for (let k = 0, tries = 0; k < 16 && tries < 400; tries++) { const x = (rnd() - 0.5) * 20, z = (rnd() - 0.5) * 17, r = (0.28 + rnd() * 0.32) * 0.7; if (!okSpot(x, z, r)) continue; facetRock(x, GY + r * 0.35, z, r, r * 0.75, r * (0.8 + rnd() * 0.3), rnd() < 0.4 ? MOSS : ROCKPAL); G_ROCKS.push([x, z, r * 0.9]); if (rnd() < 0.6) { const a = rnd() * TAU; facetRock(x + Math.cos(a) * r * 1.2, GY + r * 0.12, z + Math.sin(a) * r * 1.2, r * 0.4, r * 0.3, r * 0.4); } k++; }
  for (let k = 0; k < RIV.length - 1; k++) {
    const [ax, az] = RIV[k], [bx, bz] = RIV[k + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let u = 0.3; u < L; u += 0.75) { const sg = rnd() < 0.5 ? -1 : 1, x = ax + (bx - ax) * u / L, z = az + (bz - az) * u / L, hw = river(x, z).hw, r = 0.1 + rnd() * 0.12, px = x + nx * sg * (hw + r * 0.6), pz = z + nz * sg * (hw + r * 0.6); if (!inIsland(px, pz, 0.95)) continue; facetRock(px, GY + r * 0.2, pz, r, r * 0.6, r * 0.9, rnd() < 0.5 ? MOSS : ROCKPAL, 0.045); }
  }
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rnd() * 0.3, r = POND[2] + 0.08; facetRock(POND[0] + Math.cos(a) * r, GY + 0.03, POND[1] + Math.sin(a) * r, 0.14 + rnd() * 0.08, 0.08, 0.13, rnd() < 0.5 ? MOSS : ROCKPAL, 0.045); }
  for (let k = 0; k < 8; k++) facetRock(C[0] + (rnd() - 0.5) * 3.4, GY + 0.06, C[2] + 1.4 + rnd() * 0.5 - (k % 3) * 0.9, 0.12 + rnd() * 0.1, 0.09, 0.12, ROCKPAL, 0.045);

  S.bake(); // rocas antes, para que la base de las islas quede en su propio tramo
  /* --- base de la isla: solo de vista, muy pocas caras planas (antes 77.600 splats) --- */
  const UNDER = [hexOf(1), hexOf(16), hexOf(17), hexOf(2)];
  // islas como losas: el mismo contorno de la isla con un grosor fijo y fondo plano; el canto lleva su bioma (hierba que cuelga, paja, huesos, musgo...)
  const earthM = { r: [1, 21, 20, 59] }, slabAx = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
  const slab = (cx, cz, loop, top, T) => S.extrude([loop.map(([x, z]) => [x - cx, z - cz])], [cx, top - T / 2, cz], T, earthM, { ax: slabAx, res: 0.17, rd: 0.1 });
  const THEME_EDGE = {
    main: { p: 0.85, cols: [11, 12, 13, 14, 12], tip: [37, 58, 49, 32], tipP: 0.12, len: [0.12, 0.75], drip: null },
    molino: { p: 0.9, cols: [46, 47, 48, 49], tip: [32, 49, 48], tipP: 0.3, len: [0.1, 0.55], drip: null },
    hueso: { p: 0.35, cols: [54, 55, 58, 39], tip: [39], tipP: 0.2, len: [0.2, 1.0], drip: null },
    pantano: { p: 0.9, cols: [9, 10, 11, 12], tip: [15, 8], tipP: 0.25, len: [0.2, 1.1], drip: [15, 8] },
    circulo: { p: 0.55, cols: [3, 4, 5, 6, 12], tip: [12, 13], tipP: 0.3, len: [0.08, 0.3], drip: null },
    mano: { p: 0.8, cols: [10, 11, 12, 13], tip: [57, 34], tipP: 0.18, len: [0.15, 0.9], drip: null, glow: true },
    barro: { p: 0.92, cols: [16, 17, 20, 21, 17], tip: [19, 59], tipP: 0.3, len: [0.15, 1.1], drip: [16, 20, 17] },
    agua: { p: 0.75, cols: [56, 52, 57, 15, 12], tip: [39, 57], tipP: 0.35, len: [0.25, 1.5], drip: [57, 56, 39] } };
  const decorEdge = (loop, top, T, th) => {
    const E = THEME_EDGE[th], n = loop.length;
    for (let i = 0; i < n; i++) { const [ax, az] = loop[i], [bx, bz] = loop[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / (L || 1), nz = -(bx - ax) / (L || 1);
      for (let u = 0; u < L; u += 0.1) { const x = ax + (bx - ax) * u / L, z = az + (bz - az) * u / L;
        // estratos de tierra más clara a dos alturas del canto
        if (rnd() < 0.55) for (const f of [0.38, 0.72]) B.iso(x + nx * 0.06, top - T * (f + (rnd() - 0.5) * 0.06), z + nz * 0.06, 0.045, P(rnd() < 0.6 ? 59 : 20), 2.6, {});
        if (rnd() > E.p) continue;
        const len = E.len[0] + Math.pow(rnd(), 1.6) * (E.len[1] - E.len[0]) * (rnd() < 0.08 ? 2.2 : 1), seg = Math.max(2, Math.round(len / 0.07));
        for (let k = 0; k < seg; k++) { const f = k / seg, out = 0.05 + f * 0.05 + (th === 'circulo' ? 0.03 : 0);
          B.iso(x + nx * out + (rnd() - 0.5) * 0.02, top + 0.02 - f * len, z + nz * out + (rnd() - 0.5) * 0.02, th === 'circulo' ? 0.06 : 0.035, P(E.cols[(rnd() * E.cols.length) | 0]), 2.6, E.glow && k === seg - 1 ? { em: true } : {}); }
        if (rnd() < E.tipP) B.iso(x + nx * 0.1, top + 0.02 - len, z + nz * 0.1, 0.045, P(E.tip[(rnd() * E.tip.length) | 0]), 2.6, E.glow ? { em: true } : {});
        if (E.drip && rnd() < 0.08) B.iso(x + nx * 0.1, top - len - 0.15 - rnd() * 0.3, z + nz * 0.1, 0.03, P(E.drip[(rnd() * E.drip.length) | 0]), 2.2, {}); } }
  };
  const base0 = B.count();
  if (!DBG.noUnder) {
    // contorno de la isla principal: desde el centro, hasta dónde llega la isla en cada dirección
    const main = []; for (let k = 0; k < 160; k++) { const a = k / 160 * TAU, ca = Math.cos(a), sa = Math.sin(a); let r = 0; for (let d = 12; d > 0; d -= 0.04) if (inIsland(ca * d, sa * d, 1)) { r = d; break; } main.push([ca * r * 0.965, sa * r * 0.965]); }
    slab(0, 0, main, GY - 0.45, 1.35); decorEdge(main.map(([x, z]) => [x / 0.965 * 0.985, z / 0.965 * 0.985]), GY - 0.06, 1.74, 'main');
    for (const [x, z, r, y, th] of ISLETS) { const loop = []; for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; loop.push([x + Math.cos(a) * r * 0.965, z + Math.sin(a) * r * 0.9 * 0.965]); }
      slab(x, z, loop, y - 0.45, 1.05); decorEdge(loop.map(([lx, lz]) => [x + (lx - x) / 0.965 * 0.985, z + (lz - z) / 0.965 * 0.985]), y - 0.06, 1.44, th); }
  }
  S.bake(); const base1 = B.count();

  S.bake();
  /* --- vidriera (splats emisivos) --- */
  for (let y = -WR; y <= WR; y += 0.028) for (let x = -WR; x <= WR; x += 0.028) {
    const r = Math.hypot(x, y) / WR; if (r > 1) continue;
    const g = glassAt(r, Math.atan2(y, x));
    B.disc(WIN[0] + x, WIN[1] + y, WIN[2] - 0.05, [0, 0, 1], 0.02, 0.008, P(g.lead ? 29 : g.c), 3, g.lead ? {} : { em: true });
  }
  /* --- haz de luz coloreado y proyección en el suelo --- */
  const floorPt = (r, th) => [FLOOR[0] + Math.cos(th) * r * 0.85, FLOOR[1], FLOOR[2] - Math.sin(th) * r * 0.62];
  for (let n = 0; n < 2600; n++) {
    const r = Math.sqrt(rnd()) * 0.97, th = rnd() * TAU, g = glassAt(r, th); if (g.lead) continue;
    const s = Math.pow(rnd(), 0.9), w = [WIN[0] + Math.cos(th) * r * WR, WIN[1] + Math.sin(th) * r * WR, WIN[2]], f = floorPt(r, th);
    B.iso(lerp(w[0], f[0], s), lerp(w[1], f[1] + 0.05, s), lerp(w[2], f[2], s), 0.04, P(g.c), 0.11 + 0.16 * s * s, { em: true, nd: true });
  }
  for (let y = -1; y <= 1; y += 0.04) for (let x = -1; x <= 1; x += 0.04) {
    const r = Math.hypot(x, y); if (r > 0.98) continue;
    const g = glassAt(r, Math.atan2(y, x)); if (g.lead) continue;
    const p = floorPt(r, Math.atan2(y, x));
    B.disc(p[0], p[1], p[2], [0, 1, 0], 0.026, 0.006, P(g.c), 1.6, { em: true });
  }
  /* runas del santuario */
  for (let n = 0; n < 360; n++) { const a = n / 360 * TAU, rr = (n % 4 === 0 ? 0.82 : 1.0); if (Math.sin(a * 9) > 0.7) continue; B.iso(T[0] + Math.cos(a) * rr, GY + 0.03, T[2] + Math.sin(a) * rr, 0.02, P(n % 3 ? 51 : 50), 3, { em: true }); }

  /* --- agua: río, estanque y charcos (su color se anima cada fotograma) --- */
  const water = [];
  for (let z = -2.0; z <= 6.2; z += 0.045) for (let x = -8.4; x <= 0.8; x += 0.045) {
    const rv = river(x, z); if (rv.e > 1.0 || !inIsland(x, z, 0.995)) continue;
    water.push({ i: B.count(), x, z, s: rv.s, e: rv.e, h: rnd(), last: -1, pud: 0 });
    B.disc(x, GY + 0.012, z, [0, 1, 0], 0.03, 0.006, P(15), 2.8, {});
  }
  for (const [px, pz, pr] of PUDDLES) for (let z = pz - pr; z <= pz + pr; z += 0.04) for (let x = px - pr * 1.3; x <= px + pr * 1.3; x += 0.04) {
    const e = Math.hypot((x - px) / 1.3, z - pz) / pr + Math.sin(Math.atan2(z - pz, x - px) * 3 + px) * 0.12; if (e > 1) continue;
    water.push({ i: B.count(), x, z, s: 0, e, h: rnd(), last: -1, pud: 1 });
    B.disc(x, GY + 0.042, z, [0, 1, 0], 0.025, 0.005, P(8), 2.2, {});
  }
  /* --- hierba por celdas (para que el viento solo toque filas cercanas) --- */
  const grassStart = B.count(), gw = [];
  const gcells = [];
  for (let cx = -11; cx < 11; cx++) for (let cz = -10; cz < 9; cz++) {
    const gc0 = B.count();
    for (let n = 0; n < 66; n++) {
      const x = cx + rnd(), z = cz + rnd();
      if (!inIsland(x, z, 0.93) || inChapel(x, z, 0.1) || nearPath(x, z, 0.47) || Math.hypot(x - SPAWN[0], z - SPAWN[1]) < 1.15 || bareAt(x, z) || Math.hypot(x - T[0], z - T[2]) < 1.1 || TREES.some(([a, b]) => Math.hypot(x - a, z - b) < 0.22)) continue;
      const rv = river(x, z); if (rv.e < 1.12 || PUDDLES.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.04)) continue;
      const reed = rv.e < 1.6 && rnd() < 0.5;
      const h = reed ? 0.3 + rnd() * 0.25 : 0.1 + rnd() * 0.2 + (rnd() < 0.08 ? 0.12 : 0), segs = h > 0.22 ? 4 : 3, flower = rnd() < 0.025;
      for (let s = 0; s < segs; s++) {
        const f = (s + 1) / segs, top = s === segs - 1;
        const col = top && flower ? [58, 32, 37, 58][(rnd() * 4) | 0] : (reed ? [9, 10, 11, 12, 14] : [10, 11, 12, 13, 14])[Math.min(4, Math.floor(f * 3.2 + rnd() * 1.4))];
        B.iso(x + (rnd() - 0.5) * 0.02 * f, GY - 0.02 + h * f, z + (rnd() - 0.5) * 0.02 * f, top && flower ? 0.034 : 0.03, P(col), 2.6, {});
        gw.push(f * f);
      }
    }
    if (B.count() > gc0) gcells.push({ x: cx + 0.5, z: cz + 0.5, a: gc0, b: B.count() });
  }
  const staticEnd = B.count();

  /* --- personaje (se hornea aparte para poder moverlo) --- */
  const cloak = { r: [22, 23, 24, 25] }, capeM = { r: [26, 27, 28] }, dark = { r: [29, 1, 2] };
  S.lathe([0, 0.1, 0], 0.14, [0.155, 0.118], cloak, { res: 0.017, tag: 'skirt' });
  S.lathe([0, 0.235, 0], 0.165, [0.118, 0.075], cloak, { res: 0.017, tag: 'hero' });
  S.ball([0, 0.45, 0], [0.11, 0.1, 0.105], cloak, { res: 0.017, tag: 'hero' });
  S.tube([[0, 0.51, -0.04], [0.01, 0.66, -0.17]], 0.055, 0.008, cloak, { res: 0.015, tag: 'hood' });
  /* parapente: cajones inflados en arco (las 'curvitas'), borde de fuga que tiembla, suspentes finas y cintas en las puntas.
     Cada cajón es su propia pieza (delante y detrás) para que la tela ondee; los colores se guardan por 'papel' y cada personaje los repinta */
  const GLR = { idx: [], role: [], lit: [] }, GLD = GLIDE_GEO;
  const glPut = (x, y, z, sz, role, lit, dens = 2.6) => { GLR.idx.push(B.count()); GLR.role.push(role); GLR.lit.push(lit); B.iso(x, y, z, sz, P(GLIDE_PAL[0][role][Math.min(GLIDE_PAL[0][role].length - 1, (lit * GLIDE_PAL[0][role].length) | 0)]), dens, {}); };
  const lam = n => clamp(0.5 + 0.5 * (n[0] * -0.45 + n[1] * 0.75 + n[2] * 0.5), 0, 0.999);
  for (let c = 0; c < GLD.N; c++) for (const rear of [0, 1]) rig.own((rear ? 'gt' : 'gc') + c, () => {
    for (let ux = 0; ux <= 1.0001; ux += 1 / 7) { const u = -1 + (c + ux) * 2 / GLD.N, ph = GLD.ph(u), [ax, ay] = GLD.arc(u), bul = Math.sin(ux * Math.PI);
      for (let v = rear ? GLD.hv : 0; v <= (rear ? 1.0001 : GLD.hv); v += 0.055) { const z = GLD.z(v), th = GLD.thick(v) * (0.55 + 0.45 * bul), nrm = [Math.sin(ph) * 0.8, Math.cos(ph), (0.5 - v) * 0.6];
        const role = ux < 0.07 || ux > 0.93 ? 2 : v > 0.9 ? 3 : (c % 2 ? 1 : 0);
        glPut(ax + Math.sin(ph) * th, ay + Math.cos(ph) * th, z, 0.024, role, lam(nrm)); // extradós (arriba)
        glPut(ax - Math.sin(ph) * 0.006, ay - Math.cos(ph) * 0.006, z, 0.022, role === 3 ? 3 : 2, 0.2); // intradós (abajo, en sombra)
        if (!rear && v < 0.01) for (let q = 1; q < 4; q++) glPut(ax + Math.sin(ph) * th * q / 4, ay + Math.cos(ph) * th * q / 4, z + 0.004, 0.02, ux < 0.15 || ux > 0.85 ? 2 : 4, 0.3); } } });
  // puntas cerradas (estabilos) con ribete
  for (const sd of [-1, 1]) rig.own(sd < 0 ? 'gc0' : 'gc' + (GLD.N - 1), () => { const [ax, ay] = GLD.arc(sd); for (let v = 0; v <= 1; v += 0.06) for (let h = 0; h < 0.09; h += 0.02) glPut(ax + sd * 0.01, ay - h, GLD.z(v), 0.02, h > 0.07 ? 3 : (sd < 0 ? 0 : 1), 0.55); });
  // suspentes hasta los mosquetones
  rig.own('glider', () => { for (let c = 0; c <= GLD.N; c++) { const u = -1 + c * 2 / GLD.N, [ax, ay] = GLD.arc(u), sx = Math.sign(u) || 1, R0 = [sx * 0.06, 0.43, 0.0];
      for (const v of [0.12, 0.55]) { const e = [ax, ay - 0.01, GLD.z(v)]; for (let s2 = 0; s2 <= 1.0001; s2 += 1 / 26) glPut(R0[0] + (e[0] - R0[0]) * s2, R0[1] + (e[1] - R0[1]) * s2, R0[2] + (e[2] - R0[2]) * s2, 0.0055, 3, 0.7, 1.6); } }
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) glPut(sx * 0.06, 0.43 + k * 0.012, 0, 0.012, 3, 0.8); });
  // cintas finas que ondean en las puntas
  for (const sd of [-1, 1]) for (let k = 0; k < GLD.SEG; k++) rig.own('gs' + (sd < 0 ? 'L' : 'R') + k, () => { const b = GLD.tail(sd); for (let q = 0; q < 9; q++) for (const w of [-0.012, 0, 0.012]) glPut(b[0] + w * (1 - k * 0.25), b[1], b[2] - k * GLD.SL - q * GLD.SL / 9, 0.009, 4, 0.6 + (q % 2) * 0.3, 2.2); });

  S.box([-0.05, 0.06, 0], [0.032, 0.06, 0.035], dark, { res: 0.015, tag: 'legL' });
  S.box([0.05, 0.06, 0], [0.032, 0.06, 0.035], dark, { res: 0.015, tag: 'legR' });
  S.box([0, 0.31, -0.13], [0.12, 0.075, 0.012], capeM, { res: 0.014, tag: 'cape1' });
  S.box([0, 0.16, -0.14], [0.13, 0.075, 0.012], capeM, { res: 0.014, tag: 'cape2' });
  S.bake();
  let flame0 = 0, flame1 = 0;
  rig.own('face', () => {
    for (let n = 0; n < 60; n++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.07; B.disc(Math.cos(a) * r, 0.44 + Math.sin(a) * r * 0.85, 0.09, [0, 0, 1], 0.014, 0.004, P(29), 3, {}); }
    for (const x of [-0.033, 0.033]) B.iso(x, 0.445, 0.105, 0.016, P(32), 3, { em: true });
    /* mini candelabro en la mano izquierda: mano, vástago, platillo, dos brazos, tres velitas y sus llamas */
    const hx = -0.128, hz = 0.075;
    B.iso(hx, 0.205, hz - 0.01, 0.02, P(24), 3, {}); B.iso(hx, 0.212, hz, 0.014, P(23), 3, {});
    for (let y = 0.222; y < 0.272; y += 0.007) B.iso(hx, y, hz, 0.0085, P(y < 0.24 ? 21 : 59), 3, {});
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; B.iso(hx + Math.cos(a) * 0.014, 0.272, hz + Math.sin(a) * 0.01, 0.008, P(k % 2 ? 50 : 59), 3, {}); }
    for (const sx of [-1, 1]) for (let t = 0; t <= 1.001; t += 0.2) B.iso(hx + sx * 0.034 * t, 0.268 + 0.02 * t * t, hz, 0.0075, P(t > 0.5 ? 50 : 59), 3, {});
    const tips = [[hx, 0.278], [hx - 0.034, 0.29], [hx + 0.034, 0.29]];
    for (const [x, y] of tips) { B.iso(x, y + 0.002, hz, 0.0095, P(48), 3, {}); for (let c = 0; c < 2; c++) B.iso(x, y + 0.01 + c * 0.008, hz, 0.0075, P(38), 3, {}); }
    flame0 = B.count();
    for (const [x, y] of tips) { B.iso(x, y + 0.03, hz, 0.0085, P(31), 3, { em: true }); B.iso(x, y + 0.039, hz, 0.007, P(49), 3, { em: true }); B.iso(x, y + 0.047, hz, 0.005, P(39), 3, { em: true }); }
    flame1 = B.count();
  });
  // los demás personajes: mismas articulaciones (cadera, capa, capucha...), otra forma y otros colores
  const charFl = [[flame0, flame1]];
  { const fg = (x, y, z, k = 1) => { B.iso(x, y, z, 0.0085 * k, P(31), 3, { em: true }); B.iso(x, y + 0.009 * k, z, 0.007 * k, P(49), 3, { em: true }); B.iso(x, y + 0.017 * k, z, 0.005 * k, P(39), 3, { em: true }); };
    const hx = -0.128, hz = 0.075;
    // 1 · Yuki, la zorra de nieve
    { const sf = '@1', wht = { r: [55, 58, 39] }, org = { r: [45, 46, 47] }, drk = { r: [53, 54] };
      S.lathe([0, 0.1, 0], 0.14, [0.15, 0.11], wht, { res: 0.017, tag: 'skirt' + sf }); S.lathe([0, 0.235, 0], 0.15, [0.11, 0.07], wht, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.43, 0.01], [0.105, 0.095, 0.1], wht, { res: 0.016, tag: 'hero' + sf }); S.ball([0, 0.415, 0.09], [0.04, 0.03, 0.05], wht, { res: 0.013, tag: 'hero' + sf });
      for (const sx of [-1, 1]) S.tube([[sx * 0.05, 0.49, -0.01], [sx * 0.08, 0.62, -0.03]], 0.035, 0.006, org, { res: 0.012, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.box([sx * 0.05, 0.06, 0], [0.03, 0.06, 0.034], drk, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.ball([0, 0.22, -0.15], [0.06, 0.06, 0.09], wht, { res: 0.015, tag: 'cape1' + sf }); S.ball([0, 0.19, -0.26], [0.07, 0.065, 0.09], wht, { res: 0.015, tag: 'cape2' + sf }); S.ball([0, 0.19, -0.34], [0.04, 0.04, 0.045], org, { res: 0.013, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('face' + sf, () => { for (const x of [-0.04, 0.04]) { B.iso(x, 0.445, 0.093, 0.017, P(57), 3, { em: true }); B.iso(x * 1.15, 0.452, 0.09, 0.01, P(29), 3, {}); } B.iso(0, 0.425, 0.142, 0.014, P(29), 3, {});
        for (const x of [-0.06, 0.06]) B.iso(x, 0.555, 0.0, 0.016, P(37), 3, {});
        f0 = B.count(); fg(hx, 0.25, hz, 1.6); fg(hx - 0.02, 0.24, hz + 0.01, 1.1); fg(hx + 0.02, 0.242, hz - 0.01, 1.1); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 2 · Clank, el caballero de hojalata
    { const sf = '@2', met = { r: [3, 4, 5, 6, 7, 55] }, red = { r: [26, 27, 28] };
      S.box([0, 0.1, 0], [0.11, 0.07, 0.09], met, { res: 0.016, tag: 'skirt' + sf }); S.box([0, 0.25, 0], [0.125, 0.09, 0.1], met, { res: 0.016, rd: 0.02, tag: 'hero' + sf });
      S.box([0, 0.44, 0], [0.1, 0.1, 0.1], met, { res: 0.016, rd: 0.025, tag: 'hero' + sf });
      S.tube([[0, 0.53, 0], [0, 0.63, -0.03], [0, 0.66, -0.12]], 0.035, 0.012, red, { res: 0.012, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.box([sx * 0.055, 0.06, 0], [0.04, 0.06, 0.045], met, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.31, -0.115], [0.1, 0.07, 0.012], red, { res: 0.014, tag: 'cape1' + sf }); S.box([0, 0.17, -0.12], [0.1, 0.065, 0.012], red, { res: 0.014, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('face' + sf, () => { for (let x = -0.07; x <= 0.071; x += 0.012) B.iso(x, 0.45, 0.103, 0.011, P(29), 3, {}); for (let x = -0.055; x <= 0.056; x += 0.011) B.iso(x, 0.45, 0.108, 0.008, P(50), 3, { em: true });
        for (const [dx, dz] of [[-0.022, -0.02], [0.022, -0.02], [-0.022, 0.02], [0.022, 0.02]]) for (let y = 0.2; y < 0.27; y += 0.01) B.iso(hx + dx, y, hz + dz, 0.006, P(21), 3, {});
        for (let k = 0; k < 6; k++) B.iso(hx, 0.27 + k * 0.006, hz, 0.007, P(59), 3, {});
        f0 = B.count(); fg(hx, 0.218, hz, 1.2); fg(hx - 0.008, 0.214, hz, 0.8); fg(hx + 0.008, 0.214, hz, 0.8); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 3 · Moko, el champiñón
    { const sf = '@3', crm = { r: [59, 60, 38] }, cap = { r: [26, 43, 44, 28] }, brn = { r: [21, 59] }, lf = { r: [11, 12, 13] };
      S.lathe([0, 0.08, 0], 0.12, [0.12, 0.1], crm, { res: 0.016, tag: 'skirt' + sf }); S.lathe([0, 0.2, 0], 0.14, [0.1, 0.09], crm, { res: 0.016, tag: 'hero' + sf });
      S.ball([0, 0.33, 0.02], [0.09, 0.08, 0.085], crm, { res: 0.015, tag: 'hero' + sf });
      S.ball([0, 0.45, 0], [0.19, 0.11, 0.19], cap, { res: 0.016, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.ball([sx * 0.05, 0.04, 0], [0.035, 0.04, 0.035], brn, { res: 0.013, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.27, -0.1], [0.06, 0.06, 0.01], lf, { res: 0.013, tag: 'cape1' + sf }); S.box([0, 0.18, -0.11], [0.04, 0.045, 0.01], lf, { res: 0.013, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('hood' + sf, () => { for (let k = 0; k < 22; k++) { const a = rnd() * TAU, e = 0.25 + rnd() * 0.6, y = 0.45 + Math.sin(e * 1.3) * 0.11, r = Math.cos(e * 1.3) * 0.19; B.iso(Math.cos(a) * r, y, Math.sin(a) * r, 0.02 + rnd() * 0.012, P(39), 3, {}); } });
      rig.own('face' + sf, () => { for (const x of [-0.035, 0.035]) { B.iso(x, 0.345, 0.1, 0.02, P(29), 3, {}); B.iso(x * 1.1, 0.352, 0.112, 0.007, P(39), 3, { em: true }); B.iso(x * 1.9, 0.318, 0.088, 0.016, P(37), 2.2, {}); }
        for (let y = 0.2; y < 0.25; y += 0.008) B.iso(hx, y, hz, 0.009, P(38), 3, {});
        f0 = B.count(); fg(hx, 0.255, hz, 1.3); fg(hx - 0.018, 0.25, hz, 1.1); fg(hx + 0.018, 0.25, hz, 1.1); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 4 · Nox, la bruja de la ceniza
    { const sf = '@4', robe = { r: [29, 1, 2, 53] }, hat = { r: [1, 40, 61] }, gld = { r: [21, 50, 48] }, cp = { r: [1, 40, 41] };
      S.lathe([0, 0.1, 0], 0.17, [0.165, 0.12], robe, { res: 0.017, tag: 'skirt' + sf }); S.lathe([0, 0.26, 0], 0.19, [0.11, 0.07], robe, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.49, 0], [0.095, 0.09, 0.09], { r: [29, 1, 2] }, { res: 0.015, tag: 'hero' + sf });
      S.lathe([0, 0.565, 0], 0.02, [0.2, 0.19], hat, { res: 0.014, tag: 'hood' + sf }); S.lathe([0, 0.585, 0], 0.025, [0.105, 0.1], gld, { res: 0.012, tag: 'hood' + sf });
      S.tube([[0, 0.58, 0], [0, 0.72, -0.03], [0.05, 0.84, -0.13]], 0.1, 0.008, hat, { res: 0.014, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.box([sx * 0.045, 0.05, 0.01], [0.028, 0.05, 0.03], robe, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.37, -0.13], [0.13, 0.1, 0.012], cp, { res: 0.014, tag: 'cape1' + sf }); S.box([0, 0.15, -0.15], [0.15, 0.115, 0.012], cp, { res: 0.014, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('face' + sf, () => { for (const x of [-0.035, 0.035]) B.iso(x, 0.49, 0.086, 0.016, P(51), 3, { em: true });
        for (let y = 0.1; y < 0.27; y += 0.01) B.iso(hx, y, hz, 0.008, P(y > 0.24 ? 59 : 1), 3, {});
        f0 = B.count(); fg(hx, 0.283, hz, 1.4); fg(hx - 0.014, 0.275, hz + 0.008, 1); fg(hx + 0.014, 0.275, hz - 0.008, 1); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 5 · Pip, la rana del chubasquero
    { const sf = '@5', coat = { r: [47, 48, 49, 50] }, skin = { r: [11, 12, 13, 14, 33] }, bag = { r: [20, 21, 59] };
      S.lathe([0, 0.1, 0], 0.14, [0.16, 0.12], coat, { res: 0.017, tag: 'skirt' + sf }); S.lathe([0, 0.235, 0], 0.15, [0.12, 0.08], coat, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.42, 0.02], [0.12, 0.09, 0.11], skin, { res: 0.016, tag: 'hero' + sf });
      S.ball([0, 0.47, -0.045], [0.125, 0.085, 0.1], coat, { res: 0.016, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.box([sx * 0.06, 0.04, 0.02], [0.045, 0.04, 0.06], skin, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.29, -0.13], [0.075, 0.085, 0.04], bag, { res: 0.015, rd: 0.015, tag: 'cape1' + sf }); S.box([0, 0.19, -0.16], [0.07, 0.026, 0.026], bag, { res: 0.013, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('face' + sf, () => { for (const x of [-0.055, 0.055]) { for (let k = 0; k < 7; k++) B.iso(x + (rnd() - 0.5) * 0.03, 0.505 + (rnd() - 0.5) * 0.03, 0.06 + (rnd() - 0.5) * 0.02, 0.018, P(39), 3, {}); B.iso(x, 0.51, 0.083, 0.014, P(29), 3, {}); }
        for (let x = -0.05; x <= 0.05; x += 0.01) B.iso(x, 0.395 - Math.abs(x) * 0.2, 0.125, 0.006, P(1), 3, {});
        for (let k = 0; k < 16; k++) { const a = rnd() * TAU, y = 0.2 + rnd() * 0.07; B.iso(hx + Math.cos(a) * 0.025, y, hz + Math.sin(a) * 0.025, 0.01, P(57), 0.6, {}); } B.iso(hx, 0.275, hz, 0.012, P(21), 3, {});
        f0 = B.count(); fg(hx, 0.225, hz, 0.9); fg(hx - 0.012, 0.24, hz + 0.008, 0.8); fg(hx + 0.012, 0.215, hz - 0.006, 0.8); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 6 · Brasa, el gólem de carbón
    { const sf = '@6', rock = { r: [1, 2, 3, 4] }, dk = { r: [1, 2, 53] };
      S.box([0, 0.1, 0], [0.13, 0.07, 0.1], rock, { res: 0.016, rd: 0.03, tag: 'skirt' + sf }); S.box([0, 0.27, 0], [0.155, 0.1, 0.115], rock, { res: 0.016, rd: 0.035, tag: 'hero' + sf });
      S.box([0, 0.45, 0.01], [0.1, 0.08, 0.09], rock, { res: 0.016, rd: 0.03, tag: 'hero' + sf });
      S.ball([0.03, 0.54, -0.02], [0.065, 0.04, 0.06], dk, { res: 0.014, tag: 'hood' + sf }); S.ball([-0.05, 0.53, 0.0], [0.04, 0.03, 0.04], rock, { res: 0.013, tag: 'hood' + sf });
      for (const sx of [-1, 1]) S.box([sx * 0.07, 0.055, 0], [0.048, 0.055, 0.055], dk, { res: 0.015, rd: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.ball([0, 0.31, -0.13], [0.1, 0.08, 0.045], dk, { res: 0.015, tag: 'cape1' + sf }); S.ball([0.02, 0.17, -0.12], [0.07, 0.055, 0.04], rock, { res: 0.014, tag: 'cape2' + sf });
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('cape1' + sf, () => { for (let k = 0; k < 10; k++) { const t = k / 9; B.iso(-0.07 + t * 0.14, 0.27 + Math.sin(t * 9) * 0.03 + t * 0.04, -0.176, 0.009, P(k % 3 ? 46 : 31), 3, { em: true }); } });
      rig.own('face' + sf, () => { for (const x of [-0.04, 0.04]) { B.iso(x, 0.46, 0.102, 0.017, P(31), 3, { em: true }); B.iso(x, 0.462, 0.108, 0.009, P(49), 3, { em: true }); }
        for (let k = 0; k < 16; k++) { const t = k / 15; B.iso(-0.1 + t * 0.12 + Math.sin(t * 11) * 0.012, 0.33 - t * 0.12, 0.118, 0.009, P(k % 4 ? 46 : 32), 3, { em: true }); }
        for (let k = 0; k < 7; k++) { const t = k / 6; B.iso(0.04 + t * 0.06, 0.24 + Math.sin(t * 7) * 0.015, 0.118, 0.008, P(46), 3, { em: true }); }
        for (let k = 0; k < 10; k++) { const a = rnd() * TAU; B.iso(hx + Math.cos(a) * 0.022, 0.21 + rnd() * 0.04, hz + Math.sin(a) * 0.022, 0.012, P(k % 3 ? 1 : 2), 3, {}); }
        f0 = B.count(); fg(hx, 0.25, hz, 1.5); fg(hx - 0.016, 0.243, hz + 0.008, 1.1); fg(hx + 0.016, 0.243, hz - 0.008, 1.1); f1 = B.count(); });
      charFl.push([f0, f1]); }
    // 7 · Lumi, la polilla lunar
    { const sf = '@7', fluf = { r: [58, 39, 38] }, lav = { r: [61, 62, 58] }, ant = { r: [4, 5, 6] };
      S.lathe([0, 0.1, 0], 0.14, [0.135, 0.1], lav, { res: 0.017, tag: 'skirt' + sf }); S.lathe([0, 0.235, 0], 0.15, [0.115, 0.085], fluf, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.42, 0.01], [0.1, 0.095, 0.1], fluf, { res: 0.016, tag: 'hero' + sf });
      for (const sx of [-1, 1]) { S.tube([[sx * 0.03, 0.5, 0.03], [sx * 0.075, 0.6, 0.06], [sx * 0.12, 0.65, 0.02]], 0.012, 0.007, ant, { res: 0.011, tag: 'hood' + sf }); S.ball([sx * 0.125, 0.655, 0.02], [0.03, 0.022, 0.022], { r: [48, 49] }, { res: 0.011, tag: 'hood' + sf }); }
      for (const sx of [-1, 1]) S.box([sx * 0.045, 0.045, 0.01], [0.03, 0.045, 0.035], lav, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      for (const sx of [-1, 1]) { S.ball([sx * 0.13, 0.35, -0.11], [0.12, 0.1, 0.012], { r: [62, 58] }, { res: 0.013, tag: 'cape1' + sf }); S.ball([sx * 0.09, 0.2, -0.115], [0.08, 0.07, 0.012], { r: [61, 62] }, { res: 0.013, tag: 'cape2' + sf }); }
      S.bake(); let f0 = 0, f1 = 0;
      rig.own('cape1' + sf, () => { for (const sx of [-1, 1]) { B.iso(sx * 0.15, 0.36, -0.125, 0.026, P(36), 3, { em: true }); B.iso(sx * 0.15, 0.36, -0.128, 0.012, P(39), 3, { em: true }); } });
      rig.own('face' + sf, () => { for (const x of [-0.045, 0.045]) { B.iso(x, 0.43, 0.093, 0.024, P(29), 3, {}); B.iso(x * 0.8, 0.442, 0.11, 0.008, P(39), 3, { em: true }); }
        for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; B.iso(Math.cos(a) * 0.1, 0.33, Math.sin(a) * 0.09 + 0.01, 0.022, P(39), 2.5, {}); }
        for (let y = 0.205; y < 0.26; y += 0.009) B.iso(hx, y, hz, 0.007, P(5), 3, {});
        f0 = B.count(); fg(hx, 0.265, hz, 1.5); fg(hx - 0.012, 0.26, hz + 0.006, 1); fg(hx + 0.012, 0.26, hz - 0.006, 1); f1 = B.count(); });
      charFl.push([f0, f1]); }
  }

  const die0 = B.count();

  /* --- la luna del teseracto como sol: disco con cráteres y halo magenta --- */
  const moon0 = B.count();
  const moonA = [], moonB = [];
  { TMAP = TMAP || tmapOf(); const Pt = k => P(TMAP[k]), MR = 4.4, Lmoon = norm([-0.55, 0.45, 0.7]);
    const craters = Array.from({ length: 16 }, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.9; return [Math.cos(a) * r, Math.sin(a) * r, 0.08 + rnd() * 0.18]; });
    rig.own('moon', () => {
      for (let k = 0, n = 6500; k < n; k++) { const y = 1 - (k + 0.5) / n, r = Math.sqrt(1 - y * y), a = k * 2.399963, nv = [r * Math.cos(a), r * Math.sin(a), y];
        const ill = nv[0] * Lmoon[0] + nv[1] * Lmoon[1] + nv[2] * Lmoon[2]; let cr = 0; for (const [cx, cy, cs] of craters) { const d = Math.hypot(nv[0] - cx, nv[1] - cy) / cs; if (d < 1.15) cr = d > 0.8 ? Math.max(cr, 1) : Math.min(cr, -1); }
        const v = clamp(ill * 0.95 + 0.3 + cr * 0.16 + (hash(k, 1) - 0.5) * 0.14, 0, 1), rampA = [34, 32, 33, 26, 27, 15, 16, 17, 17, 18, 18, 19, 20], rampB = [0, 0, 11, 32, 12, 12, 13, 14, 14, 15, 25, 26, 16];
        const ia = rampA[Math.round(v * (rampA.length - 1))], ca = Pt(ia), BLUE = [0, 22, 23, 8, 15, 24, 42, 25, 52, 57, 58], cb = P(BLUE[Math.round(v * (BLUE.length - 1))]);
        moonA.push(ca[0] + ca[1] * 256 + ca[2] * 65536); moonB.push(cb[0] + cb[1] * 256 + cb[2] * 65536);
        B.disc(nv[0] * MR, nv[1] * MR, nv[2] * MR, nv, 0.16, 0.03, ca, 3, { em: true }); }
      for (let n = 0; n < 3600; n++) { const a = rnd() * TAU, rr = MR * (1.0 + Math.pow(rnd(), 1.7) * 0.55), f = (rr - MR) / (MR * 0.55); const hA = Pt(f < 0.25 ? 27 : f < 0.55 ? 26 : f < 0.8 ? 25 : 24), hB = P(f < 0.25 ? 52 : f < 0.55 ? 42 : f < 0.8 ? 23 : 22); moonA.push(hA[0] + hA[1] * 256 + hA[2] * 65536); moonB.push(hB[0] + hB[1] * 256 + hB[2] * 65536); B.iso(Math.cos(a) * rr, Math.sin(a) * rr, -0.6, 0.12, hA, clamp(1.9 - f * 1.6, 0.25, 2), { em: true, nd: true }); }
    }); }

  /* --- dinámicos --- */
  const dyn0 = B.count();
  const TI = buildTessIsle(B, S, rig, P);
  const disk = [];
  const tess0 = B.count(), TV = [], TE = [], EPN = 0;
  const rain0 = B.count(), rain = [];
  for (let n = 0; n < 300; n++) { rain.push({ x: 0, y: -99, z: 0, v: 6 + rnd() * 2, sp: 0 }); for (let s = 0; s < 3; s++) B.iso(0, -99, 0, 0.0082, P(s === 2 ? 55 : 54), s === 2 ? 1.1 : 0.55, { em: true, nd: true }); }
  for (let n = 0; n < 300; n++) { rain.push({ x: 0, y: -99, z: 0, v: 6 + rnd() * 2, sp: 0 }); for (let s = 0; s < 3; s++) B.iso(0, -99, 0, 0.0082, P(s === 2 ? 55 : 54), s === 2 ? 1.1 : 0.55, { em: true, nd: true }); }
  const cloud0 = B.count(), clouds = [];
  for (let c = 0; c < 26; c++) {
    const low = c < 16, a = rnd() * TAU, r = low ? rnd() * 11 : 12.5 + rnd() * 4;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = low ? -2.4 - rnd() * 3 : -1.4 + rnd() * 1.2, sz = 0.9 + rnd() * 1.4;
    const cl = { x: cx, z: cz, sp: 0.12 + rnd() * 0.15, ids: [] };
    for (let n = 0; n < 45; n++) { const ox = (rnd() - 0.5) * 2 * sz, oz = (rnd() - 0.5) * sz, oy = (rnd() - 0.4) * 0.45 * sz; cl.ids.push([B.count(), ox, cy + oy - Math.abs(ox) * 0.08, oz]); B.iso(cx, cy, cz, 0.13 + rnd() * 0.13, P(low ? [53, 54, 54, 55][(rnd() * 4) | 0] : [54, 55, 58][(rnd() * 3) | 0]), low ? 0.5 : 0.32, { nd: true }); }
    clouds.push(cl);
  }
  const mote0 = B.count(), motes = [];
  for (let n = 0; n < 150; n++) { const inBeam = n < 90; const mr = Math.sqrt(rnd()) * 0.9, mth = rnd() * TAU, mg = glassAt(mr, mth); motes.push({ beam: inBeam, s: rnd(), r: mr, th: mth, ph: rnd() * TAU, x: 0, y: 0, z: 0 }); B.iso(0, -99, 0, inBeam ? 0.018 : 0.014, P(inBeam ? (mg.lead ? 38 : mg.c) : (rnd() < 0.5 ? 33 : 32)), 3, { em: true, nd: true }); }
  const spark0 = B.count(), sparks = [];
  for (let n = 0; n < 260; n++) { sparks.push({ life: 0, x: 0, y: 0, z: 0, vy: 0 }); B.iso(0, -99, 0, 0.016, P([57, 62, 58, 39][n % 4]), 3, { em: true, nd: true }); }
  const fall0 = B.count(), falls = [];
  const lip = [-0.1, 5.52], ldir = norm([0.3, 0, 1.0]);
  for (let n = 0; n < 820; n++) { falls.push({ u: rnd() - 0.5, t: rnd() * 1.6, sp: 0.9 + rnd() * 0.5 }); B.iso(0, -99, 0, 0.018 + rnd() * 0.012, P([42, 52, 15, 52, 57][(rnd() * 5) | 0]), 1.2, { em: true, nd: true }); }
  const atk0 = B.count();
  for (let n = 0; n < 40; n++) B.iso(0, -99, 0, 0.022, P([39, 58, 57][n % 3]), 3, { em: true, nd: true });
  for (let n = 0; n < 140; n++) B.iso(0, -99, 0, 0.03, P([58, 55, 57, 39][n % 4]), 2.2, { em: true, nd: true });
  const dring0 = B.count();
  for (let n = 0; n < 40 * 6; n++) B.disc(0, -99, 0, [0, 1, 0], 0.018, 0.003, P(58), 2.2, { em: true, nd: true });
  const mark0 = B.count(); // marcador del mago en el mapa
  for (let n = 0; n < 48; n++) B.iso(0, -99, 0, n < 32 ? 0.09 : 0.07, P(n < 32 ? 31 : 32), 3, { em: true, nd: true });
  const burst0 = B.count();
  for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.022, P([39, 58, 57, 62][n % 4]), 3, { em: true, nd: true });
  const gey0 = B.count();
  // mini hogueras (antes géiseres): llamas, chispas y humo caliente que te sigue subiendo
  for (const g of GEYSERS) for (let n = 0; n < 160; n++) B.iso(g[0], -99, g[1], n < 70 ? 0.028 + rnd() * 0.022 : n < 130 ? 0.016 + rnd() * 0.01 : 0.09 + rnd() * 0.06, P(n < 70 ? 31 : n < 130 ? 46 : 54), n < 130 ? 1.6 : 0.5, n < 130 ? { em: true, nd: true } : { nd: true });
  for (const [gx, gz, gy] of GEYSERS) {
    for (let n = 0; n < 14; n++) { const a = n / 14 * TAU + rnd() * 0.15; B.iso(gx + Math.cos(a) * 0.3, gy + 0.04, gz + Math.sin(a) * 0.3, 0.055 + rnd() * 0.02, P([4, 5, 6, 5][(rnd() * 4) | 0]), 3, {}); }
    for (let l = 0; l < 3; l++) { const a = l / 3 * Math.PI + 0.4, ca = Math.cos(a), sa = Math.sin(a); for (let u = -0.2; u <= 0.2; u += 0.03) B.iso(gx + ca * u, gy + 0.05 + l * 0.025, gz + sa * u, 0.028, P(Math.abs(u) > 0.15 ? 21 : 59), 3, {}); }
    for (let n = 0; n < 12; n++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.18; B.iso(gx + Math.cos(a) * r, gy + 0.035, gz + Math.sin(a) * r, 0.03, P(rnd() < 0.5 ? 46 : 31), 2.4, { em: true }); }
  }
  const glow0 = B.count();
  for (let n = 0; n < 20; n++) B.disc(0, -99, 0, [0, 1, 0], 0.09, 0.004, P(n % 3 ? 59 : 60), 0.3, { em: true });
  const shadow0 = B.count();
  for (let n = 0; n < 14; n++) { const a = n / 14 * TAU, r = n < 7 ? 0.05 : 0.11; B.disc(0, -99, 0, [0, 1, 0], 0.07, 0.004, P(0), 1.0, {}); }
  const foot0 = B.count(), feet = [];
  for (let n = 0; n < 40; n++) { feet.push({ t: -9, x: 0, z: 0 }); B.disc(0, -99, 0, [0, 1, 0], 0.03, 0.005, P(8), 2.4, {}); }
  const mist0 = B.count(), mist = [];
  for (const [mx, mz, mr] of MISTS) for (let n = 0; n < 75; n++) { const a = rnd() * TAU, r = Math.pow(rnd(), 0.7) * mr; const m = { x: mx + Math.cos(a) * r, z: mz + Math.sin(a) * r, y: GY + 0.12 + rnd() * 0.6, dx: 0, dz: 0, dy: 0, h: rnd() * TAU, a: 0.035 + 0.035 * (1 - r / mr) }; mist.push(m); B.iso(m.x, m.y, m.z, 0.14 + rnd() * 0.16, P([55, 58, 55, 54][(rnd() * 4) | 0]), m.a, { nd: true }); }
  const leaf0 = B.count(), leaves = [];
  for (const [x, z, sc] of TREES) for (let n = 0; n < 9; n++) { const a = rnd() * TAU, r = rnd() * 0.5 * sc, hgt = (1.0 + rnd() * 1.2) * sc; B.iso(x + Math.cos(a) * r, GY + hgt, z + Math.sin(a) * r, 0.022, P([11, 12, 13, 59, 21][(rnd() * 5) | 0]), 2.4, { nd: true, k: 15, ph: rnd(), sp: 0.3 + rnd() * 0.15, rg: hgt, ex: 0.1 + rnd() * 0.1 }); }
  const star0 = B.count();
  for (let n = 0; n < 700; n++) { const d = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]); B.iso(d[0] * 32, d[1] * 22 - 4, d[2] * 32, 0.07 + rnd() * 0.05, P([39, 58, 62, 57][(rnd() * 4) | 0]), 1.6 + rnd() * 1.4, { em: true, nd: true }); }
  /* mar de nubes muy por debajo de la isla y velos altos: dan textura al cielo despejado */
  const sea0 = B.count(), sea = [];
  for (let c = 0; c < 70; c++) { const a = rnd() * TAU, R = 7 + Math.pow(rnd(), 0.8) * 24, cx = Math.cos(a) * R, cz = Math.sin(a) * R * 0.9 + 2, cy = -9.5 - rnd() * 3.5, sz = 0.8 + rnd() * 0.9, np = 9 + ((rnd() * 8) | 0);
    for (let n = 0; n < np; n++) { const u = rnd(), w = rnd() * TAU, rr = Math.sqrt(rnd()) * 1.6 * sz, top = rnd();
      const x = cx + Math.cos(w) * rr * 1.4, z = cz + Math.sin(w) * rr * 0.8, y = cy + top * 0.55 * sz - rr * 0.12;
      sea.push([x, y, z]); B.iso(x, y, z, (0.45 + u * 0.55) * sz, P(top > 0.7 ? 39 : top > 0.35 ? 38 : top > 0.15 ? 58 : 52), 0.28 + rnd() * 0.3, { nd: true }); } }
  for (let n = 0; n < 160; n++) { const a = rnd() * TAU, b = 0.15 + rnd() * 0.5, d = [Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)], L = 1 + ((rnd() * 4) | 0);
    for (let q = 0; q < L; q++) { const x = d[0] * 30 - d[2] * q * 1.1, y = d[1] * 20 - 4, z = d[2] * 30 + d[0] * q * 1.1; sea.push([x, y, z]); B.iso(x, y, z, 0.9 + rnd() * 0.7, P(rnd() < 0.6 ? 39 : 58), 0.12 + rnd() * 0.12, { nd: true }); } }

  const sea1 = B.count();
  /* púrpura hueco: orbe azul, orbe rojo y la esfera morada (fuera de los rangos que tocan las fuerzas y el recorte) */
  const hp0 = B.count();
  for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.05, P([35, 34, 39][n % 3]), 3, { em: true, nd: true });
  for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.05, P([30, 46, 39][n % 3]), 3, { em: true, nd: true });
  for (let n = 0; n < 320; n++) B.iso(0, -99, 0, 0.075, P([61, 36, 62, 63, 36][n % 5]), 3, { em: true, nd: true });
  for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.09, P([39, 51, 62][n % 3]), 3, { em: true, nd: true });
  for (let n = 0; n < 140; n++) B.iso(0, -99, 0, 0.035, P([51, 62, 39, 36][n % 4]), 3, { em: true, nd: true });
  for (let n = 0; n < 80; n++) B.iso(0, -99, 0, 0.04, P([30, 46, 31, 39][n % 4]), 3, { em: true, nd: true }); // chispas del rojo
  for (let n = 0; n < 80; n++) B.iso(0, -99, 0, 0.035, P([35, 34, 39, 57][n % 4]), 3, { em: true, nd: true }); // remolino del azul
  /* reserva de partículas para las técnicas extra: pequeñas, medianas y grandes */
  const fx0 = B.count();
  for (let n = 0; n < 640; n++) B.iso(0, -99, 0, n < 360 ? 0.028 : n < 560 ? 0.055 : 0.1, P(39), 3, { em: true, nd: true });
  const world = B.finish({ cam: { target: [0, 0.3, 1], dist: 9, yaw: 0, pitch: 0.85 }, detail: 14, dither: 0.3, radius: 14 });
  { const Dd = world.data; for (let i = TI.ta; i < TI.tb; i++) { const o = i * 16; Dd[o] += TESS_O[0]; Dd[o + 1] += TESS_O[1]; Dd[o + 2] += TESS_O[2]; }
    for (let i = TI.tess0; i < TI.tess1; i++) Dd[i * 16 + 3] = 0; for (let i = TI.ray0; i < TI.tb; i++) Dd[i * 16 + 3] = 0; }
  const stage = K.stage(world); rig.bind(stage);
  return { GLR, charFl, fx0, base0, base1, hp0, sea1, mark0, sea0, sea, flame0, flame1, atk0, dring0, burst0, moonA, moonB, TI, die0, moon0, star0, gey0, gcells, glow0, shadow0, water, fall0, falls, lip, ldir, foot0, feet, mist0, mist, leaf0, leaves, rings: [], B, world, stage, rig, cap, staticEnd, grassStart, gw, dyn0, disk, tess0, TV, TE, EPN,  rain0, rain, clouds, mote0, motes, spark0, sparks, floorPt };
}

/* ======================= sonido ======================= */
/* ---- personajes: solo cambian lo estético (forma, colores, animación, sonidos, estela y luz de la mano) ---- */
const CHARS = [
  { id: 'mago', name: 'Power', title: 'El mago del candelabro', desc: 'Aprendiz de la capilla en ruinas. Nunca suelta su mini candelabro, y su capa granate se agita con cualquier soplo de viento.',
    traits: ['Paso: suave, de tela', 'Salto: un silbido mágico', 'Estela: ninguna, va discreto', 'Luz: llama cálida de vela'], anim: { bob: 0.03, hop: 0, lean: 1, sway: 0, float: 0, squash: 1 },
    flame: [[31, 46], [49, 48, 31], [39, 49]], ramp: [21, 59, 46, 31, 60], glow: [255, 214, 168], trail: null },
  { id: 'kitsune', name: 'Yuki', title: 'La zorra de nieve', desc: 'Un espíritu del bosque que baja de las cumbres. Va dando saltitos, mueve las orejas con todo y lleva un fuego fatuo azul flotando en la mano.',
    traits: ['Paso: golpecitos ligeros', 'Salto: un gritito agudo', 'Estela: chispas azules', 'Luz: fuego fatuo frío'], anim: { bob: 0.03, hop: 0.05, lean: 1.3, sway: 0, float: 0, squash: 1.2 },
    flame: [[34, 35], [57, 34, 35], [39, 57]], ramp: [8, 23, 35, 34, 57], glow: [190, 220, 255], trail: { cols: [57, 34, 39], rate: 0.35, up: 0.6 } },
  { id: 'caballero', name: 'Clank', title: 'El caballero de hojalata', desc: 'Una armadura vieja que despertó sola. Camina tieso y pesado, suena a lata en cada paso y su visor brilla como un farol.',
    traits: ['Paso: metal contra piedra', 'Salto: un ¡clonk! oxidado', 'Estela: chispas al caer', 'Luz: farolillo de aceite'], anim: { bob: 0.022, hop: 0, lean: 0.35, sway: 0, float: 0, squash: 0.5, stiff: true },
    flame: [[31, 46], [49, 48, 31], [39, 49]], ramp: [21, 59, 46, 31, 60], glow: [255, 205, 150], trail: { cols: [32, 31, 39], rate: 0, land: true } },
  { id: 'seta', name: 'Moko', title: 'El champiñón curioso', desc: 'Brotó en la isla del pantano y se fue a ver mundo. Rebota al andar, se tambalea a los lados y suelta esporas cuando corre.',
    traits: ['Paso: ¡pop!, ¡pop!', 'Salto: un ¡boing! blandito', 'Estela: esporas que flotan', 'Luz: setita que brilla'], anim: { bob: 0.04, hop: 0.02, lean: 0.8, sway: 0.14, float: 0, squash: 2.2 },
    flame: [[33, 57], [57, 33, 34], [39, 57]], ramp: [9, 12, 33, 57, 39], glow: [190, 255, 215], trail: { cols: [58, 62, 39], rate: 0.25, up: 0.3, slow: true } },
  { id: 'bruja', name: 'Nox', title: 'La bruja de la ceniza', desc: 'Nadie sabe cuántos siglos tiene. Casi no toca el suelo: flota, deja humo al pasar y sus ojos brillan en la oscuridad.',
    traits: ['Paso: un susurro', 'Salto: un soplo hueco', 'Estela: humo oscuro', 'Luz: cristal violeta'], anim: { bob: 0.012, hop: 0, lean: 1.4, sway: 0, float: 0.045, squash: 0.6 },
    flame: [[36, 61], [62, 36, 61], [39, 62]], ramp: [1, 40, 61, 36, 62], glow: [225, 190, 255], trail: { cols: [53, 4, 2], rate: 0.45, up: 0.25, smoke: true } },
  { id: 'rana', name: 'Pip', title: 'La rana del chubasquero', desc: 'Exploradora incansable con su chubasquero amarillo y su mochila. Va a saltos, croa al saltar y salpica gotitas por donde pasa.',
    traits: ['Paso: chof, chof', 'Salto: un ¡croac!', 'Estela: gotitas de agua', 'Luz: tarro de luciérnagas'], anim: { bob: 0.02, hop: 0.075, lean: 1, sway: 0, float: 0, squash: 1.8 },
    flame: [[33, 32], [32, 49, 33], [39, 49]], ramp: [9, 33, 32, 49, 39], glow: [235, 255, 170], trail: { cols: [57, 15, 39], rate: 0.3, up: 1.2, drop: true } },
  { id: 'golem', name: 'Brasa', title: 'El gólem de carbón', desc: 'Un pedrusco que se despertó dentro de una hoguera y nunca se apagó del todo. Pisa fuerte, tiembla el suelo y por sus grietas se escapan brasas.',
    traits: ['Paso: piedra que retumba', 'Salto: un gruñido de roca', 'Estela: brasas encendidas', 'Luz: carbón al rojo'], anim: { bob: 0.016, hop: 0, lean: 0.45, sway: 0.03, float: 0, squash: 0.4, stiff: true },
    flame: [[46, 31], [31, 47, 46], [49, 32]], ramp: [20, 21, 46, 31, 48], glow: [255, 165, 105], trail: { cols: [31, 46, 47], rate: 0.35, up: 0.9 } },
  { id: 'polilla', name: 'Lumi', title: 'La polilla lunar', desc: 'Sale solo cuando la isla se queda en silencio. Revolotea a un palmo del suelo, bate sus alas lavanda y va dejando polvo de luna.',
    traits: ['Paso: casi no se oye', 'Salto: campanillas', 'Estela: polvo de luna', 'Luz: farolillo de luna'], anim: { bob: 0.018, hop: 0, lean: 1.2, sway: 0.05, float: 0.06, squash: 0.8 },
    flame: [[57, 34], [58, 57, 62], [39, 58]], ramp: [61, 62, 58, 57, 39], glow: [215, 205, 255], trail: { cols: [39, 58, 62, 32], rate: 0.4, up: 0.35, slow: true } },
];
let CHI = 4; try { const sv = localStorage.getItem('isla-char2'); if (sv !== null) CHI = clamp(+sv | 0, 0, CHARS.length - 1); } catch (e) { }
let CH = CHARS[CHI];
const CH_PARTS = ['hero', 'face', 'skirt', 'hood', 'legL', 'legR', 'cape1', 'cape2'];
// parapente: forma (en el espacio del personaje) y paletas por personaje [cara A, cara B, costillas/sombra, ribete y suspentes, cintas]
const GLIDE_GEO = { N: 9, SEG: 3, SL: 0.085, hv: 0.62,
  arc: u => [Math.sin(u * 0.95) * 0.62, 0.62 + Math.cos(u * 0.95) * 0.26], ph: u => u * 0.95,
  z: v => 0.18 - v * 0.36, thick: v => Math.max(0, Math.sin(Math.min(1, v * 1.25) * Math.PI)) * 0.045 + 0.008 };
GLIDE_GEO.tail = sd => { const [ax, ay] = GLIDE_GEO.arc(sd); return [ax, ay - 0.04, GLIDE_GEO.z(1)]; };
const GLIDE_PAL = [
  [[22, 23, 24, 25], [26, 27, 28], [29, 1], [21, 59, 50, 48], [28, 27]],
  [[55, 58, 38, 39], [45, 46, 47], [42, 8], [56, 57, 57, 39], [57, 34]],
  [[4, 5, 6, 7], [26, 27, 28], [1, 2], [21, 59, 50, 48], [27, 28]],
  [[26, 43, 44, 28], [59, 60, 38], [21, 20], [11, 12, 13, 33], [33, 57]],
  [[1, 40, 61, 62], [53, 54, 55], [29, 1], [61, 36, 51, 62], [51, 36]],
  [[47, 48, 49, 49], [12, 13, 14, 33], [20, 21], [21, 59, 46, 47], [33, 32]],
  [[1, 2, 3, 4], [45, 46, 31], [29, 1], [46, 31, 32, 49], [31, 46]],
  [[61, 62, 58, 39], [56, 57, 39], [5, 6], [48, 49, 38, 39], [58, 62]]];
function paintGlider() { const R = G.GLR; if (!R) return; const D = G.D, pal = GLIDE_PAL[CHI] || GLIDE_PAL[0];
  for (let n = 0; n < R.idx.length; n++) { const ramp = pal[R.role[n]]; D[R.idx[n] * 16 + 7] = PACK[ramp[Math.min(ramp.length - 1, (R.lit[n] * ramp.length) | 0)]]; }
  let a = 1e9, b = 0; for (const i of R.idx) { if (i < a) a = i; if (i > b) b = i; } for (let r = a >> 9; r <= b >> 9; r++) G.stage.rows[r] = 1; }
const sfxOf = i => i ? '@' + i : '';
/* ---- canciones (música procedural) ---- */
const P5 = [0, 2, 4, 7, 9], M5 = [0, 3, 5, 7, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PHR = [0, 1, 3, 5, 7, 8, 10], MIN = [0, 2, 3, 5, 7, 8, 10];
const SONGS = [
  { name: 'Isla flotante', bpm: 76, scale: P5, lead0: 72, progs: [['Am', 'F', 'C', 'G'], ['F', 'G', 'Em', 'Am'], ['C', 'Em', 'F', 'G'], ['Dm', 'G', 'C', 'Am']], lead: 'p25', leadVol: 0.16, legato: 1, bassW: 'triangle', bass: 'root5', arp: 'p12', arpPat: [0, 1, 2, 1], arpOct: 12, arpStep: 1, arpVol: 0.07, drums: { k: [0, 0, 0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0, 0, 0, 0], h: [0, 1, 0, 2, 0, 1, 0, 2] }, cut: 2400, swing: 0 },
  { name: 'Pinar en calma', bpm: 64, scale: M5, lead0: 69, progs: [['Am', 'Dm', 'Em', 'Am'], ['Am', 'G', 'F', 'Em'], ['Dm', 'Am', 'G', 'Am']], lead: 'triangle', leadVol: 0.2, legato: 1.3, bassW: 'triangle', bass: 'whole', arp: 'triangle', arpPat: [0, 2, 1, 2], arpOct: 12, arpStep: 2, arpVol: 0.06, drums: null, cut: 1800, swing: 0.12, bell: true },
  { name: 'Viento del molino', bpm: 108, scale: MAJ, lead0: 72, progs: [['C', 'G', 'Am', 'F'], ['F', 'C', 'G', 'C'], ['C', 'F', 'G', 'G']], lead: 'square', leadVol: 0.09, legato: 0.8, bassW: 'triangle', bass: 'root5', arp: 'p12', arpPat: [0, 2, 1, 2], arpOct: 12, arpStep: 1, arpVol: 0.05, drums: { k: [1, 0, 0, 0, 1, 0, 0, 0], s: [0, 0, 1, 0, 0, 0, 1, 0], h: [1, 1, 1, 1, 1, 1, 1, 1] }, cut: 3000, swing: 0.18 },
  { name: 'Pantano nocturno', bpm: 58, scale: DOR, lead0: 64, progs: [['Dm', 'C', 'Dm', 'Am'], ['Dm', 'G', 'Dm', 'C'], ['Am', 'Dm', 'G', 'Am']], lead: 'sawtooth', leadVol: 0.07, legato: 1.4, bassW: 'sine', bass: 'whole', arp: 'p25', arpPat: [0, 1, 2, 1], arpOct: 0, arpStep: 2, arpVol: 0.05, drums: { k: [1, 0, 0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0, 0, 0, 0], h: [0, 0, 1, 0, 0, 0, 1, 1] }, cut: 1200, swing: 0.1 },
  { name: 'Templo del teseracto', bpm: 92, scale: PHR, lead0: 69, progs: [['Am', 'Bb', 'Am', 'Gm'], ['Am', 'Bb', 'C', 'Bb'], ['Dm', 'Bb', 'Am', 'Am']], lead: 'p12', leadVol: 0.12, legato: 0.9, bassW: 'triangle', bass: 'root5', arp: 'p25', arpPat: [0, 1, 2, 1, 2, 1], arpOct: 24, arpStep: 1, arpVol: 0.05, drums: { k: [1, 0, 0, 1, 0, 0, 1, 0], s: [0, 0, 0, 0, 1, 0, 0, 0], h: [0, 1, 0, 1, 0, 1, 0, 1] }, cut: 2600, swing: 0 },
  { name: 'Tormenta arcana', bpm: 132, scale: MIN, lead0: 69, progs: [['Am', 'F', 'G', 'Em'], ['Am', 'G', 'F', 'G'], ['Dm', 'Am', 'Em', 'Am']], lead: 'square', leadVol: 0.1, legato: 0.85, bassW: 'p25', bass: 'eighths', arp: null, arpPat: [0], arpOct: 0, arpStep: 1, arpVol: 0, drums: { k: [1, 0, 0, 1, 1, 0, 0, 0], s: [0, 0, 1, 0, 0, 0, 1, 0], h: [1, 1, 1, 1, 1, 1, 1, 2] }, cut: 3400, swing: 0 },
  { name: 'Nana de la hoguera', bpm: 70, scale: P5, lead0: 76, progs: [['C', 'Am', 'F', 'G'], ['F', 'C', 'G', 'C'], ['C', 'Em', 'Am', 'G']], lead: 'triangle', leadVol: 0.15, legato: 1.2, bassW: 'triangle', bass: 'whole', arp: 'sine', arpPat: [0, 1, 2, 1], arpOct: 12, arpStep: 2, arpVol: 0.06, drums: null, cut: 1600, swing: 0.15, bell: true },
];
const MUS = { idx: 0, auto: true, pending: null, bar: 0, onChange: null };
try { const m = JSON.parse(localStorage.getItem('isla-mus') || 'null'); if (m) { MUS.idx = clamp(m.idx | 0, 0, SONGS.length - 1); MUS.auto = m.auto !== false; } } catch (e) { }
const SND = { master: 0.9, music: 0.5 }; try { Object.assign(SND, JSON.parse(localStorage.getItem('isla-snd') || '{}')); } catch (e) { }
const Snd = {
  on: false, ctx: null,
  init() {
    if (this.ctx) { this.ctx.resume(); this.on = true; this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.3); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), now = c.currentTime;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.5; this.rev.connect(wet); wet.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const bb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), bd = bb.getChannelData(0); let l = 0; for (let i = 0; i < bd.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = l * 3.5; }
    this.noise = nb;
    const loop = (buf, ...nodes) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; let n = s; for (const x of nodes) { n.connect(x); n = x; } s.start(); return n; };
    // lluvia
    const rbp = c.createBiquadFilter(); rbp.type = 'bandpass'; rbp.frequency.value = 2600; rbp.Q.value = 0.5;
    const rhp = c.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 700;
    this.gRain = c.createGain(); this.gRain.gain.value = 0.015; loop(nb, rbp, rhp, this.gRain).connect(this.master);
    // viento
    this.wlp = c.createBiquadFilter(); this.wlp.type = 'lowpass'; this.wlp.frequency.value = 400; this.wlp.Q.value = 2;
    this.gWind = c.createGain(); this.gWind.gain.value = 0.02; loop(bb, this.wlp, this.gWind).connect(this.master);
    // pad ambiental
    const plp = c.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 900; this.plp = plp;
    const gp = c.createGain(); gp.gain.value = 0.0; gp.gain.linearRampToValueAtTime(0.05, now + 4); plp.connect(gp); gp.connect(this.master); gp.connect(this.rev);
    if (false) for (const [f, ty] of [[110, 'triangle'], [164.8, 'sine'], [196, 'sine'], [246.9, 'triangle'], [329.6, 'sine']]) for (const dt of [-3, 3]) { const o = c.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = dt; const g = c.createGain(); g.gain.value = 0.18; o.connect(g); g.connect(plp); o.start(); }
    // zumbido del agujero negro
    this.gHole = c.createGain(); this.gHole.gain.value = 0; const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 160;
    for (const f of [41, 61.5, 82.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(hl); o.start(); }
    hl.connect(this.gHole); this.gHole.connect(this.master);
    // cristal del teseracto
    this.gTess = c.createGain(); this.gTess.gain.value = 0; const trem = c.createGain(); trem.gain.value = 0.5; const lfo = c.createOscillator(); lfo.frequency.value = 5.5; const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(trem.gain); lfo.start();
    for (const f of [659.3, 987.8, 1318.5]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(trem); o.start(); }
    trem.connect(this.gTess); this.gTess.connect(this.master); this.gTess.connect(this.rev);
    // coro de la capilla
    this.gChoir = c.createGain(); this.gChoir.gain.value = 0;
    for (const f of [220, 261.6, 329.6, 392, 440]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const v = c.createOscillator(); v.frequency.value = 4 + Math.random(); const vg = c.createGain(); vg.gain.value = 3; v.connect(vg); vg.connect(o.detune); v.start(); const g = c.createGain(); g.gain.value = 0.16; o.connect(g); g.connect(this.gChoir); o.start(); }
    this.gChoir.connect(this.rev); this.gChoir.connect(this.master);
    // río y cascada
    const fbp = c.createBiquadFilter(); fbp.type = 'lowpass'; fbp.frequency.value = 1400; this.gRiver = c.createGain(); this.gRiver.gain.value = 0; loop(nb, fbp, this.gRiver).connect(this.master);
    this.on = true;
    this.startMusic();
  },
  /* música de fondo: chiptune tranquilo de bosque estilo Game Boy, con melodía generada que va cambiando */
  startMusic() {
    const c = this.ctx; if (this.mus) return;
    const mg = this.mus = c.createGain(); mg.gain.value = SND.music * 0.11; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; mg.connect(lp); lp.connect(this.master); const sd = c.createGain(); sd.gain.value = 0.35; mg.connect(sd); sd.connect(this.rev);
    const pw = d => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * d); return c.createPeriodicWave(re, im); };
    const W = { p12: pw(0.125), p25: pw(0.25) }, mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const note = (wave, m, t, dur, vol) => { const o = c.createOscillator(), g = c.createGain(); if (wave.length) o.type = wave; else o.setPeriodicWave(wave); o.frequency.value = mtof(m); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.55, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(mg); o.start(t); o.stop(t + dur + 0.02); };
    const tick = (t, v) => { const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f); f.connect(g); g.connect(mg); s.start(t, Math.random()); s.stop(t + 0.06); };
    // canciones: cada una con su tempo, escala, progresiones, timbres y batería; van rotando (o eliges una en el menú de admin)
    const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const chord = n => { let r = SEMI[n[0]], i = 1; if (n[1] === 'b') { r--; i++; } else if (n[1] === '#') { r++; i++; } r = 48 + ((r % 12) + 12) % 12; if (r > 55) r -= 12; return n.slice(i) === 'm' ? [r, r + 3, r + 7] : [r, r + 4, r + 7]; };
    const RHY = [[1, 0, 1, 1, 0, 1, 1, 0], [1, 0, 0, 1, 1, 0, 1, 0], [1, 1, 0, 1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1, 0, 0], [0, 0, 1, 1, 1, 0, 1, 0]];
    let motif = null, prog = null, bar = 0, cur = -1, S = null;
    const kick = (t, v) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(mg); o.start(t); o.stop(t + 0.2); };
    const snare = (t, v) => { const s2 = c.createBufferSource(); s2.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); s2.connect(f); f.connect(g); g.connect(mg); s2.start(t, Math.random()); s2.stop(t + 0.15); };
    const wave = w => W[w] || w;
    const newMotif = () => { let d = 2 + ((Math.random() * 3) | 0); const r = RHY[(Math.random() * RHY.length) | 0], out = []; for (let k = 0; k < 8; k++) { if (r[k]) { d = clamp(d + [-2, -1, -1, 0, 1, 1, 2][(Math.random() * 7) | 0], -1, 7); out.push([k, d, r[k + 1] ? 1 : 2]); } } return out; };
    const scheduleBar = t => {
      if (MUS.pending !== null || cur < 0 || (MUS.auto && bar >= 32)) { cur = MUS.pending !== null ? MUS.pending : cur < 0 ? MUS.idx : (cur + 1) % SONGS.length; MUS.pending = null; MUS.idx = cur; S = SONGS[cur]; bar = 0; lp.frequency.setTargetAtTime(S.cut, t, 0.3); MUS.onChange && MUS.onChange(S.name); }
      const step8 = 60 / S.bpm / 2, sec = Math.floor(bar / 4) % 4, inSec = bar % 4, n = S.scale.length;
      const scaleNote = d => S.lead0 + S.scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
      if (bar % 16 === 0) { prog = S.progs[(Math.random() * S.progs.length) | 0].map(chord); motif = [newMotif(), newMotif()]; }
      const ch = prog[inSec], root = ch[0] - 24, rest = bar % 16 === 15, sw = k => k % 2 ? step8 * S.swing : 0;
      if (S.bass === 'eighths') for (let k = 0; k < 8; k++) note(wave(S.bassW), root + (k % 4 === 2 ? 7 : 0), t + k * step8, step8 * 0.8, 0.32);
      else if (S.bass === 'whole') note(wave(S.bassW), root, t, step8 * 7.5, 0.45);
      else { note(wave(S.bassW), root, t, step8 * 3.5, 0.5); note(wave(S.bassW), root + 7, t + step8 * 4, step8 * 3, 0.38); }
      if (S.arp) for (let k = 0; k < 8; k += S.arpStep) note(wave(S.arp), ch[S.arpPat[(k / S.arpStep) % S.arpPat.length]] + S.arpOct, t + k * step8 + sw(k), step8 * S.arpStep * 0.9, S.arpVol * (k % 2 ? 1 : 1.4));
      if (!rest) { const m = sec === 2 ? motif[1] : motif[0], shift = sec === 3 ? 1 : 0; for (const [k, d, len] of m) { const v = (inSec === 3 && k > 4) ? d - 1 : d + shift; note(wave(S.lead), scaleNote(v), t + k * step8 + sw(k), step8 * len * 0.95 * S.legato, S.leadVol); if (S.bell && Math.random() < 0.3) note('sine', scaleNote(v) + 12, t + k * step8, step8 * 2.5, 0.06); } }
      if (S.drums) for (let k = 0; k < 8; k++) { const tk = t + k * step8 + sw(k); if (S.drums.k[k]) kick(tk, 0.55); if (S.drums.s[k]) snare(tk, 0.22); if (S.drums.h[k]) tick(tk, S.drums.h[k] * 0.04); }
      bar++; MUS.bar = bar; return step8;
    };
    let t0 = c.currentTime + 0.3;
    this.musTimer = setInterval(() => { if (!this.on || this.ctx.state !== 'running') return; while (t0 < c.currentTime + 0.6) { const st = scheduleBar(t0); t0 += st * 8; } }, 120);
  },
  setVolumes() { if (!this.ctx) return; const c = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.on ? SND.master : 0, c, 0.1); if (this.mus) this.mus.gain.setTargetAtTime(SND.music * 0.11, c, 0.1); },
  toggle() { if (!this.ctx) return this.init(); this.on = !this.on; this.master.gain.setTargetAtTime(this.on ? SND.master : 0, this.ctx.currentTime, 0.2); },
  burst(freq, dur, vol, type = 'lowpass', toRev = false) {
    if (!this.on) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(), t = c.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(this.master); if (toRev) g.connect(this.rev); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },
  tone(f0, f1, dur, vol, type = 'sine', toRev = true) {
    if (!this.on) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.master); if (toRev) g.connect(this.rev); o.start(t); o.stop(t + dur + 0.05);
  },
  dash() { if (!this.on) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; const g = c.createGain(), t = c.currentTime; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.18); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); s.connect(f); f.connect(g); g.connect(this.master); g.connect(this.rev); s.start(t, Math.random()); s.stop(t + 0.3); },
  charge(on) { if (!this.ctx || !this.on) return; const c = this.ctx; if (on) { if (this.ch) return; const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.Q.value = 6; const t = c.currentTime;
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.45); o2.frequency.setValueAtTime(280, t); o2.frequency.exponentialRampToValueAtTime(1040, t + 0.45); f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.12); o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); g.connect(this.rev); o.start(); o2.start(); this.ch = { o, o2, g };
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 11; lg.gain.value = 18; l.connect(lg); lg.connect(o2.frequency); l.start(t + 0.45); this.ch.l = l; }
    else if (this.ch) { const { o, o2, g, l } = this.ch, t = c.currentTime; g.gain.setTargetAtTime(0.0001, t, 0.04); o.stop(t + 0.2); o2.stop(t + 0.2); l.stop(t + 0.2); this.ch = null; } },
  vortexOn(on) { if (!this.ctx || !this.on) return; const c = this.ctx; if (!this.vx) { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.value = 500; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); g.connect(this.rev); s.start(); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 3; lg.gain.value = 250; l.connect(lg); lg.connect(f.frequency); l.start(); this.vx = g; } this.vx.gain.setTargetAtTime(on ? 0.12 : 0, c.currentTime, on ? 0.15 : 0.3); },
  // agua: un «plop» redondo, un lavado suave y burbujitas que suben (nada de golpe seco)
  splash(k) { if (!this.on) return; k = Math.min(1, k);
    this.tone(380, 820, 0.11, 0.05 * k, 'sine', true); this.burst(1300, 0.32, 0.05 * k, 'lowpass', true); setTimeout(() => this.burst(2600, 0.22, 0.018 * k, 'bandpass', true), 40);
    for (let n = 0; n < 3 + k * 5; n++) setTimeout(() => { const f = 650 + Math.random() * 1000; this.tone(f, f * 1.7, 0.04 + Math.random() * 0.04, 0.014 * k, 'sine', true); }, 70 + Math.random() * 520); },
  glide() { this.burst(400, 0.5, 0.25, 'bandpass', true); this.tone(300, 520, 0.3, 0.05, 'triangle'); },
  swish() { this.burst(900 + Math.random() * 600, 0.22, 0.08, 'bandpass'); },
  step(run) { const id = CH.id, v = run ? 1.3 : 1;
    if (id === 'kitsune') this.burst(2600 + Math.random() * 900, 0.04, 0.1 * v, 'bandpass');
    else if (id === 'caballero') { this.tone(190 + Math.random() * 30, 120, 0.09, 0.05 * v, 'square', false); this.burst(3500, 0.05, 0.08 * v, 'highpass'); }
    else if (id === 'seta') this.tone(330 + Math.random() * 60, 200, 0.08, 0.06 * v, 'sine', false);
    else if (id === 'bruja') this.burst(400 + Math.random() * 200, 0.12, 0.06 * v, 'lowpass');
    else if (id === 'rana') { this.burst(650 + Math.random() * 300, 0.07, 0.16 * v, 'bandpass'); }
    else if (id === 'golem') { this.tone(85 + Math.random() * 20, 45, 0.18, 0.16 * v, 'sine', false); this.burst(260, 0.12, 0.16 * v, 'lowpass'); }
    else if (id === 'polilla') this.burst(5200 + Math.random() * 1500, 0.03, 0.025 * v, 'highpass');
    else this.burst(700 + Math.random() * 500, run ? 0.09 : 0.07, run ? 0.22 : 0.15); },
  jump() { const id = CH.id;
    if (id === 'kitsune') { this.tone(900, 1500, 0.12, 0.05, 'triangle'); this.tone(1300, 1900, 0.08, 0.03, 'sine'); }
    else if (id === 'caballero') { this.tone(260, 200, 0.14, 0.06, 'square'); this.burst(2800, 0.1, 0.1, 'bandpass'); }
    else if (id === 'seta') this.tone(180, 620, 0.2, 0.09, 'sine');
    else if (id === 'bruja') { this.tone(620, 280, 0.35, 0.05, 'sine'); this.burst(900, 0.35, 0.08, 'bandpass', true); }
    else if (id === 'rana') { this.tone(290, 420, 0.07, 0.07, 'square'); setTimeout(() => this.tone(260, 380, 0.08, 0.06, 'square'), 85); }
    else if (id === 'golem') { this.tone(110, 190, 0.22, 0.08, 'sawtooth'); this.burst(200, 0.2, 0.18, 'lowpass'); }
    else if (id === 'polilla') { this.tone(1320, 1330, 0.4, 0.03, 'sine', true); setTimeout(() => this.tone(1760, 1770, 0.45, 0.025, 'sine', true), 70); }
    else { this.tone(220, 440, 0.18, 0.08, 'triangle'); this.burst(1800, 0.12, 0.06, 'bandpass'); } },
  land() { const id = CH.id;
    if (id === 'caballero') { this.tone(110, 45, 0.25, 0.25, 'sine', false); this.tone(820, 760, 0.25, 0.03, 'square'); this.burst(400, 0.15, 0.25); }
    else if (id === 'seta') { this.burst(300, 0.15, 0.2, 'lowpass'); this.tone(240, 120, 0.12, 0.06, 'sine', false); }
    else if (id === 'rana') { this.burst(500, 0.12, 0.25, 'bandpass'); this.tone(200, 90, 0.1, 0.08, 'sine', false); }
    else if (id === 'golem') { this.tone(70, 30, 0.4, 0.3, 'sine', false); this.burst(300, 0.3, 0.3, 'lowpass'); this.burst(2400, 0.15, 0.06, 'bandpass'); }
    else if (id === 'polilla') this.burst(1600, 0.1, 0.05, 'lowpass');
    else if (id === 'bruja' || id === 'kitsune') this.burst(700, 0.08, 0.08);
    else { this.tone(140, 55, 0.22, 0.2, 'sine', false); this.burst(500, 0.12, 0.2); } },
  oink(v, f = 1) { this.tone(230 * f, 170 * f, 0.11, 0.07 * v, 'sawtooth'); setTimeout(() => this.tone(210 * f, 150 * f, 0.1, 0.06 * v, 'sawtooth'), 140); this.burst(500 * f, 0.15, 0.06 * v, 'lowpass'); },
  squeal(v, f = 1) { this.tone(750 * f, 1200 * f, 0.22, 0.05 * v, 'square'); setTimeout(() => this.tone(1100 * f, 800 * f, 0.18, 0.04 * v, 'square'), 200); },
  cluck(v) { for (let k = 0; k < 3; k++) setTimeout(() => this.tone(900 + Math.random() * 200, 650, 0.05, 0.04 * v, 'square'), k * 110); },
  caw(v) { this.burst(900, 0.28, 0.12 * v, 'bandpass'); this.tone(520, 380, 0.28, 0.05 * v, 'sawtooth'); },
  croak(v) { this.tone(150, 110, 0.12, 0.08 * v, 'square'); setTimeout(() => this.tone(140, 100, 0.12, 0.07 * v, 'square'), 160); },
  quack(v) { this.tone(540, 420, 0.13, 0.05 * v, 'sawtooth'); this.burst(1400, 0.1, 0.05 * v, 'bandpass'); },
  plop(v) { this.tone(700, 240, 0.12, 0.07 * v, 'sine'); this.burst(2200, 0.18, 0.06 * v, 'bandpass'); },
  chime() { const n = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7][(Math.random() * 7) | 0]; this.tone(n, n * 1.002, 0.9, 0.025, 'sine'); },
  drop() { this.burst(3000 + Math.random() * 4000, 0.03, 0.03 + Math.random() * 0.03, 'bandpass'); },
  update(t, hero, speed) {
    if (!this.ctx || !this.on) return; const c = this.ctx.currentTime, d = (p) => Math.hypot(hero.x - p[0], hero.z - p[2]);
    this.gTess.gain.setTargetAtTime(0, c, 0.2); this.gChoir.gain.setTargetAtTime(0, c, 0.3);
    // ambiente suelto y variado: pájaros de día, grillos y algún búho de noche, gotas cerca del agua
    this.amb = (this.amb ?? 2) - 1 / 60; if (this.amb <= 0) { const night = WX.day > 0.6 || WX.day < 0.08;
      if (!night && WX.rain < 0.5) { this.amb = 1.5 + Math.random() * 4; const f = 2200 + Math.random() * 1800, n = 2 + ((Math.random() * 4) | 0); for (let k = 0; k < n; k++) setTimeout(() => this.tone(f * (0.9 + Math.random() * 0.25), f * (1.1 + Math.random() * 0.3), 0.07 + Math.random() * 0.05, 0.012, 'sine'), k * (90 + Math.random() * 60)); }
      else if (night) { this.amb = 0.6 + Math.random() * 2.5; if (Math.random() < 0.15) { this.tone(420, 380, 0.35, 0.02, 'sine'); setTimeout(() => this.tone(400, 360, 0.5, 0.018, 'sine'), 420); } else for (let k = 0; k < 3; k++) setTimeout(() => this.burst(4800 + Math.random() * 900, 0.04, 0.012, 'bandpass'), k * 70); }
      else this.amb = 2 + Math.random() * 3; }
    const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1);
    this.wlp.frequency.setTargetAtTime(260 + gust * 650, c, 0.3); this.gWind.gain.setTargetAtTime((0.012 + gust * 0.03) * (0.5 + WX.wind) + (hero.gliding || hero.inGeyser ? 0.07 : 0), c, 0.4); hero.inGeyser = 0;
    const rv = river(hero.x, hero.z), dfall = Math.hypot(hero.x - (-0.1), hero.z - 5.5);
    this.gRiver.gain.setTargetAtTime(0.09 * smooth(3.5, 0.3, Math.max(0, rv.d - rv.hw)) + 0.12 * smooth(5, 1, dfall), c, 0.3);
    this.gRain.gain.setTargetAtTime((0.014 + 0.006 * Math.sin(t * 0.2)) * WX.rain, c, 0.5);
  }
};

/* ======================= juego ======================= */
const canvas = document.getElementById('v');
let renderer;
try { renderer = createRenderer(canvas, { toolkit: { KIT: K, PixelLook: PL } }); }
catch (e) { document.getElementById('load').textContent = 'Este navegador no tiene WebGL2 activo, y el motor lo necesita. Prueba en Chrome, Edge o Safari actualizados con la aceleración por hardware encendida.'; throw e; }

let G;
const hero = { x: 0.4, y: GY, z: 2.2, vx: 0, vz: 0, vy: 0, face: Math.PI, ground: true, phase: 0, cape: 0, bob: 0, lastStep: 0 };
const ZMIN = 0.3, ZMAX = 1.5, ZFOCUS = ZMAX * 0.8; // el zoom empieza un 20 % por debajo del máximo alejamiento
const MAP = { on: false, k: 0, e: 0, t: 0, lastE: -1 }; // mapa: al alejar del todo, la cámara sube y ves todas las islas en miniatura
let RC = { yaw: 0, pitch: 0.66, dist: 9.6, tx: 0, ty: 0, tz: 0 };
const ZSTART = 1.32; // se empieza un poco más lejos (el rango sigue siendo el mismo)
const cam = { yaw: 0, yawT: 0, pitch: 0.66, pitchT: 0.66, dist: 9.6 * ZSTART, distT: 9.6, tx: 0.4, ty: 0.5, tz: 2.6, view: 0, zoom: ZSTART };
const VIEWS = [{ pitch: 0.66, dist: 9.6 }];
const keys = new Set();
let joy = null, jx = 0, jy = 0, rotHeld = 0, jumpQ = false;
let DBG = {}; try { DBG = JSON.parse(localStorage.getItem('isla-dbg') || '{}'); } catch (e) { }
const smooth01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const GFX = { dof: true, res: 350, radius: 14, rain: true, wind: true, clouds: true, lights: true, sort: 3, prof: false };
try { const g4 = localStorage.getItem('isla-gfx4'); if (g4) Object.assign(GFX, JSON.parse(g4)); else { Object.assign(GFX, JSON.parse(localStorage.getItem('isla-gfx3') || '{}')); GFX.res = 350; } } catch (e) { }
if (+GFX.res === 200) GFX.res = 250; if (![250, 300, 350, 400].includes(+GFX.res)) GFX.res = 350; if (!(GFX.radius >= 4 && GFX.radius <= 20)) GFX.radius = 14;
try { if (!localStorage.getItem('isla-rad14')) { GFX.radius = 14; localStorage.setItem('isla-rad14', '1'); } } catch (e) { }
const BAND = 2.2;
const COLL = [
  { box: [C[0] - 1.62, C[0] + 1.62, C[2] - 1.62, C[2] - 1.18], top: 2.9 },
  ...Array.from({ length: 8 }, (_, k) => { const z0 = -1.22 + k * 0.284, z1 = z0 + 0.284; return { box: [C[0] - 1.78, C[0] - 1.42, C[2] + z0, C[2] + z1], top: GY + Math.max(WALL_L(z0), WALL_L(z1), WALL_L((z0 + z1) / 2)) }; }),
  ...Array.from({ length: 5 }, (_, k) => { const z0 = -1.22 + k * 0.24, z1 = z0 + 0.24; return { box: [C[0] + 1.42, C[0] + 1.78, C[2] + z0, C[2] + z1], top: GY + Math.max(WALL_R(z0), WALL_R(z1), WALL_R((z0 + z1) / 2)) }; }).filter(c => c.top > GY + 0.05),
  ...COLS.map(([x, z, h]) => ({ c: [C[0] + x, C[2] + z, 0.2], top: GY + h + 0.05 })), { box: [C[0] - 0.5, C[0] + 0.5, C[2] - 1.18, C[2] - 0.68], top: GY + 0.56 },
  { c: [T[0], T[2], 0.5], top: GY + 0.62 }, ...TREES.map(([x, z]) => ({ c: [x, z, 0.22], top: 9 }))
];

function setup() {
  G = buildWorld(); for (const [x, z] of SPAWN_POSTS) COLL.push({ c: [x, z, 0.09], top: GY + 0.32 });
  for (const c of ISLET_COLL) COLL.push(c);
  for (const [x, z, r] of G_ROCKS) COLL.push({ c: [x, z, r], top: GY + r * 1.15 });
  const { world, stage, cap } = G, D = world.data, N = G.staticEnd;
  G.D = D; G.base = stage.base;
  G.st = new Uint8Array(N).fill(255); G.h1 = new Float32Array(N); G.h2 = new Float32Array(N); G.w = new Float32Array(N);
  for (let i = 0; i < N; i++) { G.h1[i] = Math.random(); G.h2[i] = Math.random(); }
  // viento en la GPU: hierba (tipo 11, ya puesto al construir) y pinos (tipo 14: se mecen desde el pie)
  G.gwA = Float32Array.from(G.gw);
  { const R = G.rig, L = []; for (const nm of ['hero', 'face', 'skirt', 'hood', 'legL', 'legR', 'cape1', 'cape2']) { const b = R.names.indexOf(nm); if (b > 0 && R.list[b]) for (const i of R.list[b]) L.push(i); }
    G.heroIdx = Int32Array.from(L); G.heroD = Float32Array.from(L, i => D[i * 16 + 3]); }
  setTimeout(() => setChar(CHI, true), 0);
  G.moonD = new Float32Array(G.dyn0 - G.moon0); for (let i = G.moon0; i < G.dyn0; i++) G.moonD[i - G.moon0] = D[i * 16 + 3];
  G.starA = new Float32Array(G.sea0 - G.star0); for (let i = G.star0; i < G.sea0; i++) G.starA[i - G.star0] = D[i * 16 + 3];
  G.seaA = new Float32Array(G.sea1 - G.sea0); for (let i = G.sea0; i < G.sea1; i++) G.seaA[i - G.sea0] = D[i * 16 + 3];
  G.treeIdx = [];
  for (let i = 0; i < G.grassStart; i++) { const o = i * 16, x = D[o], y = D[o + 1], z = D[o + 2]; for (const [tx, tz, sc] of TREES) { if (Math.hypot(x - tx, z - tz) < 0.9 * sc && y > GY + 0.5) { const k = D[o + 11]; D[o + 11] = k - (k % 16) + 14; D[o + 12] = tx * 1.7 + tz; D[o + 13] = 1.0 + (tx * 7 % 1) * 0.4; D[o + 14] = 0.032; D[o + 15] = GY + 0.45; G.treeIdx.push(i); break; } } }
  G.lamps = {
    win: { p: [WIN[0], 1.0, WIN[2] + 0.9], r: 3.0, s: 0.6, ramp: [3, 61, 36, 62, 58] },
    floor: { p: [FLOOR[0], 0.6, FLOOR[2]], r: 1.6, s: 0.45, ramp: [59, 31, 60, 38] },
    tess: { p: [DC[0], DC[1], DC[2]], r: 3.3, s: 1.0, ramp: [2, 41, 51, 62, 58] },
    crys: { p: [T[0] - 1.2, 0.6, T[2] + 0.6], r: 2.2, s: 0.7, ramp: [3, 56, 57, 58] },
    altar: { p: [C[0], GY + 0.75, C[2] - 0.85], r: 1.0, s: 0.5, ramp: [21, 59, 46, 31, 60] },
  };
  { const RAMP = { 30: [26, 27, 30, 28], 31: [59, 46, 31, 47], 32: [59, 31, 32, 49], 33: [11, 13, 33, 57], 34: [42, 56, 34, 57], 35: [22, 24, 35, 25], 36: [40, 61, 36, 62], 37: [40, 41, 37, 51] };
    [0.35, 1.15, 1.95, 2.75, 3.55, 4.35, 5.15, 5.95].forEach((th, k) => { const g = glassAt(0.62, th), p2 = G.floorPt(0.62, th); G.lamps['vid' + k] = { p: [p2[0], GY + 0.3, p2[2]], r: 0.75, s: 0.55, ramp: RAMP[g.c] || RAMP[36] }; }); }
  DEAD_TIPS.forEach((d, k) => { G.lamps['farolillo' + k] = { p: [d[0], d[1] - 0.45, d[2]], r: 2.2, s: 0.95, ramp: [21, 59, 46, 31, 60, 49] }; });
  GEYSERS.forEach(([gx, gz, gy], k) => { G.lamps['fuego' + k] = { p: [gx, gy + 0.35, gz], r: 1.1, s: 0.45, ramp: [21, 59, 46, 31, 60] }; });
  try { G.lit = stage.add(K.light.system(stage, cap, Object.values(G.lamps))); } catch (e) { console.warn('luces', e); }
  G.lamp = { p: [hero.x, 0.6, hero.z], r: 2.1, s: 0.85, ramp: [21, 59, 46, 31, 60] };
  // la luz del candelabro también alcanza la hierba: se le da a cada brizna su escalón en una rampa de verdes (solo para esta luz)
  const capH = { ...cap, ramp: cap.ramp.slice(), t: cap.t.slice(), n: cap.n.slice(), ramps: cap.ramps.slice(), ids: new Map(cap.ids) };
  { const up = { 9: [12, 59, 59], 10: [13, 59, 46], 11: [14, 59, 46], 12: [14, 59, 31], 13: [59, 46, 31], 14: [59, 31, 60] }, gid = {}, inv = new Map(PACK.map((v, k) => [v, k]));
    for (const c in up) { const r = [+c, +c, +c, +c, +c, +c, +c, up[c][0], up[c][1], up[c][2]]; gid[c] = capH.ramps.length; capH.ramps.push(r); capH.ids.set(r, gid[c]); }
    // en reposo cae en su propio verde (escalón 6 de 10); la luz la sube a verdes claros y, muy cerca, a los tonos cálidos del candelabro
    for (const c of G.gcells) for (let i = c.a; i < c.b; i++) { const k = inv.get(D[i * 16 + 7]); if (gid[k] === undefined || capH.ramp[i]) continue; capH.ramp[i] = gid[k] + 1; capH.t[i] = 0.65; capH.n[i] = [0, 1, 0]; }
    // y también el césped esculpido del suelo (las manchas verdes grandes), que tenía una rampa demasiado corta para notarse
    for (let i = 0; i < G.grassStart; i++) { const o = i * 16; if (!capH.ramp[i] || D[o + 1] < GY - 0.12) continue; const k = inv.get(D[o + 7]); if (gid[k] === undefined) continue; capH.ramp[i] = gid[k] + 1; capH.t[i] = 0.65; } }
  G.capH = capH; try { G.litH = stage.add(K.light.system(stage, capH, [G.lamp])); } catch (e) { console.warn('farol', e); }
  // base de la isla: los splats esculpidos por debajo del suelo no se ven nunca; se apagan para siempre
  for (let i = 0; i < G.staticEnd; i++) { const o = i * 16; const c = D[o + 7], cr = c % 256, cg = Math.floor(c / 256) % 256, cb = Math.floor(c / 65536); if (cap.ramp[i] && G.base[o + 1] < GY - 0.24 && cg > cr && cg > cb && G.base[o + 1] > GY - 0.8 && inIsland(G.base[o], G.base[o + 2], 1.02)) { D[o + 3] = 0; G.base[o + 3] = 0; } } // solo la cara de abajo del césped
}

function biomeAt(x, z) {
  for (const [ix, iz, r, iy, th] of ISLETS) if (Math.hypot(x - ix, z - iz) < r * 1.05) return ISLE_NAME[th];
  if (!inIsland(x, z, 1.0)) return 'Cielo abierto';
  if (inChapel(x, z, 0.3)) return 'Capilla en ruinas';
  if (Math.hypot(x - TESS_O[0], z - TESS_O[2]) < 2.2) return 'Santuario';
  if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 0.6) return 'Estanque';
  if (river(x, z).e < 1.7) return 'Ribera del río';
  if (TREES.some(([a, b, sc]) => Math.hypot(x - a, z - b) < 1.4 * sc)) return 'Pinar';
  return 'Prado';
}
function groundAt(x, z, y) {
  let top = null; for (const c of COLL) { if (c.top > 8 || y < c.top - 0.35) continue; const inside = c.c ? Math.hypot(x - c.c[0], z - c.c[1]) < c.c[2] * 0.9 : x > c.box[0] && x < c.box[1] && z > c.box[2] && z < c.box[3]; if (inside && (top === null || c.top > top)) top = c.top; }
  if (top !== null) return top;
  if (inIsland(x, z, 0.985)) { const f = inChapel(x, z) ? GY + 0.05 : inWater(x, z) ? (Math.hypot(x - POND[0], z - POND[1]) < POND[2] * 0.75 ? GY - 0.34 : GY - 0.17) : GY; if (y > f - 0.35) return f; }
  for (const [ix, iz, r, iy, th] of ISLETS) if (Math.hypot(x - ix, z - iz) < r * 0.93 && y > iy - 0.35) return iy - (th === 'agua' && inLagoon(x, z) ? 0.17 : th === 'barro' && inMud(x, z) ? 0.05 : 0);
  return null;
}
function collide(nx, nz) {
  const r = 0.14;
  for (const c of COLL) {
    if (hero.y >= c.top - 0.04) continue; // por encima del objeto: no choca (y puedes estar de pie encima)
    if (c.c) { const dx = nx - c.c[0], dz = nz - c.c[1], d = Math.hypot(dx, dz), m = c.c[2] + r; if (d < m && d > 1e-4) { nx = c.c[0] + dx / d * m; nz = c.c[1] + dz / d * m; } }
    else { const [x0, x1, z0, z1] = c.box; if (nx > x0 - r && nx < x1 + r && nz > z0 - r && nz < z1 + r) { const p = [nx - (x0 - r), x1 + r - nx, nz - (z0 - r), z1 + r - nz], m = Math.min(...p); if (m === p[0]) nx = x0 - r; else if (m === p[1]) nx = x1 + r; else if (m === p[2]) nz = z0 - r; else nz = z1 + r; } }
  }
  return [nx, nz];
}

/* Movimiento al estilo Source: fricción en suelo, aceleración en aire con tope (air-strafe),
   salto mantenido = bunny hop (sin fricción el fotograma en que tocas el suelo) y dash con Shift. */
/* ciclo de día (4 min) y clima que va rotando */
const ADM = { fly: false, fast: false, ts: 1 };
let started = false;
const phintEl = document.getElementById('phint');
const DAY_LEN = 600; // un día completo dura 10 minutos
const WX = { day: Math.random(), len: DAY_LEN, state: 'despejado', rain: 0, fog: 0, wind: 0.3, next: 50, tgt: { rain: 0, fog: 0, wind: 0.3 } };
const WEATHERS = [['despejado', 0, 0, 0.3], ['nublado', 0, 0.2, 0.5], ['lluvia', 1, 0.15, 0.8], ['niebla', 0, 0.9, 0.2], ['tormenta', 1, 0.3, 1.0], ['claros', 0.25, 0.05, 0.4]];
function stepWeather(dt) {
  if (!WX.stopDay) WX.day = (WX.day + dt / WX.len) % 1; WX.next -= dt;
  if (WX.lock) WX.next = 999;
  if (WX.next <= 0) { // con pesos: casi siempre despejado o nublado; la lluvia y la tormenta son raras y no se repiten seguidas
    const W8 = { despejado: 40, nublado: 22, claros: 14, niebla: 10, lluvia: 10, tormenta: 4 }, wet = WX.state === 'lluvia' || WX.state === 'tormenta';
    const pool = WEATHERS.filter(w => !(wet && w[1] >= 1)), tot = pool.reduce((a, w) => a + W8[w[0]], 0); let r = Math.random() * tot, w = pool[0];
    for (const q of pool) { r -= W8[q[0]]; if (r <= 0) { w = q; break; } }
    WX.state = w[0]; WX.tgt = { rain: w[1], fog: w[2], wind: w[3] }; WX.next = (w[1] >= 1 ? 40 : 70) + Math.random() * 60; }
  for (const k of ['rain', 'fog', 'wind']) WX[k] += (WX.tgt[k] - WX[k]) * (1 - Math.exp(-dt / 6));
}
const SKY = [ // [fase, multiplicar(tinte), fondo(cielo), brillo]
  [0.0, [150, 160, 210], [6, 6, 18], 0.82], [0.08, [255, 196, 120], [120, 60, 30], 0.95], [0.13, [255, 226, 180], [150, 130, 150], 1.02], [0.18, [255, 248, 232], [128, 178, 226], 1.08], [0.42, [255, 252, 238], [132, 184, 232], 1.1], [0.48, [255, 230, 190], [130, 140, 180], 1.04],
  [0.52, [255, 176, 96], [130, 60, 40], 0.95], [0.6, [190, 150, 200], [40, 20, 60], 0.85], [0.68, [150, 160, 210], [6, 6, 18], 0.82], [1.0, [150, 160, 210], [6, 6, 18], 0.82]];
function skyAt(d) { for (let k = 0; k < SKY.length - 1; k++) { const [a, m0, b0, l0] = SKY[k], [b, m1, b1, l1] = SKY[k + 1]; if (d <= b) { const u = (d - a) / (b - a); return { mul: m0.map((v, i) => lerp(v, m1[i], u)), bg: b0.map((v, i) => lerp(v, b1[i], u)), lum: lerp(l0, l1, u) }; } } return { mul: SKY[0][1], bg: SKY[0][2], lum: SKY[0][3] }; }
const PHASE = d => d < 0.08 ? 'Noche' : d < 0.16 ? 'Amanecer' : d < 0.45 ? 'Día' : d < 0.58 ? 'Atardecer' : 'Noche';
const ST = { v: 100, max: 100, jump: 12, wall: 18, glide: 5.5, regen: 38, wait: 0 };
const GEYSERS = ISLETS.map(([x, z, r, y]) => [x - r * 0.5, z + r * 0.35, y]);
const MV = { max: 2.4, accel: 10, fric: 5.2, stop: 0.8, air: 12, airCap: 0.3, jump: 3.3, grav: 9.5, dash: 4.2, dashCD: 0.75, top: 11 };
let jumpHeld = false, dashQ = false, rollQ = false;
function accelerate(dx, dz, wishSpeed, accel, cap, dt) {
  const cur = hero.vx * dx + hero.vz * dz, add = Math.min(wishSpeed, cap) - cur;
  if (add <= 0) return;
  const acc = Math.min(accel * dt * wishSpeed, add);
  hero.vx += acc * dx; hero.vz += acc * dz;
}
const DRING = []; function dropRing(x, z) { DRING.push({ x, z, t: G.now }); if (DRING.length > 40) DRING.shift(); }
function ring(x, z, amp, sp, life) { const r = G.rings; r.push({ x, z, amp, sp, life, t0: G.now }); if (r.length > 26) r.shift(); }
function splashFx(n) { for (let k = 0; k < n; k++) { const s = G.sparks.find(s => s.life <= 0); if (!s) break; s.x = hero.x + (Math.random() - 0.5) * 0.3; s.z = hero.z + (Math.random() - 0.5) * 0.3; s.y = hero.y + 0.02; s.vy = 0.8 + Math.random() * 1.2; s.life = 0.35 + Math.random() * 0.25; } }
function footprint(ph) { const f = G.feet[(G.footI = ((G.footI || 0) + 1) % G.feet.length)], side = ph % 2 ? 1 : -1; f.x = hero.x + Math.cos(hero.face) * 0.05 * side; f.z = hero.z - Math.sin(hero.face) * 0.05 * side; f.t = G.now; f.w = Math.min(1, hero.wetT / 5); }
const BURST = [];
function impact(x, y, z, nx, nz) { for (let k = 0; k < 26; k++) { const a = Math.random() * TAU, u = Math.random(); BURST.push({ x, y, z, vx: nx * (1 + Math.random() * 2) + Math.cos(a) * 1.4 * u, vy: (Math.random() - 0.3) * 2.6, vz: nz * (1 + Math.random() * 2) + Math.sin(a) * 1.4 * u, life: 0.35 + Math.random() * 0.3 }); } if (BURST.length > 60) BURST.splice(0, BURST.length - 60); Snd.burst(1200, 0.12, 0.25, 'bandpass'); Snd.tone(320, 90, 0.16, 0.12, 'triangle', false); }
/* ataques: clic izq = tajo (mantener = estocada de esgrima que atraviesa), clic der = torbellino mientras lo mantienes */
const ATK = { lDown: false, lT: 0, rDown: false, slash: -9, slashDir: [0, 1], lunge: 0, lungeDir: [0, 1], vortex: 0, f1: [0, 0, 0, 0], f1d: [0, 0, 0, 0], f2: [0, 0, 0, 0], f2d: [0, 0, 0, 0] };
function moveKey() { const m = EQUIP.Shift; if (!m) return; if (ABIL[m]?.kind === 'Esquive') rollQ = true; else dashQ = true; }
function attackDown(btn) { if (menuOpen) return;
  if (btn === 0 && EQUIP.LMB) { if (EQUIP.LMB === 'slash') { ATK.lDown = true; ATK.lT = 0; } else castBasic(EQUIP.LMB); }
  if (btn === 2 && EQUIP.RMB) { if (EQUIP.RMB === 'vortex') { ATK.rDown = true; Snd.vortexOn?.(true); } else holdStart(EQUIP.RMB); } }
function attackUp(btn) {
  if (btn === 0 && ATK.lDown) { ATK.lDown = false; const f = [Math.sin(hero.face), Math.cos(hero.face)];
    Snd.charge(false);
    if (ATK.lT > 0.45) { ATK.lunge = 0.5; ATK.lungeDir = f; ATK.lungeA = [hero.x, hero.z]; ATK.tunnel = 0; hero.vx = f[0] * 12 + hero.vx * 0.2; hero.vz = f[1] * 12 + hero.vz * 0.2; Snd.dash(); Snd.tone(700, 1400, 0.2, 0.05, 'square'); }
    else { ATK.slash = G.now; ATK.slashDir = f; ATK.slashSide = (ATK.slashSide || 1) * -1; Snd.burst(2600, 0.16, 0.18, 'bandpass'); Snd.tone(900, 300, 0.12, 0.03, 'triangle'); } }
  if (btn === 2) { if (ATK.rDown) { ATK.rDown = false; Snd.vortexOn?.(false); } if (ABX.hold) holdEnd(); }
}
/* ---- técnicas: Q = rojo (inversión: repele y revienta lo que toca), E = azul (atracción: absorbe y aplasta hacia un punto),
   Q + E mantenidas a la vez = púrpura hueco (la esfera que borra todo a su paso). Lo que se mueve o se borra lo hace la GPU (campo u_f3). ---- */
const HOL = { on: false, t: 0, dir: [0, 1], a: [0, 0, 0], head: [0, 0, 0], R: 1.05, f3: [0, 0, 0, 0], f3d: [0, 0, 0, 0], lastHum: 0, qT: 0, eT: 0, q: false, e: false,
  red: null, blue: null, flashT: -9, shake: 0, from: [[0, 0, 0], [0, 0, 0]] };
const HP_CH = 0.6, HP_GO = 5.4, HP_HOLD = 2.4, HP_END = 1.6, HP_SPEED = 1.5;
const TOTAL_N = 800;
function techKey(code, down) {
  if (menuOpen) return;
  if (down && code === 'KeyX' && EQUIP.X && EQUIP.X !== 'purple') { castUlt(EQUIP.X); return; }
  if (down && code === 'KeyQ' && EQUIP.Q && EQUIP.Q !== 'red') { castMagic(EQUIP.Q); return; }
  if (down && code === 'KeyE' && EQUIP.E && EQUIP.E !== 'blue') { castMagic(EQUIP.E); return; }
  if ((code === 'KeyQ' && EQUIP.Q !== 'red') || (code === 'KeyE' && EQUIP.E !== 'blue')) return;
  if (code === 'KeyX' && down && EQUIP.X) { if (purpleReady()) { const f = [Math.sin(hero.face), Math.cos(hero.face)]; HOL.from = [handPt(-1, f), handPt(1, f)]; purpleStart(); } return; }
  if (code === 'KeyQ' && !EQUIP.Q) return; if (code === 'KeyE' && !EQUIP.E) return;
  if (code === 'KeyQ') { if (down && !HOL.q) { HOL.q = true; HOL.qT = 0; } else if (!down && HOL.q) { HOL.q = false; if (!HOL.on && HOL.qT > 0.04) fireRed(); } }
  if (code === 'KeyE') { if (down && !HOL.e) { HOL.e = true; HOL.eT = 0; } else if (!down && HOL.e) { HOL.e = false; if (!HOL.on && HOL.eT > 0.04) fireBlue(); } }
}
const handPt = (sx, f) => { const side = [f[1], -f[0]]; return [hero.x + side[0] * 0.36 * sx + f[0] * 0.2, hero.y + 0.48, hero.z + side[1] * 0.36 * sx + f[1] * 0.2]; };
function fireRed() { // rojo: sale disparado de la mano derecha y estalla repeliéndolo todo
  if (ST.v < 15) return; ST.v -= 15; ST.wait = 0.5; const f = [Math.sin(hero.face), Math.cos(hero.face)];
  HOL.red = { p: handPt(-1, f), d: f, t: 0, boom: -1 }; Snd.burst(700, 0.18, 0.12, 'bandpass'); Snd.tone(500, 900, 0.15, 0.03, 'square');
}
function fireBlue() { // azul: aparece delante y lo atrae todo hacia su centro, aplastándolo
  if (ST.v < 15) return; ST.v -= 15; ST.wait = 0.5; const f = [Math.sin(hero.face), Math.cos(hero.face)];
  HOL.blue = { p: [hero.x + f[0] * 2.3, hero.y + 0.55, hero.z + f[1] * 2.3], t: 0 }; Snd.tone(900, 180, 0.6, 0.04, 'sine'); Snd.burst(300, 0.7, 0.12, 'lowpass');
}
function purpleReady(quiet) { // la definitiva no depende de la estamina: solo de que no esté ya en marcha ni recargándose
  if (Snd.ctx && Snd.ctx.state !== 'running') Snd.ctx.resume?.();
  if (!HOL.on && G.now >= (HOL.cd || 0)) return true;
  if (!quiet && G.now - (HOL.fizz || -9) > 0.4) { HOL.fizz = G.now; Snd.tone(300, 150, 0.15, 0.03, 'square'); }
  return false;
}
function purpleStart() {
  HOL.on = true; HOL.t = 0; HOL.cd = G.now + HP_CH + HP_GO + 1.5; HOL.dir = [Math.sin(hero.face), Math.cos(hero.face)]; HOL.q = HOL.e = false; HOL.red = HOL.blue = null; ST.wait = 0.8;
  Snd.tone(160, 900, 0.6, 0.06, 'sawtooth'); Snd.tone(2000, 6000, 0.6, 0.015, 'triangle'); Snd.burst(5000, 0.6, 0.04, 'highpass', true);
}
function purpleBoom() { // la fusión: golpe grave, crujido, acorde que se rompe y un silencio
  HOL.flashT = performance.now(); HOL.shake = 1;
  Snd.tone(95, 26, 1.8, 0.3, 'sine', false); Snd.burst(180, 1.4, 0.55, 'lowpass'); Snd.burst(3200, 0.22, 0.3, 'bandpass');
  for (const fq of [110, 138.6, 164.8, 207.7]) Snd.tone(fq, fq * 0.5, 2.2, 0.035, 'sawtooth');
  Snd.tone(4200, 1200, 0.9, 0.02, 'triangle', true); setTimeout(() => Snd.burst(60, 2.5, 0.25, 'lowpass', true), 120);
}
function orbAt(D, base, n0, c, rr, t, spin, dens) { for (let n = 0; n < n0; n++) { const o = (base + n) * 16, y = 1 - (n + 0.5) / (n0 / 2) % 2, a = n * 2.39996 + t * spin, q = Math.sqrt(Math.max(0, 1 - y * y)), r = rr * (n < n0 / 2 ? 1 : 0.55);
  D[o] = c[0] + Math.cos(a) * q * r; D[o + 1] = c[1] + y * r; D[o + 2] = c[2] + Math.sin(a) * q * r; D[o + 3] = dens; } }
function updateHollow(t, dt) {
  const D = G.D, i0 = G.hp0, f = [Math.sin(hero.face), Math.cos(hero.face)];
  if (HOL.q) HOL.qT += dt; if (HOL.e) HOL.eT += dt;
  if (HOL.on && HOL.t > HP_CH + HP_GO + HP_HOLD + HP_END + 1.5) { HOL.on = false; } // por si algo lo dejó colgado
  if (!HOL.on && HOL.q && HOL.e && EQUIP.X === 'purple' && Math.min(HOL.qT, HOL.eT) > 0.15 && purpleReady(true)) { HOL.from = [handPt(1, f), handPt(-1, f)]; purpleStart(); }
  for (let n = 0; n < TOTAL_N; n++) D[(i0 + n) * 16 + 3] = 0;
  HOL.f3d = [0, 0, 0, 0]; HOL.shake = Math.max(0, HOL.shake - dt * 1.6);
  if (!HOL.on) {
    // orbes cargando en las manos mientras mantienes Q / E
    if (HOL.e) orbAt(D, i0, 60, handPt(1, f), 0.06 + 0.06 * Math.min(1, HOL.eT * 3), t, -7, 2.6);
    if (HOL.q) orbAt(D, i0 + 60, 60, handPt(-1, f), 0.06 + 0.06 * Math.min(1, HOL.qT * 3), t, 7, 2.6);
    // rojo en vuelo y su estallido
    const R = HOL.red; if (R) { R.t += dt;
      if (R.boom < 0) { R.p[0] += R.d[0] * 9 * dt; R.p[2] += R.d[1] * 9 * dt; orbAt(D, i0 + 60, 60, R.p, 0.13, t, 12, 2.8);
        if (R.t > 0.42) { R.boom = 0; HOL.shake = Math.max(HOL.shake, 0.45); Snd.burst(140, 0.7, 0.4, 'lowpass'); Snd.burst(1800, 0.2, 0.15, 'bandpass'); Snd.tone(220, 60, 0.4, 0.06, 'square'); } }
      else { R.boom += dt; const u = R.boom / 0.9, k = 1 - u;
        HOL.f3 = [R.p[0], R.p[1], R.p[2], 0.6 + 2.4 * Math.min(1, u * 3)]; HOL.f3d = [0, 0, 2.2 * k * k, 0];
        for (let n = 0; n < 80; n++) { const o = (i0 + 640 + n) * 16, a = n * 2.39996, y = 1 - (n + 0.5) / 40, q = Math.sqrt(Math.max(0, 1 - y * y)), r = 0.2 + u * (1.6 + hash(n, 7) * 1.4);
          D[o] = R.p[0] + Math.cos(a) * q * r; D[o + 1] = R.p[1] + y * r * 0.6; D[o + 2] = R.p[2] + Math.sin(a) * q * r; D[o + 3] = 3 * k; }
        if (u >= 1) HOL.red = null; } }
    // azul: un punto que lo atrae todo, con remolino
    const Bl = HOL.blue; if (Bl && !(R && R.boom >= 0)) { Bl.t += dt; const u = Bl.t / 2.0, k = u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1;
      orbAt(D, i0, 60, Bl.p, 0.16 * (0.6 + 0.4 * k) * (1 + 0.1 * Math.sin(t * 20)), t, -10, 3);
      for (let n = 0; n < 80; n++) { const o = (i0 + 720 + n) * 16, ph = (n * 0.618 + t * 1.4) % 1, a = n * 2.4 - t * (6 + ph * 8), r = (1 - ph) * 1.8 + 0.15, tl = Math.sin(n * 1.7) * 0.5;
        D[o] = Bl.p[0] + Math.cos(a) * r; D[o + 1] = Bl.p[1] + Math.sin(a) * r * tl; D[o + 2] = Bl.p[2] + Math.sin(a) * r; D[o + 3] = 2.4 * k * Math.sin(ph * Math.PI); }
      HOL.f3 = [Bl.p[0], Bl.p[1], Bl.p[2], 2.6]; HOL.f3d = [0, 0, k, 4];
      if (u >= 1) HOL.blue = null; }
  } else {
    HOL.t += dt; const T = HOL.t, d = HOL.dir;
    const meet = [hero.x + d[0] * 1.2, hero.y + 0.55, hero.z + d[1] * 1.2];
    if (T < HP_CH) { // los dos orbes se juntan delante
      const cv = smooth01(T / HP_CH), L = HOL.from[0], Rr = HOL.from[1];
      orbAt(D, i0, 60, [lerp(L[0], meet[0], cv), lerp(L[1], meet[1], cv), lerp(L[2], meet[2], cv)], 0.13, t, -9, 2.8);
      orbAt(D, i0 + 60, 60, [lerp(Rr[0], meet[0], cv), lerp(Rr[1], meet[1], cv), lerp(Rr[2], meet[2], cv)], 0.13, t, 9, 2.8);
      HOL.a = meet.slice(); HOL.head = meet.slice(); HOL.shake = Math.max(HOL.shake, 0.15 * cv);
      if (T + dt >= HP_CH) purpleBoom();
    } else {
      const g = T - HP_CH, head = HOL.head; let vis = 0, er = 1;
      const grow = smooth01(g / 0.25);
      if (g < HP_GO) { head[0] = HOL.a[0] + d[0] * HP_SPEED * g; head[2] = HOL.a[2] + d[1] * HP_SPEED * g; vis = 1; HOL.shake = Math.max(HOL.shake, 0.18); }
      else if (g < HP_GO + 0.5) vis = 1 - (g - HP_GO) / 0.5;
      else if (g < HP_GO + HP_HOLD) vis = 0;
      else { er = 1 - smooth01((g - HP_GO - HP_HOLD) / HP_END); if (er <= 0) HOL.on = false; }
      const R = HOL.R * grow * (0.25 + 0.75 * vis);
      if (vis > 0.5 && t - HOL.lastHum > 0.42) { HOL.lastHum = t; Snd.burst(80 + Math.random() * 30, 0.55, 0.2, 'lowpass'); if (Math.random() < 0.7) Snd.burst(1200 + Math.random() * 1500, 0.07, 0.06, 'bandpass'); }
      if (vis > 0) {
        for (let n = 0; n < 320; n++) { const o = (i0 + 120 + n) * 16, y = 1 - (n + 0.5) / 160, yy = clamp(y, -1, 1), a = n * 2.39996 + t * 1.3, q = Math.sqrt(Math.max(0, 1 - yy * yy)), w = 1 + 0.14 * Math.sin(t * 6 + n * 1.7), rr = R * (n < 160 ? 1 : 0.8) * w;
          D[o] = head[0] + Math.cos(a) * q * rr; D[o + 1] = head[1] + yy * rr; D[o + 2] = head[2] + Math.sin(a) * q * rr; D[o + 3] = 2.4 * vis; }
        for (let n = 0; n < 60; n++) { const o = (i0 + 440 + n) * 16, y = 1 - (n + 0.5) / 30, a = n * 2.39996 - t * 3, q = Math.sqrt(Math.max(0, 1 - y * y)), rr = R * 0.42 * (1 + 0.15 * Math.sin(t * 17 + n));
          D[o] = head[0] + Math.cos(a) * q * rr; D[o + 1] = head[1] + y * rr; D[o + 2] = head[2] + Math.sin(a) * q * rr; D[o + 3] = 3 * vis; }
        for (let n = 0; n < 140; n++) { const o = (i0 + 500 + n) * 16, ph = (n * 0.618 + t * 0.9) % 1, a = n * 2.4 + t * (4 + ph * 6), rr = R * (2.3 - 1.3 * ph), tilt = Math.sin(n * 1.3) * 0.35;
          D[o] = head[0] + Math.cos(a) * rr; D[o + 1] = head[1] + Math.sin(a) * rr * tilt; D[o + 2] = head[2] + Math.sin(a) * rr; D[o + 3] = 2.2 * vis * Math.sin(ph * Math.PI); } }
      // el borrado: cápsula desde donde nació hasta donde llegó; se queda abierta un rato y luego el mundo vuelve a crecer
      HOL.f3 = [head[0], head[1], head[2], Math.max(0.01, HOL.R * grow * 1.7)]; HOL.f3d = [HOL.a[0], HOL.a[2], er * grow, 3];
    }
  }
  for (let r = i0 >> 9; r <= (i0 + TOTAL_N - 1) >> 9; r++) G.stage.rows[r] = 1;
}
/* ---- cambiar de personaje: se ocultan las piezas del anterior y se activan las del nuevo ---- */
function heroIndices() { const R = G.rig, L = []; for (const nm of CH_PARTS) { const b = R.names.indexOf(nm + CH.sfx); if (b > 0 && R.list[b]) for (const i of R.list[b]) L.push(i); } return Int32Array.from(L); }
function setChar(i, quiet) {
  const D = G.D; if (G.heroD && G.heroIdx) for (let n = 0; n < G.heroIdx.length; n++) D[G.heroIdx[n] * 16 + 3] = G.heroD[n];
  for (let k = 0; k < CHARS.length; k++) if (k !== i) for (const nm of CH_PARTS) rig0().set(nm + sfxOf(k), [0.001, 0, 0, 0, 0.001, 0, 0, 0, 0.001], [0, 0.3, 0], [hero.x, -200, hero.z]);
  CHI = i; CH = CHARS[i]; CH.sfx = sfxOf(i);
  const fl = G.charFl[i]; G.flame0 = fl[0]; G.flame1 = fl[1]; FL.d = null;
  G.heroIdx = heroIndices(); G.heroD = Float32Array.from(G.heroIdx, k => D[k * 16 + 3]); ABX.shW = 1; paintGlider();
  if (G.lamp) { G.lamp.ramp = CH.ramp.slice(); G.litH && G.litH.touch(); }
  tagEl.textContent = `0${i + 1} / ${CH.name.toUpperCase()}`; G.marks = null;
  try { localStorage.setItem('isla-char2', String(i)); } catch (e) { }
  if (!quiet) { Snd.jump(); burst([hero.x, hero.y + 0.35, hero.z], 30, 2.2, CH.flame.flat(), 0, 0.6); }
}
const rig0 = () => G.rig;
for (let i = 0; i < CHARS.length; i++) CHARS[i].sfx = sfxOf(i);
/* ================= técnicas extra (prueba): partículas propias, dos campos de fuerza más (u_f4, u_f5) y 13 habilidades ================= */
const ABX = { hold: null, holdT: 0, comet: 0, cdir: [0, 1], shadow: 0, phoenix: 0, storm: 0, stormT: 0, cd: {}, proj: [], geys: [], meteors: [], f4: [0, 0, 0, 0], f4d: [0, 0, 0, 0], f5: [0, 0, 0, 0], f5d: [0, 0, 0, 0], p4: null, p5: null };
const FXP = { n: 640, life: null, st: null, free: [[], [], []], tiers: [[0, 360], [360, 560], [560, 640]] };
function fxInit() { FXP.life = new Float32Array(FXP.n); FXP.st = Array.from({ length: FXP.n }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, max: 1, cols: [39], g: 0, drag: 0, dens: 2.6 })); }
// spawn: p posición, v velocidad, life segundos, cols colores de la paleta a lo largo de la vida, tier 0/1/2 (tamaño), g gravedad, drag
/* ---- fauna: paseos, saltitos, huidas y voces; solo se mueve la de las islas que tienes cerca ---- */
function creVoice(c, scared) { const d = Math.hypot(hero.x - c.pos[0], hero.z - c.pos[2]); if (d > 6) return; const v = 1 - d / 6, k = c.kind;
  if (k === 'pig' || k === 'boar') scared ? Snd.squeal(v, k === 'boar' ? 0.6 : 1) : Snd.oink(v, k === 'boar' ? 0.7 : 1);
  else if (k === 'piglet' || k === 'boarlet') scared ? Snd.squeal(v * 0.8, 1.4) : Snd.oink(v * 0.7, 1.6);
  else if (k === 'hen') Snd.cluck(v); else if (k === 'crow') Snd.caw(v); else if (k === 'frog') Snd.croak(v); else if (k === 'duck') Snd.quack(v); }
function creSpot(c) { const [cx, cz, R] = c.b, [ix, iz, ir] = c.isl, gx = ix - ir * 0.5, gz = iz + ir * 0.35, land = c.kind !== 'duck' && c.kind !== 'turtle';
  for (let k = 0; k < 20; k++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R, px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d * 0.9;
    if (Math.hypot(px - gx, pz - gz) < 0.9) continue; if (land && c.kind !== 'pig' && c.kind !== 'piglet' && inLagoon(px, pz)) continue; if (!land && !inLagoon(px, pz)) continue;
    if (ISLET_COLL.some(q => q.c ? Math.hypot(px - q.c[0], pz - q.c[1]) < q.c[2] + 0.12 : px > q.box[0] - 0.1 && px < q.box[1] + 0.1 && pz > q.box[2] - 0.1 && pz < q.box[3] + 0.1)) continue; return [px, pz]; } return null; }
function updateFauna(t, dt) {
  const rig = G.rig; if (!rig || !CRE.length) return; dt = Math.min(dt, 0.05);
  const D = G.D, rows = G.stage.rows;
  DEAD_TIPS.forEach((d, k) => { if (Math.hypot(hero.x - d[0], hero.z - d[2]) > GFX.radius + 3) return; const w = 0.06 + WX.wind * 0.18; rig.set('lan' + k, mul(rotM([1, 0, 0], Math.sin(t * 1.4 + k * 1.7) * w), rotM([0, 0, 1], Math.sin(t * 1.1 + k) * w * 0.7)), d, d); });
  // cascadas: franjas que bajan
  if (G_CASC.i1 > G_CASC.i0 && (G.fr & 1) === 0) { const [ix, iz, ir] = ISLETS.find(i => i[4] === 'agua'); if (Math.hypot(hero.x - ix, hero.z - iz) < ir + GFX.radius + 3) { const C = [PACK[39], PACK[57], PACK[56], PACK[52], PACK[56]];
    for (let i = G_CASC.i0; i < G_CASC.i1; i++) { const o = i * 16, ph = (D[o + 1] * 3.1 + D[o] * 0.7 + t * 2.6) % 1; D[o + 7] = C[((ph < 0 ? ph + 1 : ph) * 5) | 0]; }
    for (let r = G_CASC.i0 >> 9; r <= (G_CASC.i1 - 1) >> 9; r++) rows[r] = 1; } }

  // burbujas del barro
  if (Math.random() < dt * 4) { const pl = MUD.pools[(Math.random() * MUD.pools.length) | 0]; if (Math.hypot(hero.x - pl[0], hero.z - pl[1]) < GFX.radius + 2) { const a = Math.random() * TAU, d = Math.random() * pl[2] * 0.7; fx([pl[0] + Math.cos(a) * d * 1.2, MUD.y + 0.03, pl[1] + Math.sin(a) * d], [0, 0.12, 0], 0.7, [19, 59, 17], 0, 0, 0, 2); } }
  for (const c of CRE) {
    const [ix, iz, ir, iy] = c.isl; if (c.init && Math.hypot(hero.x - ix, hero.z - iz) > ir + GFX.radius + 3) continue; c.init = true;
    const dh = Math.hypot(hero.x - c.pos[0], hero.z - c.pos[2]), scare = dh < 1.25 && Math.abs(hero.y - iy) < 1.3;
    let pitch = 0, roll = 0, lift = 0, flap = 0; c.t -= dt;
    if (c.kind === 'fish') { c.a += dt * c.w * (dh < 0.9 ? 2.4 : 1); const L = LAGOON, ca = Math.cos(c.a), sa = Math.sin(c.a), sg = Math.sign(c.w);
      c.pos = [L.x + ca * c.R, iy + 0.03 + Math.sin(t * 2 + c.ph) * 0.006, L.z + sa * c.R * 0.85]; c.yaw = Math.atan2(-sa * sg, ca * 0.85 * sg) + Math.sin(t * 9 + c.ph) * 0.2; }
    else if (c.kind === 'jumper') { const L = LAGOON;
      if (c.st === 'wait') { c.pos = [L.x, iy - 0.4, L.z]; if (c.t <= 0) { const a = Math.random() * TAU, e = Math.random() * 0.55, a2 = a + 0.6 + Math.random() * 0.8, e2 = 0.15 + Math.random() * 0.5;
          c.p0 = [L.x + Math.cos(a) * e * L.r, L.z + Math.sin(a) * e * L.r * 0.85]; c.p1 = [L.x + Math.cos(a2) * e2 * L.r, L.z + Math.sin(a2) * e2 * L.r * 0.85]; c.st = 'jump'; c.j = 0;
          for (let k = 0; k < 10; k++) fx([c.p0[0], iy + 0.07, c.p0[1]], [rr(0.6), 1 + Math.random() * 1.4, rr(0.6)], 0.5, [57, 39, 56], 0, 6); if (dh < 7) Snd.plop((1 - dh / 7) * 0.8); } }
      else { c.j += dt / 0.85; const u = Math.min(1, c.j), hgt = 0.55 * 4 * u * (1 - u); c.pos = [lerp(c.p0[0], c.p1[0], u), iy + 0.02 + hgt, lerp(c.p0[1], c.p1[1], u)]; c.yaw = Math.atan2(c.p1[0] - c.p0[0], c.p1[1] - c.p0[1]);
        const vh = Math.hypot(c.p1[0] - c.p0[0], c.p1[1] - c.p0[1]), vy = 0.55 * 4 * (1 - 2 * u); pitch = -Math.atan2(vy, vh) ; roll = Math.sin(t * 20) * 0.2;
        if (u >= 1) { c.st = 'wait'; c.t = 2.5 + Math.random() * 5; for (let k = 0; k < 12; k++) fx([c.p1[0], iy + 0.07, c.p1[1]], [rr(0.7), 0.8 + Math.random() * 1.6, rr(0.7)], 0.5, [57, 39, 56], 0, 6); if (dh < 7) Snd.plop(1 - dh / 7); } } }
    else if (c.kind === 'fly') { const R = c.R * (scare ? 1.6 : 1), a = t * c.w + c.ph; c.pos = [c.c[0] + Math.cos(a) * R + Math.sin(t * 1.3 + c.ph) * 0.25, c.home[1] + Math.sin(t * 2.1 + c.ph) * 0.18, c.c[1] + Math.sin(a) * R * 0.8 + Math.cos(t * 1.1 + c.ph) * 0.2];
      c.yaw = Math.atan2(-Math.sin(a) * Math.sign(c.w), Math.cos(a) * Math.sign(c.w)); flap = 0.15 + 1.1 * Math.abs(Math.sin(t * 13 + c.ph)); }
    else if (c.kind === 'crow' && c.st === 'fly') { c.fe += dt; c.fa += dt * 1.3; const R = c.fR, cx = ix, cz = iz;
      const up = Math.min(1, c.fe / 0.7, Math.max(0, c.ft - c.fe) / 0.9); c.pos = [cx + Math.cos(c.fa) * R, iy, cz + Math.sin(c.fa) * R * 0.9]; lift = up * 1.4; c.yaw = Math.atan2(-Math.sin(c.fa), Math.cos(c.fa) * 0.9); roll = -0.3 * up; flap = 0.2 + 0.9 * Math.abs(Math.sin(t * 16)) * (0.4 + 0.6 * up);
      if (c.fe >= c.ft) { c.st = 'ground'; c.tgt = null; c.t = 1 + Math.random() * 3; } }
    else { // los que andan por el suelo (o flotan en la laguna)
      if (c.kind === 'crow' && scare) { c.st = 'fly'; c.fe = 0; c.ft = 4 + Math.random() * 3; c.fa = Math.atan2((c.pos[2] - iz) / 0.9, c.pos[0] - ix); c.fR = clamp(Math.hypot(c.pos[0] - ix, c.pos[2] - iz), 0.8, ir * 0.6); creVoice(c, true); }
      if (scare && c.kind !== 'turtle') { const ax = c.pos[0] - hero.x, az = c.pos[2] - hero.z, l = Math.hypot(ax, az) || 1; let tx = c.pos[0] + ax / l * 1.4, tz = c.pos[2] + az / l * 1.4; const [bx, bz, bR] = c.b, bd = Math.hypot(tx - bx, tz - bz); if (bd > bR) { tx = bx + (tx - bx) / bd * bR; tz = bz + (tz - bz) / bd * bR; }
        c.tgt = [tx, tz]; if (!c.run) { c.run = 1; if (t - (c.sq || -9) > 2.5) { c.sq = t; creVoice(c, true); } } }
      if (c.follow && !scare) { const m = c.follow, md = Math.hypot(c.pos[0] - m.pos[0] - c.fo[0], c.pos[2] - m.pos[2] - c.fo[1]); if (md > 0.35) c.tgt = [m.pos[0] + c.fo[0], m.pos[2] + c.fo[1]]; }
      if (!c.tgt && c.t <= 0) { c.tgt = creSpot(c); c.t = 1; }
      let moving = false;
      if (c.tgt) { const dx = c.tgt[0] - c.pos[0], dz = c.tgt[1] - c.pos[2], d = Math.hypot(dx, dz);
        if (d < 0.06) { c.tgt = null; c.run = 0; c.t = 1.5 + Math.random() * 5; }
        else { const want = Math.atan2(dx, dz); let da = ((want - c.yaw + Math.PI * 3) % TAU) - Math.PI; c.yaw += da * Math.min(1, dt * 7);
          const sp = c.sp * (c.run ? 2.6 : 1) * (c.follow && md0(c) > 0.8 ? 1.7 : 1);
          if (c.hopper) { c.hop += dt / (c.run ? 0.24 : 0.34); const fr = c.hop % 1; lift = Math.sin(fr * Math.PI) * (c.kind === 'frog' ? 0.14 : 0.09); pitch = -0.25 * Math.cos(fr * Math.PI); if (Math.abs(da) < 1.2) { const st = Math.min(d, sp * 1.7 * dt); c.pos[0] += Math.sin(c.yaw) * st; c.pos[2] += Math.cos(c.yaw) * st; } if (c.hop > 1 && !c.run && Math.random() < 0.5) { c.hop = 0; c.t = 0.2 + Math.random() * 0.6; c.tgt = c.tgt; } }
          else if (Math.abs(da) < 1.4) { const st = Math.min(d, sp * dt); c.pos[0] += Math.sin(c.yaw) * st; c.pos[2] += Math.cos(c.yaw) * st; }
          moving = true; } }
      const fl = c.kind === 'duck' || c.kind === 'turtle', gy = fl ? c.home[1] : iy - (c.kind !== 'crow' && inMud(c.pos[0], c.pos[2]) ? 0.03 : 0); c.pos[1] = gy;
      if (fl) { lift = Math.sin(t * 2.3 + c.ph) * 0.008; roll = Math.sin(t * 1.7 + c.ph) * 0.06; if (moving && Math.random() < dt * 3) fx([c.pos[0] - Math.sin(c.yaw) * 0.1, iy + 0.065, c.pos[2] - Math.cos(c.yaw) * 0.1], [rr(0.1), 0.05, rr(0.1)], 0.4, [39, 57], 0); }
      else if (!c.hopper && moving) { const w = t * (c.run ? 22 : 13) + c.ph; lift = Math.abs(Math.sin(w)) * 0.014 * (c.kind === 'hen' ? 1.5 : 1); roll = Math.sin(w) * 0.06; }
      else if (!moving) { if (c.kind === 'hen') pitch = Math.sin(t * 9 + c.ph) > 0.55 ? 0.55 : 0;
        else if ((c.kind === 'pig' || c.kind === 'piglet' || c.kind === 'boarlet') && inMud(c.pos[0], c.pos[2])) { roll = Math.sin(t * 1.8 + c.ph) * 0.55; if (Math.random() < dt * 2) fx([c.pos[0], iy + 0.08, c.pos[2]], [rr(0.4), 0.6 + Math.random() * 0.5, rr(0.4)], 0.5, [16, 17, 20], 0, 6); }
        else if (c.kind === 'pig' || c.kind === 'boar') pitch = 0.12 + Math.sin(t * 5 + c.ph) * 0.08; }
      c.snd -= dt; if (c.snd <= 0) { c.snd = 3 + Math.random() * 8; if (dh < 6) creVoice(c, false); } }
    const A = mul(rotM([0, 1, 0], c.yaw), mul(rotM([1, 0, 0], pitch), rotM([0, 0, 1], roll))), p = [c.pos[0], c.pos[1] + lift, c.pos[2]];
    rig.set(c.tag, A, c.home, p);
    if (c.wing !== undefined) for (const sd of [-1, 1]) { const off = mv(A, [sd * c.wing, c.wy, 0]); rig.set(c.tag + (sd < 0 ? 'L' : 'R'), mul(A, rotM([0, 0, 1], sd * flap)), [c.home[0] + sd * c.wing, c.home[1] + c.wy, c.home[2]], [p[0] + off[0], p[1] + off[1], p[2] + off[2]]); }
  }
}
const md0 = c => c.follow ? Math.hypot(c.pos[0] - c.follow.pos[0], c.pos[2] - c.follow.pos[2]) : 0;
function fx(p, v, life, cols, tier = 0, g = 0, drag = 0, dens = 2.6) {
  if (!FXP.life) fxInit(); const [a, b] = FXP.tiers[tier]; let i = -1;
  for (let k = 0; k < 24; k++) { const j = a + ((Math.random() * (b - a)) | 0); if (FXP.life[j] <= 0) { i = j; break; } } if (i < 0) for (let j = a; j < b; j++) if (FXP.life[j] <= 0) { i = j; break; } if (i < 0) return;
  const q = FXP.st[i]; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0]; q.vy = v[1]; q.vz = v[2]; q.max = life; q.cols = cols; q.g = g; q.drag = drag; q.dens = dens; FXP.life[i] = life;
}
function fxUpdate(dt) {
  if (!FXP.life) fxInit(); const D = G.D, i0 = G.fx0;
  for (let i = 0; i < FXP.n; i++) { const o = (i0 + i) * 16, L = FXP.life[i]; if (L <= 0) { if (D[o + 3] !== 0) D[o + 3] = 0; continue; }
    const q = FXP.st[i]; FXP.life[i] = L - dt; q.vy -= q.g * dt; const dr = Math.exp(-q.drag * dt); q.vx *= dr; q.vy *= dr; q.vz *= dr; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    const u = 1 - Math.max(0, FXP.life[i]) / q.max, c = q.cols[Math.min(q.cols.length - 1, (u * q.cols.length) | 0)];
    D[o] = q.x; D[o + 1] = q.y; D[o + 2] = q.z; D[o + 3] = FXP.life[i] > 0 ? q.dens * (u < 0.15 ? 0.6 + u * 2.7 : 1 - Math.max(0, u - 0.6) / 0.4) : 0; D[o + 7] = PACK[c]; }
  for (let r = i0 >> 9; r <= (i0 + FXP.n - 1) >> 9; r++) G.stage.rows[r] = 1;
}
const fwd = () => [Math.sin(hero.face), Math.cos(hero.face)];
const rr = (a = 1) => (Math.random() - 0.5) * 2 * a;
function cdOk(id, t) { if (G.now < (ABX.cd[id] || 0)) { if (G.now - (ABX.fz || -9) > 0.3) { ABX.fz = G.now; Snd.tone(300, 150, 0.1, 0.02, 'square'); } return false; } ABX.cd[id] = G.now + t; return true; }
function stOk(n) { if (ST.v < n) { Snd.tone(300, 150, 0.1, 0.02, 'square'); return false; } ST.v -= n; ST.wait = 0.5; return true; }
// pulsos de fuerza en la GPU: tipo 0 empujón, 1 torbellino (levanta), 2 túnel, 3 borrar esfera (cráter)
function pulse(slot, p, R, k, type, dur, dir = [0, 0]) { ABX[slot] = { p, R, k, type, dur, t: 0, dir }; }
function flash(a = 0.35, ms = 70) { const fl = document.getElementById('flash'); fl.style.transition = 'none'; fl.style.opacity = a; setTimeout(() => { fl.style.transition = 'opacity .25s'; fl.style.opacity = 0; }, ms); }
function bolt(a, b, cols = [39, 57, 34], n = 26, jag = 0.35) { // un rayo hecho de partículas entre dos puntos
  let prev = a; for (let k = 1; k <= n; k++) { const u = k / n, j = Math.sin(u * Math.PI) * jag, q = [a[0] + (b[0] - a[0]) * u + rr(j), a[1] + (b[1] - a[1]) * u + rr(j * 0.6), a[2] + (b[2] - a[2]) * u + rr(j)];
    for (let s2 = 0; s2 < 2; s2++) { const v = s2 / 2; fx([prev[0] + (q[0] - prev[0]) * v, prev[1] + (q[1] - prev[1]) * v, prev[2] + (q[2] - prev[2]) * v], [0, 0, 0], 0.16 + Math.random() * 0.08, cols, k % 5 ? 0 : 1, 0, 0, 3.2); } prev = q; } }
function burst(p, n, speed, cols, tier = 0, life = 0.6, g = 0, up = 0) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, e = rr(1), s2 = speed * (0.4 + Math.random() * 0.6); fx(p, [Math.cos(a) * s2 * Math.sqrt(1 - e * e), e * s2 * 0.6 + up, Math.sin(a) * s2 * Math.sqrt(1 - e * e)], life * (0.6 + Math.random() * 0.6), cols, tier, g, 1.5); } }
/* --- Shift --- */
function castDash(id, dir) {
  const f = dir || fwd(), l = Math.hypot(f[0], f[1]) || 1, d = [f[0] / l, f[1] / l];
  if (id === 'blink') { if (!cdOk('blink', 0.9)) return; const a = [hero.x, hero.y + 0.35, hero.z]; let x = hero.x, z = hero.z;
    for (let k = 0; k < 16; k++) { const tx = x + d[0] * 0.2, tz = z + d[1] * 0.2, [cx, cz] = collide(tx, tz); if (Math.hypot(cx - tx, cz - tz) > 1e-4) break; x = tx; z = tz; }
    burst(a, 22, 2.5, [36, 62, 39], 0, 0.5); hero.x = x; hero.z = z; hero.face = Math.atan2(d[0], d[1]); const b = [x, hero.y + 0.35, z]; burst(b, 22, 2.2, [39, 62, 36], 0, 0.5);
    for (let k = 0; k < 14; k++) { const u = k / 13; fx([a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u], [0, 0.3, 0], 0.35 + u * 0.2, [62, 36, 61], 1); }
    Snd.tone(1600, 300, 0.18, 0.04, 'sine'); Snd.burst(4000, 0.12, 0.08, 'highpass'); }
  if (id === 'comet') { if (!cdOk('comet', 1.2) || !stOk(10)) return; ABX.comet = 0.32; ABX.cdir = d; hero.face = Math.atan2(d[0], d[1]); Snd.burst(500, 0.5, 0.25, 'lowpass'); Snd.tone(200, 900, 0.3, 0.05, 'sawtooth'); }
  if (id === 'grapple') { if (!cdOk('grapple', 1.2) || !stOk(10)) return; let L = 6.5; for (let s2 = 0.4; s2 < 6.5; s2 += 0.2) { const x = hero.x + d[0] * s2, z = hero.z + d[1] * s2, [cx, cz] = collide(x, z); if (Math.hypot(cx - x, cz - z) > 1e-4) { L = s2 - 0.3; break; } }
    const tx = hero.x + d[0] * L, tz = hero.z + d[1] * L, ty = Math.max(hero.y, (groundAt(tx, tz, hero.y + 3) ?? hero.y)) + 0.35; ABX.grap = { a: [hero.x, hero.y, hero.z], b: [tx, ty, tz], t: 0, dur: 0.42 }; hero.face = Math.atan2(d[0], d[1]);
    for (let k = 0; k < 24; k++) { const u = k / 23; fx([hero.x + d[0] * L * u, hero.y + 0.5 + Math.sin(u * Math.PI) * 0.4, hero.z + d[1] * L * u], [0, 0, 0], 0.4 + u * 0.15, [33, 13, 12], k % 3 ? 0 : 1); }
    Snd.tone(300, 900, 0.18, 0.05, 'triangle'); Snd.burst(2200, 0.15, 0.08, 'bandpass'); }
  if (id === 'ascend') { if (!cdOk('ascend', 1.4) || !stOk(12)) return; hero.vy = 6.4; hero.vx += d[0] * 2.5; hero.vz += d[1] * 2.5; hero.ground = false;
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; fx([hero.x + Math.cos(a) * 0.3, hero.y + 0.05, hero.z + Math.sin(a) * 0.3], [Math.cos(a) * 3, 0.4, Math.sin(a) * 3], 0.45, [39, 58, 55], 0, 0, 3); }
    pulse('p4', [hero.x, hero.y + 0.2, hero.z], 1.6, 1.2, 1, 0.5); Snd.burst(1200, 0.4, 0.15, 'bandpass'); Snd.tone(300, 1200, 0.35, 0.04, 'triangle'); }
}
/* --- Ctrl --- */
function castDodge(id, dir) {
  const f = fwd();
  if (id === 'shadow') { if (!cdOk('shadow', 1.3) || !stOk(10)) return; ABX.shadow = 0.75; burst([hero.x, hero.y + 0.3, hero.z], 26, 1.4, [53, 4, 1], 1, 0.7, -0.4); Snd.burst(300, 0.5, 0.2, 'lowpass'); Snd.tone(500, 120, 0.4, 0.03, 'sine'); }
  if (id === 'backflip') { if (!hero.ground || !cdOk('backflip', 0.8) || !stOk(10)) return; hero.flip = 0.55; hero.vy = 4.3; hero.vx = -f[0] * 4.6; hero.vz = -f[1] * 4.6; hero.ground = false; burst([hero.x, hero.y + 0.05, hero.z], 12, 1.5, [55, 58, 39], 0, 0.4); Snd.swish(); Snd.jump(); }
}
/* --- clic izquierdo --- */
function castBasic(id) {
  const f = fwd(), h = [hero.x + f[1] * 0.12 + f[0] * 0.25, hero.y + 0.48, hero.z - f[0] * 0.12 + f[1] * 0.25];
  if (id === 'bolt') { if (!cdOk('bolt', 0.35)) return; let L = 5.5; for (let s2 = 0.3; s2 < 5.5; s2 += 0.2) { const x = hero.x + f[0] * s2, z = hero.z + f[1] * s2, [cx, cz] = collide(x, z); if (Math.hypot(cx - x, cz - z) > 1e-4) { L = s2; break; } }
    const e = [hero.x + f[0] * L, hero.y + 0.4, hero.z + f[1] * L]; bolt(h, e); setTimeout(() => bolt(h, e, [57, 39, 34], 20, 0.45), 60); burst(e, 18, 2.8, [39, 57, 34], 0, 0.35);
    pulse('p4', e, 1.4, 1.5, 0, 0.35); flash(0.18, 40); Snd.burst(3200, 0.25, 0.25, 'bandpass'); Snd.burst(120, 0.35, 0.25, 'lowpass'); Snd.tone(1800, 200, 0.15, 0.03, 'square'); }
  if (id === 'boomerang') { if (ABX.boom || !cdOk('boomerang', 0.3)) return; ABX.boom = { p: h.slice(), d: f, t: 0 }; Snd.tone(600, 1200, 0.25, 0.04, 'triangle'); }
  if (id === 'stars') { if (!cdOk('stars', 0.5)) return; for (const sp of [-0.36, -0.18, 0, 0.18, 0.36]) { const a = hero.face + sp; ABX.proj.push({ p: h.slice(), v: [Math.sin(a) * 9, 0.6, Math.cos(a) * 9], t: 0, ph: Math.random() * TAU, star: true }); } Snd.tone(1200, 2000, 0.12, 0.03, 'sine'); Snd.tone(1500, 2400, 0.1, 0.02, 'sine'); }
  if (id === 'arcane') { if (!cdOk('arcane', 0.45)) return; for (const sp of [-0.28, 0, 0.28]) { const a = hero.face + sp; ABX.proj.push({ p: h.slice(), v: [Math.sin(a) * 7, 0, Math.cos(a) * 7], t: 0, ph: Math.random() * TAU }); }
    Snd.tone(700, 1400, 0.12, 0.04, 'triangle'); Snd.tone(900, 1800, 0.12, 0.03, 'triangle'); }
}
/* --- clic derecho (mantener) --- */
function holdStart(id) { ABX.hold = id; ABX.holdT = 0; if (id === 'dragon') Snd.burst(400, 0.6, 0.18, 'lowpass'); if (id === 'barrier') Snd.tone(220, 440, 0.4, 0.04, 'sine'); if (id === 'frost') Snd.burst(5000, 0.5, 0.1, 'highpass'); }
function holdEnd() { if (ABX.hold === 'barrier') Snd.tone(440, 220, 0.25, 0.03, 'sine'); ABX.hold = null; }
/* --- Q / E --- */
function castMagic(id) {
  const f = fwd();
  if (id === 'meteor') { if (!cdOk('meteor', 2.2) || !stOk(20)) return; const tx = hero.x + f[0] * 4.5, tz = hero.z + f[1] * 4.5, ty = groundAt(tx, tz, hero.y + 3) ?? hero.y;
    ABX.meteors.push({ t: 0, a: [tx - f[0] * 3 - 2, ty + 10, tz - f[1] * 3 - 1.5], b: [tx, ty, tz] }); Snd.tone(1200, 200, 0.8, 0.04, 'sawtooth'); }
  if (id === 'fireball') { if (!cdOk('fireball', 0.9) || !stOk(15)) return; const h = [hero.x + f[0] * 0.4, hero.y + 0.45, hero.z + f[1] * 0.4]; ABX.fball = { p: h, v: [f[0] * 8, 0, f[1] * 8], t: 0 }; Snd.burst(500, 0.4, 0.2, 'lowpass'); Snd.tone(200, 400, 0.3, 0.05, 'sawtooth'); }
  if (id === 'roots') { if (!cdOk('roots', 1.6) || !stOk(12)) return; ABX.roots = { o: [hero.x, hero.y, hero.z], d: f, t: 0, n: 0 }; }
  if (id === 'frostnova') { if (!cdOk('frostnova', 2) || !stOk(15)) return; ABX.nova = { p: [hero.x, hero.y, hero.z], t: 0 }; Snd.burst(5000, 0.6, 0.12, 'highpass', true); Snd.tone(1800, 600, 0.5, 0.04, 'sine'); }
  if (id === 'leafstorm') { if (!cdOk('leafstorm', 2.6) || !stOk(15)) return; ABX.leaf = { p: [hero.x + f[0], hero.y, hero.z + f[1]], d: f, t: 0 }; Snd.burst(1400, 1.2, 0.12, 'bandpass', true); }
  if (id === 'geyser') { if (!cdOk('geyser', 2.5) || !stOk(15)) return; const gx = hero.x + f[0] * 2.2, gz = hero.z + f[1] * 2.2; ABX.geys.push({ t: 0, p: [gx, groundAt(gx, gz, hero.y + 3) ?? hero.y, gz] }); Snd.burst(900, 0.8, 0.2, 'bandpass'); Snd.tone(150, 600, 0.6, 0.05, 'sine'); }
}
/* --- X --- */
function castUlt(id) {
  if (id === 'storm') { if (!cdOk('storm', 10)) return; ABX.storm = 6.5; ABX.stormT = 0; flash(0.4, 80); Snd.burst(80, 2.5, 0.35, 'lowpass', true); Snd.tone(110, 55, 2, 0.06, 'sawtooth'); }
  if (id === 'singularity') { if (!cdOk('singularity', 12)) return; const f = fwd(), x = hero.x + f[0] * 4, z = hero.z + f[1] * 4; ABX.sing = { p: [x, (groundAt(x, z, hero.y + 3) ?? hero.y) + 1.1, z], t: 0 }; flash(0.25, 60); Snd.tone(90, 40, 2.5, 0.12, 'sine', false); Snd.burst(120, 2.5, 0.2, 'lowpass', true); }
  if (id === 'phoenix') { if (!cdOk('phoenix', 12)) return; ABX.phoenix = 7.5; hero.vy = Math.max(hero.vy, 4.5); hero.ground = false; hero.gliding = false; flash(0.3, 60); burst([hero.x, hero.y + 0.4, hero.z], 50, 3.5, [32, 31, 46, 30], 1, 0.8);
    Snd.tone(300, 1200, 0.6, 0.06, 'sawtooth'); Snd.burst(600, 1, 0.3, 'bandpass', true); }
}
function updateAbilities(t, dt) {
  const D = G.D;
  // proyectiles arcanos
  for (let k = ABX.proj.length - 1; k >= 0; k--) { const q = ABX.proj[k]; q.t += dt; const w = Math.sin(q.t * 18 + q.ph) * 0.9; q.p[0] += (q.v[0] + q.v[2] * w * 0.2) * dt; q.p[2] += (q.v[2] - q.v[0] * w * 0.2) * dt; q.p[1] += Math.cos(q.t * 14 + q.ph) * 0.4 * dt;
    if (q.star) { q.p[1] += (q.v[1] -= 3 * dt) * dt; fx(q.p.slice(), [rr(0.3), rr(0.3), rr(0.3)], 0.25, [39, 32, 49], 0); } else { fx(q.p.slice(), [rr(0.2), rr(0.2), rr(0.2)], 0.25, [39, 51, 36], 1); fx(q.p.slice(), [rr(0.5), rr(0.5), rr(0.5)], 0.35, [51, 62], 0); }
    const [cx, cz] = collide(q.p[0], q.p[2]), hit = Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4; if (q.t > 0.85 || hit) { burst(q.p, 14, 2.2, [39, 51, 62], 0, 0.4); pulse('p5', q.p.slice(), 0.9, 1, 0, 0.3); Snd.burst(2400, 0.1, 0.08, 'bandpass'); ABX.proj.splice(k, 1); } }
  // estela del cometa
  if (ABX.comet > 0) { for (let k = 0; k < 5; k++) fx([hero.x + rr(0.15), hero.y + 0.3 + rr(0.15), hero.z + rr(0.15)], [-ABX.cdir[0] * 2 + rr(0.6), 0.6 + rr(0.3), -ABX.cdir[1] * 2 + rr(0.6)], 0.5, [32, 31, 46, 30, 1], k % 2, 0, 1.5);
    pulse('p4', [hero.x, hero.y + 0.3, hero.z], 1.1, 1.3, 0, 0.12); }
  // sombra: el mago se vuelve casi invisible y deja humo
  if (G.heroD) { const was = ABX.shW || 0, k = ABX.shadow > 0 ? 0.12 : 1; if (k !== 1 || was !== 1) { for (let n = 0; n < G.heroIdx.length; n++) { const i = G.heroIdx[n]; D[i * 16 + 3] = G.heroD[n] * k; } ABX.shW = k; } }
  if (ABX.shadow > 0) { ABX.shadow -= dt; if (Math.random() < 0.7) fx([hero.x + rr(0.2), hero.y + 0.2 + Math.random() * 0.4, hero.z + rr(0.2)], [0, 0.4, 0], 0.7, [53, 4, 1], 1, 0, 0.5, 1.6); if (ABX.shadow <= 0) burst([hero.x, hero.y + 0.3, hero.z], 16, 1.2, [53, 4, 1], 1, 0.5); }
  if (hero.flip > 0) hero.flip -= dt;
  // barrera / escarcha (mantener clic derecho)
  if (ABX.hold) { ABX.holdT += dt; const f = fwd();
    if (ABX.hold === 'barrier') { for (let k = 0; k < 12; k++) { const y = Math.random() * 2 - 1, a = Math.random() * TAU, q = Math.sqrt(1 - y * y), R = 0.95; fx([hero.x + Math.cos(a) * q * R, hero.y + 0.35 + y * R * 0.85, hero.z + Math.sin(a) * q * R], [0, 0, 0], 0.12, [57, 34, 39], k % 3 ? 0 : 1, 0, 0, 2); }
      pulse('p4', [hero.x, hero.y + 0.3, hero.z], 1.5, 1.1, 0, 0.15); if (t - (ABX.hum || 0) > 0.5) { ABX.hum = t; Snd.tone(330, 330, 0.5, 0.012, 'sine'); } }
    if (ABX.hold === 'frost') { const L = 5.5, h = [hero.x + f[0] * 0.3, hero.y + 0.45, hero.z + f[1] * 0.3];
      for (let k = 0; k < 9; k++) { const u = Math.random(); fx([h[0] + f[0] * L * u + rr(0.12), h[1] + rr(0.1), h[2] + f[1] * L * u + rr(0.12)], [f[0] * 1.2 + rr(0.3), rr(0.3), f[1] * 1.2 + rr(0.3)], 0.3, [39, 57, 34, 55], k % 4 ? 0 : 1, 0, 1); }
      ABX.f4 = [h[0] + f[0] * L, h[1], h[2] + f[1] * L, 1.3]; ABX.f4d = [h[0], h[2], 1.0, 2]; ABX.p4 = null; if (t - (ABX.hum || 0) > 0.3) { ABX.hum = t; Snd.burst(4000 + Math.random() * 2000, 0.3, 0.05, 'highpass'); } } }
  // meteoros
  for (let k = ABX.meteors.length - 1; k >= 0; k--) { const m = ABX.meteors[k]; m.t += dt; const u = Math.min(1, m.t / 0.75), p = [m.a[0] + (m.b[0] - m.a[0]) * u, m.a[1] + (m.b[1] - m.a[1]) * u * u, m.a[2] + (m.b[2] - m.a[2]) * u];
    for (let s2 = 0; s2 < 5; s2++) fx([p[0] + rr(0.15), p[1] + rr(0.15), p[2] + rr(0.15)], [rr(0.4), 1 + rr(0.4), rr(0.4)], 0.55, [39, 32, 31, 46, 1], s2 % 2 ? 1 : 2, 0, 1);
    if (u >= 1) { ABX.meteors.splice(k, 1); const b = m.b; burst([b[0], b[1] + 0.2, b[2]], 60, 6, [39, 32, 31, 46, 1], 1, 0.9, 6, 2); burst([b[0], b[1] + 0.3, b[2]], 30, 2, [55, 54, 53], 2, 1.4, -0.3, 0.5);
      pulse('p4', [b[0], b[1] + 0.3, b[2]], 3, 2.4, 0, 0.9); pulse('p5', [b[0], b[1] - 0.2, b[2]], 1.0, 1, 3, 2.2); HOL.shake = Math.max(HOL.shake, 0.7); flash(0.45, 70);
      Snd.burst(70, 1.6, 0.5, 'lowpass', true); Snd.burst(2000, 0.3, 0.25, 'bandpass'); Snd.tone(90, 30, 1.2, 0.2, 'sine', false); } }
  // géiseres arcanos
  for (let k = ABX.geys.length - 1; k >= 0; k--) { const g = ABX.geys[k]; g.t += dt; const p = g.p;
    for (let s2 = 0; s2 < 6; s2++) { const a = Math.random() * TAU, r = Math.random() * 0.45; fx([p[0] + Math.cos(a) * r, p[1] + 0.05, p[2] + Math.sin(a) * r], [rr(0.3), 4 + Math.random() * 3, rr(0.3)], 0.7, [39, 57, 34, 35], s2 % 3 ? 0 : 1, 2, 0.5); }
    ABX.f4 = [p[0], p[1] + 0.5, p[2], 1.6]; ABX.f4d = [0, 0, 1, 1]; ABX.p4 = null;
    const d = Math.hypot(hero.x - p[0], hero.z - p[2]); if (d < 0.9 && hero.y < p[1] + 6) { hero.vy = Math.max(hero.vy, 6.5); hero.ground = false; }
    if (g.t > 2.6) ABX.geys.splice(k, 1); }
  // tormenta: rayos alrededor del mago
  if (ABX.storm > 0) { ABX.storm -= dt; ABX.stormT -= dt;
    if (ABX.stormT <= 0) { ABX.stormT = 0.28 + Math.random() * 0.25; const a = Math.random() * TAU, r = 1.6 + Math.random() * 4, x = hero.x + Math.cos(a) * r, z = hero.z + Math.sin(a) * r, y = groundAt(x, z, hero.y + 4) ?? hero.y;
      bolt([x + rr(1.5), y + 9, z + rr(1.5)], [x, y, z], [39, 39, 57, 62], 34, 0.9); burst([x, y + 0.1, z], 24, 3.5, [39, 57, 62], 0, 0.4, 4, 1); pulse('p5', [x, y + 0.3, z], 1.8, 2, 0, 0.4); flash(0.25, 50); HOL.shake = Math.max(HOL.shake, 0.35);
      Snd.burst(3000, 0.18, 0.3, 'bandpass'); Snd.burst(90, 1.2, 0.3, 'lowpass', true); } }
  // fénix: alas de fuego mientras vuelas
  if (ABX.phoenix > 0) { ABX.phoenix -= dt; const f = fwd(), sd = [f[1], -f[0]], fl = Math.sin(t * 9);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const u = (k + Math.random()) / 4, wx = sd[0] * sx * (0.25 + u * 1.1), wz = sd[1] * sx * (0.25 + u * 1.1), wy = 0.55 + Math.sin(u * 2.6) * 0.35 * (0.6 + 0.4 * fl) - u * 0.1;
      fx([hero.x + wx - f[0] * (0.1 + u * 0.3), hero.y + wy, hero.z + wz - f[1] * (0.1 + u * 0.3)], [-f[0] * 1.5 + rr(0.3), rr(0.3) - 0.3, -f[1] * 1.5 + rr(0.3)], 0.35 + u * 0.2, [32, 31, 46, 30], k % 2, 0, 1); }
    if (ABX.phoenix <= 0) { hero.gliding = false; burst([hero.x, hero.y + 0.4, hero.z], 30, 2.5, [31, 46, 30, 1], 1, 0.6); } }
  // pulsos de fuerza (se desvanecen solos)
  for (const sl of ['p4', 'p5']) { const q = ABX[sl], f = sl === 'p4' ? 'f4' : 'f5'; if (!q) { if (sl === 'p5' || !(ABX.hold === 'frost' || ABX.hold === 'dragon' || ABX.geys.length || ABX.nova || ABX.leaf || ABX.sing)) { ABX[f] = [0, 0, 0, 0]; ABX[f + 'd'] = [0, 0, 0, 0]; } continue; }
    q.t += dt; const u = q.t / q.dur, k = q.k * (q.type === 3 ? (u < 0.15 ? u / 0.15 : u > 0.7 ? Math.max(0, (1 - u) / 0.3) : 1) : Math.max(0, 1 - u) ** 1.5);
    if (q.type === 3) { ABX[f] = [q.p[0], q.p[1], q.p[2], q.R * 1.7]; ABX[f + 'd'] = [q.p[0], q.p[2], k, 3]; } else { ABX[f] = [q.p[0], q.p[1], q.p[2], q.R]; ABX[f + 'd'] = [q.dir[0], q.dir[1], k, q.type]; }
    if (u >= 1) ABX[sl] = null; }
  // enredadera: te arrastra en arco hasta el punto
  if (ABX.grap) { const g = ABX.grap; g.t += dt; const u = Math.min(1, g.t / g.dur), e = u * u * (3 - 2 * u); hero.x = g.a[0] + (g.b[0] - g.a[0]) * e; hero.z = g.a[2] + (g.b[2] - g.a[2]) * e; hero.y = g.a[1] + (g.b[1] - g.a[1]) * e + Math.sin(u * Math.PI) * 0.9;
    hero.vx = (g.b[0] - g.a[0]) / g.dur * 0.5; hero.vz = (g.b[2] - g.a[2]) / g.dur * 0.5; hero.vy = 0; hero.ground = false; fx([hero.x + rr(0.1), hero.y + 0.4, hero.z + rr(0.1)], [0, 0, 0], 0.3, [33, 12], 0); if (u >= 1) { ABX.grap = null; hero.vy = 2.2; } }
  // bumerán: va y vuelve
  if (ABX.boom) { const b = ABX.boom; b.t += dt; const out = b.t < 0.42, hp = [hero.x, hero.y + 0.45, hero.z];
    if (out) { b.p[0] += b.d[0] * 11 * dt; b.p[2] += b.d[1] * 11 * dt; } else { const dx = hp[0] - b.p[0], dy = hp[1] - b.p[1], dz = hp[2] - b.p[2], l = Math.hypot(dx, dy, dz) || 1, sp = Math.min(l, 13 * dt); b.p[0] += dx / l * sp; b.p[1] += dy / l * sp; b.p[2] += dz / l * sp; if (l < 0.3 || b.t > 2) ABX.boom = null; }
    for (let k = 0; k < 4; k++) { const a = b.t * 30 + k * Math.PI / 2; fx([b.p[0] + Math.cos(a) * 0.22, b.p[1], b.p[2] + Math.sin(a) * 0.22], [0, 0, 0], 0.15, [39, 57, 34], k % 2); }
    pulse('p5', b.p.slice(), 0.9, 1, 0, 0.12); }
  // bola de fuego
  if (ABX.fball) { const q = ABX.fball; q.t += dt; q.p[0] += q.v[0] * dt; q.p[2] += q.v[2] * dt; for (let k = 0; k < 3; k++) fx([q.p[0] + rr(0.1), q.p[1] + rr(0.1), q.p[2] + rr(0.1)], [rr(0.4), 0.5, rr(0.4)], 0.4, [39, 32, 31, 46, 30], k ? 0 : 2, 0, 1);
    const [cx, cz] = collide(q.p[0], q.p[2]), gy = groundAt(q.p[0], q.p[2], q.p[1] + 0.5); if (Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4 || q.t > 0.9 || (gy !== null && q.p[1] < gy + 0.1)) { burst(q.p, 40, 4.5, [39, 32, 31, 46, 1], 1, 0.6, 3, 1); pulse('p4', q.p.slice(), 2.2, 2, 0, 0.6); HOL.shake = Math.max(HOL.shake, 0.4); flash(0.2, 40); Snd.burst(100, 0.9, 0.4, 'lowpass', true); Snd.burst(1500, 0.2, 0.15, 'bandpass'); ABX.fball = null; } }
  // raíces: brotan una tras otra
  if (ABX.roots) { const r2 = ABX.roots; r2.t += dt; while (r2.n < 8 && r2.t > r2.n * 0.08) { const s2 = 1 + r2.n * 0.75, x = r2.o[0] + r2.d[0] * s2, z = r2.o[2] + r2.d[1] * s2, y = groundAt(x, z, r2.o[1] + 2) ?? r2.o[1];
      for (let k = 0; k < 14; k++) fx([x + rr(0.2), y + 0.05, z + rr(0.2)], [rr(0.6), 2.5 + Math.random() * 2.5, rr(0.6)], 0.55, [21, 59, 12, 33], k % 4 ? 0 : 1, 6, 0.5); pulse('p5', [x, y + 0.2, z], 1.1, 1.3, 1, 0.5); Snd.burst(300 + r2.n * 40, 0.15, 0.12, 'lowpass'); r2.n++; }
    if (r2.n >= 8 && r2.t > 1) ABX.roots = null; }
  // nova de escarcha: anillo que crece
  if (ABX.nova) { const n2 = ABX.nova; n2.t += dt; const u = Math.min(1, n2.t / 0.55), R2 = 0.3 + u * 3.2; for (let k = 0; k < 18; k++) { const a = Math.random() * TAU; fx([n2.p[0] + Math.cos(a) * R2, n2.p[1] + 0.12 + Math.random() * 0.2, n2.p[2] + Math.sin(a) * R2], [Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5], 0.4, [39, 57, 34], k % 3 ? 0 : 1); }
    ABX.f4 = [n2.p[0], n2.p[1] + 0.3, n2.p[2], R2 + 0.6]; ABX.f4d = [0, 0, 1.4 * (1 - u * 0.6), 0]; ABX.p4 = null; if (u >= 1) ABX.nova = null; }
  // torbellino de hojas que avanza
  if (ABX.leaf) { const l2 = ABX.leaf; l2.t += dt; l2.p[0] += l2.d[0] * 2.6 * dt; l2.p[2] += l2.d[1] * 2.6 * dt; const gy = groundAt(l2.p[0], l2.p[2], l2.p[1] + 2); if (gy !== null) l2.p[1] = gy;
    for (let k = 0; k < 8; k++) { const h2 = Math.random() * 2.4, a = Math.random() * TAU + l2.t * 8, r = 0.25 + h2 * 0.4; fx([l2.p[0] + Math.cos(a) * r, l2.p[1] + h2, l2.p[2] + Math.sin(a) * r], [-Math.sin(a) * 3, 1.2, Math.cos(a) * 3], 0.35, [33, 13, 48, 12], k % 3 ? 0 : 1); }
    ABX.f4 = [l2.p[0], l2.p[1] + 0.4, l2.p[2], 1.5]; ABX.f4d = [0, 0, 1.1, 1]; ABX.p4 = null; if (l2.t > 2.6) ABX.leaf = null; }
  // aliento de dragón (mantener clic derecho)
  if (ABX.hold === 'dragon') { const f = fwd(), h = [hero.x + f[0] * 0.3, hero.y + 0.45, hero.z + f[1] * 0.3]; for (let k = 0; k < 10; k++) { const sp = rr(0.38), a = hero.face + sp, v = 6 + Math.random() * 2; fx(h.slice(), [Math.sin(a) * v, rr(0.6) + 0.3, Math.cos(a) * v], 0.45, [39, 32, 31, 46, 30, 1], k % 3 ? 0 : 1, -1, 2.2); }
    ABX.f4 = [h[0] + f[0] * 2.4, h[1], h[2] + f[1] * 2.4, 1.6]; ABX.f4d = [f[0], f[1], 1.2, 0]; ABX.p4 = null; if (t - (ABX.hum || 0) > 0.25) { ABX.hum = t; Snd.burst(300 + Math.random() * 300, 0.3, 0.08, 'lowpass'); } }
  // singularidad: agujero negro que lo atrae todo y al final estalla
  if (ABX.sing) { const g = ABX.sing; g.t += dt; const p = g.p, k = g.t < 0.4 ? g.t / 0.4 : g.t > 4.6 ? Math.max(0, (5 - g.t) / 0.4) : 1;
    for (let n = 0; n < 6; n++) { const y = Math.random() * 2 - 1, a = Math.random() * TAU, q = Math.sqrt(1 - y * y), R2 = 0.55 * k; fx([p[0] + Math.cos(a) * q * R2, p[1] + y * R2, p[2] + Math.sin(a) * q * R2], [0, 0, 0], 0.1, [29, 1, 2], 2, 0, 0, 3.4); }
    for (let n = 0; n < 8; n++) { const a = Math.random() * TAU, R2 = (1.2 + Math.random() * 2.4) * k; fx([p[0] + Math.cos(a) * R2, p[1] + rr(0.25), p[2] + Math.sin(a) * R2], [-Math.sin(a) * 4 - Math.cos(a) * 2, 0, Math.cos(a) * 4 - Math.sin(a) * 2], 0.35, [51, 36, 62, 61], n % 3 ? 0 : 1); }
    ABX.f4 = [p[0], p[1], p[2], 3.6]; ABX.f4d = [0, 0, k, 4]; ABX.p4 = null; HOL.shake = Math.max(HOL.shake, 0.12 * k);
    if (g.t >= 5) { ABX.sing = null; burst(p, 70, 6, [39, 51, 36, 62], 1, 0.8, 0, 0); pulse('p4', p.slice(), 4, 2.6, 0, 0.8); flash(0.45, 80); HOL.shake = 0.8; Snd.burst(70, 1.8, 0.5, 'lowpass', true); Snd.tone(400, 60, 1, 0.12, 'sawtooth'); } }
  // estela del personaje
  { const T = CH.trail, spd = Math.hypot(hero.vx, hero.vz);
    if (T && T.rate > 0 && spd > 0.8 && Math.random() < T.rate * Math.min(1, spd / 2.5)) {
      const p = [hero.x + rr(0.12), hero.y + (T.smoke ? 0.1 + Math.random() * 0.3 : 0.08 + Math.random() * 0.15), hero.z + rr(0.12)];
      fx(p, [-hero.vx * 0.1 + rr(0.2), T.up * (0.5 + Math.random() * 0.5), -hero.vz * 0.1 + rr(0.2)], T.slow ? 1.4 : T.smoke ? 0.9 : 0.55, T.cols, T.smoke ? 1 : 0, T.drop ? 4 : 0, T.slow ? 0.6 : 1.2, T.smoke ? 1.4 : 2.6); }
    if (T && T.land && hero.land > 0.35 && !ABX.landFx) { ABX.landFx = true; burst([hero.x, hero.y + 0.05, hero.z], 16, 2.2, T.cols, 0, 0.35, 5, 1.2); } else if (!(hero.land > 0.35)) ABX.landFx = false; }
  fxUpdate(dt);
}
/* mano izquierda (donde va el mini candelabro) y parpadeo de su llamita */
function handPos(y = 0.3) { const c = Math.cos(hero.face), s = Math.sin(hero.face); return [hero.x - 0.128 * c + 0.075 * s, hero.y + y, hero.z + 0.128 * s + 0.075 * c]; }
const FL = { t: -1, v: 1, dip: 0, d: null };
function flicker(t, dt) {
  if (FL.t === t) return FL.v; FL.t = t;
  if (Math.random() < dt * 0.9) FL.dip = 0.2 + Math.random() * 0.25; FL.dip = Math.max(0, FL.dip - dt * 1.6);
  FL.v = clamp(0.8 + 0.09 * Math.sin(t * 13.1) + 0.06 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 6.3 + 0.4) + (Math.random() - 0.5) * 0.08 - FL.dip, 0.35, 1);
  return FL.v;
}
function updateAttacks(t, dt) {
  updateHollow(t, dt); updateAbilities(t, dt);
  const D = G.D; if (ATK.lDown) { ATK.lT += dt; if (ATK.lT > 0.12 && !Snd.ch) Snd.charge(true); }
  const f = [Math.sin(hero.face), Math.cos(hero.face)];
  // tajo: ola de viento horizontal delante del mago
  const se = (G.now - ATK.slash) / 0.45, side = ATK.slashSide || 1, sa = Math.atan2(ATK.slashDir[0], ATK.slashDir[1]);
  if (ATK.lunge > 0) { ATK.lunge -= dt; ATK.lungeB = [hero.x, hero.z]; ATK.f1 = [ATK.lungeA[0], hero.y + 0.3, ATK.lungeA[1], 2.0]; ATK.f1d = [hero.x, hero.z, 0.6, 2]; if (ATK.lunge <= 0) ATK.tunnel = 1.5; }
  else if (ATK.tunnel > 0) { ATK.tunnel -= dt; ATK.f1d = [ATK.lungeB[0], ATK.lungeB[1], 0.6 * Math.min(1, ATK.tunnel / 0.5), 2]; }
  else if (se < 1) { const head = Math.min(1, se / 0.55), a = sa + (head - 0.5) * 2.6 * side, c = [hero.x + Math.sin(a) * 0.8, hero.y + 0.3, hero.z + Math.cos(a) * 0.8]; ATK.f1 = [...c, 1.1]; ATK.f1d = [Math.sin(a), Math.cos(a), 0.45 * (1 - se), 0]; }
  else ATK.f1d = [0, 0, Math.max(0, ATK.f1d[2] - dt * 1.2), 0];
  // torbellino delante del mago mientras se mantiene
  ATK.vortex = clamp(ATK.vortex + (ATK.rDown ? dt * 1.8 : -dt * 1.2), 0, 1);
  if (ATK.vortex > 0) { const c = [hero.x + f[0] * 2.0, hero.y + 0.2, hero.z + f[1] * 2.0]; ATK.f2 = [...c, 1.9]; ATK.f2d = [f[0], f[1], 0.85 * ATK.vortex, 1]; ATK.vc = c; } else ATK.f2d = [0, 0, 0, 1];
  // partículas: arco del tajo, estela de la estocada, espiral del torbellino
  let id = G.atk0;
  for (let n = 0; n < 40; n++, id++) { const o = id * 16; if (se < 0.75) { const u = n / 39, head = Math.min(1, se / 0.55), a = sa + (u - 0.5) * 2.6 * side, r = 0.6 + se * 0.15, vis = u <= head && u >= head - 0.5; D[o] = hero.x + Math.sin(a) * r; D[o + 1] = hero.y + 0.32 + Math.sin(u * Math.PI) * 0.06; D[o + 2] = hero.z + Math.cos(a) * r; D[o + 3] = vis ? 3 * (1 - (head - u) / 0.5) * (1 - Math.max(0, se - 0.55) / 0.2) : 0; }
    else if (ATK.lunge > 0) { const u = n / 39; D[o] = hero.x - ATK.lungeDir[0] * u * 1.2 + (Math.random() - 0.5) * 0.05; D[o + 1] = hero.y + 0.3 + (Math.random() - 0.5) * 0.06; D[o + 2] = hero.z - ATK.lungeDir[1] * u * 1.2; D[o + 3] = 3 * (1 - u); }
    else if (ATK.lDown && ATK.lT > 0.05 && n < 14) { // carga de maná: motas que llegan desde alrededor y acaban formando un círculo
      const k = n, NM = 14, h2 = hash(k, 23), h3 = hash(k, 37), at = 0.05 + ((k * 5) % NM) / NM * 0.3, pr = clamp((ATK.lT - at) / 0.3, 0, 1), e = pr * pr * (3 - 2 * pr), full = ATK.lT > 0.45;
      const sa = h2 * TAU, sr = 0.9 + h3 * 0.5, sy = -0.1 + hash(k, 41) * 0.8;
      const oa = k / NM * TAU + G.now * (full ? 6 : 2.5), orr = 0.3, oy = 0.3;
      const x0 = Math.cos(sa) * sr, z0 = Math.sin(sa) * sr, x1 = Math.cos(oa) * orr, z1 = Math.sin(oa) * orr;
      D[o] = hero.x + x0 + (x1 - x0) * e; D[o + 1] = hero.y + sy + (oy - sy) * e; D[o + 2] = hero.z + z0 + (z1 - z0) * e;
      const caught = pr >= 1 ? Math.exp(-(ATK.lT - at - 0.3) * 9) : 0;
      D[o + 3] = pr <= 0 ? 0 : pr < 1 ? 0.5 + 1.3 * pr : full ? 3.2 + 0.6 * Math.sin(G.now * 16) : 1.9 + 2 * caught; }
    else D[o + 3] = 0; }
  for (let n = 0; n < 140; n++, id++) { const o = id * 16; if (ATK.vortex > 0.02) { const h = (n * 0.618 + t * 0.9) % 1, a = n * 2.4 + t * (7 + h * 4), r = (0.2 + h * 1.1) * ATK.vortex, c = ATK.vc; D[o] = c[0] + Math.cos(a) * r; D[o + 1] = c[1] + h * 1.8; D[o + 2] = c[2] + Math.sin(a) * r; D[o + 3] = 2.2 * ATK.vortex * (1 - h * 0.6); } else D[o + 3] = 0; }
  for (let r = G.atk0 >> 9; r <= (id - 1) >> 9; r++) G.stage.rows[r] = 1;
}
function respawn() { Object.assign(hero, { x: SPAWN[0], y: GY + 1.2, z: SPAWN[1], vx: 0, vz: 0, vy: 0, ground: false, gliding: false }); cam.tx = hero.x; cam.tz = hero.z; Snd.chime(); }
function stepHero(dt, t) {
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  ix += jx; iz += jy;
  const il = Math.min(1, Math.hypot(ix, iz)); if (il > 0) { const l = Math.hypot(ix, iz); ix /= l; iz /= l; }
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const wx = ix * cy - iz * sy, wz = -ix * sy - iz * cy;
  const pvx = hero.vx, pvz = hero.vz, wet = hero.ground && (inWater(hero.x, hero.z) || inLagoon(hero.x, hero.z) || inMud(hero.x, hero.z));
  if (wet !== hero.inW) { hero.inW = wet; if (wet) { Snd.splash(1); if (inWater(hero.x, hero.z)) { ring(hero.x, hero.z, 2, 0.9, 1.4); ring(hero.x, hero.z, 1.2, 0.55, 1.0); } splashFx(14); } else hero.wetT = 5; }
  const mx = (wet ? 1.45 : MV.max) * (ATK.rDown || ABX.hold ? 0.55 : 1) * (ADM.fast ? 2.2 : 1) * (ABX.shadow > 0 ? 1.8 : 1);
  hero.dashT = Math.max(0, (hero.dashT || 0) - dt);
  const wish = mx * il;
  // salto (mantener = bhop): se salta ANTES de aplicar fricción
  let jumped = false;
  if ((jumpHeld || jumpQ) && hero.ground && ST.v >= ST.jump) { ST.v -= ST.jump; ST.wait = 0.35; hero.vy = wet ? 2.6 : MV.jump; if (wet) { Snd.splash(0.6); splashFx(8); } hero.ground = false; jumped = true; Snd.jump(); }
  if (jumpQ && !jumped && !hero.ground) { hero.jbuf = G.now; hero.jbufF = G.fr; }
  const jb = G.now - (hero.jbuf ?? -9) < 0.18 || G.fr - (hero.jbufF ?? -9) <= 2;
  if (!jumped && jb && !hero.ground && hero.wallN && (G.now - hero.wallT < 0.25 || G.fr - hero.wallF <= 2)) {
    const [ex, ez] = hero.wallN, vn = hero.vx * ex + hero.vz * ez;
    hero.vx += ex * (5.0 - Math.min(0, vn)) + wx * 0.9; hero.vz += ez * (5.0 - Math.min(0, vn)) + wz * 0.9;
    hero.vy = Math.max(hero.vy, 5.6); impact(hero.x - ex * 0.16, hero.y + 0.3, hero.z - ez * 0.16, ex, ez); hero.wallJumped = true; hero.airDashed = false; hero.dashT = 0; hero.wallT = -9; hero.wallF = -9; hero.jbuf = -9; hero.jbufF = -9; Snd.jump(); Snd.burst(900, 0.12, 0.2);
  }
  jumpQ = false;
  if (hero.ground) {
    const spd = Math.hypot(hero.vx, hero.vz);
    if (spd > 0) { const drop = Math.max(spd, MV.stop) * (wet ? 3.2 : MV.fric) * dt, ns = Math.max(spd - drop, 0) / spd; hero.vx *= ns; hero.vz *= ns; }
    if (il > 0) accelerate(wx, wz, wish, wet ? 6 : MV.accel, 99, dt);
    if (wet && spd > 0.3) { hero.ringT = (hero.ringT || 0) - dt; if (hero.ringT <= 0) { hero.ringT = 0.17; ring(hero.x - hero.vx * 0.05, hero.z - hero.vz * 0.05, 1, 0.75, 1.1); if (Math.random() < 0.35) Snd.swish(); } }
  } else if (il > 0) accelerate(wx, wz, wish, MV.air, MV.airCap, dt);
  // dash (o la técnica que haya en Shift)
  if (dashQ && EQUIP.Shift && EQUIP.Shift !== 'dash') { castDash(EQUIP.Shift, il > 0 ? [wx, wz] : null); dashQ = false; }
  if (ABX.comet > 0) { ABX.comet -= dt; hero.vx = ABX.cdir[0] * 13; hero.vz = ABX.cdir[1] * 13; if (!hero.ground) hero.vy = Math.max(hero.vy, 0); }
  if (dashQ && hero.dashT <= 0 && (hero.ground || !hero.airDashed)) {
    let dx = wx, dz = wz; if (il === 0) { dx = Math.sin(hero.face); dz = Math.cos(hero.face); }
    hero.vx += dx * MV.dash; hero.vz += dz * MV.dash; if (!hero.ground) { hero.airDashed = true; hero.vy = Math.max(hero.vy, 0.6); }
    hero.dashT = MV.dashCD; hero.dashFx = 0.25; Snd.dash();
  }
  dashQ = false;
  // voltereta (Ctrl): rueda hacia donde vas, rápida y corta
  hero.rollCD = Math.max(0, (hero.rollCD || 0) - dt);
  if (rollQ && hero.ground && !(hero.roll > 0) && hero.rollCD <= 0 && ST.v >= 10) {
    let dx = wx, dz = wz; if (il === 0) { dx = Math.sin(hero.face); dz = Math.cos(hero.face); }
    hero.rollDir = [dx, dz]; hero.roll = 0.45; hero.rollCD = 0.65; ST.v -= 10; ST.wait = 0.35; hero.face = Math.atan2(dx, dz); Snd.swish(); Snd.burst(300, 0.18, 0.1, 'lowpass');
  }
  if (rollQ && EQUIP.Shift && EQUIP.Shift !== 'roll') { castDodge(EQUIP.Shift, il > 0 ? [wx, wz] : null); rollQ = false; }
  rollQ = false;
  if (hero.roll > 0) { hero.roll -= dt; if (hero.ground) { const u = clamp(hero.roll / 0.45, 0, 1), rs = 2.6 + 2.6 * u; hero.vx = hero.rollDir[0] * rs; hero.vz = hero.rollDir[1] * rs; } }
  hero.dashFx = Math.max(0, (hero.dashFx || 0) - dt);
  const hs = Math.hypot(hero.vx, hero.vz), tp = ATK.lunge > 0 ? 13 : ABX.comet > 0 ? 14 : MV.top; if (hs > tp) { hero.vx *= tp / hs; hero.vz *= tp / hs; }
  // colisiones con deslizamiento (y contacto con pared para el wall jump)
  const tx = hero.x + hero.vx * dt, tz = hero.z + hero.vz * dt;
  let nx = tx, nz = tz;
  if (hero.y > GY - 0.6 && !(ATK.lunge > 0)) {
    [nx, nz] = collide(tx, tz);
    if (nx !== tx || nz !== tz) { let ex = nx - tx, ez = nz - tz; const el = Math.hypot(ex, ez); if (el > 1e-5) { ex /= el; ez /= el; hero.wallN = [ex, ez]; hero.wallT = G.now; hero.wallF = G.fr; const vn = hero.vx * ex + hero.vz * ez; if (vn < 0) { hero.vx -= vn * ex; hero.vz -= vn * ez; } } }
  }
  hero.x = nx; hero.z = nz;
  // suelo, caída fuera del mapa y planeador
  const fy = groundAt(hero.x, hero.z, hero.y), JH = MV.jump * MV.jump / (2 * MV.grav);
  if (hero.ground && (fy === null || fy < hero.y - 0.3)) hero.ground = false;
  if (!hero.ground) {
    const below = fy === null ? 99 : hero.y - fy;
    const overFire = GEYSERS.some(([gx, gz, gy]) => Math.hypot(hero.x - gx, hero.z - gz) < 0.75 && hero.y < gy + 9);
    if (!ADM.fly && !(ABX.phoenix > 0) && !hero.gliding && jumpHeld && (below > 2 * JH || (overFire && below > 0.3)) && hero.vy < 0.6 && ST.v > 5) { hero.gliding = true; Snd.glide(); }
    if (hero.gliding && !hero.inGeyserNow) { ST.v -= ST.glide * dt; ST.wait = 0.35; }
    if (hero.gliding && (!jumpHeld || below < 0.2 || ST.v <= 0)) hero.gliding = false;
    // hoguera: el aire caliente solo te sube si llevas el planeador abierto encima
    hero.inGeyserNow = overFire && hero.gliding;
    for (const [gx, gz, gy] of GEYSERS) { const d = Math.hypot(hero.x - gx, hero.z - gz); if (d < 0.75 && hero.y < gy + 9) { if (!hero.gliding) continue; const k = (1 - d / 0.75) * 1.7 + 0.3; hero.vy += (16 * k) * dt; if (hero.vy > 6.5) hero.vy = 6.5; hero.inGeyser = 1; hero.liftT = G.now; ST.v = Math.min(ST.max, ST.v + 32 * dt); } }
    if (hero.gliding) {
      const pin = clamp(((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0) - ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0) + jy, -1, 1), gs0 = Math.hypot(hero.vx, hero.vz);
      const tvy = pin > 0 ? -0.7 - 2.6 * pin : (pin < 0 && gs0 > 1.4 ? 0.55 * -pin : -0.7), maxG = 3.6 + 2.4 * Math.max(0, pin);
      hero.vy += (tvy - hero.vy) * (1 - Math.exp(-3.5 * dt));
      const fx = Math.sin(hero.face), fz = Math.cos(hero.face); if (pin > 0) { hero.vx += fx * 3.2 * pin * dt; hero.vz += fz * 3.2 * pin * dt; }
      if (il > 0) accelerate(wx, wz, maxG, 2.2, 99, dt);
      const gs = Math.hypot(hero.vx, hero.vz), lim = pin < 0 ? Math.max(1.2, gs - 1.6 * -pin * dt) : maxG; if (gs > lim) { const k = Math.max(lim, gs - 0.35 * dt) / gs; hero.vx *= k; hero.vz *= k; }
    } else if (ABX.phoenix > 0) { const up = (jumpHeld ? 1 : 0) - (keys.has('KeyC') ? 1 : 0); hero.vy += ((up ? up * 5 : 0.6) - hero.vy) * (1 - Math.exp(-4 * dt)); if (il > 0) accelerate(wx, wz, 7.5, 6, 99, dt); const fs = Math.hypot(hero.vx, hero.vz); if (fs > 7.5) { hero.vx *= 7.5 / fs; hero.vz *= 7.5 / fs; } }
    else if (ADM.fly) { hero.vy = ((jumpHeld ? 1 : 0) - (keys.has('KeyC') ? 1 : 0)) * 4.5; if (il > 0) accelerate(wx, wz, mx * 1.6, MV.accel, 99, dt); const fs = Math.hypot(hero.vx, hero.vz); if (fs > 0) { const ns = Math.max(0, fs - 6 * dt) / fs; hero.vx *= ns; hero.vz *= ns; } }
    else if (!ABX.grap) hero.vy -= MV.grav * dt;
    const py = hero.y; hero.y += hero.vy * dt;
    const f2 = groundAt(hero.x, hero.z, py);
    if (f2 !== null && hero.y <= f2) { hero.y = f2; hero.ground = true; hero.gliding = false; hero.airDashed = false; hero.wallJumped = false; hero.land = Math.min(1, -hero.vy / 5); hero.vy = 0; if (!jumpHeld) Snd.land(); }
    if (hero.y < -14) respawn();
  }
  else hero.y = lerp(hero.y, fy, 1 - Math.exp(-20 * dt));
  const sp = Math.hypot(hero.vx, hero.vz);
  if (sp > 0.25) { let tf = Math.atan2(hero.vx, hero.vz), d = tf - hero.face; d = Math.atan2(Math.sin(d), Math.cos(d)); hero.face += d * (1 - Math.exp(-(hero.ground ? 12 : 5) * dt)); }
  hero.phase += Math.min(sp, 4) * dt * 5.2;
  if (hero.ground && sp > 0.4) { const ph = Math.floor(hero.phase / Math.PI); if (ph !== hero.lastStep) { hero.lastStep = ph; if (!hero.inW) { Snd.step(sp > 3); if (hero.wetT > 0) footprint(ph); } } }
  hero.wetT = Math.max(0, (hero.wetT || 0) - dt);
  if (hero.ground) { ST.wait -= dt; if (ST.wait <= 0) ST.v = Math.min(ST.max, ST.v + ST.regen * dt); }
  if (ST.v < 0) ST.v = 0; if (ST.inf) ST.v = ST.max;
  // aceleración en ejes locales (para inclinar el cuerpo y mover la capa)
  const ax = (hero.vx - pvx) / Math.max(dt, 1e-3), az = (hero.vz - pvz) / Math.max(dt, 1e-3);
  const fx = Math.sin(hero.face), fz = Math.cos(hero.face), rxv = fz, rzv = -fx;
  hero.lf = hero.vx * fx + hero.vz * fz; hero.ls = hero.vx * rxv + hero.vz * rzv;
  hero.af = clamp(ax * fx + az * fz, -30, 30); hero.as = clamp(ax * rxv + az * rzv, -30, 30);
  hero.land = Math.max(0, (hero.land || 0) - dt * 4);
  return sp;
}
const spring = (o, k, target, stiff, damp, dt) => { const a = stiff * (target - o[k]) - damp * o[k + 'v']; o[k + 'v'] += a * dt; o[k] += o[k + 'v'] * dt; };
const CP = { gr: 0, grv: 0, gq: 0, gqv: 0, gt: 0, gtv: 0, sk: 0, skv: 0, sr: 0, srv: 0, hp: 0, hpv: 0, hr: 0, hrv: 0, p1: 0, p1v: 0, r1: 0, r1v: 0, p2: 0, p2v: 0, r2: 0, r2v: 0, lf: 0, lfv: 0, ls: 0, lsv: 0 };
function updateWorld(t, dt, sp) {
  const { D, base, stage, rig } = G, rows = stage.rows, N = G.staticEnd, S = G.st, W = G.w;
  const hx = hero.x, hz = hero.z, R1 = GFX.radius >= 99 ? 999 : GFX.radius, R0 = R1 - BAND, R0q = R0 * R0, R1q = (R1 + 0.3) ** 2, WINDQ = GFX.wind ? 30 : -1;
  const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1), wdx = 0.92, wdz = 0.38, WS = 0.7 + WX.wind;
  /* chispas mágicas en el borde donde el mundo aparece */
  if (sp > 0.3 && R1 < 99) for (let n = 0; n < 2; n++) { const s = G.sparks.find(s => s.life <= 0); if (!s) break; const a = Math.atan2(hero.vz, hero.vx) + (Math.random() - 0.5) * 2.2, r = Math.min(R1, 30) - BAND * 0.5 + (Math.random() - 0.5) * 1.2; s.x = hx + Math.cos(a) * r; s.z = hz + Math.sin(a) * r; if (!inIsland(s.x, s.z)) continue; s.y = GY - 0.6 - Math.random() * 0.6; s.vy = 0.5 + Math.random() * 0.6; s.life = 0.7 + Math.random() * 0.6; }
  G.sparks.forEach((s, k) => { const o = (G.spark0 + k) * 16; if (s.life > 0) { s.life -= dt; s.y = Math.min(GY + 0.35, s.y + s.vy * dt); D[o] = s.x; D[o + 1] = s.y; D[o + 2] = s.z; D[o + 3] = s.life > 0 ? 3 : 0; } else D[o + 3] = 0; });
  markRange(G.spark0, G.spark0 + G.sparks.length);

  G.fr = (G.fr || 0) + 1;
  /* viento como en la versión 1: ráfagas que recorren el prado en la dirección del viento y la hierba se aparta a tu paso */
  if (GFX.wind || G.windWas) { G.windWas = GFX.wind;
    for (const c of G.gcells) { const dcx = c.x - hx, dcz = c.z - hz; if (dcx * dcx + dcz * dcz > 42) continue;
      for (let i = c.a; i < c.b; i++) { const o = i * 16, w = GFX.wind ? G.gwA[i - G.grassStart] : 0, bx = base[o], bz = base[o + 2];
        let x = bx, y = base[o + 1], z = bz;
        if (w > 0) { const sw = w * (0.05 * Math.sin(t * 2.7 + bx * 1.7 + bz * 1.3) + 0.04 * Math.sin(t * 4.3 + bx * 3.1 - bz * 2.2) + 0.1 * gust * (0.6 + 0.4 * Math.sin(t * 1.1 + bx * 0.4)) * WS);
          x += sw * wdx; z += sw * wdz; const dx = bx - hx, dz = bz - hz, d = Math.hypot(dx, dz);
          if (d < 0.55 && hero.y < GY + 0.3) { const pp = (0.55 - d) / 0.55 * w * 0.22; x += dx / (d + 1e-3) * pp; z += dz / (d + 1e-3) * pp; y -= pp * 0.45; } }
        D[o] = x; D[o + 1] = y; D[o + 2] = z; }
      for (let r = c.a >> 9; r <= (c.b - 1) >> 9; r++) rows[r] = 1; } }
  /* agua: corriente, destellos, anillos y reflejo del farolillo */
  const rings = G.rings.filter(r => t - r.t0 < r.life); G.rings = rings;
  const lx = hero.x, lz = hero.z;
  if (G.fr % 2 === 0) for (const w of G.water) {
    const dx = w.x - hx, dz = w.z - hz; if (dx * dx + dz * dz > R1q) continue;
    let lv = w.pud ? 2 : (w.e > 0.72 ? 2 : (w.s === 0 && w.e < 0.7 ? 0 : 1));
    if (!w.pud) { const fl = Math.sin(w.s * 7.5 - t * 2.6 + w.h * 2 + Math.sin(w.x * 3 + w.z * 2) * 1.2); if (fl > 0.96) lv += 2; else if (fl > 0.78) lv += 1; }
    const gl = Math.sin(w.x * 5.3 + t * 1.7 + w.h) * Math.sin(w.z * 4.1 - t * 1.3); if (gl > 0.9) lv += 1;
    for (const r of rings) { const age = t - r.t0, rad = age * r.sp, ax = w.x - r.x, az = w.z - r.z; if (ax > rad + 0.1 || ax < -rad - 0.1 || az > rad + 0.1 || az < -rad - 0.1) continue; const d = Math.hypot(ax, az); if (Math.abs(d - rad) < 0.05 + age * 0.015) lv += Math.ceil(r.amp * (1 - age / r.life) * 2); }
    const ld = Math.hypot(w.x - lx, w.z - lz); if (ld < 0.28) lv += 2; else if (ld < 0.55 && ((w.x * 31 + w.z * 17 + t * 6) | 0) % 3 === 0) lv += 1;
    lv = lv > 6 ? 6 : lv; if (lv !== w.last) { w.last = lv; D[w.i * 16 + 7] = PACK[WATER[lv]]; rows[w.i >> 9] = 1; }
  }
  /* cascada */
  const [lipx, lipz] = G.lip, [ldx, , ldz] = G.ldir;
  G.falls.forEach((f, k) => { const o = (G.fall0 + k) * 16; f.t += dt * f.sp; if (f.t > 1.6) { f.t -= 1.6; f.u = Math.random() - 0.5; } const tt = f.t, px = lipx + ldz * f.u * 1.2 + ldx * 1.1 * tt, pz = lipz - ldx * f.u * 1.2 + ldz * 1.1 * tt; D[o] = px + Math.sin(tt * 9 + k) * 0.02; D[o + 1] = GY + 0.02 - 3.2 * tt * tt; D[o + 2] = pz; D[o + 3] = Math.hypot(px - hx, pz - hz) < R1 ? 1.2 : 0; });
  markRange(G.fall0, G.fall0 + G.falls.length);
  /* sombra bajo el personaje: ancla su posición y su altura al suelo */
  { const fy = groundAt(hero.x, hero.z, hero.y + 0.05), hgt = fy === null ? 9 : hero.y - fy, k = fy === null ? 0 : clamp(1 - hgt / 2.5, 0, 1);
    for (let n = 0; n < 14; n++) { const o = (G.shadow0 + n) * 16, a = n / 14 * TAU * 2, r = (n < 7 ? 0.05 : 0.11) * (1 + hgt * 0.15); D[o] = hero.x + Math.cos(a) * r; D[o + 1] = (fy ?? -99) + 0.02; D[o + 2] = hero.z + Math.sin(a) * r * 0.8; D[o + 3] = 1.1 * k; }
    markRange(G.shadow0, G.shadow0 + 14); }
  /* brillo del farolillo pintado en el suelo (sustituye a la luz dinámica) */
  { const fl = flicker(t, dt), hp = handPos(), lx2 = hp[0], lz2 = hp[2], fy = groundAt(lx2, lz2, hero.y + 0.05), on = GFX.lights && fy !== null ? clamp(1 - (hero.y - fy) / 1.5, 0, 1) : 0;
    for (let n = 0; n < 20; n++) { const o = (G.glow0 + n) * 16, a = n * 2.39996, r = 0.05 + Math.sqrt(n / 20) * 0.26; D[o] = lx2 + Math.cos(a) * r; D[o + 1] = (fy ?? -99) + 0.025; D[o + 2] = lz2 + Math.sin(a) * r * 0.85; D[o + 3] = on * (G.nightWas ?? 0) * (0.36 - r * 0.9) * (0.55 + 0.5 * fl) * (0.95 + 0.05 * Math.sin(t * 9 + n)); }
    markRange(G.glow0, G.glow0 + 20);
    /* llamitas del candelabro: color y densidad bailan con el parpadeo */
    if (!FL.d) { FL.d = []; for (let i = G.flame0; i < G.flame1; i++) FL.d.push(D[i * 16 + 3]); }
    for (let i = G.flame0, j = 0; i < G.flame1; i++, j++) { const o = i * 16, c = (j / 3) | 0, l = j % 3, v = clamp(fl + 0.13 * Math.sin(t * (17 + c * 3) + c * 2.1), 0, 1.1);
      const fc = CH.flame; D[o + 7] = PACK[l === 0 ? (v > 0.8 ? fc[0][0] : fc[0][1]) : l === 1 ? (v > 0.82 ? fc[1][0] : v > 0.62 ? fc[1][1] : fc[1][2]) : (v > 0.78 ? fc[2][0] : fc[2][1])];
      D[o + 3] = FL.d[j] * (l === 2 ? 0.25 + 0.95 * v : 0.6 + 0.5 * v); }
    markRange(G.flame0, G.flame1); }
  /* anillos de las gotas en el suelo */
  for (let k = 0; k < 40; k++) { const g = DRING[k]; for (let q = 0; q < 6; q++) { const o = (G.dring0 + k * 6 + q) * 16; if (!g) { D[o + 3] = 0; continue; } const e = (t - g.t) / 0.32, a = q / 6 * TAU; D[o] = g.x + Math.cos(a) * (0.03 + e * 0.1); D[o + 1] = GY + 0.02; D[o + 2] = g.z + Math.sin(a) * (0.03 + e * 0.1) * 0.85; D[o + 3] = e < 1 ? 1.8 * (1 - e) : 0; } }
  markRange(G.dring0, G.dring0 + 240);
  /* ataques */
  updateAttacks(t, dt);
  updateFauna(t, dt);
  updateZone();
  /* chispas del choque del wall jump */
  for (let k = 0; k < 60; k++) { const o = (G.burst0 + k) * 16, b = BURST[k]; if (b && b.life > 0) { b.life -= dt; b.vy -= 7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; D[o] = b.x; D[o + 1] = b.y; D[o + 2] = b.z; D[o + 3] = 3 * clamp(b.life / 0.25, 0, 1); } else D[o + 3] = 0; }
  for (let k = BURST.length - 1; k >= 0; k--) if (BURST[k].life <= 0) BURST.splice(k, 1);
  markRange(G.burst0, G.burst0 + 60);
  /* géiseres */
  { let id = G.gey0; for (const [gx, gz, gy] of GEYSERS) { const near = Math.hypot(gx - hx, gz - hz) < R1 + 2;
      for (let n = 0; n < 160; n++, id++) { const o = id * 16; if (!near) { D[o + 3] = 0; continue; }
        if (n < 70) { // llamas: suben, se estrechan y pasan de naranja a amarillo a rojo oscuro
          const ph = (n * 0.618 + t * (1.4 + (n % 5) * 0.18)) % 1, a = n * 2.4 + t * 2, r = (0.05 + 0.13 * hash(n, 3)) * (1 - ph * 0.85), wob = Math.sin(t * 9 + n) * 0.025 * ph;
          D[o] = gx + Math.cos(a) * r + wob; D[o + 1] = gy + 0.07 + ph * (0.38 + 0.2 * hash(n, 9)); D[o + 2] = gz + Math.sin(a) * r;
          D[o + 7] = PACK[ph < 0.25 ? 32 : ph < 0.55 ? 31 : ph < 0.8 ? 46 : 30]; D[o + 3] = 2.2 * (1 - ph * 0.7); }
        else if (n < 130) { // chispas que suben muy alto (marcan la corriente caliente)
          const ph = (n * 0.37 + t * (0.18 + (n % 7) * 0.025)) % 1, a = n * 1.7 + t * 0.8, r = 0.05 + ph * 0.5 * hash(n, 5);
          D[o] = gx + Math.cos(a) * r + Math.sin(t * 3 + n) * 0.06 * ph; D[o + 1] = gy + 0.25 + ph * 5.5; D[o + 2] = gz + Math.sin(a) * r;
          D[o + 3] = (ph < 0.85 ? 1.7 : 1.7 * (1 - ph) / 0.15) * (0.6 + 0.4 * Math.sin(t * 14 + n * 3)); }
        else { // humo caliente
          const ph = (n * 0.618 + t * 0.12) % 1, a = n * 2.4, r = 0.08 + ph * 0.7;
          D[o] = gx + Math.cos(a) * r * 0.5 + Math.sin(t * 0.7 + n) * 0.2 * ph; D[o + 1] = gy + 0.6 + ph * 4; D[o + 2] = gz + Math.sin(a) * r * 0.5;
          D[o + 3] = 0.5 * Math.sin(ph * Math.PI) * (1 - 0.5 * ph); } } } markRange(G.gey0, id); }
  /* huellas mojadas */
  G.feet.forEach((f, k) => { const o = (G.foot0 + k) * 16, age = t - f.t; D[o] = f.x; D[o + 1] = GY + 0.004; D[o + 2] = f.z; D[o + 3] = age < 3.5 ? 2.4 * f.w * (1 - age / 3.5) : 0; });
  markRange(G.foot0, G.foot0 + G.feet.length);
  /* niebla baja que el personaje arrastra un poco */
  const hvx = hero.vx, hvz = hero.vz, dec = Math.exp(-0.45 * dt);
  G.mist.forEach((m, k) => {
    const o = (G.mist0 + k) * 16, px = m.x + m.dx, pz = m.z + m.dz, ddx = px - hx, ddz = pz - hz, d = Math.hypot(ddx, ddz);
    if (d < 0.75 && Math.abs(m.y - hero.y - 0.25) < 0.5) { const f = (0.75 - d) / 0.75 * dt; m.dx += (ddx / (d + 1e-3) * 0.9 + hvx * 0.55) * f; m.dz += (ddz / (d + 1e-3) * 0.9 + hvz * 0.55) * f; m.dy += 0.25 * f; }
    m.dx *= dec; m.dz *= dec; m.dy *= dec;
    D[o] = m.x + m.dx + Math.sin(t * 0.3 + m.h) * 0.08; D[o + 1] = m.y + m.dy + Math.sin(t * 0.5 + m.h) * 0.03; D[o + 2] = m.z + m.dz; D[o + 3] = Math.hypot(m.x - hx, m.z - hz) < R1 && GFX.clouds ? m.a * (1 + Math.min(1.5, Math.hypot(m.dx, m.dz) * 2)) : 0;
  });
  markRange(G.mist0, G.mist0 + G.mist.length);
  /* lluvia */
  const rainOn = GFX.rain && WX.rain > 0.05;
  if (!rainOn) { if (!G.rainOff) { G.rainOff = 1; for (let k = 0; k < G.rain.length * 3; k++) D[(G.rain0 + k) * 16 + 3] = 0; markRange(G.rain0, G.rain0 + G.rain.length * 3); } }
  else { G.rainOff = 0; G.rain.forEach((r, k) => {
    const o = (G.rain0 + k * 3) * 16;
    if (r.sp > 0) { r.sp -= dt; const e = 1 - r.sp / 0.24; for (let s = 0; s < 3; s++) { const a = s * 2.1 + k * 0.7, q = o + s * 16, sp2 = 0.11 + (s % 2) * 0.05; D[q] = r.x + Math.cos(a) * e * sp2; D[q + 1] = r.y + e * (0.16 - e * 0.15); D[q + 2] = r.z + Math.sin(a) * e * sp2; D[q + 3] = r.sp > 0 ? 2.6 * (1 - e * 0.6) : 0; } if (r.sp <= 0) r.y = -99; return; }
    if (r.y < -6 || r.y === -99) { if (Math.random() > WX.rain) { r.y = -99; for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = 0; return; } for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = q === 2 ? 1.1 : 0.55; const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * 5.5; r.x = hx + Math.cos(a) * rr; r.z = hz + Math.sin(a) * rr; r.y = 3.5 + Math.random() * 3; }
    r.y -= r.v * dt; r.x += 0.9 * dt; r.z += 0.35 * dt;
    if (r.y < GY && r.y > GY - 0.3 && inIsland(r.x, r.z, 0.97)) { r.y = GY + 0.01; r.sp = 0.24; if (Math.random() < 0.45) dropRing(r.x, r.z); if (Math.random() < 0.1 && inWater(r.x, r.z)) ring(r.x, r.z, 0.6, 0.45, 0.6); if (Math.random() < 0.04) Snd.drop(); }
    for (let s = 0; s < 3; s++) { const q = o + s * 16; D[q] = r.x - s * 0.012; D[q + 1] = r.y + s * 0.045; D[q + 2] = r.z - s * 0.005; D[q + 3] = s === 2 ? 2 : 1.3; }
  });
  markRange(G.rain0, G.rain0 + G.rain.length * 3); }
  /* nubes */
  if (!GFX.clouds) { if (!G.cloudOff) { G.cloudOff = 1; for (const c of G.clouds) for (const [i] of c.ids) D[i * 16 + 3] = 0; markRange(G.clouds[0].ids[0][0], G.mote0); } }
  else if (G.fr % 3 === 0 || G.cloudOff) { const was = G.cloudOff; G.cloudOff = 0; for (const c of G.clouds) { c.x += c.sp * dt * 3; if (c.x > 13) c.x -= 26; for (const [i, ox, oy, oz] of c.ids) { const o = i * 16; D[o] = c.x + ox + Math.sin(t * 0.3 + oz * 2) * 0.1; D[o + 1] = oy + Math.sin(t * 0.4 + ox) * 0.05; D[o + 2] = c.z + oz; if (was) D[o + 3] = G.base[o + 3]; } }
  markRange(G.clouds[0].ids[0][0], G.mote0); }
  /* motas en el haz y luciérnagas */
  G.motes.forEach((m, k) => {
    const o = (G.mote0 + k) * 16;
    if (m.beam) { m.s = (m.s + dt * 0.03) % 1; const f = G.floorPt(m.r, m.th), w = [WIN[0] + Math.cos(m.th) * m.r * WR, WIN[1] + Math.sin(m.th) * m.r * WR, WIN[2]]; D[o] = lerp(w[0], f[0], m.s) + Math.sin(t + m.ph) * 0.04; D[o + 1] = lerp(w[1], f[1] + 0.05, m.s) + Math.sin(t * 0.7 + m.ph) * 0.05; D[o + 2] = lerp(w[2], f[2], m.s); D[o + 3] = Math.hypot(D[o] - hx, D[o + 2] - hz) < R1 ? (0.5 + 0.5 * Math.sin(t * 3 + m.ph)) * 3 : 0; }
    else { const a = m.th + t * 0.2, r = 1 + m.r * 3.5; D[o] = hx * 0.3 + Math.cos(a + m.ph) * r + Math.sin(t * 0.9 + m.ph) * 0.3; D[o + 2] = hz * 0.3 + Math.sin(a) * r; D[o + 1] = GY + 0.3 + 0.25 * Math.sin(t * 1.3 + m.ph); const ok = inIsland(D[o], D[o + 2]) && Math.hypot(D[o] - hx, D[o + 2] - hz) < R1 - 0.5; D[o + 3] = ok ? (0.5 + 0.5 * Math.sin(t * 2 + m.ph * 3)) * 3 : 0; }
  });
  markRange(G.mote0, G.mote0 + G.motes.length);

  /* isla del teseracto: rotura, rayos, polvo, cometas y teseracto 4D (solo si está cerca) */
  { const TI = G.TI, O = TESS_O, near = Math.hypot(O[0] - hx, O[2] - hz) < R1 + 4;
    if (near) { const tt = t % 12; // solo el dado: gira, se deshace en alambre y se vuelve a reconstruir (sin explosión ni teseracto)
      const wire = smooth(3.6, 5.4, tt) - smooth(7.4, 9.2, tt), shrink = 0, burst = 0, bt = 0, brk = 0, tess = 0;
      G.tAng = (G.tAng || 0) + dt * (0.45 + wire * 2.4);
      const DCw = add3(TI.DC, O), A = scaleM(rotM([0.3, 1, 0.2], G.tAng), 1);
      if (!G.millHub) { const [mx, mz, , my] = ISLETS[0]; G.millHub = [mx + 0.35, my + 1.0, mz - 0.3 + 0.3]; }
      rig.set('Tdie', A, DCw, [DCw[0], DCw[1] + Math.sin(tt * 1.3) * 0.05, DCw[2]]);
      for (const id of TI.faceIds) { const o = id * 16, d = hash(id, 77) > wire ? 3 : 0; if (D[o + 3] !== d) { D[o + 3] = d; rows[id >> 9] = 1; } }
      if (brk > 0 || G.tBrk > 0) { G.tBrk = brk; for (const c of TI.chunks) { const e = brk, ang = c.orbit * e * (1 + tt * 0.06);
        const p0 = [c.c[0] + c.dir[0] * c.dist * e * 0.8, c.c[1] + c.dir[1] * c.dist * e * 0.7 + Math.sin(tt * 0.9 + c.spin) * 0.12 * e, c.c[2] + c.dir[2] * c.dist * e * 0.55], ca = Math.cos(ang), sa = Math.sin(ang);
        rig.set(c.tag, K.M.mul(rotM([0, 1, 0], -ang), rotM(c.ax, c.spin * e * (1.2 + tt * 0.08))), add3(c.c, O), [p0[0] * ca - p0[2] * sa + O[0], p0[1] + O[1], p0[0] * sa + p0[2] * ca + O[2]]); } }
      const vis = tess > 0.01, rot4 = v => { let [x, y, z, w] = v; const r = (a, b, an) => { const c = Math.cos(an), s = Math.sin(an); return [a * c - b * s, a * s + b * c]; }; [x, w] = r(x, w, tt * 0.7); [y, w] = r(y, w, tt * 0.43); [z, w] = r(z, w, Math.sin(tt * 0.5) * 0.8); [x, z] = r(x, z, tt * 0.3); return [x, y, z, w]; };
      const sc = 0.5 * tess, proj = TI.TV.map(v => { const q = rot4(v), s = 2.6 / (3.2 - q[3]); return [O[0] + q[0] * s * sc, O[1] + 1.75 + q[1] * s * sc, O[2] + q[2] * s * sc]; });
      let id = TI.tess0;
      for (const [a, b] of TI.TE) for (let s = 0; s < TI.EPN; s++) { const u = s / (TI.EPN - 1), o = id * 16; D[o] = lerp(proj[a][0], proj[b][0], u); D[o + 1] = lerp(proj[a][1], proj[b][1], u); D[o + 2] = lerp(proj[a][2], proj[b][2], u); D[o + 3] = vis ? 3 : 0; id++; }
      for (const f of TI.innerFaces) { const [p00, p01, p10, p11] = f.map(i => proj[i]); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const u = (i + 0.5) / 9, v = (j + 0.5) / 9, o = id * 16; for (let k = 0; k < 3; k++) D[o + k] = lerp(lerp(p00[k], p01[k], v), lerp(p10[k], p11[k], v), u); D[o + 3] = vis ? 1.2 : 0; id++; } }
      id = TI.ray0;
      for (const [dx, dy, dz, len] of TI.rays) for (let s = 0; s < 26; s++) { const o = id * 16, f = s / 25, rr = (0.15 + f * len * 3.2) * (0.3 + bt * 0.9); D[o] = DCw[0] + dx * rr; D[o + 1] = DCw[1] + dy * rr; D[o + 2] = DCw[2] + dz * rr; D[o + 3] = burst > 0.02 && f < burst * 0.8 && (id / 26 | 0) % 3 === 0 ? 3 : 0; id++; }
      const dAmt = 0.06 + 0.1 * brk;
      for (const [r, a0, y0, spd, ph] of TI.dust) { const o = id * 16, a = a0 + tt * spd * (1.4 / r), rr = r * 0.55 * (0.7 + 0.5 * brk); D[o] = O[0] + Math.cos(a) * rr; D[o + 1] = O[1] + 0.2 + y0 * (0.5 + brk) + Math.sin(tt * spd + ph * 9) * 0.15; D[o + 2] = O[2] + Math.sin(a) * rr * 0.9; D[o + 3] = hash(id, 1) < dAmt ? 3 : 0; id++; }
      for (const [r, a0, inc, spd, dir] of TI.comets) for (let s = 0; s < 34; s++) { const o = id * 16, a = a0 + dir * (tt * spd - s * 0.022), x = Math.cos(a) * r * 0.55, z = Math.sin(a) * r * 0.55; D[o] = O[0] + x; D[o + 1] = O[1] + 0.9 + z * Math.sin(inc) * 0.6; D[o + 2] = O[2] + z * Math.cos(inc); D[o + 3] = 0; id++; }
      markRange(TI.tess0, id); } }
  /* personaje (rig) con capa y cuerpo con física de muelle */
  const sdt = Math.min(dt, 1 / 30), lf = hero.lf || 0, ls = hero.ls || 0, vy = hero.vy;
  const wl = 0.35 + 0.65 * gust, wfx = 0.92 * Math.sin(hero.face) + 0.38 * Math.cos(hero.face), wsx = 0.92 * Math.cos(hero.face) - 0.38 * Math.sin(hero.face);
  const flut = Math.sin(t * 7.3 + hero.phase * 0.5) * 0.06 + Math.sin(t * 11.1) * 0.03;
  // el aire relativo empuja la capa: avanzar la levanta hacia atrás, el lateral la gira, caer la sube
  const relF = lf + wfx * wl * 0.8, relS = ls - wsx * wl * 0.8;
  spring(CP, 'p1', clamp(0.26 + relF * 0.32 + Math.max(0, -vy) * 0.12 - Math.max(0, vy) * 0.06 + (hero.af || 0) * 0.012, -0.45, 1.45) + flut * (0.4 + Math.abs(relF) * 0.2), 90, 11, sdt);
  spring(CP, 'r1', clamp(-relS * 0.22 - (hero.as || 0) * 0.01, -0.7, 0.7), 70, 9, sdt);
  spring(CP, 'p2', clamp(0.08 + CP.p1 * 0.45 + relF * 0.12 + flut * 1.4, -0.4, 1.0), 55, 6, sdt);
  spring(CP, 'r2', CP.r1 * 0.6, 45, 5, sdt);
  spring(CP, 'lf', clamp(lf * 0.045 + (hero.af || 0) * 0.012, -0.25, 0.4), 60, 10, sdt);
  spring(CP, 'ls', clamp(-(hero.as || 0) * 0.012 - ls * 0.02, -0.35, 0.35), 60, 10, sdt);
  const Y = rotM([0, 1, 0], hero.face), squash = hero.land || 0;
  const AN = CH.anim, mv01 = clamp(sp / 2, 0, 1), rs = (n, A, o, p) => rig.set(n + CH.sfx, A, o, p);
  const bob = (hero.ground ? Math.abs(Math.sin(hero.phase)) * AN.bob * mv01 + Math.pow(Math.abs(Math.sin(hero.phase)), 2) * AN.hop * mv01 - squash * 0.03 * AN.squash : 0) + AN.float * (0.6 + 0.4 * Math.sin(t * 2.2));
  const stretch = 1 + (hero.ground ? -squash * 0.25 * AN.squash + Math.abs(Math.sin(hero.phase)) * 0.04 * AN.squash * mv01 * (AN.hop > 0 ? 1 : 0.4) : Math.min(0.12, Math.abs(vy) * 0.02) * AN.squash);
  const fp = hero.flip > 0 ? 1 - hero.flip / 0.55 : 0, rp = hero.roll > 0 ? 1 - hero.roll / 0.45 : fp, ra = hero.roll > 0 ? TAU * rp * rp * (3 - 2 * rp) : fp > 0 ? -TAU * fp * fp * (3 - 2 * fp) : 0, RR = rotM([1, 0, 0], ra), rc = [0, 0.26, 0], rrc = mv(RR, rc), rof = mv(Y, [rc[0] - rrc[0], rc[1] - rrc[1], rc[2] - rrc[2]]), tuck = 1 - 0.18 * Math.sin(Math.PI * rp);
  const sq = Math.max(0.6, stretch), sqx = tuck / Math.sqrt(sq), sway = AN.sway * Math.sin(hero.phase) * mv01;
  const YB = mul(Y, mul(RR, mul(rotM([1, 0, 0], CP.lf * AN.lean * (1 - Math.sin(Math.PI * rp))), mul(rotM([0, 0, 1], CP.ls * AN.lean + sway), [sqx, 0, 0, 0, tuck * sq, 0, 0, 0, sqx])))), HP = [hero.x + rof[0], hero.y + bob + rof[1] - 0.05 * Math.sin(Math.PI * rp), hero.z + rof[2]];
  rs('hero', YB, [0, 0, 0], HP); rs('face', YB, [0, 0, 0], HP);
  // falda del traje y punta del gorro: muelles propios
  const stepW = hero.ground ? Math.sin(hero.phase * 2) * clamp(sp / 2.5, 0, 1) : 0;
  spring(CP, 'sk', clamp(lf * 0.06 + (hero.af || 0) * 0.008 - vy * 0.03, -0.3, 0.45) + stepW * 0.05, 80, 8, sdt);
  spring(CP, 'sr', clamp(-ls * 0.06 - (hero.as || 0) * 0.008, -0.35, 0.35) + Math.sin(hero.phase) * 0.06 * clamp(sp / 2, 0, 1), 80, 8, sdt);
  spring(CP, 'hp', clamp(-0.1 - lf * 0.12 - Math.max(0, -vy) * 0.1 + Math.max(0, vy) * 0.08 + squash * 0.5 - wfx * wl * 0.15, -1.0, 0.5) + stepW * 0.12 + flut * 0.5, 50, 4.5, sdt);
  spring(CP, 'hr', clamp(ls * 0.15 + wsx * wl * 0.1, -0.6, 0.6), 45, 4, sdt);
  const sk = [0, 0.245, 0], skw = mv(YB, sk);
  rs('skirt', mul(YB, mul(rotM([1, 0, 0], CP.sk), rotM([0, 0, 1], CP.sr))), sk, [HP[0] + skw[0], HP[1] + skw[1], HP[2] + skw[2]]);
  const hd = [0, 0.51, -0.04], hdw = mv(YB, hd);
  rs('hood', mul(YB, mul(rotM([1, 0, 0], CP.hp * (AN.stiff ? 0.4 : 1)), rotM([0, 0, 1], CP.hr))), hd, [HP[0] + hdw[0], HP[1] + hdw[1], HP[2] + hdw[2]]);
  // planeador
  hero.glideK = lerp(hero.glideK || 0, hero.gliding ? 1 : 0, 1 - Math.exp(-14 * dt));
  spring(CP, 'gr', clamp(-ls * 0.1 - (hero.as || 0) * 0.012, -0.5, 0.5), 40, 6, sdt); spring(CP, 'gq', clamp(-vy * 0.06 + lf * 0.02, -0.3, 0.3), 35, 5, sdt);
  spring(CP, 'gt', clamp(0.25 + lf * 0.08 + Math.max(0, -vy) * 0.06, 0, 0.9) + Math.sin(t * 13) * 0.05 * hero.glideK + Math.sin(t * 19) * 0.18 * (hero.inflate || 0), 70, 6, sdt);
  // al subir con el aire caliente de una hoguera, la vela se hincha y respira
  hero.inflate = lerp(hero.inflate || 0, hero.gliding && G.now - (hero.liftT ?? -9) < 0.15 ? 1 : 0, 1 - Math.exp(-(hero.gliding ? 6 : 10) * dt));
  if (hero.glideK > 0.02) { G.glHidden = 0; const gp = [0, 0.42, 0], gw = mv(YB, gp), k = hero.glideK, sway = Math.sin(t * 2.3) * 0.04, inf = hero.inflate, br = Math.sin(t * 7.5) * 0.07 * inf;
    const sx = k * (1 + 0.1 * inf - br * 0.4), sy = (0.3 + 0.7 * k) * (1 + 0.55 * inf + br), sz = k * (1 + 0.14 * inf - br * 0.3);
    const GA = mul(YB, mul(mul(rotM([0, 0, 1], CP.gr + sway), rotM([1, 0, 0], CP.gq)), [sx, 0, 0, 0, sy, 0, 0, 0, sz])), gpos = [HP[0] + gw[0], HP[1] + gw[1] + Math.sin(t * 9) * 0.008 + 0.06 * inf, HP[2] + gw[2]];
    rig.set('glider', GA, gp, gpos); const GG = GLIDE_GEO, wv = 0.5 + 0.5 * Math.min(1, (Math.hypot(hero.vx, hero.vz) + Math.abs(hero.vy)) / 4);
    const W = (p) => { const d = mv(GA, [p[0] - gp[0], p[1] - gp[1], p[2] - gp[2]]); return [gpos[0] + d[0], gpos[1] + d[1], gpos[2] + d[2]]; };
    for (let c = 0; c < GG.N; c++) { const u = -1 + (c + 0.5) * 2 / GG.N, [ax, ay] = GG.arc(u), L = [ax, ay, GG.z(0)], H = [ax, ay, GG.z(GG.hv)];
      const fA = mul(GA, rotM([1, 0, 0], (Math.sin(t * 11 + c * 0.9) * 0.025 + Math.sin(t * 23 + c * 2.1) * 0.012) * wv)), Lw = W(L); rig.set('gc' + c, fA, L, Lw);
      const hw = mv(fA, [H[0] - L[0], H[1] - L[1], H[2] - L[2]]); rig.set('gt' + c, mul(fA, rotM([1, 0, 0], CP.gt * 0.55 + (Math.sin(t * 17 + c * 1.3) * 0.09 + Math.sin(t * 29 + c * 0.7) * 0.04) * wv)), H, [Lw[0] + hw[0], Lw[1] + hw[1], Lw[2] + hw[2]]); }
    for (const sd of [-1, 1]) { let P0 = W(GG.tail(sd)), Rk = GA; const nm = 'gs' + (sd < 0 ? 'L' : 'R');
      for (let k = 0; k < GG.SEG; k++) { const ph = t * 15 - k * 1.4 + (sd > 0 ? 1.7 : 0), b = GG.tail(sd), S0 = [b[0], b[1], b[2] - k * GG.SL];
        Rk = mul(Rk, mul(rotM([0, 1, 0], Math.sin(ph) * (0.25 + k * 0.15) * wv), rotM([0, 0, 1], Math.sin(ph * 0.7 + 1) * 0.35 * wv)));
        rig.set(nm + k, Rk, S0, P0); const st = mv(Rk, [0, 0, -GG.SL]); P0 = [P0[0] + st[0], P0[1] + st[1], P0[2] + st[2]]; } } }
  else { const Z = [0.001, 0, 0, 0, 0.001, 0, 0, 0, 0.001], far = [hero.x, -200, hero.z], gp0 = [0, 0.42, 0]; if (!G.glHidden) { G.glHidden = 1; rig.set('glider', Z, gp0, far); for (let c = 0; c < GLIDE_GEO.N; c++) { rig.set('gc' + c, Z, gp0, far); rig.set('gt' + c, Z, gp0, far); } for (const n of ['gsL', 'gsR']) for (let k = 0; k < GLIDE_GEO.SEG; k++) rig.set(n + k, Z, gp0, far); } }
  const swg = hero.ground ? Math.sin(hero.phase) * 0.75 * clamp(sp / 2, 0, 1) : -0.5;
  for (const [nm, x, sg] of [['legL', -0.05, 1], ['legR', 0.05, -1]]) { const hip = [x, 0.12, 0], hp = mv(YB, hip); rs(nm, mul(YB, rotM([1, 0, 0], (hero.ground ? swg * sg : swg * (sg > 0 ? 1 : 0.4)) * (AN.stiff ? 0.55 : 1))), hip, [HP[0] + hp[0], HP[1] + hp[1], HP[2] + hp[2]]); }
  const c1 = [0, 0.385, -0.125], c2 = [0, 0.235, -0.14];
  const R1m = mul(YB, mul(rotM([1, 0, 0], CP.p1), rotM([0, 0, 1], CP.r1))), w1 = mv(YB, c1);
  const P1 = [HP[0] + w1[0], HP[1] + w1[1], HP[2] + w1[2]];
  rs('cape1', R1m, c1, P1);
  const d12 = mv(R1m, [c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]]);
  rs('cape2', mul(R1m, mul(rotM([1, 0, 0], CP.p2), rotM([0, 0, 1], CP.r2))), c2, [P1[0] + d12[0], P1[1] + d12[1], P1[2] + d12[2]]);
  /* estela del dash */
  if (hero.dashFx > 0) for (let n = 0; n < 4; n++) { const s = G.sparks.find(s => s.life <= 0); if (!s) break; s.x = hero.x + (Math.random() - 0.5) * 0.2; s.z = hero.z + (Math.random() - 0.5) * 0.2; s.y = hero.y + 0.1 + Math.random() * 0.35; s.vy = 0.2; s.life = 0.35 + Math.random() * 0.2; }
  if (G.millHub) rig.set('millmolino', rotM([0, 0, 1], t * 0.9), G.millHub, G.millHub); else { const [mx, mz, , my] = ISLETS[0]; G.millHub = [mx + 0.35, my + 1.0, mz]; }
  /* sol-luna: al fondo, en la parte alta de la vista; cruza de izquierda a derecha durante el día y de noche se vuelve carmesí y baja */
  { const az = 0.6 + WX.day * TAU, el = 0.34, dist = 34;
    const dir = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)], c = [dir[0] * dist, GY + dir[1] * dist, dir[2] * dist];
    rig.set('moon', mul(mul(rotM([0, 1, 0], az), rotM([1, 0, 0], -el)), rotM([0, 0, 1], t * 0.03)), [0, 0, 0], c); }

  rig.apply();
  /* luces */
  if (G.lit && G.litOn !== GFX.lights) { G.litOn = GFX.lights; for (const l of Object.values(G.lamps)) l.off = !GFX.lights; G.lamp.off = !GFX.lights || (G.nightWas ?? 0) < 0.15; G.lit.touch(); G.litH && G.litH.touch(); }
  if (G.litH && GFX.lights) { const Lh = G.lamp, fl = FL.v; Lh.p = handPos(0.34);
    const moved = Math.hypot(Lh.p[0] - (G.lpx ?? 1e9), Lh.p[1] - (G.lpy ?? 0), Lh.p[2] - (G.lpz ?? 0)) > 0.03;
    G.lfc = (G.lfc || 0) + 1;
    if (moved || (G.lfc % 3 === 0 && (Math.abs(fl - (G.lfl ?? 0)) > 0.04 || G.lnw !== G.nightWas))) { const nw = G.nightWas ?? 0; Lh.off = nw < 0.15; Lh.s = 0.95 * (0.6 + 0.48 * fl) * nw; Lh.r = 1.15 * (0.88 + 0.16 * fl); G.lfl = fl; G.lnw = G.nightWas; G.lpx = Lh.p[0]; G.lpy = Lh.p[1]; G.lpz = Lh.p[2]; G.litH.touch(); } }
  function markRange(a, b) { for (let r = a >> 9; r <= (b - 1) >> 9; r++) rows[r] = 1; }
}

/* tinte del cielo, niebla y estrellas según la hora y el clima (barato: se hace en la composición de la página) */
const hudClock = document.getElementById('hudclock'), skyEl = document.getElementById('sky'), tintEl = document.getElementById('tint'), fogEl = document.getElementById('fog'), clockEl = document.getElementById('clock');
function applySky(t) {
  const k = skyAt(WX.day), dark = 1 - WX.rain * 0.25 - WX.fog * 0.1, m = k.mul.map(v => Math.round(v * dark));
  { const nw = clamp(G.nightWas ?? 0, 0, 1), lamp = nw > 0.15 && GFX.lights && MAP.e < 0.5, spots = [], glows = [];
    // de noche, farolillos, hogueras y velas del altar abren un charco de luz cálida en el tinte (se ve claramente lo que tienen alrededor)
    if (lamp) { const LS = [...DEAD_TIPS.map((d, k) => [d[0], d[1] - 0.26, d[2], 2.8, [255, 196, 120], k]), ...GEYSERS.map(([gx, gz, gy], k) => [gx, gy + 0.3, gz, 2.0, [255, 160, 90], k + 9]), [C[0], GY + 0.7, C[2] - 0.9, 1.5, [255, 205, 140], 20]];
      for (const [x, y, z, rad, col, k] of LS) { if (Math.hypot(x - RC.tx, z - RC.tz) > GFX.radius + 2) continue; const a = project([x, y, z]); if (!a[2] || a[0] < -0.4 || a[0] > 1.4 || a[1] < -0.4 || a[1] > 1.4) continue;
        const b = project([x, y + 0.75, z]), ppu = Math.abs(a[1] - b[1]) * innerHeight / 0.75, fl = 0.86 + 0.1 * Math.sin(t * 9 + k * 2.3) + 0.05 * Math.sin(t * 23 + k), kk = nw * 0.9 * fl, R = rad * ppu * (0.95 + 0.05 * fl);
        if (R < 4) continue; glows.push(`radial-gradient(circle ${(R * 0.85).toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgba(${col},${(0.62 * kk).toFixed(3)}) 0%, rgba(${col},${(0.26 * kk).toFixed(3)}) 45%, rgba(${col},0) 100%)`);
        const w = [255, 238, 210].map((v, i) => Math.round(lerp(m[i], v, kk))), w2 = [255, 170, 110].map((v, i) => Math.round(lerp(m[i], v, kk * 0.45)));
        spots.push(`radial-gradient(circle ${R.toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgba(${w},1) 0%, rgba(${w2},0.75) 40%, rgba(${m},0) 100%)`); } }
    if (lamp) { const a = project([hero.x, hero.y + 0.3, hero.z]), b = project([hero.x, hero.y + 1.05, hero.z]), ppu = Math.abs(a[1] - b[1]) * innerHeight / 0.75, fl = FL.v ?? 1;
      const R = (1.5 + 0.25 * fl) * ppu, k = nw * (0.55 + 0.45 * fl), w = CH.glow.map((v, i) => Math.round(lerp(m[i], v, k))), w2 = [255, 190, 140].map((v, i) => Math.round(lerp(m[i], v, k * 0.45)));
      spots.push(`radial-gradient(circle ${R.toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgb(${w}) 0%, rgb(${w2}) 45%, rgb(${m}) 100%)`); tintEl.style.background = spots.join(','); }
    else tintEl.style.background = `rgb(${m[0]},${m[1]},${m[2]})`;
    const gs = glows.join(','); if (gs !== G.glowBg) { G.glowBg = gs; glowEl.style.background = gs || 'none'; } }
  G.sky = k.bg.map(v => v / 255 * (1 - WX.rain * 0.3));
  const sunny = clamp(1 - Math.abs(WX.day - 0.3) / 0.16, 0, 1) * (1 - WX.rain) * (1 - WX.fog);
  canvas.style.filter = `brightness(${(k.lum * (1 - WX.rain * 0.12) * (1 + sunny * 0.06)).toFixed(3)}) saturate(${(1 - WX.fog * 0.35 + sunny * 0.08).toFixed(3)}) contrast(${(1 + sunny * 0.06).toFixed(3)})`;
  fogEl.style.opacity = (WX.fog * 0.55).toFixed(3);
  if (G.fr % 20 === 0) { const night = WX.day > 0.6 || WX.day < 0.1 ? 1 : WX.day > 0.52 ? (WX.day - 0.52) / 0.08 : WX.day < 0.16 ? 1 - (WX.day - 0.1) / 0.06 : 0, D = G.D;
    if (G.starForce || Math.abs(night - (G.nightWas ?? -1)) > 0.02) { G.starForce = 0; G.nightWas = night; for (let k = 0; k < G.moonA.length; k++) { const o = (G.moon0 + k) * 16; D[o + 7] = hash(k, 5) < night ? G.moonB[k] : G.moonA[k]; } for (let r = G.moon0 >> 9; r <= (G.moon0 + G.moonA.length) >> 9; r++) G.stage.rows[r] = 1; for (let i = G.star0; i < G.sea0; i++) D[i * 16 + 3] = G.starA[i - G.star0] * night * (1 - WX.fog * 0.8) * (1 - MAP.e); for (let i = G.sea0; i < G.sea1; i++) D[i * 16 + 3] = G.seaA[i - G.sea0] * (0.22 + 0.78 * (1 - night)); for (let r = G.star0 >> 9; r <= (G.sea1 - 1) >> 9; r++) G.stage.rows[r] = 1; }
    /* las nubes de abajo derivan despacio */
    { const cl = G.sea, dx = Math.sin(t * 0.013) * 1.2 + t * 0.04; for (let k = 0; k < cl.length; k++) { const o = (G.sea0 + k) * 16, c = cl[k]; let x = c[0] + dx; x = ((x + 34) % 68 + 68) % 68 - 34; D[o] = x; } for (let r = G.sea0 >> 9; r <= (G.sea1 - 1) >> 9; r++) G.stage.rows[r] = 1; } }
  clockEl.textContent = `Ahora: ${PHASE(WX.day)} · ${WX.state}`; hudClock.textContent = `${PHASE(WX.day)} · ${WX.state} · ${biomeAt(hero.x, hero.z)}`;
}
/* ---------------- entrada ---------------- */
addEventListener('keydown', e => {
  if (menuOpen) return;
  if (e.code === 'Tab') e.preventDefault();
  // Shift: la habilidad de movilidad equipada (un dash o un esquive)
  if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) moveKey();
  if (e.ctrlKey) e.preventDefault();
  keys.add(e.code); if (!Snd.ctx) startAudio();
  if (e.code === 'Space') { if (!e.repeat) jumpQ = true; jumpHeld = true; e.preventDefault(); }
  if (e.code === 'KeyR') respawn();  if (!e.repeat) techKey(e.code, true);
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space') jumpHeld = false; techKey(e.code, false); });
addEventListener('blur', () => { keys.clear(); jumpHeld = false; });
function nextView() { cam.view = (cam.view + 1) % VIEWS.length; cam.pitchT = VIEWS[cam.view].pitch; cam.distT = VIEWS[cam.view].dist; }
// ratón bloqueado dentro de la pantalla: con un clic, el ratón gira la cámara sin mantener pulsado (Esc lo suelta)
let lockOk = true;
function lockMouse() {
  skipMenu = false;
  if (!canvas.requestPointerLock) { lockOk = false; return; }
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { lockOk = false; showLockHint(); }); } catch (er) { lockOk = false; showLockHint(); }
}
function showLockHint() { const h = document.getElementById('help'); if (h && !h.dataset.lock) { h.dataset.lock = 1; h.textContent += ' · Aquí el navegador no deja bloquear el ratón (pasa dentro de la vista de Claude): arrastra para girar, o abre el archivo .html en Chrome.'; } }
document.addEventListener('pointerlockerror', () => { lockOk = false; showLockHint(); });
const joyEl = document.getElementById('joy'), knob = document.getElementById('knob');
let camDrag = null;
canvas.addEventListener('pointerdown', e => {
  if (!Snd.ctx) startAudio();
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && !joy) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 66) + 'px'; joyEl.style.top = (e.clientY - 66) + 'px'; joyEl.style.bottom = 'auto'; }
  else if (e.pointerType === 'mouse') { if (MAP.on) return; if (document.pointerLockElement !== canvas) lockMouse(); if (lockOk) return; camDrag = { id: e.pointerId, x: e.clientX }; }
  else camDrag = { id: e.pointerId, x: e.clientX };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (joy && e.pointerId === joy.id) { let dx = e.clientX - joy.x, dy = e.clientY - joy.y; const l = Math.hypot(dx, dy), m = 56; if (l > m) { dx *= m / l; dy *= m / l; } jx = dx / m; jy = -dy / m; knob.style.left = (43 + dx) + 'px'; knob.style.top = (43 + dy) + 'px'; }
  else if (camDrag && e.pointerId === camDrag.id && document.pointerLockElement !== canvas) { cam.yawT -= (e.clientX - camDrag.x) * 0.007; camDrag.x = e.clientX; }
});
const endPtr = e => { if (joy && e.pointerId === joy.id) { joy = null; jx = jy = 0; joyEl.style.display = 'none'; knob.style.left = knob.style.top = '43px'; } if (camDrag && e.pointerId === camDrag.id) camDrag = null; };
document.addEventListener('mousedown', e => { if (MAP.on) return; if (e.target === canvas || document.pointerLockElement === canvas) attackDown(e.button); });
document.addEventListener('mouseup', e => attackUp(e.button));
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas || MAP.on) return; cam.yawT -= e.movementX * 0.0032; cam.yaw = cam.yawT; });
// volver a capturar el ratón sin clic (vale porque lo soltó el propio juego, no el usuario con Esc)
function relock() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
// mapa: con el ratón suelto, al pasar por encima de algo aparece su nombre
const mapTag = document.getElementById('maptag');
canvas.addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) { MAP.mx = e.clientX; MAP.my = e.clientY; } });
function mapHover() {
  if (MAP.e < 0.85 || MAP.mx === undefined) { if (MAP.hov) { MAP.hov = null; mapTag.style.display = 'none'; } return; }
  let best = null, bd = 70 * 70;
  for (const L of landmarks()) { const p = project(L.p); if (!p[2]) continue; const dx = p[0] * innerWidth - MAP.mx, dy = p[1] * innerHeight - MAP.my, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { L, p }; } }
  MAP.hov = best; if (!best) { mapTag.style.display = 'none'; return; }
  mapTag.innerHTML = best.L.n + (best.L.d ? `<br><span style="color:#c9bfa0;font-size:10px">${best.L.d}</span>` : ''); mapTag.style.display = 'block';
  mapTag.style.left = (best.p[0] * 100) + '%'; mapTag.style.top = (best.p[1] * 100) + '%';
}
function landmarks() {
  if (!G.marks) { G.marks = [
    { n: 'Isla principal', d: 'donde empieza todo', p: [0, GY, 0.5] }, { n: 'Capilla en ruinas', d: 'vidriera y haz de luz', p: [C[0], GY + 0.8, C[2]] },
    { n: 'Santuario del teseracto', d: 'el dado que gira', p: [TESS_O[0], GY + 0.8, TESS_O[2]] }, { n: 'Estanque', d: 'hondo, se puede nadar', p: [POND[0], GY, POND[1]] },
    { n: 'Río', d: 'acaba en cascada', p: [RIV[(RIV.length / 2) | 0][0], GY, RIV[(RIV.length / 2) | 0][1]] },
    ...ISLETS.map(([x, z, r, y, th]) => ({ n: ISLE_NAME[th], d: ISLE_DESC[th], p: [x, y + 0.6, z] })),
    ...GEYSERS.map(([x, z, y]) => ({ n: 'Hoguera', d: 'con el planeador abierto, te sube', p: [x, y + 0.3, z] })) ]; }
  return [{ n: 'Tú · ' + CH.name, d: CH.title.toLowerCase(), p: [hero.x, hero.y + 0.6, hero.z] }, ...G.marks];
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); const now = performance.now();
  if (MAP.on) { if (e.deltaY < 0 && now - MAP.t > 250) { MAP.on = false; MAP.t = now; mapTag.style.display = 'none'; MAP.hov = null; if (MAP.hadLock && !matchMedia('(pointer:coarse)').matches) relock(); } return; }
  if (e.deltaY > 0 && cam.zoom >= ZMAX - 1e-3) { if (now - MAP.t > 250) { MAP.on = true; MAP.t = now; ATK.lDown = ATK.rDown = false; MAP.mx = undefined; if (document.pointerLockElement) { skipMenu = true; MAP.hadLock = true; document.exitPointerLock(); } else MAP.hadLock = false; } return; }
  cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.06 : 0.94), ZMIN, ZMAX); MAP.t = now; }, { passive: false });
const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!Snd.ctx) startAudio(); on(); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, off); };
hold(document.getElementById('bL'), () => rotHeld = 1, () => rotHeld = 0);
hold(document.getElementById('bR'), () => rotHeld = -1, () => rotHeld = 0);
hold(document.getElementById('bJump'), () => { jumpQ = true; jumpHeld = true; }, () => { jumpHeld = false; });
hold(document.getElementById('bDash'), () => moveKey(), () => { });
if (matchMedia('(pointer:coarse)').matches) document.getElementById('help').textContent = 'Joystick: mitad izquierda · Arrastra a la derecha: cámara · Mantén Saltar para encadenar saltos · Dash: impulso';
function lockKeys() { try { navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyT', 'KeyN', 'Tab', 'Space', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'KeyF', 'KeyG', 'KeyH', 'Escape']).catch(() => { }); } catch (e) { } }
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) lockKeys(); });
let audioOn = false;
function startAudio() { if (audioOn) return; audioOn = true; try { Snd.init(); } catch (e) { console.warn(e); } started = true; try { const fs = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); fs && fs.then(lockKeys).catch(() => { }); } catch (e) { } if (!matchMedia('(pointer:coarse)').matches) setTimeout(lockMouse, 150); }
// sin pantalla de inicio: el primer clic o tecla enciende el sonido, pone pantalla completa y captura el ratón
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, startAudio, { capture: true });

/* ---------------- grimorio (F): inventario de habilidades con iconos de vóxeles que giran ---------------- */
const SLOTS = [
  { k: 'X', key: 'X', cap: 'Definitiva', sub: 'Tu golpe más fuerte. Se recarga solo.' },
  { k: 'Q', key: 'Q', cap: 'Magia · mano izquierda', sub: 'Técnicas que se cargan en la mano izquierda.' }, { k: 'E', key: 'E', cap: 'Magia · mano derecha', sub: 'Técnicas que se cargan en la mano derecha.' },
  { k: 'LMB', key: 'Clic izq.', cap: 'Ataque básico', sub: 'Lo que haces con el clic izquierdo.' }, { k: 'RMB', key: 'Clic der.', cap: 'Ataque sostenido', sub: 'Lo que haces mientras mantienes el clic derecho.' },
  { k: 'Shift', key: 'Shift', cap: 'Movilidad', sub: 'Un dash o un esquive: solo puedes llevar uno.' }];
const RAR = { comun: ['Común', '#cfc6ee'], raro: ['Raro', '#6fb4ff'], epico: ['Épico', '#c77dff'], leg: ['Legendario', '#ffb84a'] };
const ABIL = {
  red: { slot: 'Q', name: 'Rojo', rar: 'raro', desc: 'Inversión. Mantén para cargar en la mano izquierda; al soltar sale disparado y estalla repeliendo todo lo que hay alrededor.', cost: 15 },
  blue: { slot: 'E', name: 'Azul', rar: 'raro', desc: 'Atracción. Mantén para cargar en la mano derecha; al soltar abre un punto delante que lo arrastra todo hacia su centro y lo aplasta.', cost: 15 },
  purple: { slot: 'X', name: 'Púrpura hueco', rar: 'leg', desc: 'Rojo y azul a la vez. Una esfera que avanza despacio y borra todo a su paso. También sale manteniendo Q y E juntas. No gasta estamina: se recarga sola.', cost: 0 },
  slash: { slot: 'LMB', name: 'Corte de viento', rar: 'comun', desc: 'Clic: un tajo de viento que barre de lado a lado. Mantén y suelta: estocada que atraviesa paredes.', cost: 0 },
  vortex: { slot: 'RMB', name: 'Torbellino', rar: 'comun', desc: 'Mantén: un remolino delante de ti que levanta y hace girar lo que toca. Te mueves más despacio.', cost: 0 },
  dash: { slot: 'Shift', kind: 'Dash', name: 'Impulso', rar: 'comun', desc: 'Un empujón rápido hacia donde vas. Uno en el aire; el wall jump lo recarga.', cost: 0 },
  roll: { slot: 'Shift', kind: 'Esquive', name: 'Voltereta', rar: 'comun', desc: 'Ruedas hacia delante, rápido y corto, encogido.', cost: 10 },
  blink: { slot: 'Shift', kind: 'Dash', name: 'Parpadeo', rar: 'raro', desc: 'Te teletransportas unos metros hacia donde vas, dejando una estela violeta. No atraviesa paredes.', cost: 0 },
  comet: { slot: 'Shift', kind: 'Dash', name: 'Cometa', rar: 'epico', desc: 'Sales disparado envuelto en fuego, apartando todo lo que encuentras a tu paso.', cost: 10 },
  ascend: { slot: 'Shift', kind: 'Dash', name: 'Corriente ascendente', rar: 'raro', desc: 'Una ráfaga de viento te lanza hacia arriba y adelante. Perfecta para abrir el planeador.', cost: 12 },
  shadow: { slot: 'Shift', kind: 'Esquive', name: 'Paso de sombra', rar: 'epico', desc: 'Te vuelves casi invisible un instante y corres mucho más rápido, dejando humo.', cost: 10 },
  backflip: { slot: 'Shift', kind: 'Esquive', name: 'Mortal atrás', rar: 'comun', desc: 'Un salto mortal hacia atrás para salir de un apuro.', cost: 10 },
  bolt: { slot: 'LMB', name: 'Rayo', rar: 'raro', desc: 'Un rayo sale de tu mano hasta lo primero que toca y lo sacude.', cost: 0 },
  arcane: { slot: 'LMB', name: 'Proyectiles arcanos', rar: 'comun', desc: 'Tres orbes rosados que zigzaguean hacia delante y estallan al chocar.', cost: 0 },
  barrier: { slot: 'RMB', name: 'Barrera', rar: 'raro', desc: 'Mantén: una esfera de energía te rodea y aparta todo lo que tienes cerca. Te mueves más despacio.', cost: 0 },
  frost: { slot: 'RMB', name: 'Aliento helado', rar: 'epico', desc: 'Mantén: un chorro de escarcha que abre un pasillo delante de ti.', cost: 0 },
  meteor: { slot: 'Q', name: 'Meteoro', rar: 'epico', desc: 'Una roca en llamas cae del cielo delante de ti, revienta el suelo y deja un cráter un par de segundos.', cost: 20 },
  geyser: { slot: 'E', name: 'Géiser arcano', rar: 'raro', desc: 'Abre una columna de energía delante de ti que lo levanta todo. Si te metes dentro, te lanza hacia arriba.', cost: 15 },
  storm: { slot: 'X', name: 'Tormenta', rar: 'leg', desc: 'Durante unos segundos caen rayos a tu alrededor sin parar.', cost: 0 },
  grapple: { slot: 'Shift', kind: 'Dash', name: 'Enredadera', rar: 'raro', desc: 'Lanzas una enredadera hacia delante y te arrastra por el aire hasta donde se engancha.', cost: 10 },
  dragon: { slot: 'RMB', name: 'Aliento de dragón', rar: 'epico', desc: 'Mantén: un chorro de fuego en cono que empuja y aparta todo lo que tienes delante.', cost: 0 },
  boomerang: { slot: 'LMB', name: 'Bumerán arcano', rar: 'raro', desc: 'Lanzas una cuchilla de luz que gira, va hasta lejos y vuelve a tu mano.', cost: 0 },
  stars: { slot: 'LMB', name: 'Lluvia de estrellas', rar: 'comun', desc: 'Un abanico de cinco estrellitas que estallan al chocar.', cost: 0 },
  singularity: { slot: 'X', name: 'Singularidad', rar: 'leg', desc: 'Abres un agujero negro delante de ti que lo arrastra todo durante unos segundos y luego estalla.', cost: 0 },
  fireball: { slot: 'Q', name: 'Bola de fuego', rar: 'raro', desc: 'Una bola de fuego que vuela recta y explota al chocar, empujando todo lo que pilla.', cost: 15 },
  roots: { slot: 'Q', name: 'Raíces', rar: 'comun', desc: 'Una fila de raíces brota del suelo delante de ti, una tras otra, levantándolo todo.', cost: 12 },
  frostnova: { slot: 'E', name: 'Nova de escarcha', rar: 'raro', desc: 'Un anillo de hielo sale de ti en todas direcciones y aparta lo que hay alrededor.', cost: 15 },
  leafstorm: { slot: 'E', name: 'Torbellino de hojas', rar: 'epico', desc: 'Un remolino de hojas avanza delante de ti y levanta todo lo que encuentra.', cost: 15 },
  phoenix: { slot: 'X', name: 'Alas de fénix', rar: 'leg', desc: 'Te crecen alas de fuego y vuelas libremente unos segundos: Espacio sube, C baja.', cost: 0 } };
const EQUIP = { Q: 'meteor', E: 'geyser', LMB: 'arcane', RMB: 'dragon', Shift: 'ascend', X: 'purple' };
try { const sv = JSON.parse(localStorage.getItem('isla-inv2') || 'null'); if (sv && 'Ctrl' in sv) { sv.Shift = sv.Shift === 'dash' && sv.Ctrl ? sv.Ctrl : sv.Shift; delete sv.Ctrl; } if (sv) for (const k in EQUIP) EQUIP[k] = sv[k] === null ? null : (ABIL[sv[k]] ? sv[k] : EQUIP[k]); } catch (e) { }
const saveInv = () => { try { localStorage.setItem('isla-inv2', JSON.stringify(EQUIP)); } catch (e) { } };
// modelos de vóxeles (rejilla de -5 a 4); cada función devuelve un color o nada
const VOX = (() => {
  const M = {}, hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const make = fn => { const L = [], S = new Set(); for (let x = -5; x < 5; x++) for (let y = -5; y < 5; y++) for (let z = -5; z < 5; z++) { const c = fn(x + 0.5, y + 0.5, z + 0.5); if (c) { L.push([x, y, z, hx(c)]); S.add(x + ',' + y + ',' + z); } }
    return L.map(([x, y, z, c]) => ({ x: x + 0.5, y: y + 0.5, z: z + 0.5, c, f: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(([a, b, d]) => !S.has((x + a) + ',' + (y + b) + ',' + (z + d))) })); };
  const R = (x, y, z) => Math.hypot(x, y, z);
  M.red = make((x, y, z) => { const d = R(x, y, z); if (d < 3.1) return y > 1.2 && x < 0.5 ? '#ff9a86' : y < -1.4 ? '#b81d3c' : '#ff3b5c';
    if (Math.abs(y) < 0.6 && ((Math.abs(z) < 0.6 && Math.abs(x) < 4.6) || (Math.abs(x) < 0.6 && Math.abs(z) < 4.6)) && d < 4.6) return d > 3.9 ? '#fff0c8' : '#ff8a3a'; });
  M.blue = make((x, y, z) => { const d = R(x, y, z); if (d < 2.3) return y > 0.8 && x < 0.5 ? '#b8c4ff' : '#4a5cff';
    const rr = Math.hypot(x, z); if (Math.abs(rr - 3.7) < 0.62 && Math.abs(y - 0.35 * x) < 0.62) return Math.atan2(z, x) > 0 ? '#2ec8ff' : '#9ff0ff'; });
  M.purple = make((x, y, z) => { const d = R(x, y, z); if (d < 3.3) return y > 1.3 && x < 0.6 ? '#f0c8ff' : y < -1.2 ? '#5a2280' : '#a84af0';
    const rr = Math.hypot(x, z); if (Math.abs(rr - 4.3) < 0.55 && Math.abs(y + 0.4 * z) < 0.6) return Math.atan2(z, x) > 1 ? '#ffffff' : '#ff50d8'; });
  M.slash = make((x, y, z) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), aa = Math.abs(a) / 1.95; if (aa > 1 || Math.abs(z) > 0.7) return; if (r > 2.2 && r < 4.4 - 1.5 * aa) return aa > 0.7 ? '#5ee6ff' : aa > 0.35 ? '#c8f8ff' : '#ffffff'; });
  M.vortex = make((x, y, z) => { if (y < -4.2 || y > 4) return; const Rr = 0.7 + (y + 4.2) * 0.42, rr = Math.hypot(x, z); if (Math.abs(rr - Rr) > 0.6) return; const a = ((Math.atan2(z, x) + y * 0.95) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (a > 4.4) return; return y > 1.5 ? '#ffffff' : y > -1 ? '#d8c0ff' : '#9a7ce0'; });
  M.dash = make((x, y, z) => { if (Math.abs(z) > 0.9 || Math.abs(y) > 3.3) return; for (const [c0, col] of [[3.6, '#ffcc55'], [0.6, '#ff9a3a'], [-2.4, '#c8642a']]) if (Math.abs(x - (c0 - Math.abs(y) * 0.95)) < 0.75) return col; });
  M.roll = make((x, y, z) => { if (Math.abs(z) > 0.8) return; const r = Math.hypot(x, y), a = Math.atan2(y, x); if (Math.hypot(x - 2.2, y - 2.6) < 1.25 && y > 1.9) return '#ffffff'; if (Math.abs(r - 3.1) < 0.7 && !(a > 0.45 && a < 1.15)) return a < -1.5 ? '#2ab8a0' : '#5ee6ff'; });
  // retratos de personajes (figuritas de vóxeles)
  const fig = (body, head, extra) => make((x, y, z) => { const e = extra && extra(x, y, z); if (e) return e; const h = head(x, y, z); if (h) return h; return body(x, y, z); });
  const elip = (x, y, z, cx, cy, cz, rx, ry, rz) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1;
  M.char_mago = fig((x, y, z) => { if (y < 0.5 && Math.hypot(x, z) < 2.6 - (y + 4) * 0.25) return y < -2 ? '#2d47b0' : '#4f75e0'; if (z < -1.4 && z > -2.2 && y < 0.5 && y > -3.5 && Math.abs(x) < 1.8) return '#9a2235'; },
    (x, y, z) => { if (elip(x, y, z, 0, 2.2, 0, 2, 1.8, 1.9)) return z > 1.3 && y < 2.6 && y > 1.6 && Math.abs(x) < 1.2 ? (Math.abs(Math.abs(x) - 0.6) < 0.35 && y > 1.9 && y < 2.4 ? '#ffe94a' : '#0c0914') : '#2d47b0'; if (Math.hypot(x, z + 0.8 + (y - 3) * 0.6) < 1.1 - (y - 3) * 0.3 && y > 3 && y < 4.6) return '#4f75e0'; });
  M.char_kitsune = fig((x, y, z) => { if (y < 0.4 && Math.hypot(x, z) < 2.4 - (y + 4) * 0.22) return '#e8e2ff'; if (elip(x, y, z, 0, -1.6, -2.8, 0.9, 0.9, 1.6)) return z < -3.6 ? '#f8823a' : '#ffffff'; },
    (x, y, z) => { if (elip(x, y, z, 0, 1.9, 0.2, 1.9, 1.7, 1.8)) return z > 1.4 && Math.abs(Math.abs(x) - 0.7) < 0.35 && y > 1.9 && y < 2.4 ? '#5ee6ff' : '#ffffff'; for (const sx of [-1, 1]) if (Math.abs(x - sx * 1.1) < 0.9 - (y - 3.2) * 0.45 && y > 3.2 && y < 4.8 && Math.abs(z) < 0.5) return y > 4 ? '#f8823a' : '#ffa83e'; });
  M.char_caballero = fig((x, y, z) => { if (y < 0.6 && Math.abs(x) < 2.2 && Math.abs(z) < 1.8) return y < -3 ? '#3e375c' : '#857ea6'; if (z < -1.8 && z > -2.4 && y < 0.4 && y > -3 && Math.abs(x) < 1.7) return '#9a2235'; },
    (x, y, z) => { if (Math.abs(x) < 1.8 && y > 0.6 && y < 3.6 && Math.abs(z) < 1.8) return z > 1.2 && y > 1.8 && y < 2.4 ? (Math.abs(x) < 1.2 ? '#ffc04a' : '#0c0914') : '#6a628c'; if (Math.abs(x) < 0.4 && y > 3.6 && y < 4.8 && z < 0.5 - (y - 3.6) * 0.8 && z > -0.5 - (y - 3.6) * 0.8) return '#d84348'; });
  M.char_seta = fig((x, y, z) => { if (y < 0.8 && Math.hypot(x, z) < 1.9) return '#ffc070'; },
    (x, y, z) => { if (elip(x, y, z, 0, 1.6, 0.3, 1.6, 1.3, 1.5)) return z > 1.3 && Math.abs(Math.abs(x) - 0.6) < 0.35 && y > 1.4 && y < 2 ? '#0c0914' : '#ffc070'; if (elip(x, y, z, 0, 3.4, 0, 3.6, 1.6, 3.6) && y > 2.6) { const d = Math.sin(x * 1.7) * Math.sin(z * 1.9) * Math.sin(y * 2.1); return d > 0.45 ? '#ffffff' : '#c4204a'; } });
  M.char_bruja = fig((x, y, z) => { if (y < 0.6 && Math.hypot(x, z) < 2.6 - (y + 4.5) * 0.3) return y < -2 ? '#15121f' : '#221d33'; },
    (x, y, z) => { if (elip(x, y, z, 0, 1.6, 0.2, 1.6, 1.5, 1.5)) return z > 1.2 && Math.abs(Math.abs(x) - 0.6) < 0.3 && y > 1.5 && y < 2 ? '#ff50d8' : '#15121f'; if (y > 2.8 && y < 3.3 && Math.hypot(x, z) < 3.1) return Math.hypot(x, z) < 1.6 && y > 3.1 ? '#ffc04a' : '#4a0c3a'; const cx = (y - 3.3) * 0.35, cz = -(y - 3.3) * 0.25; if (y > 3.3 && y < 6 && Math.hypot(x - cx, z - cz) < 1.5 - (y - 3.3) * 0.5) return '#6a2a8a'; });
  M.char_rana = fig((x, y, z) => { if (y < 0.4 && Math.hypot(x, z) < 2.6 - (y + 4) * 0.22) return '#ffcc55'; if (z < -1.8 && z > -3 && y < 0.2 && y > -2.4 && Math.abs(x) < 1.3) return '#9a5a32'; },
    (x, y, z) => { for (const sx of [-1, 1]) { if (elip(x, y, z, sx * 1.1, 3.1, 0.9, 0.75, 0.75, 0.75)) return z > 1.4 && Math.abs(x - sx * 1.1) < 0.35 ? '#0c0914' : '#ffffff'; } if (elip(x, y, z, 0, 1.8, 0.3, 2.2, 1.5, 1.9)) return z > 1.5 && y < 1.5 && y > 1.1 ? '#15121f' : '#24c55a'; if (elip(x, y, z, 0, 2.3, -0.8, 2.2, 1.4, 1.6) && z < -0.3) return '#ffcc55'; });
  M.blink = make((x, y, z) => { const d = Math.abs(x) + Math.abs(y) * 0.8 + Math.abs(z); if (d < 3.6) return y > 0.5 ? '#f0c8ff' : d > 2.6 ? '#a84af0' : '#d890ff'; });
  M.comet = make((x, y, z) => { const d = R(x - 1.6, y + 1.6, z); if (d < 1.9) return d < 1.1 ? '#fff4c0' : '#ffcc55'; const t = -(x - 1.6) * 0.7 + (y + 1.6) * 0.7, q = Math.hypot((x - 1.6) * 0.7 + (y + 1.6) * 0.7, z); if (t > 0.5 && t < 5.2 && q < 1.6 - t * 0.28) return t < 2.4 ? '#ff9a3a' : '#e0503a'; });
  M.ascend = make((x, y, z) => { if (Math.abs(z) > 0.8) return; if (y > 0.5 && Math.abs(x) < (4.2 - y) * 0.95 && y < 4.2) return '#ffffff'; if (y <= 0.5 && y > -3.2 && Math.abs(x) < 0.9) return '#c8f8ff'; if (y < -3 && Math.abs(Math.hypot(x, z * 3) - 2.6) < 0.6) return '#9ff0ff'; });
  M.shadow = make((x, y, z) => { const d = R(x, y * 0.85, z), d2 = R(x - 1.3, y * 0.85 - 0.6, z - 0.6); if (d < 3.3 && d2 > 2.6) return y > 0.8 ? '#7a6aa8' : '#3a2e5c'; });
  M.backflip = make((x, y, z) => { if (Math.abs(z) > 0.8) return; const r = Math.hypot(x, y), a = Math.atan2(y, x); if (Math.hypot(x + 2.2, y - 2.6) < 1.25 && y > 1.9) return '#ffffff'; if (Math.abs(r - 3.1) < 0.7 && !(a > 2.0 && a < 2.7)) return a > 0 ? '#ffd98a' : '#e0a040'; });
  M.bolt = make((x, y, z) => { if (Math.abs(z) > 0.7) return; const pts = [[-1.2, 4], [1.4, 0.8], [-0.6, 0.6], [1.6, -4]]; for (let k = 0; k < 3; k++) { const [ax, ay] = pts[k], [bx, by] = pts[k + 1], dx = bx - ax, dy = by - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); if (Math.hypot(x - ax - dx * u, y - ay - dy * u) < 0.85) return k === 1 ? '#ffffff' : '#9ff0ff'; } });
  M.arcane = make((x, y, z) => { for (const [cx, cy, cz, rr2] of [[-2.2, -1, 0, 1.5], [1.9, -1.4, 0.6, 1.4], [0, 2, -0.4, 1.7]]) { const d = R(x - cx, y - cy, z - cz); if (d < rr2) return d < rr2 * 0.55 ? '#ffffff' : '#ff50d8'; } });
  M.barrier = make((x, y, z) => { const d = R(x, y, z); if (Math.abs(d - 3.6) < 0.5 && y > -1.5) { const a = Math.atan2(z, x), h = (Math.floor(a * 2.2) + Math.floor(y * 0.9)) % 2; return h ? '#5ee6ff' : '#c8f8ff'; } if (y < -1.5 && y > -2.4 && Math.hypot(x, z) < 3.4) return '#2a5a8a'; });
  M.frost = make((x, y, z) => { if (Math.abs(z) > 0.7) return; const r = Math.hypot(x, y), a = Math.atan2(y, x), arm = Math.abs(((a / (Math.PI / 3)) % 1 + 1) % 1 - 0.5) * 2; if (r < 4.4 && (1 - arm) * r < 0.75) return r > 3 ? '#ffffff' : '#9ff0ff'; if (r < 1.2) return '#ffffff'; if (r > 2 && r < 3.2 && Math.abs(((a / (Math.PI / 3) + 0.5) % 1 + 1) % 1 - 0.5) < 0.12) return '#c8f8ff'; });
  M.meteor = make((x, y, z) => { const d = R(x + 0.8, y + 0.8, z); if (d < 2.4) return d > 1.8 ? '#5a4a6a' : '#7a6a8a'; const t = (x + 0.8) * 0.7 + (y + 0.8) * 0.7, q = Math.hypot(-(x + 0.8) * 0.7 + (y + 0.8) * 0.7, z); if (t > 1.5 && t < 6 && q < 2.4 - t * 0.35) return t < 3 ? '#ffcc55' : '#ff7a3a'; });
  M.geyser = make((x, y, z) => { const r = Math.hypot(x, z); if (y < -3.4 && r < 3) return '#3a5a7a'; if (r < 1.3 - (y + 3.5) * 0.05 && y < 3.6) return r < 0.6 ? '#ffffff' : '#5ee6ff'; if (y > 2.4 && Math.abs(r - (y - 1.5)) < 0.5) return '#c8f8ff'; });
  M.storm = make((x, y, z) => { const c = R(x * 0.7, (y - 2) * 1.4, z); if (c < 2.9) return y > 2.6 ? '#b8b0d8' : '#6a6290'; if (Math.abs(z) < 0.6 && y < 0.5 && y > -4.5) { const px = 0.6 * Math.sin(y * 1.6); if (Math.abs(x - px) < 0.6) return '#ffe680'; } });
  M.phoenix = make((x, y, z) => { if (Math.abs(z) > 0.7 && !(Math.abs(x) < 1 && Math.abs(z) < 1.2)) return; const ax = Math.abs(x); if (R(x, y, z) < 1.2) return '#ffcc55'; if (ax > 0.8 && ax < 4.6 && y > -0.5 + (ax - 0.8) * 0.1 && y < 0.5 + Math.sin(ax * 0.9) * 2.2) return y > 1.2 ? '#ffcc55' : ax > 3 ? '#e0503a' : '#ff9a3a'; if (y < -1 && y > -4 && Math.abs(x) < 0.6 - (y + 1) * 0.15) return '#ff7a3a'; });
  M.grapple = make((x, y, z) => { if (Math.abs(z) > 0.7) return; const t = (x + 4) / 8, cy = Math.sin(t * Math.PI) * 1.6 - 1.8 + Math.sin(t * 12) * 0.35; if (t >= 0 && t <= 1 && Math.abs(y - cy) < 0.6) return t > 0.85 ? '#ffcc55' : (Math.floor(t * 9) % 2 ? '#3cdb6e' : '#24c55a'); if (R(x - 3.6, y - 1.8, z) < 0.9) return '#ffd98a'; if (y > 1 && Math.abs(x + 2.5) < 0.5 && y < 2.4 && t < 0.3) return '#3cdb6e'; });
  M.dragon = make((x, y, z) => { const t = (x + 3.5) / 7.5; if (t < 0 || t > 1) return; const r = 0.4 + t * 2.6, q = Math.hypot(y, z); if (q < r * (0.8 + 0.2 * Math.sin(x * 3 + z))) return q < r * 0.35 ? '#fff4c0' : q < r * 0.65 ? '#ffcc55' : '#ff7a3a'; });
  M.boomerang = make((x, y, z) => { if (Math.abs(z) > 0.6) return; for (const a of [0.35, 2.45]) { const dx = Math.cos(a), dy = Math.sin(a), u = x * dx + y * dy, v = -x * dy + y * dx; if (u > -0.6 && u < 4 && Math.abs(v - u * u * 0.06) < 0.85 - u * 0.12) return u > 3 ? '#ffffff' : '#5ee6ff'; } if (R(x, y, 0) < 1) return '#2ec8ff'; });
  M.stars = make((x, y, z) => { if (Math.abs(z) > 0.7) return; for (const [cx, cy, r] of [[-2, 1.5, 1.4], [1.8, 2.2, 1.1], [0.6, -1.8, 1.6]]) { const a = Math.atan2(y - cy, x - cx), rr = Math.hypot(x - cx, y - cy), star = r * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3)); if (rr < star) return rr < r * 0.35 ? '#ffffff' : '#ffe94a'; } });
  M.singularity = make((x, y, z) => { const d = R(x, y, z); if (d < 2) return '#0c0914'; const rr = Math.hypot(x, z); if (Math.abs(y + x * 0.25) < 0.55 && rr > 2.2 && rr < 4.6) { const a = Math.atan2(z, x); return Math.sin(a * 3 + rr) > 0 ? '#b04eff' : '#ff50d8'; } if (d < 2.6) return '#6a2a8a'; });
  M.fireball = make((x, y, z) => { const d = R(x - 1.2, y - 0.6, z); if (d < 2.2) return d < 1.1 ? '#fff4c0' : d < 1.7 ? '#ffcc55' : '#ff7a3a'; const t = -(x - 1.2) * 0.8 - (y - 0.6) * 0.6; if (t > 1.6 && t < 5.4 && Math.hypot((x - 1.2) * 0.6 - (y - 0.6) * 0.8, z) < 1.9 - t * 0.33) return t < 3 ? '#ff7a3a' : '#c4204a'; });
  M.roots = make((x, y, z) => { if (y < -3.2) return Math.hypot(x, z) < 4 ? '#45281a' : undefined; for (const [cx, cz, h] of [[-2, 0.5, 3.4], [0.6, -1, 4.4], [2.4, 1.2, 2.6]]) { const yy = y + 3.2, ox = cx + Math.sin(yy * 1.1) * 0.5; if (yy > 0 && yy < h && Math.hypot(x - ox, z - cz) < 0.8 - yy * 0.13) return yy > h - 1 ? '#3cdb6e' : '#9a5a32'; } });
  M.frostnova = make((x, y, z) => { const rr = Math.hypot(x, z); if (Math.abs(y) < 0.6 && rr > 2.8 && rr < 4.4) { const a = Math.atan2(z, x); return Math.cos(a * 8) > 0.3 ? '#ffffff' : '#9ff0ff'; } if (Math.abs(y) < 0.6 && rr < 1.2) return '#5ee6ff'; if (rr < 0.6 && Math.abs(y) < 2.4) return '#c8f8ff'; });
  M.leafstorm = make((x, y, z) => { if (y < -4 || y > 4) return; const R2 = 0.6 + (y + 4) * 0.4, rr = Math.hypot(x, z); if (Math.abs(rr - R2) > 0.55) return; const a = ((Math.atan2(z, x) + y * 1.1) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (a > 3.6) return; return a < 1.2 ? '#ffcc55' : a < 2.4 ? '#3cdb6e' : '#24c55a'; });
  M.char_golem = fig((x, y, z) => { if (y < 0.6 && Math.abs(x) < 2.6 && Math.abs(z) < 2) { const crack = Math.abs(Math.sin(x * 2.3 + y * 1.7)) < 0.18 && z > 1.4; return crack ? '#ffaf2e' : y < -2 ? '#221d33' : '#3e375c'; } },
    (x, y, z) => { if (Math.abs(x) < 1.6 && y > 0.6 && y < 2.8 && Math.abs(z) < 1.5) return z > 1 && y > 1.4 && y < 2 && Math.abs(Math.abs(x) - 0.6) < 0.35 ? '#ffaf2e' : '#2f2847'; for (const sx of [-1, 1]) if (Math.abs(x - sx * 1.1) < 0.45 && y > 2.8 && y < 3.8 + 0 && Math.abs(z) < 0.45) return '#524a73'; });
  M.char_polilla = fig((x, y, z) => { if (y < 0.4 && Math.hypot(x, z) < 2.2 - (y + 4) * 0.16) return '#d8cdff'; if (z < -0.9 && z > -1.7) { const ax = Math.abs(x); if (elip(ax, y, 0, 2.4, 0.2, 0, 1.6, 1.7, 9) || elip(ax, y, 0, 1.8, -2.2, 0, 1.1, 1.1, 9)) return Math.hypot(ax - 2.5, y - 0.3) < 0.6 ? '#ff4fd8' : y > -1.2 ? '#b88ae8' : '#8a5fd0'; } },
    (x, y, z) => { if (elip(x, y, z, 0, 1.9, 0.2, 1.7, 1.6, 1.6)) return z > 1.2 && Math.abs(Math.abs(x) - 0.7) < 0.45 && y > 1.6 && y < 2.4 ? '#0c0914' : '#ffffff'; for (const sx of [-1, 1]) { const t = y - 3.2; if (t > 0 && t < 1.8 && Math.abs(x - sx * (0.7 + t * 0.6)) < 0.35 && Math.abs(z) < 0.4) return t > 1.3 ? '#ffd98a' : '#857ea6'; } });
  return M;
})();
function drawVox(ctx, model, ang, tilt = -0.42) {
  const W = ctx.canvas.width, sc = W / 11.5, cx = W / 2, cy = W / 2 + W * 0.02, ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
  const rot = (x, y, z) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
  const L = [-0.45, 0.75, -0.5], ll = Math.hypot(...L);
  ctx.clearRect(0, 0, W, W);
  const items = model.map(v => { const r = rot(v.x, v.y, v.z); return { v, z: r[2] }; }).sort((a, b) => b.z - a.z);
  for (const { v } of items) for (const n of v.f) { const rn = rot(n[0], n[1], n[2]); if (rn[2] > 0.02) continue;
    const u = n[0] ? [0, 1, 0] : [1, 0, 0], w = n[2] ? [0, 1, 0] : [0, 0, 1], c = [v.x + n[0] * 0.5, v.y + n[1] * 0.5, v.z + n[2] * 0.5];
    const u2 = n[1] ? [1, 0, 0] : u, w2 = n[1] ? [0, 0, 1] : w;
    const corner = (a, b) => { const r = rot(c[0] + (u2[0] * a + w2[0] * b) * 0.5, c[1] + (u2[1] * a + w2[1] * b) * 0.5, c[2] + (u2[2] * a + w2[2] * b) * 0.5); return [cx + r[0] * sc, cy - r[1] * sc]; };
    const b = 0.42 + 0.58 * Math.max(0, (rn[0] * L[0] + rn[1] * L[1] + rn[2] * L[2]) / ll), col = v.c;
    ctx.fillStyle = `rgb(${Math.min(255, col[0] * b) | 0},${Math.min(255, col[1] * b) | 0},${Math.min(255, col[2] * b) | 0})`;
    const p1 = corner(-1, -1), p2 = corner(1, -1), p3 = corner(1, 1), p4 = corner(-1, 1);
    ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, W / 180); ctx.stroke(); }
}
const invEl = document.getElementById('inv');
let invOpen = false, invSel = null, invRaf = 0, invMode = 'abil', charSel = 0;
const iconCanvases = [];
function buildInv() {
  invEl.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === invMode));
  if (invMode === 'char') return buildChars();
  // por tipos: cada tecla con todas sus habilidades; la equipada va marcada. Clic para equipar (o quitar la equipada)
  const host = document.getElementById('invCats'); let html = '';
  for (const sl of SLOTS) { const opts = Object.keys(ABIL).filter(k => ABIL[k].slot === sl.k);
    html += `<section class="icat"><h5><span class="ikey">${sl.key}</span>${sl.cap}<em>${sl.sub}</em></h5><div class="icards">` +
      opts.map(k => { const a = ABIL[k], on = EQUIP[sl.k] === k; return `<button class="icard${on ? ' on' : ''}" data-ab="${k}" data-slot="${sl.k}" style="--rar:${RAR[a.rar][1]}"><canvas width="104" height="104"></canvas><span class="iname">${a.name}</span>${a.kind ? `<span class="ikind">${a.kind}</span>` : ''}${on ? '<span class="ion">equipada</span>' : ''}</button>`; }).join('') + `</div></section>`; }
  host.innerHTML = html; iconCanvases.length = 0;
  host.querySelectorAll('.icard').forEach((b, n) => { const ab = b.dataset.ab, sl = b.dataset.slot; iconCanvases.push({ ctx: b.querySelector('canvas').getContext('2d'), m: VOX[ab], ph: n * 0.7 });
    b.onmouseenter = () => showInv(ab, sl);
    b.onclick = () => { if (EQUIP[sl] === ab) { EQUIP[sl] = null; Snd.tone(500, 250, 0.12, 0.03, 'triangle'); } else { EQUIP[sl] = ab; Snd.tone(400, 800, 0.12, 0.03, 'triangle'); } saveInv(); const sc = host.scrollTop; buildInv(); host.scrollTop = sc; showInv(ab, sl); }; });
}
function buildChars() {
  const host = document.getElementById('invCats');
  host.innerHTML = `<section class="icat"><h5>Personajes<em>Solo cambian el aspecto, las animaciones, los sonidos, la estela y la luz de la mano.</em></h5><div class="icards">` +
    CHARS.map((c, i) => `<button class="icard cchar${i === CHI ? ' on' : ''}" data-ch="${i}" style="--rar:rgb(${c.glow})"><canvas width="104" height="104"></canvas><span class="iname">${c.name}</span><span class="ikind">${c.title.replace(/^(El|La) /, '')}</span>${i === CHI ? '<span class="ion">elegido</span>' : ''}</button>`).join('') + `</div></section>`;
  iconCanvases.length = 0;
  host.querySelectorAll('.icard').forEach((b, n) => { const i = +b.dataset.ch; iconCanvases.push({ ctx: b.querySelector('canvas').getContext('2d'), m: VOX['char_' + CHARS[i].id], ph: n * 0.9 });
    b.onmouseenter = () => showChar(i); b.onclick = () => { if (i !== CHI) setChar(i); buildChars(); showChar(i); }; });
}
function showChar(i) {
  charSel = i; invSel = null; const c = CHARS[i];
  document.getElementById('invName').textContent = c.name;
  const r = document.getElementById('invRar'); r.textContent = c.title; r.style.color = `rgb(${c.glow})`;
  document.getElementById('invDesc').textContent = c.desc;
  document.getElementById('invSlot').innerHTML = `<ul class="itraits">${c.traits.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const st = document.getElementById('invState'); st.textContent = i === CHI ? 'Es tu personaje' : 'Clic para elegirlo'; st.className = i === CHI ? 'on' : '';
}
function showInv(ab, slot) {
  invSel = ab; const a = ab && ABIL[ab];
  document.getElementById('invName').textContent = a ? a.name : '—';
  const r = document.getElementById('invRar'); r.textContent = a ? RAR[a.rar][0] + (a.kind ? ' · ' + a.kind : '') : ''; r.style.color = a ? RAR[a.rar][1] : '';
  document.getElementById('invDesc').textContent = a ? a.desc : '';
  const sk = SLOTS.find(s => s.k === (a ? a.slot : slot));
  document.getElementById('invSlot').innerHTML = sk ? `<span class="ikey">${sk.key}</span> ${sk.cap}${a && a.cost ? ` · ${a.cost} de estamina` : ''}` : '';
  const st = document.getElementById('invState'); st.textContent = a ? (EQUIP[a.slot] === ab ? 'Equipada · clic para quitarla' : 'Clic para equipar') : ''; st.className = a && EQUIP[a.slot] === ab ? 'on' : '';
}
function invLoop(now) {
  if (!invOpen) return; const t = now / 1000;
  for (const ic of iconCanvases) drawVox(ic.ctx, ic.m, t * 1.1 + ic.ph);
  const big = document.getElementById('invBig').getContext('2d'); if (invMode === 'char') drawVox(big, VOX['char_' + CHARS[charSel].id], t * 0.8, -0.2); else if (invSel) drawVox(big, VOX[invSel], t * 0.8, -0.38); else big.clearRect(0, 0, big.canvas.width, big.canvas.height);
  invRaf = requestAnimationFrame(invLoop);
}
// el grimorio solo se abre junto al dado y los personajes ante la vidriera
function zoneAt() { if (Math.hypot(hero.x - DC[0], hero.z - DC[2]) < 2.3 && hero.y < GY + 2) return 'abil'; if (Math.hypot(hero.x - C[0], hero.z - (C[2] - 0.55)) < 1.35 && hero.y < GY + 1.5) return 'char'; return null; }
const zoneEl = document.getElementById('zonep'), glowEl = document.getElementById('glowl');
function updateZone() { const z = MAP.on || menuOpen ? null : zoneAt(); if (z !== G.zone) { G.zone = z; if (z) { zoneEl.innerHTML = z === 'abil' ? '<kbd>F</kbd> Abrir el grimorio' : '<kbd>F</kbd> Cambiar de personaje'; zoneEl.classList.add('on'); Snd.tone(500, 800, 0.15, 0.025, 'triangle'); } else zoneEl.classList.remove('on'); } }
zoneEl.style.pointerEvents = 'auto'; zoneEl.onclick = () => { if (G.zone) openInv(G.zone); };
function toast(msg) { toastEl.textContent = msg; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 2800); }
function openInv(mode) { invMode = mode || 'abil'; if (invOpen || menuOpen) return; invOpen = true; menuOpen = true; keys.clear(); jumpHeld = false; ATK.lDown = ATK.rDown = false; HOL.q = HOL.e = false;
  skipMenu = true; if (document.pointerLockElement) document.exitPointerLock(); else skipMenu = false;
  buildInv(); if (invMode === 'char') showChar(CHI); else showInv(EQUIP.X || 'purple', 'X'); invEl.querySelectorAll('.itabs [data-tab]').forEach(b => { b.style.display = b.dataset.tab === invMode ? '' : 'none'; b.setAttribute('aria-pressed', 'true'); }); document.getElementById('invClose').textContent = 'Cerrar · F'; invEl.classList.add('open'); Snd.tone(300, 600, 0.18, 0.03, 'triangle'); invRaf = requestAnimationFrame(invLoop); }
function closeInv() { if (!invOpen) return; invOpen = false; menuOpen = false; invEl.classList.remove('open'); cancelAnimationFrame(invRaf); Snd.tone(600, 300, 0.15, 0.025, 'triangle'); if (!matchMedia('(pointer:coarse)').matches) lockMouse(); }
invEl.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { invMode = b.dataset.tab; buildInv(); if (invMode === 'char') showChar(CHI); else showInv(EQUIP.X || 'purple', 'X'); });
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !(menuOpen && !invOpen)) { e.preventDefault(); if (invOpen) closeInv(); else { const z = zoneAt(); if (z) openInv(z); } } else if (e.code === 'Escape' && invOpen) { e.stopImmediatePropagation(); closeInv(); } }, true);
document.getElementById('invClose').onclick = closeInv;
invEl.addEventListener('pointerdown', e => { if (e.target === invEl) closeInv(); });

/* ---------------- menú (Esc) ---------------- */
const menuEl = document.getElementById('menu');
let menuOpen = false, skipMenu = false;
const adminEl = document.getElementById('admin'), musicEl = document.getElementById('musicp');
let panelEl = null;
function openPanel(el) { if (menuOpen) { if (panelEl === el) closeMenu(true); return; } menuOpen = true; panelEl = el; keys.clear(); jumpHeld = false; ATK.lDown = ATK.rDown = false;
  skipMenu = true; if (document.pointerLockElement) document.exitPointerLock(); else skipMenu = false; el.classList.add('open'); refreshMenu(); }
const openMenu = () => openPanel(menuEl);
function closeMenu(lock) { if (!panelEl) return; menuOpen = false; panelEl.classList.remove('open'); panelEl = null; if (lock && !matchMedia('(pointer:coarse)').matches && !MAP.on) lockMouse(); }
document.addEventListener('pointerlockchange', () => { skipMenu = false; });
addEventListener('keydown', e => {
  if (invOpen) return;
  if (e.code === 'Escape' && panelEl) { e.preventDefault(); closeMenu(false); return; }
  if ((e.code === 'KeyO' || e.code === 'KeyP' || e.code === 'KeyM') && !e.repeat) { const el = e.code === 'KeyO' ? menuEl : e.code === 'KeyP' ? adminEl : musicEl; if (panelEl === el) closeMenu(true); else if (!menuOpen) openPanel(el); }
}, true);
document.getElementById('mResume').onclick = () => closeMenu(true);
document.getElementById('aClose').onclick = () => closeMenu(true);
document.getElementById('mMenu').onclick = () => openMenu();
[menuEl, adminEl, musicEl].forEach(el => el.addEventListener('pointerdown', e => { if (e.target === el) closeMenu(true); }));
const volM = document.getElementById('vMaster'), volMu = document.getElementById('vMusic'), dayIn = document.getElementById('vDay');
volM.value = SND.master * 100; volMu.value = SND.music * 100;
const saveSnd = () => { SND.master = volM.value / 100; SND.music = volMu.value / 100; try { localStorage.setItem('isla-snd', JSON.stringify(SND)); } catch (e) { } Snd.setVolumes(); };
volM.oninput = volMu.oninput = () => { saveSnd(); refreshMenu(); };
dayIn.oninput = () => { WX.day = dayIn.value / 1000; refreshMenu(); };
document.getElementById('vStopDay').onclick = () => { WX.stopDay = !WX.stopDay; refreshMenu(); };
adminEl.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const w = b.dataset.w; if (w === 'auto') { WX.lock = false; WX.next = 1; } else { const q = WEATHERS.find(x => x[0] === w); WX.lock = true; WX.state = q[0]; WX.tgt = { rain: q[1], fog: q[2], wind: q[3] }; } refreshMenu(); });
const TPS = { inicio: [SPAWN[0], GY, SPAWN[1]], teseracto: [TESS_O[0] - 1.6, GY, TESS_O[2] + 1.4], capilla: [C[0], GY, C[2] + 1.6], ...Object.fromEntries(ISLETS.map(([x, z, r, y, th]) => [ISLE_NAME[th], [x, y, z]])) };
{ const TPD = { inicio: 'donde empieza todo', teseracto: 'el dado del tercer acto · grimorio', capilla: 'vidriera y altar · personajes' }; for (const [x, z, r, y, th] of ISLETS) TPD[ISLE_NAME[th]] = ISLE_DESC[th];
  document.getElementById('tpRow').innerHTML = Object.keys(TPS).map(k => `<button data-tp="${k}">${k[0].toUpperCase() + k.slice(1)}<small>${TPD[k] || ''}</small></button>`).join(''); }
adminEl.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { const [x, y, z] = TPS[b.dataset.tp]; Object.assign(hero, { x: x + 0.3, y: y + 0.4, z: z + 0.3, vx: 0, vy: 0, vz: 0, ground: false }); cam.tx = hero.x; cam.tz = hero.z; closeMenu(true); });
document.getElementById('mFull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { }); };
document.getElementById('mStam').onclick = () => { ST.inf = !ST.inf; refreshMenu(); };
document.getElementById('aFly').onclick = () => { ADM.fly = !ADM.fly; refreshMenu(); };
document.getElementById('aFast').onclick = () => { ADM.fast = !ADM.fast; refreshMenu(); };
document.getElementById('aSpawn').onclick = () => { respawn(); closeMenu(true); };
document.getElementById('aInv').onclick = () => { Object.assign(EQUIP, { Q: 'meteor', E: 'geyser', LMB: 'arcane', RMB: 'dragon', Shift: 'ascend', X: 'purple' }); saveInv(); toast('Grimorio reiniciado'); };
// música: elegir canción, rotación automática y siguiente
const saveMus = () => { try { localStorage.setItem('isla-mus', JSON.stringify({ idx: MUS.idx, auto: MUS.auto })); } catch (e) { } };
adminEl.querySelectorAll('[data-song]').forEach(b => b.onclick = () => { MUS.pending = +b.dataset.song; MUS.idx = +b.dataset.song; saveMus(); refreshMenu(); });
document.getElementById('aMusAuto').onclick = () => { MUS.auto = !MUS.auto; saveMus(); refreshMenu(); };
document.getElementById('aMusNext').onclick = () => { MUS.pending = (MUS.idx + 1) % SONGS.length; MUS.idx = MUS.pending; saveMus(); refreshMenu(); };
// menú de música (M)
document.getElementById('mpSongs').innerHTML = SONGS.map((g, i) => `<button data-song="${i}">${g.name}<small>${g.bpm} ppm · ${g.drums ? 'con percusión' : 'tranquila'}</small></button>`).join('');
musicEl.querySelectorAll('[data-song]').forEach(b => b.onclick = () => { MUS.pending = +b.dataset.song; MUS.idx = +b.dataset.song; saveMus(); refreshMenu(); });
document.getElementById('mpAuto').onclick = () => { MUS.auto = !MUS.auto; saveMus(); refreshMenu(); };
document.getElementById('mpNext').onclick = () => { MUS.pending = (MUS.idx + 1) % SONGS.length; MUS.idx = MUS.pending; saveMus(); refreshMenu(); };
document.getElementById('mpMute').onclick = () => { Snd.toggle(); refreshMenu(); };
document.getElementById('mpClose').onclick = () => closeMenu(true);
const mpVol = document.getElementById('mpVol'); mpVol.oninput = () => { volMu.value = mpVol.value; saveSnd(); };
const toastEl = document.getElementById('toast'); let toastT = 0;
MUS.onChange = name => { toastEl.textContent = '♪ ' + name; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 3200); if (panelEl === adminEl || panelEl === musicEl) refreshMenu(); };
adminEl.querySelectorAll('[data-hr]').forEach(b => b.onclick = () => { WX.day = +b.dataset.hr; refreshMenu(); });
adminEl.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { ADM.ts = +b.dataset.ts; WX.len = DAY_LEN / ADM.ts; refreshMenu(); });
document.getElementById('aProf').onclick = () => { GFX.prof = !GFX.prof; refreshMenu(); };
// pestañas de los paneles
document.querySelectorAll('.mtabs').forEach(nav => { const box = nav.closest('.mbox'), show = id => { nav.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === id)); box.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === id)); };
  nav.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab)); show(nav.querySelector('[data-tab]').dataset.tab); });
const toMusic = () => { closeMenu(false); setTimeout(() => { openPanel(musicEl); refreshMenu(); }, 0); };
document.getElementById('mMusOpen').onclick = toMusic; document.getElementById('aMusOpen').onclick = toMusic;
addEventListener('fullscreenchange', () => menuOpen && refreshMenu());
function refreshMenu() { dayIn.value = WX.day * 1000; musicEl.querySelectorAll('[data-song]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.song === MUS.idx)); document.getElementById('mpAuto').setAttribute('aria-pressed', MUS.auto); document.getElementById('mpMute').setAttribute('aria-pressed', !!(Snd.ctx && !Snd.on)); document.getElementById('mpNow').textContent = '♪ sonando: ' + SONGS[MUS.idx].name; document.getElementById('mpVol').value = SND.music * 100; adminEl.querySelectorAll('[data-song]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.song === MUS.idx)); document.getElementById('aMusAuto').setAttribute('aria-pressed', MUS.auto); document.getElementById('aMusNow').textContent = '♪ ' + SONGS[MUS.idx].name; adminEl.querySelectorAll('[data-hr]').forEach(b => b.removeAttribute('aria-pressed')); adminEl.querySelectorAll('[data-ts]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ts === ADM.ts)); for (const [id, v] of [['aFly', ADM.fly], ['aFast', ADM.fast]]) document.getElementById(id).setAttribute('aria-pressed', v); adminEl.querySelectorAll('[data-a=prof]').forEach(b => b.setAttribute('aria-pressed', String(GFX.prof) === b.dataset.v)); adminEl.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === (WX.lock ? WX.state : 'auto'))); document.getElementById('mStam').setAttribute('aria-pressed', !!ST.inf); gfxUI && gfxUI();
  document.getElementById('vStopDay').setAttribute('aria-pressed', !!WX.stopDay); document.getElementById('aProf').setAttribute('aria-pressed', !!GFX.prof); document.getElementById('mFull').setAttribute('aria-pressed', !!document.fullscreenElement);
  { const hr = ((WX.day - 0.3) * 24 + 12 + 48) % 24, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60); document.getElementById('aTime').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${PHASE(WX.day)}`; }
  document.getElementById('vMasterL').textContent = Math.round(volM.value) + '%'; document.getElementById('vMusicL').textContent = Math.round(volMu.value) + '%'; }
/* ---------------- panel de gráficos ---------------- */
const gfxEl = document.getElementById('gfx');
var gfxUI = function () {
  gfxEl.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k, v = el.dataset.v;
    const val = typeof GFX[k] === 'boolean' ? String(GFX[k]) : String(GFX[k]);
    el.setAttribute('aria-pressed', val === v);
  });
  gfxEl.querySelectorAll('[data-tog]').forEach(el => el.setAttribute('aria-pressed', !!GFX[el.dataset.tog]));
}
gfxEl.querySelectorAll('[data-k]').forEach(el => el.onclick = () => {
  const k = el.dataset.k, v = el.dataset.v; GFX[k] = v === 'true' ? true : v === 'false' ? false : +v;
  try { localStorage.setItem('isla-gfx4', JSON.stringify(GFX)); } catch (e) { }
  if (k === 'res') size(); gfxUI();
});
gfxUI();
// interruptores de efectos y restablecer
gfxEl.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const k = b.dataset.tog; GFX[k] = !GFX[k]; try { localStorage.setItem('isla-gfx4', JSON.stringify(GFX)); } catch (e) { } gfxUI(); });
document.getElementById('mReset').onclick = () => { Object.assign(GFX, { res: 350, radius: 14, rain: true, wind: true, clouds: true, lights: true, sort: 3 }); try { localStorage.setItem('isla-gfx4', JSON.stringify(GFX)); } catch (e) { } size(); gfxUI(); document.getElementById('vRad').oninput && (document.getElementById('vRad').value = 14, document.getElementById('vRad').oninput()); };
{ const vr = document.getElementById('vRad'), vl = document.getElementById('vRadL'), show = () => { vr.value = GFX.radius; vl.textContent = (+GFX.radius).toFixed(2).replace(/\.?0+$/, '') + ' u'; };
  vr.oninput = () => { GFX.radius = +vr.value; show(); try { localStorage.setItem('isla-gfx4', JSON.stringify(GFX)); } catch (e) { } }; show(); }
/* ---------------- bucle ---------------- */
let AW = 384, AH = 240;
function size() { const a = innerWidth / innerHeight, r = GFX.res; if (a >= 1) { AH = r; AW = Math.round(r * a); } else { AW = r; AH = Math.round(r / a); } }
addEventListener('resize', size); size();
const tagEl = document.getElementById('ptag'), stamEl = document.getElementById('stamv');
function project(p) {
  const c = RC, cp = Math.cos(c.pitch), eye = [c.tx + Math.sin(c.yaw) * cp * c.dist, c.ty + Math.sin(c.pitch) * c.dist, c.tz + Math.cos(c.yaw) * cp * c.dist];
  const f = norm([c.tx - eye[0], c.ty - eye[1], c.tz - eye[2]]), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  const k = 1 / Math.tan(0.31); return [0.5 + (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / z * k * 0.5 * (AH / AW), 0.5 - (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z * k * 0.5, z > 0.2];
}
const statsEl = document.getElementById('stats'), speedEl = document.getElementById('speed'), mapEl = document.getElementById('maplbl'), blurCv = document.getElementById('blurv'), heroCv = document.getElementById('herov'), hctx = heroCv.getContext('2d'), maskCv = document.createElement('canvas'), mctx = maskCv.getContext('2d');
let last = performance.now(), t0 = last, fc = 0, fts = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  cam.yawT += rotHeld * 1.8 * dt;
  G.now = t;
  const p0 = performance.now();
  const sp = stepHero(dt, t);
  const look = 0.35;
  cam.tx = lerp(cam.tx, hero.x + hero.vx * look, 1 - Math.exp(-4 * dt)); cam.tz = lerp(cam.tz, hero.z + hero.vz * look, 1 - Math.exp(-4 * dt)); cam.ty = lerp(cam.ty, hero.y + 0.35, 1 - Math.exp(-4 * dt));
  cam.yaw = lerp(cam.yaw, cam.yawT, 1 - Math.exp(-6 * dt)); cam.pitch = lerp(cam.pitch, hero.y < GY - 0.6 ? Math.min(cam.pitchT, 0.42) : cam.pitchT, 1 - Math.exp(-3 * dt)); cam.dist = lerp(cam.dist, cam.distT * cam.zoom, 1 - Math.exp(-4 * dt));
  MAP.k = clamp(MAP.k + (MAP.on ? dt : -dt) / 0.9, 0, 1); MAP.e = smooth01(MAP.k);
  // primer plano: al acercar del todo la cámara baja, se centra en el personaje (sin adelantarse) y se acerca más
  { const e = MAP.e, ck = smooth01((0.62 - cam.dist / cam.distT) / 0.3) * (1 - e), cp = lerp(cam.pitch, 0.3, ck), ctx = lerp(cam.tx, hero.x, ck), cty = lerp(cam.ty, hero.y + 0.34, ck), ctz = lerp(cam.tz, hero.z, ck);
    RC = { yaw: cam.yaw, pitch: lerp(cp, 1.22, e), dist: lerp(cam.dist, 40, e), tx: lerp(ctx, hero.x, e), ty: lerp(cty, hero.y - 1.0, e), tz: lerp(ctz, hero.z, e) }; }
  if (HOL.shake > 0.01) { const a = HOL.shake * HOL.shake * 0.12; RC.tx += (Math.random() - 0.5) * a; RC.ty += (Math.random() - 0.5) * a; RC.tz += (Math.random() - 0.5) * a; }
  mapEl.style.opacity = MAP.e > 0.6 ? 1 : 0; mapHover();
  { const show = started && !menuOpen && !MAP.on && !document.pointerLockElement && !matchMedia('(pointer:coarse)').matches; if (show !== G.phint) { G.phint = show; phintEl.style.display = show ? 'block' : 'none'; } }
  const p1 = performance.now();
  stepWeather(dt);
  updateWorld(t, dt, sp);
  applySky(t);
  const p2 = performance.now();
  G.stage.update(dt, t);
  const p3 = performance.now();
  { const R = GFX.radius >= 99 || MAP.e > 0.02 ? 0 : GFX.radius + 0.4, ty = 0.37; G.world.cull = { tx: ty * AW / AH, ty, mg: 0.9, hx: hero.x, hz: hero.z, r2: R * R, ranges: [[0, G.staticEnd], [G.die0, G.moon0], [G.dyn0, G.star0]] }; }
  const rows = G.stage.rows, changed = [];
  for (let r = 0; r < rows.length; r++) if (rows[r]) { changed.push(r); rows[r] = 0; }
  // enfoque según el zoom: cerca → solo el mago nítido; muy lejos → la isla se desenfoca y lo lejano queda nítido
  G.dof = [0, 0, 0, 0];
  // mapa: luna y estrellas fuera, marcador sobre el mago
  if (Math.abs(MAP.e - MAP.lastE) > 0.02 || (MAP.e === 0) !== (MAP.lastE === 0)) { MAP.lastE = MAP.e; const D = G.D;
    for (let i = G.moon0; i < G.dyn0; i++) D[i * 16 + 3] = G.moonD[i - G.moon0] * (1 - MAP.e); for (let r = G.moon0 >> 9; r <= (G.dyn0 - 1) >> 9; r++) G.stage.rows[r] = 1; G.starForce = 1; }
  { const D = G.D, e = MAP.e; for (let n = 0; n < 48; n++) { const o = (G.mark0 + n) * 16;
      if (e < 0.05) { D[o + 3] = 0; continue; }
      if (n < 32) { const a = n / 32 * TAU + t * 1.5, r = 0.55 + 0.12 * Math.sin(t * 4); D[o] = hero.x + Math.cos(a) * r; D[o + 1] = hero.y + 0.1; D[o + 2] = hero.z + Math.sin(a) * r; D[o + 3] = 2.6 * e; }
      else D[o + 3] = 0; }
    for (let r = G.mark0 >> 9; r <= (G.mark0 + 47) >> 9; r++) G.stage.rows[r] = 1; }
  renderer.render(G.world, { width: AW, height: AH, time: t, yaw: RC.yaw, pitch: RC.pitch, dist: RC.dist, target: [RC.tx, RC.ty, RC.tz], changedRows: changed, sky: G.sky, dof: G.dof, sortHold: GFX.sort, isle: [hero.x, hero.z, GFX.radius >= 99 ? 999 : lerp(GFX.radius, 40, MAP.e), G.staticEnd], f1: ATK.f1, f1d: ATK.f1d, f2: ATK.f2, f2d: ATK.f2d, f3: HOL.f3, f3d: HOL.f3d, f4: ABX.f4, f4d: ABX.f4d, f5: ABX.f5, f5d: ABX.f5d, base: [G.base0, G.base1, 0, 0], isle2: [G.die0, G.moon0, G.dyn0, G.star0], actor: [hero.x, hero.z, GFX.wind ? 0.45 : 0, hero.y] });
  const p4 = performance.now();
  // fotograma de impacto del púrpura: blanco, blanco y negro, negativo y vuelta al color
  { const ft = (now - HOL.flashT) / 1000, fl = document.getElementById('flash');
    if (ft >= 0 && ft < 0.62) { let fx = '';
      if (ft < 0.06) { fl.style.opacity = 1; } else { fl.style.opacity = 0;
        fx = ft < 0.2 ? 'grayscale(1) contrast(3.2) brightness(1.15)' : ft < 0.34 ? 'grayscale(1) invert(1) contrast(3.5)' : ft < 0.42 ? 'grayscale(1) contrast(2.4)' : `grayscale(${(1 - (ft - 0.42) / 0.2).toFixed(2)})`; }
      document.body.style.filter = fx; HOL.fxOn = true; }
    else if (HOL.fxOn) { HOL.fxOn = false; fl.style.opacity = 0; document.body.style.filter = ''; } }
  // zoom muy cerca: desenfoque gaussiano de todo menos el mago (capa borrosa con un hueco en él)
  { const z = cam.dist / cam.distT, bk = GFX.dof ? smooth01((0.72 - z) / 0.22) * (1 - MAP.e) : 0;
    if (bk > 0.02) {
      // capa borrosa encima de todo y, por encima, el mago nítido recortado por su propia silueta (sus splats proyectados)
      blurCv.style.display = 'block'; const f = `blur(${(1.5 + 9 * bk).toFixed(1)}px)`; blurCv.style.backdropFilter = f; blurCv.style.webkitBackdropFilter = f; blurCv.style.opacity = Math.min(1, bk * 1.6).toFixed(2);
      if (!G.heroIdx) G.heroIdx = heroIndices();
      if (heroCv.width !== AW || heroCv.height !== AH) { heroCv.width = AW; heroCv.height = AH; }
      const a = project([hero.x, hero.y, hero.z]), b2 = project([hero.x, hero.y + 0.75, hero.z]), ppu = Math.abs(a[1] - b2[1]) * AH / 0.75, rad = Math.max(0.8, 0.03 * ppu);
      const c = RC, cp = Math.cos(c.pitch), eye = [c.tx + Math.sin(c.yaw) * cp * c.dist, c.ty + Math.sin(c.pitch) * c.dist, c.tz + Math.cos(c.yaw) * cp * c.dist];
      const fw = norm([c.tx - eye[0], c.ty - eye[1], c.tz - eye[2]]), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), k = 1 / Math.tan(0.31), D = G.D, HI = G.heroIdx;
      if (maskCv.width !== AW || maskCv.height !== AH) { maskCv.width = AW; maskCv.height = AH; }
      mctx.clearRect(0, 0, AW, AH); mctx.fillStyle = '#fff'; mctx.beginPath();
      for (let n = 0; n < HI.length; n++) { const o = HI[n] * 16; if (D[o + 1] < -50 || D[o + 3] <= 0) continue; const vx = D[o] - eye[0], vy = D[o + 1] - eye[1], vz = D[o + 2] - eye[2], zz = vx * fw[0] + vy * fw[1] + vz * fw[2]; if (zz < 0.2) continue;
        const sx = (0.5 + (vx * rt[0] + vy * rt[1] + vz * rt[2]) / zz * k * 0.5 * (AH / AW)) * AW, sy = (0.5 - (vx * up[0] + vy * up[1] + vz * up[2]) / zz * k * 0.5) * AH;
        mctx.moveTo(sx + rad * 1.25, sy); mctx.arc(sx, sy, rad * 1.25, 0, TAU); }
      mctx.fill();
      // el mago nítido con el borde suavizado (máscara de su silueta, difuminada)
      hctx.clearRect(0, 0, AW, AH); hctx.globalCompositeOperation = 'source-over'; hctx.filter = 'none'; hctx.drawImage(canvas, 0, 0);
      hctx.globalCompositeOperation = 'destination-in'; hctx.filter = `blur(${Math.max(0.6, rad * 0.9).toFixed(2)}px)`; hctx.drawImage(maskCv, 0, 0); hctx.filter = 'none'; hctx.globalCompositeOperation = 'source-over';
      // el desenfoque va creciendo desde el mago hacia fuera
      { const hx = (a[0] + b2[0]) * 0.5 * innerWidth, hy = (a[1] + b2[1]) * 0.5 * innerHeight, Hs = Math.abs(a[1] - b2[1]) * innerHeight;
        const m = `radial-gradient(ellipse ${(Hs * 1.5).toFixed(0)}px ${(Hs * 1.7).toFixed(0)}px at ${hx.toFixed(0)}px ${hy.toFixed(0)}px, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.55) 30%, black 100%)`; blurCv.style.maskImage = m; blurCv.style.webkitMaskImage = m; }
      heroCv.style.display = 'block'; heroCv.style.filter = canvas.style.filter || ''; heroCv.style.opacity = blurCv.style.opacity; }
    else if (blurCv.style.display !== 'none') { blurCv.style.display = 'none'; heroCv.style.display = 'none'; } }
  const PF = G.pf || (G.pf = { a: 0, b: 0, c: 0, d: 0, r: 0, n: 0 }); PF.a += p1 - p0; PF.b += p2 - p1; PF.c += p3 - p2; PF.d += p4 - p3; PF.r += changed.length; PF.n++;
  Snd.update(t, hero, sp);
  { const p = project([hero.x, hero.y + 0.85, hero.z]); tagEl.style.left = (p[0] * 100) + '%'; tagEl.style.top = (p[1] * 100) + '%'; tagEl.style.display = p[2] && keys.has('Tab') ? 'block' : 'none';
    stamEl.style.width = (ST.v / ST.max * 100).toFixed(1) + '%'; stamEl.style.background = ST.v < ST.wall ? '#e05a5a' : '#ffd166'; }
  speedEl.style.display = GFX.prof ? 'block' : 'none';
  speedEl.textContent = (sp * 50).toFixed(0) + ' u/s'; speedEl.style.color = sp > MV.max * 1.15 ? '#ffd166' : '#e8e2ff';
  fc++; fts += Math.min(1, (now - (G.lastNow ?? now)) / 1000); G.lastNow = now; if (fts > 0.5) { const n = PF.n || 1, ms = v => (v / n).toFixed(1); statsEl.textContent = `${Math.round(fc / fts)} fps · ${(G.world.drawn ?? G.world.count).toLocaleString('es-ES')} splats en pantalla` + (GFX.prof ? ` · ${AW}×${AH} · ${G.world.count.toLocaleString('es-ES')} splats` : '') + (GFX.prof ? `\nCPU ms/fotograma → lógica ${ms(PF.a)} · mundo ${ms(PF.b)} · luces ${ms(PF.c)} · render ${ms(PF.d)} · filas ${Math.round(PF.r / n)}×512` : ''); G.pf = null; fc = 0; fts = 0; }
  requestAnimationFrame(frame);
}
try {
  setup();
  document.getElementById('load').remove();
  started = true;
  requestAnimationFrame(frame);
  globalThis.__ok = 'ok';
} catch (e) { document.getElementById('load').textContent = 'Error: ' + e.message; globalThis.__ok = 'ERR ' + e.stack; console.error(e); }
globalThis.__game = { hero, cam, keys, G: () => G, WX, HOL, techKey, ABX, EQUIP, castDash, castDodge, castBasic, castMagic, castUlt, holdStart, holdEnd, MUS, setChar };
globalThis.__setDay = d => { WX.day = d; };
