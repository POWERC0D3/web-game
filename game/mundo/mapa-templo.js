/* ---- mapa de arte «Templo colgante» (referencia: un templo rojo en lo alto de una columna de roca, escaleras de
   piedra con faroles, un torii, un estanque con nenúfares, pinos bonsái, cascadas, niebla y un abismo) ----
   Una isla flotante de musgo con una columna de roca de 17 m en medio. Una escalera de piedra tallada en la roca sube
   dándole la vuelta (casi una vuelta entera), con faroles; abajo la recibe un torii rojo. Arriba, una plaza de grava
   con el templo rojo de doble tejado de pizarra con las puntas levantadas, otro torii y pinos bonsái. Desde lo alto cae
   una cascada al estanque de los nenúfares; de él sale un arroyo (con su puente rojo) que se despeña por el borde de la
   isla al abismo. Alrededor, columnas de roca flotantes con sus pinos, jirones de niebla y pájaros blancos. De noche
   se encienden los faroles. Su paleta: roca parda, musgo vivo, laca roja, pizarra, piedra gris, agua y niebla. */
const TEM = {
  x: -2000,
  z: -3200,
  y: 8,
  lado: 64,
  R0: 26,
  // la columna: radio de la plaza de arriba, ancho de la escalera, alto, ángulo donde empieza la escalera y cuánto gira
  col: { x: -3, z: -5, rTop: 7.2, banda: 2.6, alto: 17, th0: 2.1, giro: 5.24 },
  agua: 0.5, // el nivel del estanque (sobre y)
  estanque: { x: 1.4, z: 9.2, r: 4.2 },
  rio: [
    [1.4, 9.2],
    [6, 10.5],
    [13, 12.5],
    [20, 15],
    [28, 18]
  ],
  camino: [
    [-1, 23],
    [-4, 17],
    [-7.6, 10],
    [-9.4, 6],
    [-7.8, 2.9]
  ],
  camino2: [
    [-4, 17],
    [3, 15.8],
    [9.4, 11.6],
    [13, 5.5],
    [17, 3.5]
  ],
  templo: { x: -3, z: -6.8 }
};
const TEM_SEMILLA = 7,
  TEM_M = { semilla: TEM_SEMILLA };
const TEM_R = arteContorno(TEM_M, TEM.R0, 0.14, 4);
// distancia a una polilínea (y en qué parte de ella: t de 0 a 1)
function temLinea(L, u, v) {
  let mejor = Infinity,
    tt = 0,
    total = 0,
    acum = 0;
  for (let k = 0; k < L.length - 1; k++) total += Math.hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1]);
  for (let k = 0; k < L.length - 1; k++) {
    const [ax, az] = L[k],
      [bx, bz] = L[k + 1],
      dx = bx - ax,
      dz = bz - az,
      l = Math.hypot(dx, dz),
      t = clamp(((u - ax) * dx + (v - az) * dz) / (l * l), 0, 1),
      d = Math.hypot(u - ax - dx * t, v - az - dz * t);
    if (d < mejor) {
      mejor = d;
      tt = (acum + t * l) / total;
    }
    acum += l;
  }
  return { d: mejor, t: tt };
}
// la columna en (u, v): distancia y ángulo a su eje, radio de la plaza (rT) y de la escalera (rB), por dónde va la
// escalera (phi: el ángulo andado desde su pie) y la altura de su peldaño ahí (o la de arriba, donde no hay escalera)
function temColumna(u, v) {
  const C = TEM.col,
    du = u - C.x,
    dv = v - C.z,
    d = Math.hypot(du, dv),
    a = Math.atan2(dv, du),
    rT = C.rTop * (1 + 0.07 * (tpMancha(Math.cos(a) * 3 + 20, Math.sin(a) * 3 + 20, 1, 91) - 0.5) * 2),
    rB = rT + C.banda,
    phi = (((a - C.th0) % TAU) + TAU) % TAU,
    escalera = phi < C.giro;
  return { d, a, rT, rB, phi, escalera, peldano: escalera ? C.alto * (phi / C.giro) : C.alto };
}
function temAltura(u, v) {
  const r = Math.hypot(u, v),
    R = TEM_R(Math.atan2(v, u));
  if (r > R) return null;
  const M = TEM_M,
    C = TEM.col,
    canto = smooth01((R - r) / 2.2);
  let h = 0.95 + 0.9 * arteRuido(M, u, v, 16, 1) + 0.2 * arteRuido(M, u, v, 5, 4);
  const c = temColumna(u, v);
  if (c.d < c.rT) h = C.alto + 0.12 * arteRuido(M, u, v, 4, 8);
  else if (c.d < c.rB) h = Math.max(h, c.peldano);
  else {
    // el pie de la columna: pedregal que baja, y el corte de la escalera
    h += 1.4 * Math.pow(smooth01(1 - (c.d - c.rB) / 5), 1.5) * (c.escalera && c.phi < 0.5 ? c.phi / 0.5 : 1);
    h = Math.max(h, lerp(Math.max(h, c.peldano), h, smooth01((c.d - c.rB) / 0.9)));
  }
  // el estanque (un cuenco) y el arroyo (un cauce que baja hacia el borde)
  const E = TEM.estanque,
    de = Math.hypot(u - E.x, v - E.z);
  if (de < E.r + 1.6) {
    const fondo = TEM.agua - 0.2 - 0.6 * (1 - Math.min(1, (de / E.r) ** 2));
    h = de < E.r ? fondo : lerp(TEM.agua + 0.08, h, smooth01((de - E.r) / 1.6));
  }
  const rio = temLinea(TEM.rio, u, v);
  if (rio.d < 1.5 && de > E.r * 0.8) {
    const nivel = TEM.agua - rio.t * 0.45,
      cauce = nivel - 0.35;
    h = Math.min(h, lerp(cauce, Math.max(h, nivel + 0.1), smooth01((rio.d - 0.6) / 0.9)));
  }
  const dc = Math.min(temLinea(TEM.camino, u, v).d, temLinea(TEM.camino2, u, v).d);
  if (dc < 1.2 && c.d > c.rB) h -= 0.05 * (1 - dc / 1.2);
  return h * (0.6 + 0.4 * canto) - (1 - canto) * 0.6;
}
function temAgua(u, v) {
  const E = TEM.estanque;
  if (Math.hypot(u - E.x, v - E.z) < E.r + 0.3) return TEM.agua;
  const rio = temLinea(TEM.rio, u, v);
  return rio.d < 1 ? TEM.agua - rio.t * 0.45 : NaN;
}
let TEM_MAT = null;
function temMaterial(u, v, h, ny) {
  const T = TEM_MAT,
    M = TEM_M,
    c = temColumna(u, v);
  if (c.d >= c.rT && c.d < c.rB - 0.05 && c.escalera && ny > 0.5) return T.escalera;
  if (ny < 0.45) return arteMancha(M, u, v, 1.6, 6) > 0.7 ? T.rocaMusgo : T.roca;
  if (ny < 0.66) return arteMancha(M, u, v, 2, 4) > 0.45 ? T.rocaMusgo : T.roca;
  if (c.d < c.rT) {
    const dt = Math.max(Math.abs(u - TEM.templo.x) - 4.6, Math.abs(v - TEM.templo.z) - 4, 0);
    return dt < 1.6 ? T.grava : arteMancha(M, u, v, 2.5, 9) > 0.5 ? T.musgo : T.grava;
  }
  const E = TEM.estanque;
  if (Math.hypot(u - E.x, v - E.z) < E.r + 0.9 || temLinea(TEM.rio, u, v).d < 1.4) return T.orilla;
  const dc =
    Math.min(temLinea(TEM.camino, u, v).d, temLinea(TEM.camino2, u, v).d) + (arteMancha(M, u, v, 1, 3) - 0.5) * 0.5;
  if (dc < 0.8) return T.camino;
  return arteMancha(M, u, v, 5, 12) > 0.64 ? T.flores : T.musgo;
}
TEM_MAT = {
  musgo: terMaterial({
    nombre: 'temp_musgo',
    suelo: [PA.tallo2, PA.liquen1, PA.liquen1, PA.liquen2, PA.liquen2],
    hierba: 0.7,
    alto: 1.05,
    hierbaRampa: [PA.tallo2, PA.liquen1, PA.liquen1, PA.liquen2, PA.liquen3],
    flores: 0.03,
    florTam: 1.3,
    florRampa: [PA.nubeRosaClara, PA.cumulo1]
  }),
  flores: terMaterial({
    nombre: 'temp_flores',
    suelo: [PA.tallo2, PA.liquen1, PA.liquen2, PA.liquen2],
    hierba: 0.85,
    alto: 1.2,
    hierbaRampa: [PA.tallo2, PA.liquen1, PA.liquen2, PA.liquen2, PA.liquen3],
    flores: 0.16,
    florTam: 1.4,
    florRampa: [PA.nubeRosaClara, PA.cumulo1, PA.nubeRosaClara, PA.ocaso1]
  }),
  roca: terMaterial({
    nombre: 'temp_roca',
    suelo: [PA.pardo1, PA.pardo2, PA.pardo3, PA.pardo3, PA.pardo4],
    hierba: 0,
    hierbaRampa: [PA.liquen1],
    florRampa: [PA.cumulo1]
  }),
  rocaMusgo: terMaterial({
    nombre: 'temp_roca_musgo',
    suelo: [PA.pardo2, PA.liquen1, PA.pardo3, PA.liquen2, PA.liquen2],
    hierba: 0.35,
    hierbaRampa: [PA.liquen1, PA.liquen2, PA.liquen3],
    florRampa: [PA.cumulo1]
  }),
  escalera: terMaterial({
    nombre: 'temp_escalera',
    suelo: [PA.losa1, PA.losa2, PA.losa2, PA.losa3],
    hierba: 0.05,
    hierbaRampa: [PA.liquen2, PA.liquen3],
    florRampa: [PA.cumulo1]
  }),
  camino: terMaterial({
    nombre: 'temp_camino',
    suelo: [PA.losa2, PA.losa3, PA.losa3, PA.losa4],
    hierba: 0.08,
    luz: 0.03,
    hierbaRampa: [PA.liquen2, PA.liquen3],
    florRampa: [PA.cumulo1]
  }),
  grava: terMaterial({
    nombre: 'temp_grava',
    suelo: [PA.losa2, PA.losa3, PA.losa3, PA.losa4, PA.losa4],
    hierba: 0.02,
    luz: 0.02,
    hierbaRampa: [PA.liquen3],
    florRampa: [PA.cumulo1]
  }),
  orilla: terMaterial({
    nombre: 'temp_orilla',
    suelo: [PA.pardo2, PA.pardo3, PA.liquen1, PA.pardo4, PA.losa2],
    hierba: 0.4,
    alto: 1.4,
    hierbaRampa: [PA.liquen1, PA.liquen2, PA.liquen3],
    flores: 0.05,
    florRampa: [PA.nubeRosaClara]
  })
};

