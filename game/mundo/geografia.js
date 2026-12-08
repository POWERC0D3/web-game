/* ---------------- forma de la isla ---------------- */
const LOBES = [
  [0, 0, 7.1, 5.6],
  [-4.0, -3.6, 4.1, 3.45],
  [4.5, -3.1, 3.9, 3.45],
  [3.6, 4.3, 3.9, 3.2],
  [-4.25, 3.6, 3.45, 3.2],
  [-7.4, 0.0, 2.75, 3.0],
  [7.6, 1.1, 2.55, 2.55],
  [-0.9, -7.2, 3.0, 2.1]
];
const inIsland = (x, z, s = 1) =>
  LOBES.some(([cx, cz, rx, rz]) => ((x - cx) / (rx * s)) ** 2 + ((z - cz) / (rz * s)) ** 2 < 1);
const GY = 0.15;
const C = [-3.3, GY, -2.6]; // capilla en ruinas
const T = [3.6, GY, -2.3]; // santuario del teseracto
const H = [4.8, 0.9, -10.4]; // agujero negro
const DC = [T[0], 1.6, T[2]]; // d20 flotante
const WIN = [C[0], 1.55, C[2] - 1.2],
  WR = 0.55;
const FLOOR = [C[0] + 0.1, GY + 0.035, C[2] + 0.35];
const TREES = [
  [-1.6, 2.2, 1.0],
  [4.9, 2.4, 1.15],
  [-5.2, 3.6, 1.2],
  [0.9, -4.3, 0.9],
  [-6.0, -1.6, 1.1],
  [6.1, -1.4, 1.0],
  [2.6, 5.4, 0.85],
  [-2.0, -5.8, 1.05],
  [-7.4, 1.6, 0.9],
  [5.6, 4.6, 1.1],
  [1.8, -6.6, 0.95],
  [-6.4, -3.6, 1.0]
];
const BARE = [
  [1.8, -1.6, 1.15],
  [-5.6, -1.4, 0.9],
  [6.1, 0.0, 1.05],
  [2.3, 3.0, 0.85],
  [-8.2, 2.8, 0.95],
  [6.6, -5.2, 1.0],
  [-3.2, -7.6, 0.9],
  [-0.6, -3.6, 0.7]
]; // calvas sin hierba
const bareAt = (x, z) =>
  BARE.some(([bx, bz, r]) => {
    const a = Math.atan2(z - bz, x - bx);
    return Math.hypot(x - bx, z - bz) < r * (0.82 + 0.18 * Math.sin(a * 3 + bx) * Math.cos(a * 2 + bz));
  });
const DEAD = [
  [2.0, 2.2],
  [-5.6, -4.4],
  [6.6, 3.2]
];
/* río: polilínea, estanque al inicio y cascada al final (sale por el borde sur) */
const RIV = [
  [-7.0, -0.6],
  [-5.8, 0.9],
  [-4.4, 2.4],
  [-2.8, 3.5],
  [-1.3, 4.25],
  [-0.6, 4.85],
  [-0.45, 5.5],
  [-0.45, 6.3]
];
// borde de la cascada: el río cae recto hacia +z en un tramo donde el canto de la isla es plano
const LIP = [-0.45, 5.47],
  LIP_HW = 0.46;
const POND = [-7.0, -0.6, 1.45];
const RIVL = [];
{
  let a = 0;
  for (let k = 0; k < RIV.length - 1; k++) {
    RIVL.push(a);
    a += Math.hypot(RIV[k + 1][0] - RIV[k][0], RIV[k + 1][1] - RIV[k][1]);
  }
  RIVL.push(a);
}
function river(x, z) {
  let best = 1e9,
    bs = 0;
  for (let k = 0; k < RIV.length - 1; k++) {
    const [ax, az] = RIV[k],
      [bx, bz] = RIV[k + 1],
      ex = bx - ax,
      ez = bz - az,
      L2 = ex * ex + ez * ez,
      u = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1),
      dx = x - ax - ex * u,
      dz = z - az - ez * u,
      d = Math.hypot(dx, dz);
    if (d < best) {
      best = d;
      bs = RIVL[k] + u * Math.sqrt(L2);
    }
  }
  const hw = lerp(
      0.42 + 0.1 * Math.sin(bs * 1.3),
      LIP_HW,
      smooth(RIVL[RIVL.length - 1] - 2.4, RIVL[RIVL.length - 1] - 1.2, bs)
    ),
    dp = Math.hypot(x - POND[0], z - POND[1]);
  if (dp < POND[2] && dp / POND[2] < best / hw) return { d: dp, s: 0, hw: POND[2], e: dp / POND[2] };
  return { d: best, s: bs, hw, e: best / hw };
}
const inWater = (x, z) => river(x, z).e < 0.92 && inIsland(x, z, 0.995);
const PUDDLES = [
  [1.5, 1.1, 0.26],
  [-1.8, 0.6, 0.2],
  [2.4, -0.5, 0.24],
  [-2.2, -0.5, 0.18],
  [0.9, -2.4, 0.28],
  [-5.0, -2.2, 0.22],
  [3.6, 2.0, 0.2]
];
const ISLETS = [
  [-17.0, 4.5, 3.8, GY - 1.6, 'molino'],
  [16.1, -6.9, 3.7, GY - 2.4, 'hueso'],
  [4.5, 17.2, 3.9, GY - 3.0, 'pantano'],
  [14.1, 11.9, 3.6, GY - 1.2, 'circulo'],
  [-12.1, -13.0, 3.8, GY - 2.0, 'mano'],
  [-10.8, 16.4, 3.7, GY - 2.2, 'barro'],
  [2.6, -17.6, 3.9, GY - 1.4, 'agua']
];
/* splats que nunca se ven: la panza de la bola de césped (metida dentro de la losa de tierra) y la tapa de la losa (tapada por
   el césped), de 0,4 a 0,75 por debajo del suelo de cada isla y lejos del canto. Desde arriba los tapa el césped, de lado el
   canto y desde abajo el fondo de la losa; cerca del canto se dejan, que de lado sí se asoman. Unos 72.000 splats */
