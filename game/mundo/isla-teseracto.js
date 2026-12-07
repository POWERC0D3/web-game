/* la isla del teseracto (la escena que hicimos antes), flotando al este con su animación en bucle de 26 s */
const TESS_O = [3.6, -0.12, -2.3]; // el santuario de la isla principal
const TPAL = [
  0x000000, 0x07040f, 0x0e0a24, 0x17123a, 0x221a55, 0x2e2577, 0x3c339a, 0x4f47bd, 0x6a63d8, 0x8f8aec, 0xbcb8fa,
  0x1a0614, 0x34081f, 0x520c2c, 0x74123a, 0x9a1d45, 0xc22f42, 0xe04a2a, 0xf06a2a, 0xf88a34, 0xffaa48, 0xffc866,
  0xffe39a, 0xfff6d6, 0x3a0c2c, 0x5a1440, 0x7a1c56, 0xa02a6a, 0xffd040, 0xffb020, 0xc07018, 0xffffff, 0x2a1030,
  0x451640, 0x0c0820
];
let TMAP = null;
function tmapOf() {
  const ok = [...Array(64).keys()].filter(
    i => ![63, 8, 15, 42, 52, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].includes(i)
  );
  return TPAL.map(h => {
    const r = h >> 16,
      g = (h >> 8) & 255,
      b = h & 255;
    let best = 0,
      bd = 1e9;
    for (const i of ok) {
      const q = PAL[i],
        d = (r - (q >> 16)) ** 2 * 0.3 + (g - ((q >> 8) & 255)) ** 2 * 0.59 + (b - (q & 255)) ** 2 * 0.11;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  });
}
function buildTessIsle(B, S, rig, P0) {
  TMAP = TMAP || tmapOf();
  const P = i => P0(TMAP[i]);
  const saved = { amb: S.amb, sky: S.sky, sunK: S.sunK, sun: S.sun };
  Object.assign(S, { amb: 0.3, sky: 0.1, sunK: 1.0, sun: norm([0.15, 0.55, -0.82]) });
  const ta = B.count();
  const rockM = { r: [2, 3, 4, 5, 6, 7, 8] },
    topM = { r: [4, 5, 6, 7, 8, 9] },
    lava = { r: [16, 17, 18, 19, 20, 21], em: true },
    crys = { r: [3, 5, 6, 8, 9, 10] },
    pedM = { r: [5, 7, 8, 9, 10] };
  const chunks = [];
  const die0 = B.count();
  const t5 = (1 + Math.sqrt(5)) / 2;
  const IV0 = [
    [-1, t5, 0],
    [1, t5, 0],
    [-1, -t5, 0],
    [1, -t5, 0],
    [0, -1, t5],
    [0, 1, t5],
    [0, -1, -t5],
    [0, 1, -t5],
    [t5, 0, -1],
    [t5, 0, 1],
    [-t5, 0, -1],
    [-t5, 0, 1]
  ].map(v => norm(v).map(c => c * 0.72));
  const IV = IV0;
  const IF = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
  ];
  const DC = [0, 1.75, 0];
  const faceIds = [];
  const Lm = norm([0.2, 0.5, 0.85]);
  rig.own('Tdie', () => {
    IF.forEach((f, fi) => {
      const [a, b, c] = f.map(i => IV[i]),
        nrm = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
      const n2 = nrm[0] * (a[0] + b[0] + c[0]) < 0 && nrm[1] * (a[1] + b[1] + c[1]) < 0 ? nrm : nrm;
      const lit = clamp(0.5 + 0.5 * (n2[0] * Lm[0] + n2[1] * Lm[1] + n2[2] * Lm[2]), 0, 1),
        col = P([5, 6, 7, 8, 9][Math.round(lit * 4)]);
      for (let i = 0; i <= 14; i++)
        for (let j = 0; j <= 14 - i; j++) {
          const u = i / 14,
            v = j / 14,
            w = 1 - u - v;
          const p = [a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v];
          faceIds.push(B.count());
          B.disc(DC[0] + p[0], DC[1] + p[1], DC[2] + p[2], n2, 0.035, 0.012, col, 3, { em: true });
        }
      const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      const ux = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
        uy = cross(n2, ux);
      const num = String(fi + 1);
      [...num].forEach((ch, di) => {
        const g = FONT[ch];
        for (let q = 0; q < 15; q++)
          if (g[q] === '1') {
            const gx = (q % 3) + di * 4 - (num.length * 4 - 1) / 2,
              gy = 2 - Math.floor(q / 3);
            const p = [
              cen[0] + ux[0] * gx * 0.028 + uy[0] * gy * 0.028 + n2[0] * 0.012,
              cen[1] + ux[1] * gx * 0.028 + uy[1] * gy * 0.028 + n2[1] * 0.012,
              cen[2] + ux[2] * gx * 0.028 + uy[2] * gy * 0.028 + n2[2] * 0.012
            ];
            faceIds.push(B.count());
            B.disc(DC[0] + p[0], DC[1] + p[1], DC[2] + p[2], n2, 0.017, 0.006, P(28), 3, { em: true });
          }
      });
    });
    const done = new Set();
    for (const f of IF)
      for (let e = 0; e < 3; e++) {
        const a = f[e],
          b = f[(e + 1) % 3],
          key = Math.min(a, b) + ',' + Math.max(a, b);
        if (done.has(key)) continue;
        done.add(key);
        for (let s = 0; s <= 18; s++) {
          const u = s / 18,
            p = IV[a].map((v, k) => v + (IV[b][k] - v) * u);
          B.iso(DC[0] + p[0] * 1.01, DC[1] + p[1] * 1.01, DC[2] + p[2] * 1.01, 0.02, P(s % 6 === 0 ? 22 : 28), 3, {
            em: true,
            nd: true
          });
        }
      }
  });
  const tess0 = B.count(),
    TV = [],
    TE = [];
  for (let i = 0; i < 16; i++) TV.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  for (let i = 0; i < 16; i++)
    for (let b = 0; b < 4; b++) {
      const j = i ^ (1 << b);
      if (j > i) TE.push([i, j]);
    }
  const EPN = 22;
  for (const e of TE)
    for (let s = 0; s < EPN; s++) B.iso(0, -50, 0, 0.022, P(s % 7 === 0 ? 31 : 28), 3, { em: true, nd: true });
  const tessFace0 = B.count();
  const innerFaces = [];
  for (let ax = 0; ax < 3; ax++)
    for (const sgn of [-1, 1]) {
      const vs = [];
      for (let i = 0; i < 16; i++) if (TV[i][3] === -1 && TV[i][ax] === sgn) vs.push(i);
      const o = [0, 1, 2].filter(k => k !== ax);
      vs.sort((p, q) => (TV[p][o[0]] - TV[q][o[0]]) * 2 + (TV[p][o[1]] - TV[q][o[1]]));
      innerFaces.push(vs);
    }
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++) B.iso(0, -50, 0, 0.03, P((i + j) % 4 === 0 ? 20 : 18), 1.3, { em: true, nd: true });
  const tess1 = B.count();
  const ray0 = B.count(),
    rays = [];
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * TAU + rnd() * 0.1,
      el = (rnd() - 0.4) * 0.9;
    rays.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el), 0.6 + rnd() * 0.8]);
    for (let s = 0; s < 26; s++) B.iso(0, -50, 0, 0.03, P(s < 6 ? 31 : s < 14 ? 22 : 28), 3, { em: true, nd: true });
  }
  const dust0 = B.count(),
    dust = [];
  for (let n = 0; n < 900; n++) {
    dust.push([0.4 + Math.pow(rnd(), 0.7) * 2.6, rnd() * TAU, rnd() * 2.2 - 0.3, 0.3 + rnd() * 0.9, rnd()]);
    B.iso(0, -50, 0, 0.012, P(rnd() < 0.6 ? 28 : rnd() < 0.5 ? 22 : 19), 3, { em: true, nd: true });
  }
  const com0 = B.count(),
    comets = [];
  for (let c = 0; c < 12; c++) {
    comets.push([2.2 + rnd() * 2.2, rnd() * TAU, (rnd() - 0.5) * 1.1, 0.4 + rnd() * 0.5, rnd() < 0.5 ? 1 : -1]);
    for (let s = 0; s < 34; s++)
      B.iso(0, -50, 0, 0.02, P(s < 3 ? 22 : s < 10 ? 19 : s < 20 ? 16 : 14), 3, { em: true, nd: true });
  }
  Object.assign(S, saved);
  return {
    ta,
    tb: B.count(),
    chunks,
    faceIds,
    DC,
    tess0,
    tess1,
    TV,
    TE,
    EPN,
    innerFaces,
    ray0,
    rays,
    dust0,
    dust,
    com0,
    comets
  };
}