/* ---------------- prototipos ---------------- */
const TEM_LACA = { r: [PA.laca1, PA.laca2, PA.laca3, PA.laca3, PA.laca4] },
  TEM_PIZARRA = { r: [PA.pizarra1, PA.pizarra1, PA.pizarra2, PA.pizarra2, PA.pizarra3] },
  TEM_LOSA = { r: [PA.losa1, PA.losa2, PA.losa2, PA.losa3, PA.losa4] },
  TEM_ROCA = { r: [PA.pardo1, PA.pardo2, PA.pardo3, PA.pardo3, PA.pardo4, PA.pardo5] },
  TEM_MADERA = { r: [PA.pardo1, PA.pardo2, PA.pardo2, PA.pardo3] },
  TEM_ORO = { r: [PA.pardo4, PA.oroTemplo, PA.oroTemplo] },
  TEM_PINO = { r: [PA.tallo1, PA.liquen1, PA.tallo2, PA.liquen1, PA.liquen2, PA.liquen2] };
/* Un tejado de templo: de un alero ancho (b: medio ancho en x y z, ya con el vuelo) hasta uno estrecho (m), con la
   curva cóncava de las pagodas (casi plano junto al alero, empinado arriba). Rodajas unidas suaves, y las cuatro puntas
   levantadas con su remate dorado. */
