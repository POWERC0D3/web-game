// parapente: forma (en el espacio del personaje) y paletas por personaje [cara A, cara B, costillas/sombra, ribete y suspentes, cintas]
const GLIDE_GEO = {
  N: 9,
  SEG: 3,
  SL: 0.085,
  hv: 0.62,
  arc: u => [Math.sin(u * 0.95) * 0.62, 0.62 + Math.cos(u * 0.95) * 0.26],
  ph: u => u * 0.95,
  z: v => 0.18 - v * 0.36,
  thick: v => Math.max(0, Math.sin(Math.min(1, v * 1.25) * Math.PI)) * 0.045 + 0.008
};
GLIDE_GEO.tail = sd => {
  const [ax, ay] = GLIDE_GEO.arc(sd);
  return [ax, ay - 0.04, GLIDE_GEO.z(1)];
};
const GLIDE_PAL = [
  [
    [22, 23, 24, 25],
    [26, 27, 28],
    [29, 1],
    [21, 59, 50, 48],
    [28, 27]
  ],
  [
    [55, 58, 38, 39],
    [45, 46, 47],
    [42, 8],
    [56, 57, 57, 39],
    [57, 34]
  ],
  [
    [4, 5, 6, 7],
    [26, 27, 28],
    [1, 2],
    [21, 59, 50, 48],
    [27, 28]
  ],
  [
    [26, 43, 44, 28],
    [59, 60, 38],
    [21, 20],
    [11, 12, 13, 33],
    [33, 57]
  ],
  [
    [1, 40, 61, 62],
    [53, 54, 55],
    [29, 1],
    [61, 36, 51, 62],
    [51, 36]
  ],
  [
    [47, 48, 49, 49],
    [12, 13, 14, 33],
    [20, 21],
    [21, 59, 46, 47],
    [33, 32]
  ],
  [
    [1, 2, 3, 4],
    [45, 46, 31],
    [29, 1],
    [46, 31, 32, 49],
    [31, 46]
  ],
  [
    [61, 62, 58, 39],
    [56, 57, 39],
    [5, 6],
    [48, 49, 38, 39],
    [58, 62]
  ]
];
function paintGlider() {
  const R = G.GLR;
  if (!R) return;
  const D = G.D,
    pal = GLIDE_PAL[CHI] || GLIDE_PAL[0];
  for (let n = 0; n < R.idx.length; n++) {
    const ramp = pal[R.role[n]];
    D[R.idx[n] * 16 + 7] = PACK[ramp[Math.min(ramp.length - 1, (R.lit[n] * ramp.length) | 0)]];
  }
  let a = 1e9,
    b = 0;
  for (const i of R.idx) {
    if (i < a) a = i;
    if (i > b) b = i;
  }
  for (let r = a >> 9; r <= b >> 9; r++) G.stage.rows[r] = 1;
}
const sfxOf = i => (i ? '@' + i : '');