const MARGEN_OCULTO = 0.45;
function splatOculto(x, y, z) {
  const d = y - GY;
  if (d <= -0.4 && d >= -0.75) {
    // lejos del canto de la principal: basta con estar hondo dentro de un lóbulo (el canto de la unión está más lejos aún)
    for (const [cx, cz, rx, rz] of LOBES) {
      const q = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if ((1 - q) * Math.min(rx, rz) > MARGEN_OCULTO) return true;
    }
  }
  for (const [ix, iz, r, iy] of ISLETS) {
    const e = y - iy;
    if (e > -0.4 || e < -0.75) continue;
    const q = Math.hypot((x - ix) / r, (z - iz) / (r * 0.9));
    if ((1 - q) * r * 0.9 > MARGEN_OCULTO) return true;
  }
  return false;
}
const ISLE_NAME = {
  molino: 'Isla del molino',
  hueso: 'Isla del hueso',
  pantano: 'Isla del pantano',
  circulo: 'Isla del círculo',
  mano: 'Isla de la mano',
  barro: 'Isla del barro',
  agua: 'Isla del agua'
};
const ISLE_DESC = {
  molino: 'trigo, pacas y un molino azul',
  hueso: 'costillas de una bestia antigua',
  pantano: 'cabaña sobre pilotes y charcas',
  circulo: 'menhires alrededor de un cristal',
  mano: 'una mano de piedra que sale del suelo',
  barro: 'charcas de barro y una piara de cerditos',
  agua: 'una laguna con peces, patos y palmeras'
};
const LAGOON = (() => {
  const [x, z, r, y] = ISLETS.find(i => i[4] === 'agua');
  return { x: x + r * 0.18, z: z - r * 0.12, r: r * 0.46, y };
})();
const MUD = (() => {
  const [x, z, r, y] = ISLETS.find(i => i[4] === 'barro');
  return {
    y,
    pools: [
      [x + 0.9, z - 0.7, 0.75],
      [x - 0.5, z - 1.5, 0.5],
      [x + 1.5, z + 0.9, 0.45],
      [x - 0.1, z + 0.7, 0.38]
    ],
    pen: [x + 0.4, z - 0.4, r * 0.55]
  };
})();
const inLagoon = (x, z) => Math.hypot((x - LAGOON.x) / LAGOON.r, (z - LAGOON.z) / (LAGOON.r * 0.85)) < 0.9;
const inMud = (x, z) => MUD.pools.some(([px, pz, pr]) => Math.hypot(x - px, (z - pz) * 1.2) < pr * 0.9);
const CRE = [];
const ISLET_COLL = [];
// cortinas de cascada (se animan cambiando el color): la de la islita agua y la de la isla principal
const G_CASC = { i0: 0, i1: 0 },
  G_CASC2 = { i0: 0, i1: 0 };
const SPAWN = [0.4, 2.2];
// rincón del descanso (abajo a la derecha): la cama con dosel (cabecero hacia +x) y la cajita de música sobre un tocón
const CAMA = [4.15, 4.1],
  CAJA = [3.3, 5.0],
  CAMA_ALFOMBRA = 0.92;
const enDescanso = (x, z, m = 0) =>
  Math.hypot(x - CAMA[0] + 0.05, z - CAMA[1]) < CAMA_ALFOMBRA + m || Math.hypot(x - CAJA[0], z - CAJA[1]) < 0.26 + m;
const G_ROCKS = [];
const MISTS = [
  [0.6, 1.4, 1.5],
  [-6.4, 0.6, 1.4],
  [3.0, 4.6, 1.2]
];
const PATH = [];
{
  const a = [0.4, 2.6];
  for (const b of [
    [C[0] + 0.2, C[2] + 1.6],
    [T[0] - 0.5, T[2] + 1.4]
  ]) {
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      PATH.push([lerp(a[0], b[0], u) + Math.sin(u * 7 + b[0]) * 0.25, lerp(a[1], b[1], u) + Math.cos(u * 5) * 0.15]);
    }
  }
}
const nearPath = (x, z, r) => PATH.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r);
// alturas de los muros laterales en ruinas (lz = z relativa a la capilla); el izquierdo es alto atrás y baja hacia la entrada
const smooth01c = x => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const WALL_L = lz => 0.45 + 1.5 * smooth01c((1.0 - lz) / 2.0) + 0.1 * Math.sin(lz * 7.3),
  WALL_R = lz => (lz > -0.05 ? 0 : 0.28 + 0.85 * smooth01c((-0.1 - lz) / 1.1) + 0.08 * Math.sin(lz * 9.1));
const COLS = [
  [-0.85, -0.55, 1.75],
  [0.85, -0.55, 1.75],
  [-0.85, 0.6, 1.0],
  [0.85, 0.6, 1.75]
];
const DEAD_TIPS = [],
  SPAWN_POSTS = [];
const inChapel = (x, z, m = 0) =>
  x > C[0] - 1.65 - m && x < C[0] + 1.65 + m && z > C[2] - 1.45 - m && z < C[2] + 1.2 + m;