function temTejado(S, B, P, y0, b, m, alto, n = 11) {
  for (let k = 0; k <= n; k++) {
    const s = k / n,
      wx = b[0] - (b[0] - m[0]) * s,
      wz = b[1] - (b[1] - m[1]) * s,
      y = y0 + alto * s * s;
    S.box([0, y - 0.08, 0], [wx, 0.13, wz], TEM_PIZARRA, { res: 0.13, rd: 0.06 });
  }
  // canalones: líneas de tejas en el alero
  for (let k = 0; k < 2; k++)
    for (const [sx, sz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const L = sx ? b[1] : b[0];
      for (let t = -L; t < L; t += 0.16) {
        const x = sx ? sx * (b[0] - 0.12 - k * 0.3) : t,
          z = sz ? sz * (b[1] - 0.12 - k * 0.3) : t;
        B.iso(x, y0 + 0.08 + k * 0.03, z, 0.05, P(k ? PA.pizarra3 : PA.pizarra2), 2.6, {});
      }
    }
  // las puntas levantadas y la línea dorada bajo el alero
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ]) {
    S.tube(
      [
        [sx * (b[0] - 0.6), y0 + 0.02, sz * (b[1] - 0.6)],
        [sx * (b[0] + 0.05), y0 + 0.12, sz * (b[1] + 0.05)],
        [sx * (b[0] + 0.35), y0 + 0.55, sz * (b[1] + 0.35)]
      ],
      0.16,
      0.06,
      TEM_PIZARRA,
      { res: 0.07 }
    );
    S.ball([sx * (b[0] + 0.38), y0 + 0.62, sz * (b[1] + 0.38)], 0.08, TEM_ORO, { res: 0.03 });
  }
  for (const [sx, sz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ]) {
    const L = sx ? b[1] : b[0];
    for (let t = -L; t < L; t += 0.12)
      B.iso(sx ? sx * b[0] : t, y0 - 0.2, sz ? sz * b[1] : t, 0.04, P(PA.oroTemplo), 2.6, {});
  }
}
// un cuerpo del templo: paredes rojas con pilares más claros, celosías de madera oscura y una viga dorada arriba
function temCuerpo(S, B, P, azar, y0, hx, hz, alto, { puerta = false } = {}) {
  S.box([0, y0 + alto / 2, 0], [hx, alto / 2, hz], { r: [PA.laca1, PA.laca2, PA.laca2, PA.laca3] }, { res: 0.1 });
  // pilares
  const nx = Math.max(2, Math.round((hx * 2) / 1.3)),
    nz = Math.max(2, Math.round((hz * 2) / 1.3));
  for (let i = 0; i <= nx; i++)
    for (const sz of [-1, 1]) {
      const x = -hx + (i / nx) * hx * 2;
      S.tube(
        [
          [x, y0, sz * (hz + 0.06)],
          [x, y0 + alto, sz * (hz + 0.06)]
        ],
        0.13,
        0.12,
        TEM_LACA,
        { res: 0.075 }
      );
    }
  for (let i = 1; i < nz; i++)
    for (const sx of [-1, 1]) {
      const z = -hz + (i / nz) * hz * 2;
      S.tube(
        [
          [sx * (hx + 0.06), y0, z],
          [sx * (hx + 0.06), y0 + alto, z]
        ],
        0.13,
        0.12,
        TEM_LACA,
        { res: 0.075 }
      );
    }
  // celosías: rejillas de puntos de madera en cada tramo de la fachada (+z) y de los lados
  for (let i = 0; i < nx; i++) {
    const xa = -hx + (i / nx) * hx * 2 + 0.22,
      xb = -hx + ((i + 1) / nx) * hx * 2 - 0.22,
      ya = y0 + 0.35,
      yb = y0 + alto - 0.35;
    const centro = puerta && Math.abs((xa + xb) / 2) < hx / nx;
    for (const sz of [1, -1]) {
      if (centro && sz === 1) {
        S.box([(xa + xb) / 2, y0 + (alto - 0.2) / 2, hz + 0.03], [(xb - xa) / 2, (alto - 0.2) / 2, 0.04], TEM_MADERA, {
          res: 0.04
        });
        continue;
      }
      for (let x = xa; x <= xb; x += 0.2)
        for (let y = ya; y <= yb; y += 0.2)
          B.iso(x, y, sz * (hz + 0.025), 0.035, P((((x - xa) / 0.2) | 0) % 2 ? PA.pardo1 : PA.pardo2), 2.6, {});
    }
  }
  // viga dorada y friso
  S.box([0, y0 + alto - 0.08, 0], [hx + 0.14, 0.1, hz + 0.14], TEM_LACA, { res: 0.04 });
  for (const sz of [-1, 1])
    for (let x = -hx; x < hx; x += 0.2)
      B.iso(x, y0 + alto - 0.24, sz * (hz + 0.16), 0.045, P(azar() < 0.5 ? PA.oroTemplo : PA.laca4), 2.6, {});
}
// el templo, con la puerta a +z. Su suelo en y = 0
proto(
  'temp_templo',
  'decoración',
  ({ S, B, P, azar }) => {
    // la base de piedra, con su escalinata delante
    S.box([0, 0.3, 0], [4.1, 0.45, 3.5], TEM_LOSA, { res: 0.12, bump: [0.02, 4] });
    for (let k = 0; k < 3; k++)
      S.box([0, 0.1 + k * 0.17, 3.7 + (2 - k) * 0.28], [1.5, 0.1, 0.16], TEM_LOSA, { res: 0.05 });
    temCuerpo(S, B, P, azar, 0.75, 3, 2.4, 2.6, { puerta: true });
    temTejado(S, B, P, 3.45, [4.2, 3.6], [2.25, 1.75], 1.05);
    temCuerpo(S, B, P, azar, 4.3, 2.05, 1.55, 1.35);
    temTejado(S, B, P, 5.75, [3.25, 2.75], [1.1, 0.16], 2);
    // la cumbrera con sus remates dorados y la aguja
    S.box([0, 7.78, 0], [1.25, 0.12, 0.14], TEM_PIZARRA, { res: 0.04 });
    for (const sx of [-1, 1])
      S.tube(
        [
          [sx * 1.15, 7.8, 0],
          [sx * 1.4, 8.3, 0]
        ],
        0.1,
        0.05,
        TEM_ORO,
        { res: 0.03 }
      );
    S.lathe([0, 7.85, 0], 1.1, t => 0.12 * (1 - t) + 0.02 + 0.06 * Math.sin(t * 18) * (1 - t), TEM_ORO, { res: 0.03 });
    // el cartel sobre la puerta
    S.box([0, 3.05, 2.62], [0.55, 0.22, 0.04], { r: [PA.pizarra1, PA.pizarra2] }, { res: 0.03 });
    for (let k = 0; k < 5; k++) B.iso(-0.3 + k * 0.15, 3.05, 2.67, 0.035, P(PA.oroTemplo), 2.6, {});
    // farolillos rojos colgando del alero
    for (const [x, z] of [
      [-3.7, 3.1],
      [3.7, 3.1],
      [-3.7, -3.1],
      [3.7, -3.1]
    ]) {
      S.tube(
        [
          [x, 3.45, z],
          [x, 2.95, z]
        ],
        0.015,
        0.015,
        TEM_MADERA,
        { res: 0.02 }
      );
      S.ball([x, 2.75, z], [0.2, 0.26, 0.2], { r: [PA.laca2, PA.laca3, PA.laca4] }, { res: 0.03 });
    }
  },
  { choque: { cajas: [[-4.2, 4.2, -3.6, 4.4]], alto: 8 } }
);
// el torii: dos pilares rojos, la viga de abajo y el dintel negro curvado arriba
proto(
  'temp_torii',
  'decoración',
  ({ S }) => {
    for (const sx of [-1, 1]) {
      S.tube(
        [
          [sx * 1.6, -0.1, 0],
          [sx * 1.55, 3.6, 0]
        ],
        0.2,
        0.16,
        TEM_LACA,
        { res: 0.045 }
      );
      S.lathe([sx * 1.6, -0.1, 0], 0.35, [0.27, 0.24], TEM_PIZARRA, { res: 0.04 });
    }
    S.box([0, 2.85, 0], [2.05, 0.12, 0.1], TEM_LACA, { res: 0.04 });
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const x = -2.6 + (k / 16) * 5.2;
      pts.push([x, 3.62 + 0.3 * Math.pow(Math.abs(x) / 2.6, 3), 0]);
    }
    S.tube(pts, 0.17, 0.17, TEM_LACA, { res: 0.045 });
    S.tube(
      pts.map(([x, y]) => [x * 1.04, y + 0.22, 0]),
      0.13,
      0.13,
      TEM_PIZARRA,
      { res: 0.04 }
    );
    S.box([0, 3.25, 0], [0.18, 0.3, 0.06], { r: [PA.pizarra1, PA.pizarra2] }, { res: 0.03 });
  },
  {
    choque: {
      cajas: [
        [-1.85, -1.35, -0.25, 0.25],
        [1.35, 1.85, -0.25, 0.25]
      ],
      alto: 3.6
    }
  }
);
// farol de piedra: base, fuste, la caja de la luz (con su hueco), sombrerete y remate
proto(
  'temp_farol',
  'decoración',
  ({ S }) => {
    S.box([0, 0.08, 0], [0.26, 0.1, 0.26], TEM_LOSA, { res: 0.035, rd: 0.03 });
    S.lathe([0, 0.15, 0], 0.55, [0.1, 0.08], TEM_LOSA, { res: 0.03 });
    S.box([0, 0.75, 0], [0.22, 0.06, 0.22], TEM_LOSA, { res: 0.03 });
    S.box([0, 0.97, 0], [0.17, 0.17, 0.17], TEM_LOSA, { res: 0.03 });
    for (const [x, z] of [
      [0.175, 0],
      [-0.175, 0],
      [0, 0.175],
      [0, -0.175]
    ])
      S.box([x, 0.97, z], [x ? 0.02 : 0.08, 0.09, z ? 0.02 : 0.08], { r: [PA.pizarra1] }, { res: 0.02 });
    S.lathe([0, 1.14, 0], 0.28, t => 0.34 * Math.pow(1 - t, 1.6) + 0.03, TEM_LOSA, { res: 0.03 });
    S.ball([0, 1.47, 0], 0.07, TEM_LOSA, { res: 0.02 });
  },
  { choque: { r: 0.3 } }
);
// la luz de todos los faroles y del templo (un solo prototipo, encendido al atardecer y de noche: temPaso)
proto(
  'temp_luces',
  'decoración',
  () => {
    const L = [],
      luz = (x, y, z, s, a = 1) => {
        L.push([x, y, z, s, s, s, PACK_TODO[PA.ventanaLuz], a, 32]);
        L.push([x, y, z, s * 4, s * 4, s * 4, PACK_TODO[PA.florAmarillaLuz], 0.13 * a, 32]);
      };
    for (const [u, v] of temFaroles()) {
      const y = (temAltura(u, v) ?? 0) + 0.95;
      for (const [dx, dz] of [
        [0.2, 0],
        [-0.2, 0],
        [0, 0.2],
        [0, -0.2]
      ])
        L.push([u + dx, y, v + dz, dz ? 0.09 : 0.03, 0.1, dx ? 0.09 : 0.03, PACK_TODO[PA.ventanaLuz], 1, 32]);
      L.push([u, y, v, 0.8, 0.7, 0.8, PACK_TODO[PA.florAmarillaLuz], 0.2, 32]);
      L.push([u, y - 0.9, v, 1.1, 0.05, 1.1, PACK_TODO[PA.florAmarillaLuz], 0.12, 32]);
    }
    // las celosías del templo, por dentro
    const T = TEM.templo,
      y0 = temAltura(T.x, T.z) ?? 0;
    for (let x = -2.6; x <= 2.6; x += 0.65) luz(T.x + x, y0 + 2, T.z + 2.47, 0.2, 0.8);
    for (const [x, z] of [
      [-3.7, 3.1],
      [3.7, 3.1],
      [-3.7, -3.1],
      [3.7, -3.1]
    ])
      luz(T.x + x, y0 + 2.75, T.z + z, 0.16);
    return L;
  },
  { crudo: true, choque: false }
);
// un peldaño de losa (largo en x: el ancho de la escalera) y un poste de piedra
proto('temp_peldano', 'decoración', ({ S, azar }) => {
  S.box([0, -0.14, 0], [1.28, 0.16, 0.33], TEM_LOSA, {
    res: 0.085,
    rd: 0.04,
    bump: [0.015, 4],
    ax: arteEje((azar() - 0.5) * 0.04)
  });
});
proto(
  'temp_poste',
  'decoración',
  ({ S }) => {
    S.box([0, 0.3, 0], [0.11, 0.36, 0.11], TEM_LOSA, { res: 0.03, rd: 0.02 });
    S.ball([0, 0.7, 0], 0.09, TEM_LOSA, { res: 0.025 });
  },
  { choque: false }
);
// pinos bonsái: tronco retorcido y nubes de agujas planas
for (const [v, alto, ramas] of [
  [1, 2.2, 3],
  [2, 3.4, 4],
  [3, 4.6, 5]
])
  proto(`temp_pino_${v}`, 'árbol', ({ S, azar }) => {
    const tronco = [[0, -0.1, 0]];
    let x = 0,
      z = 0;
    for (let k = 1; k <= 5; k++) {
      x += (azar() - 0.5) * alto * 0.22;
      z += (azar() - 0.5) * alto * 0.22;
      tronco.push([x, (k / 5) * alto, z]);
    }
    S.tube(tronco, alto * 0.07, alto * 0.025, TEM_MADERA, { res: 0.03 + alto * 0.01, bump: [0.015, 3] });
    const g = S.grp(0.2);
    for (let k = 0; k < ramas; k++) {
      const p = tronco[2 + Math.floor(azar() * 4)],
        a = azar() * TAU,
        l = alto * (0.25 + azar() * 0.25),
        q = [p[0] + Math.cos(a) * l, p[1] + l * 0.2, p[2] + Math.sin(a) * l];
      S.tube([p, q], alto * 0.025, alto * 0.012, TEM_MADERA, { res: 0.05 });
      const r = alto * (0.17 + azar() * 0.08);
      S.ball(q, [r * 1.3, r * 0.42, r * 1.1], TEM_PINO, { ...g, res: 0.05 + alto * 0.012, bump: [0.05, 7] });
    }
    const top = tronco[5],
      r = alto * 0.2;
    S.ball([top[0], top[1] + 0.1, top[2]], [r * 1.4, r * 0.5, r * 1.2], TEM_PINO, {
      ...g,
      res: 0.05 + alto * 0.012,
      bump: [0.05, 7]
    });
  });
// rocas pardas apiladas con musgo arriba (al pie de la columna y, en grande, flotando alrededor)
for (const [v, alto, ancho, res] of [
  [1, 3, 1.2, 0.16],
  [2, 6, 1.8, 0.16],
  [3, 9, 2.2, 0.15],
  ['lejos', 9, 2.2, 0.3]
])
  proto(
    `temp_roca_${v}`,
    'roca',
    ({ S, B, P, azar }) => {
      const g = S.grp(0.3);
      for (let y = -0.4; y < alto;) {
        const t = y / alto,
          w = ancho * (1.05 - 0.35 * t) * (0.85 + azar() * 0.3),
          hh = 0.7 + azar() * 1.1;
        S.box(
          [(azar() - 0.5) * ancho * 0.25, y + hh / 2, (azar() - 0.5) * ancho * 0.25],
          [w, hh / 2 + 0.2, w * (0.75 + azar() * 0.3)],
          TEM_ROCA,
          { ...g, rd: Math.min(w, hh) * 0.4, res, bump: [0.07, 2.2], ax: arteEje(azar() * 0.6) }
        );
        y += hh;
      }
      // musgo encima, que chorrea
      const top = alto + 0.15,
        wt = ancho * 0.72;
      S.ball(
        [0, top, 0],
        [wt, 0.32, wt * 0.9],
        { r: [PA.liquen1, PA.liquen2, PA.liquen2, PA.liquen3, PA.liquen4] },
        {
          res: res * 0.7,
          bump: [0.05, 5]
        }
      );
      for (let k = 0; k < 70; k++) {
        const a = azar() * TAU,
          largo = 0.3 + Math.pow(azar(), 2) * alto * 0.5;
        for (let s = 0; s < largo / 0.08; s++) {
          const y = top - 0.1 - s * 0.08,
            w = ancho * (1.05 - 0.35 * (y / alto)) + 0.08;
          B.iso(
            Math.cos(a) * w,
            y,
            Math.sin(a) * w * 0.85,
            0.05,
            P(s * 0.08 > largo * 0.6 ? PA.liquen1 : PA.liquen2),
            2.6,
            {}
          );
        }
      }
    },
    { choque: { r: ancho * 0.85 } }
  );
// matas bajas de helecho
proto('temp_mata', 'árbol', ({ S, azar }) => {
  const g = S.grp(0.2);
  for (let k = 0; k < 4; k++) {
    const a = azar() * TAU,
      d = k ? 0.25 + azar() * 0.2 : 0;
    S.ball([Math.cos(a) * d, 0.2, Math.sin(a) * d], [0.38, 0.26, 0.38], TEM_PINO, { ...g, res: 0.06, bump: [0.05, 6] });
  }
});
// nenúfar: hoja redonda con su corte y, a veces, la flor rosa
proto(
  'temp_nenufar',
  'decoración',
  ({ azar }) => {
    const L = [],
      r = 0.28 + azar() * 0.18;
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * TAU;
      if (a < 0.35) continue;
      const d = r * (0.35 + (0.65 * ((k * 7) % 5)) / 4);
      L.push([
        Math.cos(a) * d,
        0,
        Math.sin(a) * d,
        0.11,
        0.015,
        0.11,
        PACK_TODO[k % 3 ? PA.liquen2 : PA.liquen3],
        1,
        0
      ]);
    }
    L.push([0, 0.005, 0, r * 0.6, 0.015, r * 0.6, PACK_TODO[PA.liquen1], 1, 0]);
    if (azar() < 0.45) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        L.push([Math.cos(a) * 0.06, 0.07, Math.sin(a) * 0.06, 0.06, 0.04, 0.06, PACK_TODO[PA.nubeRosaClara], 1, 0]);
      }
      L.push([0, 0.1, 0, 0.035, 0.03, 0.035, PACK_TODO[PA.oroTemplo], 1, 0]);
    }
    return L;
  },
  { crudo: true, choque: false }
);
// el puente: un arco rojo con barandillas (largo en x)
proto(
  'temp_puente',
  'decoración',
  ({ S }) => {
    const arco = x => 0.55 * (1 - (x / 2.1) ** 2);
    for (let x = -2.1; x <= 2.1; x += 0.15) S.box([x, arco(x) - 0.05, 0], [0.09, 0.07, 0.7], TEM_MADERA, { res: 0.06 });
    for (const sz of [-1, 1]) {
      const pts = [];
      for (let x = -2.1; x <= 2.1001; x += 0.35) pts.push([x, arco(x) + 0.62, sz * 0.66]);
      S.tube(pts, 0.05, 0.05, TEM_LACA, { res: 0.05 });
      for (let x = -2.1; x <= 2.1001; x += 0.7)
        S.tube(
          [
            [x, arco(x) - 0.05, sz * 0.66],
            [x, arco(x) + 0.68, sz * 0.66]
          ],
          0.06,
          0.06,
          TEM_LACA,
          { res: 0.05 }
        );
    }
  },
  { choque: false }
);
/* Cascadas (crudo): una cortina de hilos de agua que cae (local: cae por -y, se abre en z, se arquea hacia +x) y se
   deshace en niebla abajo; con espuma al pie si cae en agua. largo y ancho en m. */
for (const [v, largo, ancho, arco, pie] of [
  ['grande', 46, 2.6, 2.5, false],
  ['media', 30, 1.5, 1.5, false],
  ['columna', 17.6, 1.7, 1.6, true]
])
  proto(
    `temp_cascada_${v}`,
    'decoración',
    ({ azar }) => {
      const L = [],
        hilos = Math.round(ancho / 0.16);
      for (let i = 0; i < hilos; i++) {
        const z0 = (i / (hilos - 1) - 0.5) * ancho,
          fase = azar() * 3;
        for (let y = 0; y < largo; y += 0.3 + azar() * 0.15) {
          const t = y / largo,
            x = arco * Math.sqrt(t) + Math.sin(t * 9 + fase) * 0.05,
            z = z0 * (1 + t * 0.6) + (azar() - 0.5) * 0.08,
            abajo = pie ? 0 : smooth01((t - 0.55) / 0.45),
            col = azar() < 0.35 ? PA.espuma : t < 0.3 ? PA.estanque3 : azar() < 0.5 ? PA.niebla5 : PA.niebla4,
            s = 0.1 + abajo * 0.5;
          L.push([x, -y, z, s, 0.4 + abajo * 0.6, s, PACK_TODO[col], (0.95 - abajo * 0.75) * (0.7 + azar() * 0.3), 0]);
        }
      }
      // el labio de arriba (agua que se curva) y, al pie, espuma o niebla
      for (let i = 0; i < hilos * 2; i++)
        L.push([-0.15, 0.05, (azar() - 0.5) * ancho, 0.14, 0.07, 0.14, PACK_TODO[PA.espuma], 1, 0]);
      for (let k = 0; k < (pie ? 160 : 90); k++) {
        const a = azar() * TAU,
          r = azar() * (pie ? 1.8 : 4),
          s = pie ? 0.18 + azar() * 0.2 : 0.8 + azar() * 1.4;
        L.push([
          arco + Math.cos(a) * r,
          -largo + (pie ? 0.05 + azar() * 0.3 : (azar() - 0.5) * 3),
          Math.sin(a) * r,
          s,
          s * (pie ? 0.6 : 0.8),
          s,
          PACK_TODO[azar() < 0.6 ? PA.espuma : PA.niebla5],
          pie ? 0.9 : 0.35,
          0
        ]);
      }
      return L;
    },
    { crudo: true, choque: false }
  );
// la piel de roca de la columna (crudo): las paredes de la columna (por fuera, bajo la escalera; por dentro, sobre
// ella) cubiertas de roca con vetas, musgo que chorrea del borde y helechos. Se calcula con la forma del terreno
proto(
  'temp_columna_piel',
  'roca',
  ({ azar }) => {
    const L = [],
      C = TEM.col,
      sol = norm([-0.45, 0.5, 0.6]),
      paso = 0.3,
      roca = [PA.pardo1, PA.pardo2, PA.pardo2, PA.pardo3, PA.pardo3, PA.pardo4, PA.pardo5],
      pared = (d0, a, y0, y1, dentro) => {
        if (y1 - y0 < 0.3) return;
        const ca = Math.cos(a),
          sa = Math.sin(a);
        for (let y = y0; y < y1; y += paso * 0.85) {
          const veta = Math.sin(y * 2.3 + Math.sin(a * 7) * 0.8),
            sal = (tpMancha(a * 30, y * 1.2, 1, 33) - 0.5) * 0.5 + veta * 0.06,
            d = d0 + sal,
            nx = ca + (azar() - 0.5) * 0.5,
            nz = sa + (azar() - 0.5) * 0.5,
            ny = (azar() - 0.5) * 0.4 + (veta > 0.7 ? 0.4 : 0),
            nn = Math.hypot(nx, ny, nz),
            l = clamp(
              0.3 +
                0.55 * Math.max(0, (nx * sol[0] + ny * sol[1] + nz * sol[2]) / nn) +
                (azar() - 0.5) * 0.2 -
                (veta < -0.8 ? 0.2 : 0),
              0,
              0.999
            ),
            arriba = y1 - y,
            musgo = arriba < 0.25 + Math.pow(tpMancha(a * 40, 0, 1, 34), 3) * 4 && azar() < 0.8,
            col = musgo ? [PA.liquen1, PA.liquen2, PA.liquen2, PA.liquen3][(l * 4) | 0] : roca[(l * roca.length) | 0],
            s = paso * (0.6 + azar() * 0.3);
          L.push([C.x + ca * d, y, C.z + sa * d, s, s, s, PACK_TODO[col], 1, 0]);
          if (!dentro && azar() < 0.012) {
            // un helecho que sale de una grieta
            for (let k = 0; k < 6; k++)
              L.push([
                C.x + ca * (d + 0.15 + k * 0.05),
                y + k * 0.04,
                C.z + sa * (d + 0.15 + k * 0.05) + (azar() - 0.5) * 0.3,
                0.08,
                0.05,
                0.08,
                PACK_TODO[k > 3 ? PA.liquen3 : PA.liquen2],
                1,
                0
              ]);
          }
        }
      };
    for (let a = 0; a < TAU; a += paso / 10) {
      const u = C.x + Math.cos(a) * 9,
        v = C.z + Math.sin(a) * 9,
        c = temColumna(u, v),
        abajoU = C.x + Math.cos(a) * (c.rB + 1.3),
        abajoV = C.z + Math.sin(a) * (c.rB + 1.3),
        pie = temAltura(abajoU, abajoV) ?? 0;
      // por fuera: del pie al peldaño (o a lo alto, donde no hay escalera)
      pared(c.rB + 0.45, a, pie - 0.4, c.peldano - 0.05, false);
      // por dentro: del peldaño a lo alto, donde sube la escalera
      if (c.escalera) pared(c.rT + 0.05, a, c.peldano + 0.05, C.alto + 0.05, true);
    }
    return L;
  },
  { crudo: true, choque: false }
);
// el pájaro blanco (alas en V; temPaso lo mueve y le hace batir las alas con el eje)
proto(
  'temp_ave',
  'decoración',
  () => {
    const L = [];
    for (let k = -6; k <= 6; k++) {
      const x = k * 0.1,
        y = Math.abs(k) * 0.035 - (Math.abs(k) > 4 ? (Math.abs(k) - 4) * 0.03 : 0);
      L.push([0, y, x, 0.07, 0.04, 0.08, PACK_TODO[Math.abs(k) > 4 ? PA.niebla5 : PA.cumulo1], 1, 0]);
    }
    L.push([0.12, 0, 0, 0.16, 0.06, 0.06, PACK_TODO[PA.cumulo1], 1, 0]);
    L.push([0.26, 0.02, 0, 0.05, 0.05, 0.05, PACK_TODO[PA.cumulo1], 1, 0]);
    return L;
  },
  { crudo: true, choque: false }
);
// jirones de niebla: nubes bajas y anchas, muy transparentes
for (const [v, ancho] of [
  [1, 24],
  [2, 40]
])
  arteProtoCumulo(`temp_niebla_${v}`, {
    bolas: arteBolasCumulo(ancho, 2, { torres: 1, base: 9 }),
    rampa: [PA.niebla3, PA.niebla4, PA.niebla4, PA.niebla5, PA.niebla5, PA.espuma],
    paso: 2.4,
    den: 0.35,
    alfa: 0.35,
    abajo: 0.3,
    sol: [-0.3, 0.8, 0.4]
  });
arteProtoEstrellas('temp_estrellas', [PA.cumulo1, PA.espuma, PA.niebla5, PA.florAmarillaLuz]);
arteProtoPanza('temp_panza', {
  R: a => TEM_R(a) - 0.45,
  alto: 24,
  bulto: 1.5,
  puntas: 6,
  capas: [
    [PA.pardo2, PA.pardo3, PA.pardo4, PA.pardo5],
    [PA.pardo1, PA.pardo2, PA.pardo3, PA.pardo4],
    [PA.pardo1, PA.pardo2, PA.pardo2, PA.pardo3],
    [PA.niebla1, PA.pardo1, PA.pardo2, PA.pardo2]
  ],
  cuelga: { n: 700, largo: [0.15, 1.5], cols: [PA.liquen2, PA.liquen1, PA.liquen1, PA.tallo2, PA.tallo1] }
});

/* ---------------- el mapa ---------------- */
// dónde van los faroles: por la escalera, a los lados de los torii, junto al estanque, en la plaza y en el mirador
function temFaroles() {
  const C = TEM.col,
    L = [];
  for (const f of [0.1, 0.27, 0.44, 0.61, 0.78, 0.93]) {
    const a = C.th0 + f * C.giro,
      c = temColumna(C.x + Math.cos(a) * 9, C.z + Math.sin(a) * 9);
    L.push([C.x + Math.cos(a) * (c.rB - 0.3), C.z + Math.sin(a) * (c.rB - 0.3)]);
  }
  const t = temToriis()[0];
  for (const s of [-1, 1]) L.push([t.u + Math.cos(-t.giro) * 2.4 * s, t.v + Math.sin(-t.giro) * 2.4 * s]);
  const E = TEM.estanque;
  for (const a of [2.4, 4.2, 5.6]) L.push([E.x + Math.cos(a) * (E.r + 0.9), E.z + Math.sin(a) * (E.r + 0.9)]);
  L.push([-5.2, -1.4], [-0.8, -1.4], [15.5, 5.8]);
  return L;
}
// los torii: al pie de la escalera y arriba, al llegar (giro: el dintel cruza el camino)
function temToriis() {
  const C = TEM.col,
    a0 = C.th0 - 0.05,
    a1 = C.th0 + C.giro + 0.22;
  return [
    { u: C.x + Math.cos(a0) * 12, v: C.z + Math.sin(a0) * 12, giro: -a0 + Math.PI / 2 },
    { u: C.x + Math.cos(a1) * 5.6, v: C.z + Math.sin(a1) * 5.6, giro: -a1 + Math.PI / 2 }
  ];
}
function temPiezas(M, c, x0, z0) {
  const C = TEM.col,
    en = (x, z) => x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA,
    poner = (proto, u, v, giro = 0, escala = 1, dy = -0.04) => {
      const x = M.x + u,
        z = M.z + v;
      if (en(x, z)) c.piezas.push({ proto, x, z, dy, giro, escala });
    };
  // los peldaños y los postes de la escalera
  const n = Math.round((C.giro * 8.6) / 0.62);
  for (let k = 0; k < n; k++) {
    const phi = ((k + 0.5) / n) * C.giro,
      a = C.th0 + phi,
      cc = temColumna(C.x + Math.cos(a) * 9, C.z + Math.sin(a) * 9),
      rm = (cc.rT + cc.rB) / 2 + 0.05;
    poner('temp_peldano', C.x + Math.cos(a) * rm, C.z + Math.sin(a) * rm, -a, 1, 0.12);
    if (k % 3 === 1 && k < n - 2)
      poner('temp_poste', C.x + Math.cos(a) * (cc.rB - 0.12), C.z + Math.sin(a) * (cc.rB - 0.12), -a, 1, 0.02);
  }
  for (const [u, v] of temFaroles()) poner('temp_farol', u, v, u * 3);
  // nenúfares
  const E = TEM.estanque;
  for (let k = 0; k < 16; k++) {
    const a = tpAzar(k, 1, 51) * TAU,
      r = Math.sqrt(tpAzar(k, 2, 51)) * (E.r - 0.7),
      u = E.x + Math.cos(a) * r,
      v = E.z + Math.sin(a) * r;
    if (Math.abs(a - 4.4) < 0.5) continue; // (donde cae la cascada, no)
    poner('temp_nenufar', u, v, a * 5, 0.9 + tpAzar(k, 3, 51) * 0.5, TEM.agua + 0.03 - temAltura(u, v));
  }
  // el puente sobre el arroyo
  poner('temp_puente', 9.4, 11.5, -1.85, 1, TEM.agua + 0.05 - temAltura(9.4, 11.5));
  // pinos: en la plaza de arriba, abajo y en el mirador
  for (const [u, v, p, e] of [
    [-9.2, -3.4, 2, 1.1],
    [2.1, -8.9, 3, 0.9],
    [-7.4, -9.6, 1, 1.2],
    [-13.5, 8.5, 3, 1],
    [-6.5, 19.5, 2, 0.9],
    [6.5, 5.2, 1, 1.1],
    [19.5, 2.5, 3, 1.15],
    [-20, -2, 2, 1.2],
    [-7, -19.5, 3, 1.1],
    [12, -11, 2, 1],
    [16, 16.5, 1, 1],
    [-16, 13, 1, 0.9]
  ])
    poner(`temp_pino_${p}`, u, v, u + v, e);
  // rocas al pie de la columna (sin tapar la escalera ni la cascada) y repartidas por la isla
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + 0.2,
      phi = (((a - C.th0) % TAU) + TAU) % TAU;
    if (phi < 0.7 || Math.abs(a - 1.25) < 0.45) continue;
    const cc = temColumna(C.x + Math.cos(a) * 9, C.z + Math.sin(a) * 9),
      d = cc.rB + 1.6 + tpAzar(k, 4, 52) * 1.5;
    poner(
      `temp_roca_${1 + (k % 3 === 0 ? 1 : 0)}`,
      C.x + Math.cos(a) * d,
      C.z + Math.sin(a) * d,
      a * 2,
      0.7 + tpAzar(k, 5, 52) * 0.6,
      -0.5
    );
  }
  instPiezas(M, c, x0, z0, {
    casilla: 4.5,
    prob: 0.3,
    protos: ['temp_mata', 'temp_mata', 'temp_mata', 'temp_roca_1', 'temp_pino_1'],
    escala: [0.7, 1.3],
    ok: (x, z) => {
      const u = x - M.x,
        v = z - M.z,
        cc = temColumna(u, v);
      return (
        arteDentro(M, u, v, 1.5) &&
        cc.d > cc.rB + 3 &&
        Math.hypot(u - E.x, v - E.z) > E.r + 1.5 &&
        temLinea(TEM.rio, u, v).d > 2 &&
        temLinea(TEM.camino, u, v).d > 2 &&
        temLinea(TEM.camino2, u, v).d > 2
      );
    }
  });
}
function temEntidades(M) {
  const C = TEM.col,
    T = TEM.templo,
    p = (u, v, dy = 0) => [M.x + u, M.y + (temAltura(u, v) ?? 0) + dy, M.z + v],
    L = [
      { id: 'temp-templo', proto: 'temp_templo', pos: p(T.x, T.z, -0.1), giro: 0, escala: 1 },
      { id: 'temp-luces', proto: 'temp_luces', pos: [M.x, M.y, M.z], giro: 0, escala: 1 },
      { id: 'temp-piel', proto: 'temp_columna_piel', pos: [M.x, M.y, M.z], giro: 0, escala: 1 },
      { id: 'temp-panza', proto: 'temp_panza', pos: [M.x, M.y - 0.35, M.z], giro: 0, escala: 1 },
      { id: 'temp-estrellas', proto: 'temp_estrellas', pos: [M.x, M.y, M.z], giro: 0, escala: 1 }
    ];
  for (const [k, t] of temToriis().entries())
    L.push({
      id: `temp-torii-${k}`,
      proto: 'temp_torii',
      pos: p(t.u, t.v, -0.05),
      giro: t.giro,
      escala: k ? 0.9 : 1.1
    });
  // la cascada de la columna, hacia el estanque
  const aw = 1.25,
    cw = temColumna(C.x + Math.cos(aw) * 9, C.z + Math.sin(aw) * 9);
  L.push({
    id: 'temp-cascada-columna',
    proto: 'temp_cascada_columna',
    pos: [M.x + C.x + Math.cos(aw) * (cw.rB + 0.6), M.y + C.alto + 0.05, M.z + C.z + Math.sin(aw) * (cw.rB + 0.6)],
    giro: -aw,
    escala: 1
  });
  // las cascadas del borde: la del arroyo y dos que brotan bajo el canto
  const ar = Math.atan2(TEM.rio[4][1], TEM.rio[4][0]);
  for (const [k, [a, y, pr, e]] of [
    [ar, TEM.agua - 0.5, 'grande', 1],
    [3.35, -0.8, 'media', 1],
    [4.75, -1.2, 'media', 0.85]
  ].entries()) {
    const R = TEM_R(a) - 0.3;
    L.push({
      id: `temp-cascada-${k}`,
      proto: `temp_cascada_${pr}`,
      pos: [M.x + Math.cos(a) * R, M.y + y, M.z + Math.sin(a) * R],
      giro: -a,
      escala: e
    });
  }
  // columnas de roca que suben del mar de niebla alrededor (a los lados y detrás: la vista de la aparición, libre),
  // con su pino y alguna cascada
  for (const [k, [a, d, y, e]] of [
    [0.2, 50, -30, 3.6],
    [5.5, 46, -24, 3.4],
    [4.6, 58, -34, 4.4],
    [3.7, 50, -26, 3.6],
    [2.75, 54, -32, 3.8]
  ].entries()) {
    const x = M.x + Math.cos(a) * d,
      z = M.z + Math.sin(a) * d,
      alto = 9 * e;
    L.push({ id: `temp-colflot-${k}`, proto: 'temp_roca_lejos', pos: [x, M.y + y, z], giro: a * 3, escala: e });
    L.push({
      id: `temp-colflot-pino-${k}`,
      proto: `temp_pino_${1 + (k % 2)}`,
      pos: [x + 0.4 * e, M.y + y + alto + 0.3 * e, z],
      giro: k,
      escala: e * 0.6
    });
    if (k % 2 === 0)
      L.push({
        id: `temp-colflot-cascada-${k}`,
        proto: 'temp_cascada_media',
        pos: [x - Math.cos(a) * e * 1.5, M.y + y + alto * 0.9, z - Math.sin(a) * e * 1.5],
        giro: -a + Math.PI,
        escala: e * 0.55
      });
  }
  // niebla: un mar de jirones por debajo y alguno entre las columnas
  for (const [k, [a, d, y, pr, e]] of [
    [0, 0, -30, 2, 1.6],
    [0.8, 40, -26, 2, 1.4],
    [2.2, 45, -30, 2, 1.5],
    [3.7, 42, -28, 2, 1.4],
    [5.1, 44, -27, 2, 1.5],
    [1.8, 60, -8, 1, 1.2],
    [4.4, 62, -4, 1, 1.1],
    [5.9, 34, -12, 1, 1],
    [3.0, 32, -14, 1, 1]
  ].entries())
    L.push({
      id: `temp-niebla-${k}`,
      proto: `temp_niebla_${pr}`,
      pos: [M.x + Math.cos(a) * d, M.y + y, M.z + Math.sin(a) * d],
      giro: a,
      escala: e
    });
  for (let k = 0; k < 7; k++)
    L.push({ id: `temp-ave-${k}`, proto: 'temp_ave', pos: [M.x, M.y + 25, M.z], giro: 0, escala: 1.4 });
  return L;
}
// los pájaros vuelan en círculos; los faroles se encienden al atardecer; gotas que caen por las cascadas cercanas
function temPaso(M, dt) {
  const noche = WX.day > 0.56 || WX.day < 0.09,
    tarde = noche || (WX.day > 0.5 && WX.day < 0.6),
    est = ENTS.get('temp-estrellas'),
    luz = ENTS.get('temp-luces');
  if (est && est.visible !== noche) entCambiar(est.id, { visible: noche });
  if (luz && luz.visible !== tarde) entCambiar(luz.id, { visible: tarde });
  const C = TEM.col;
  for (let k = 0; k < 7; k++) {
    const e = ENTS.get(`temp-ave-${k}`);
    if (!e) continue;
    const r = 16 + k * 3.5,
      w = (0.18 + (k % 3) * 0.05) * (k % 2 ? 1 : -1),
      a = M.t * w + k * 1.7,
      y = M.y + C.alto + 5 + (k % 4) * 3 + Math.sin(M.t * 0.4 + k) * 1.5,
      bate = 0.25 + 0.75 * Math.abs(Math.sin(M.t * (5 + k * 0.4) + k));
    entPose(
      e,
      [M.x + C.x + Math.cos(a) * r, y, M.z + C.z + Math.sin(a) * r],
      -(a + (w > 0 ? Math.PI / 2 : -Math.PI / 2)),
      [1, bate, 1]
    );
  }
  M.tGota = (M.tGota || 0) - dt;
  if (M.tGota > 0) return;
  M.tGota = 0.04;
  // gotas y espuma que bajan por la cascada de la columna (si estás cerca)
  const cw = ENTS.get('temp-cascada-columna');
  if (!cw || Math.hypot(hero.x - cw.pos[0], hero.z - cw.pos[2]) > 45) return;
  const a = -cw.giro,
    z = (Math.random() - 0.5) * 1.6;
  fx(
    [cw.pos[0] - Math.sin(a) * z, cw.pos[1] - Math.random() * 2, cw.pos[2] + Math.cos(a) * z],
    [Math.cos(a) * 0.8, -4 - Math.random() * 3, Math.sin(a) * 0.8],
    3.2,
    [PA.espuma, PA.niebla5, PA.espuma],
    0,
    3,
    0.1,
    2.6,
    FXM.GOTA,
    1.1
  );
}

mapaArte('templo', {
  nombre: 'Templo colgante',
  x: TEM.x,
  z: TEM.z,
  y: TEM.y,
  lado: TEM.lado,
  semilla: TEM_SEMILLA,
  canto: 1.3,
  altura: temAltura,
  material: temMaterial,
  agua: temAgua,
  piezas: temPiezas,
  entidades: temEntidades,
  paso: temPaso,
  aparicion: [-1, 22],
  sitios: { torii: [-9, 7.5], templo: [-3, 0], estanque: [-2, 12], mirador: [16, 4] },
  ruta: TEM.camino,
  arte: {
    paleta: [
      'niebla1',
      'niebla2',
      'niebla3',
      'niebla4',
      'niebla5',
      'espuma',
      'cieloNoche',
      'pardo1',
      'pardo2',
      'pardo3',
      'pardo4',
      'pardo5',
      'liquen1',
      'liquen2',
      'liquen3',
      'liquen4',
      'laca1',
      'laca2',
      'laca3',
      'laca4',
      'pizarra1',
      'pizarra2',
      'pizarra3',
      'losa1',
      'losa2',
      'losa3',
      'losa4',
      'oroTemplo',
      'estanque1',
      'estanque2',
      'estanque3',
      'tallo1',
      'tallo2',
      'nubeRosaClara',
      'cumulo1',
      'ventanaLuz',
      'florAmarillaLuz',
      'ocaso1',
      'ocaso2',
      'ocaso3'
    ],
    // [fase, tinte, cielo, brillo]: de día, azul claro de niebla; al atardecer, oro y rosa; de noche, azul hondo
    cielo: [
      [0.0, [110, 130, 210], [10, 16, 40], 0.84],
      [0.08, [255, 200, 190], [96, 110, 160], 0.95],
      [0.13, [245, 236, 230], [128, 168, 196], 1.02],
      [0.18, [240, 246, 255], [124, 170, 200], 1.06],
      [0.42, [245, 248, 255], [118, 166, 198], 1.08],
      [0.48, [255, 226, 190], [150, 160, 180], 1.05],
      [0.515, [255, 196, 146], [240, 172, 124], 1.02],
      [0.56, [236, 162, 170], [166, 100, 134], 0.95],
      [0.62, [140, 140, 215], [26, 32, 80], 0.86],
      [0.68, [110, 130, 210], [10, 16, 40], 0.84],
      [1.0, [110, 130, 210], [10, 16, 40], 0.84]
    ],
    estilo: { satFondo: 1, satObj: 1, satHero: 1, bri: 1.03, con: 1, warm: 0, pastel: 0.03 },
    luz: { noche: 0.5, personaje: 0.8 },
    radio: 999
  }
});
