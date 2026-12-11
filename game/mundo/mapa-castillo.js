/* ---- mapa de arte «El castillo del alba» (referencia: un castillo blanco sobre un meseta rosa, al anochecer) ----
   Una isla flotante con prado ondulado y, al norte, un meseta: por el oeste y el norte cae en acantilado de roca rosa
   con musgo colgando; por el este baja en cuesta suave, y por ella sube un camino claro desde donde apareces hasta la
   puerta. Arriba, el castillo blanco con tejados cónicos azules y un banderín rosa. Agujas de roca rosa en el prado y
   flotando alrededor, cipreses y arbustos redondos oscuros, flores amarillas, nubes rosas y azules alrededor de la
   isla y estrellas de noche. Su paleta y su cielo: azules hondos, rosas y verdes vivos. */
const CAS = {
  x: -2000,
  z: -2000,
  y: 10,
  lado: 64,
  R0: 25.5, // radio del contorno de la isla
  meseta: { x: -2, z: -10, r: 7.5, alto: 8 }, // la meseta del castillo
  // el camino, de la aparición a la puerta (u, v)
  camino: [
    [3, 23],
    [-2.5, 17.5],
    [-1, 12],
    [5, 7.5],
    [9.5, 3],
    [10, -2.5],
    [7, -5.5],
    [2.5, -3.6],
    [-2, -3.2]
  ]
};
const CAS_R = (() => {
  const M = { semilla: 3 };
  return arteContorno(M, CAS.R0, 0.17, 5);
})();
// distancia de (u, v) al camino (y en qué parte de él: 0–1)
function casCamino(u, v) {
  const L = CAS.camino;
  let mejor = Infinity;
  for (let k = 0; k < L.length - 1; k++) {
    const [ax, az] = L[k],
      [bx, bz] = L[k + 1],
      dx = bx - ax,
      dz = bz - az,
      t = clamp(((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz), 0, 1),
      d = Math.hypot(u - ax - dx * t, v - az - dz * t);
    if (d < mejor) mejor = d;
  }
  return mejor;
}
// la meseta: alta dentro de su radio, y cae en acantilado (oeste, norte) o en cuesta suave (este, sur-este)
function casMeseta(u, v) {
  const P = CAS.meseta,
    du = u - P.x,
    dv = v - P.z,
    d = Math.hypot(du, dv),
    a = Math.atan2(dv, du),
    suave = smooth01((Math.cos(a - 0.35) + 0.15) / 0.75), // (hacia el este y el sur-este)
    r = P.r * (1 + 0.1 * (tpMancha(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, 1, 71) - 0.5)),
    ancho = lerp(0.9, 13, suave),
    k = smooth01((r + ancho - d) / ancho);
  return { h: P.alto * Math.pow(k, lerp(1, 1.3, suave)), suave, d, r, ancho, a };
}
function casAltura(u, v) {
  const r = Math.hypot(u, v),
    R = CAS_R(Math.atan2(v, u));
  if (r > R) return null;
  const M = { semilla: 3 },
    canto = smooth01((R - r) / 2.5), // (el borde se redondea hacia abajo)
    lomas = 0.9 + 1.6 * arteRuido(M, u, v, 18, 1) + 0.35 * arteRuido(M, u, v, 5, 7),
    m = casMeseta(u, v);
  let h = Math.max(lomas, m.h + lomas * (1 - smooth01(m.h / 3)));
  // el camino se allana un poco (y se hunde unos centímetros)
  const dc = casCamino(u, v);
  if (dc < 1.6) h -= 0.06 * (1 - dc / 1.6);
  return h * (0.55 + 0.45 * canto) - (1 - canto) * 0.5;
}
let CAS_MAT = null;
function casMaterial(u, v, h, ny) {
  const T = CAS_MAT,
    M = { semilla: 3 },
    dc = casCamino(u, v) + (arteMancha(M, u, v, 1.3, 9) - 0.5) * 0.8;
  if (ny < 0.42) return T.roca;
  if (ny < 0.62) return arteMancha(M, u, v, 2, 4) > 0.4 ? T.musgo : T.roca;
  if (dc < 0.95) return T.camino;
  if (dc < 1.35) return T.borde;
  const mc = casMeseta(u, v);
  if (mc.h > CAS.meseta.alto - 0.6) return arteMancha(M, u, v, 3, 5) > 0.62 ? T.musgo : T.cesped;
  return arteMancha(M, u, v, 6, 11) > 0.66 ? T.flores : T.cesped;
}
CAS_MAT = {
  cesped: terMaterial({
    nombre: 'alba_cesped',
    suelo: [PA.cesped1, PA.cesped2, PA.cesped3, PA.cesped3, PA.cesped4, PA.cesped4, PA.cesped5],
    hierba: 0.6,
    alto: 1.25,
    hierbaRampa: [PA.cesped2, PA.cesped3, PA.cesped4, PA.cesped4, PA.cesped5],
    flores: 0.045,
    florTam: 1.5,
    florRampa: [PA.florAmarilla, PA.florAmarillaLuz, PA.florBlanca, PA.florAzul, PA.florAmarilla]
  }),
  flores: terMaterial({
    nombre: 'alba_flores',
    suelo: [PA.cesped1, PA.cesped2, PA.cesped3, PA.cesped4, PA.cesped4, PA.cesped5],
    hierba: 0.8,
    alto: 1.45,
    hierbaRampa: [PA.cesped2, PA.cesped3, PA.cesped4, PA.cesped5, PA.musgo1],
    flores: 0.2,
    florTam: 1.7,
    florRampa: [PA.florAmarilla, PA.florAmarillaLuz, PA.florAmarilla, PA.florBlanca, PA.florAzul]
  }),
  musgo: terMaterial({
    nombre: 'alba_musgo',
    suelo: [PA.cesped3, PA.musgo1, PA.cesped5, PA.musgo2, PA.cesped6],
    hierba: 0.5,
    hierbaRampa: [PA.musgo1, PA.cesped5, PA.musgo2],
    florRampa: [PA.florBlanca]
  }),
  roca: terMaterial({
    nombre: 'alba_roca',
    suelo: [PA.rocaRosaHonda, PA.rocaRosaSombra, PA.rocaRosaMedia, PA.rocaRosa, PA.rocaRosaLuz],
    hierba: 0,
    hierbaRampa: [PA.musgo1],
    florRampa: [PA.florBlanca]
  }),
  camino: terMaterial({
    nombre: 'alba_camino',
    suelo: [PA.camino3, PA.camino3, PA.camino2, PA.camino2, PA.camino1],
    hierba: 0,
    luz: 0.02,
    hierbaRampa: [PA.cesped5],
    florRampa: [PA.florBlanca]
  }),
  borde: terMaterial({
    nombre: 'alba_borde',
    suelo: [PA.camino3, PA.cesped4, PA.camino2, PA.cesped5],
    hierba: 0.3,
    hierbaRampa: [PA.cesped4, PA.cesped5, PA.cesped6],
    flores: 0.1,
    florTam: 1.3,
    florRampa: [PA.florBlanca, PA.florAmarilla]
  })
};

/* ---------------- prototipos ---------------- */
const CAS_MURO = { r: [PA.muroSombra, PA.muro, PA.muro, PA.muroLuz, PA.muroLuz, PA.muroLuz] },
  CAS_TEJA = { r: [PA.tejado1, PA.tejado2, PA.tejado2, PA.tejado3, PA.tejado4] },
  CAS_ROCA = { r: [PA.rocaRosaHonda, PA.rocaRosaSombra, PA.rocaRosaMedia, PA.rocaRosa, PA.rocaRosaLuz] },
  CAS_ARBUSTO = { r: [PA.arbusto1, PA.arbusto1, PA.arbusto2, PA.arbusto3, PA.arbusto4] };
// un marco que gira lo local (x radial, y arriba, z tangente) hacia el ángulo a
const casEje = a => [
  [Math.cos(a), 0, Math.sin(a)],
  [0, 1, 0],
  [-Math.sin(a), 0, Math.cos(a)]
];
// una torre redonda: fuste, cornisa, almenas y (si tejado) un cono azul con su punta; ventanas en arco
function casTorre(S, B, P, azar, x, z, r, h, { tejado = 0, almenas = true, ventanas = 3, cornisa = 0.22 } = {}) {
  S.lathe([x, -0.3, z], h + 0.3, t => r * (1.04 - 0.06 * t), CAS_MURO, { res: 0.13, bump: [0.025, 3] });
  // la cornisa: un anillo algo más ancho arriba, con su remate
  const rc = r + cornisa;
  S.lathe([x, h - 0.15, z], 0.85, t => rc - (1 - t) * cornisa * 0.6, CAS_MURO, { res: 0.085 });
  if (almenas) {
    const n = Math.max(6, Math.round((TAU * rc) / 0.55));
    for (let k = 0; k < n; k++) {
      if (k % 2) continue;
      const a = (k / n) * TAU;
      S.box([x + Math.cos(a) * (rc - 0.12), h + 0.95, z + Math.sin(a) * (rc - 0.12)], [0.13, 0.26, 0.2], CAS_MURO, {
        ax: casEje(a),
        res: 0.075
      });
    }
  }
  if (tejado) {
    const y0 = h + (almenas ? 0.55 : 0.6);
    S.lathe([x, y0, z], tejado, t => (rc + 0.12) * Math.pow(1 - t, 1.12) + 0.015, CAS_TEJA, {
      res: 0.09,
      bump: [0.02, 6]
    });
    // tejas: anillos de un azul más claro
    for (let f = 0.12; f < 0.9; f += 0.2) {
      const rr = (rc + 0.12) * Math.pow(1 - f, 1.12) + 0.03,
        n = Math.max(5, Math.round((TAU * rr) / 0.12));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + f * 3;
        B.iso(x + Math.cos(a) * rr, y0 + f * tejado, z + Math.sin(a) * rr, 0.035, P(PA.tejado4), 2.6, {});
      }
    }
    S.tube(
      [
        [x, y0 + tejado * 0.95, z],
        [x, y0 + tejado + 0.35, z]
      ],
      0.05,
      0.03,
      { r: [PA.oroTemplo, PA.florAmarillaLuz] },
      { res: 0.03 }
    );
  }
  // ventanas en arco, oscuras, repartidas en altura
  for (let k = 0; k < ventanas; k++) {
    const a = azar() * TAU,
      y = h * (0.3 + (0.55 * (k + azar() * 0.5)) / Math.max(1, ventanas));
    S.box(
      [x + Math.cos(a) * (r + 0.01), y, z + Math.sin(a) * (r + 0.01)],
      [0.06, 0.24, 0.12],
      { r: [PA.ventana] },
      {
        ax: casEje(a),
        res: 0.035
      }
    );
    S.ball(
      [x + Math.cos(a) * (r + 0.01), y + 0.24, z + Math.sin(a) * (r + 0.01)],
      [0.06, 0.12, 0.12],
      { r: [PA.ventana] },
      {
        ax: casEje(a),
        res: 0.035
      }
    );
  }
  // piedras sueltas del muro (manchas más rosadas)
  for (let k = 0, n = Math.round(r * h * 1.1); k < n; k++) {
    const a = azar() * TAU,
      y = azar() * h;
    B.iso(
      x + Math.cos(a) * (r * (1.04 - 0.06 * (y / h)) + 0.02),
      y,
      z + Math.sin(a) * (r * (1.04 - 0.06 * (y / h)) + 0.02),
      0.05 + azar() * 0.03,
      P(azar() < 0.6 ? PA.muroSombra : PA.rocaRosaMedia),
      2.6,
      {}
    );
  }
}
// un lienzo de muralla de (x0, z0) a (x1, z1), con almenas
function casMuro(S, B, P, azar, x0, z0, x1, z1, h, grosor = 0.55) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    a = Math.atan2(z1 - z0, x1 - x0),
    ax = [
      [Math.cos(a), 0, Math.sin(a)],
      [0, 1, 0],
      [-Math.sin(a), 0, Math.cos(a)]
    ],
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  S.box([cx, h / 2 - 0.3, cz], [L / 2, h / 2 + 0.3, grosor / 2], CAS_MURO, { ax, res: 0.13, bump: [0.02, 3] });
  const n = Math.round(L / 0.5);
  for (let k = 0; k < n; k += 2) {
    const t = (k + 0.5) / n - 0.5;
    S.box([cx + Math.cos(a) * L * t, h + 0.22, cz + Math.sin(a) * L * t], [0.13, 0.22, grosor / 2 + 0.02], CAS_MURO, {
      ax,
      res: 0.075
    });
  }
  for (let k = 0, m = Math.round(L * h * 0.8); k < m; k++) {
    const t = azar() - 0.5,
      y = azar() * h,
      s = azar() < 0.5 ? 1 : -1;
    B.iso(
      cx + Math.cos(a) * L * t - Math.sin(a) * (grosor / 2 + 0.02) * s,
      y,
      cz + Math.sin(a) * L * t + Math.cos(a) * (grosor / 2 + 0.02) * s,
      0.05 + azar() * 0.03,
      P(azar() < 0.6 ? PA.muroSombra : PA.rocaRosaMedia),
      2.6,
      {}
    );
  }
}
// el castillo, con la puerta mirando a +z. Su suelo en y = 0 (la meseta)
proto(
  'alba_castillo',
  'decoración',
  ({ S, B, P, azar }) => {
    // muralla (un recinto de 12 × 8) con torrecillas en las esquinas
    const X0 = -6,
      X1 = 6,
      Z0 = -4.2,
      Z1 = 3.6,
      HM = 3.4;
    casMuro(S, B, P, azar, X0, Z1, -1.1, Z1, HM);
    casMuro(S, B, P, azar, 1.1, Z1, X1, Z1, HM);
    casMuro(S, B, P, azar, X0, Z0, X1, Z0, HM);
    casMuro(S, B, P, azar, X0, Z0, X0, Z1, HM);
    casMuro(S, B, P, azar, X1, Z0, X1, Z1, HM);
    // la puerta: un arco en un cuerpo algo más alto, con la hoja de madera oscura
    S.box([0, 2.1, Z1], [1.3, 2.4, 0.42], CAS_MURO, { res: 0.06 });
    for (let k = -2; k <= 2; k += 2) S.box([k * 0.5, 4.75, Z1], [0.16, 0.26, 0.46], CAS_MURO, { res: 0.05 });
    S.box([0, 0.85, Z1 + 0.43], [0.62, 0.95, 0.04], { r: [PA.ventana, 21, 20] }, { res: 0.035 });
    S.ball([0, 1.8, Z1 + 0.43], [0.62, 0.5, 0.05], { r: [PA.ventana, 21] }, { res: 0.035 });
    // torrecillas de las esquinas, con tejado cónico
    casTorre(S, B, P, azar, X0, Z1, 0.85, 5.2, { tejado: 2.4, ventanas: 1 });
    casTorre(S, B, P, azar, X1, Z1, 0.75, 6, { tejado: 2.6, ventanas: 1 });
    casTorre(S, B, P, azar, X1, Z0, 0.9, 6.8, { tejado: 2.8, ventanas: 2 });
    casTorre(S, B, P, azar, X0, Z0, 0.8, 4.6, { tejado: 0, ventanas: 1 });
    // la casa grande de dentro, con tejado a dos aguas azul
    S.box([1.6, 2.6, -1.2], [2.6, 2.9, 1.7], CAS_MURO, { res: 0.13, bump: [0.02, 3] });
    S.extrude(
      [
        [
          [-2.95, 0],
          [2.95, 0],
          [0, 2.3]
        ]
      ],
      [1.6, 5.45, -1.2],
      3.9,
      CAS_TEJA,
      {
        res: 0.09,
        ax: [
          [0, 0, 1],
          [0, 1, 0],
          [1, 0, 0]
        ]
      }
    );
    for (let k = 0; k < 4; k++) S.box([0 + k * 1.1, 3.6, 0.52], [0.1, 0.28, 0.04], { r: [PA.ventana] }, { res: 0.035 });
    // la torre del homenaje: alta y estrecha, con su cono y el banderín
    casTorre(S, B, P, azar, -2.6, -1.6, 1.45, 12.5, { tejado: 4.6, ventanas: 5, cornisa: 0.28 });
    // una torrecilla pegada a ella, más baja
    casTorre(S, B, P, azar, -1.1, -0.2, 0.55, 8.2, { tejado: 1.8, ventanas: 1, cornisa: 0.14 });
    // la segunda torre: ancha, almenada, sin tejado
    casTorre(S, B, P, azar, 3.4, -2.6, 1.6, 9, { tejado: 0, ventanas: 4, cornisa: 0.3 });
    // el banderín rosa (una cinta con cola de golondrina) en lo alto del homenaje
    const top = 12.5 + 0.55 + 4.6 + 0.3;
    S.tube(
      [
        [-2.6, top - 0.2, -1.6],
        [-2.6, top + 1.4, -1.6]
      ],
      0.035,
      0.025,
      { r: [PA.oroTemplo, PA.florAmarillaLuz] },
      { res: 0.03 }
    );
    for (let k = 0; k < 90; k++) {
      const t = k / 90,
        x = -2.6 + t * 1.9,
        ola = Math.sin(t * 7) * 0.12,
        ancho = 0.32 * (1 - t * 0.35);
      for (let j = 0; j < 4; j++) {
        const s = (j / 3 - 0.5) * ancho;
        if (t > 0.82 && Math.abs(s) < (t - 0.82) * 1.2) continue; // (la cola partida)
        B.iso(x, top + 1.15 + s + ola * 0.4, -1.6 + ola, 0.045, P(j === 0 ? PA.nubeRosaClara : PA.banderin), 2.6, {});
      }
    }
    // hiedra y musgo trepando por la base de la muralla
    for (let k = 0; k < 420; k++) {
      const lado = (azar() * 4) | 0,
        t = azar(),
        x = lado < 2 ? lerp(X0, X1, t) : lado === 2 ? X0 : X1,
        z = lado === 0 ? Z1 + 0.29 : lado === 1 ? Z0 - 0.29 : lerp(Z0, Z1, t),
        y = Math.pow(azar(), 2.4) * HM * 0.8;
      B.iso(
        x + (lado === 2 ? -0.29 : lado === 3 ? 0.29 : 0),
        y,
        z,
        0.05 + azar() * 0.03,
        P(azar() < 0.5 ? PA.musgo1 : PA.cesped4),
        2.6,
        {}
      );
    }
  },
  {
    choque: {
      cajas: [
        [-6.4, 6.4, -4.6, 4.05],
        [-4.1, -1.1, -3.1, -0.1]
      ],
      alto: 12
    }
  }
);
// las ventanas encendidas de noche (aparte, para que solo brillen de noche: mundo/mapa-castillo.js, casPaso)
proto(
  'alba_castillo_luces',
  'decoración',
  () => {
    const L = [],
      luz = (x, y, z, s) => {
        L.push([x, y, z, s, s * 1.8, s, PACK_TODO[PA.ventanaLuz], 1, 32]);
        L.push([x, y, z, s * 2.6, s * 3, s * 2.6, PACK_TODO[PA.florAmarillaLuz], 0.18, 32]);
      };
    for (let k = 0; k < 4; k++) luz(0 + k * 1.1, 3.6, 0.56, 0.06);
    for (const [x, z, r, h, n] of [
      [-2.6, -1.6, 1.45, 12.5, 5],
      [3.4, -2.6, 1.6, 9, 3]
    ])
      for (let k = 0; k < n; k++) {
        const a = 0.6 + k * 1.3,
          y = h * (0.3 + (0.55 * k) / n);
        luz(x + Math.cos(a) * (r + 0.04), y, z + Math.sin(a) * (r + 0.04), 0.07);
      }
    luz(0, 1.2, 4.08, 0.12);
    return L;
  },
  { crudo: true, choque: false, luz: { y: 3, r: 9, color: [1, 0.75, 0.45], k: 1.1, parpadeo: 0.05 } }
);
// mesetas rosas: columnas de roca redondeada con musgo arriba que cuelga (el acantilado de la meseta y las agujas)
for (const [v, alto, ancho, musgo] of [
  [1, 9, 1.8, true],
  [2, 8, 2.3, true],
  [3, 10.5, 1.5, true],
  [4, 4.5, 1.4, false],
  [5, 6.5, 1.1, true]
])
  proto(
    `alba_penasco_${v}`,
    'roca',
    ({ S, B, P, azar }) => {
      const g = S.grp(0.35);
      // bloques apilados que se estrechan, un poco torcidos
      for (let k = 0, y = -0.4; y < alto; k++) {
        const t = y / alto,
          w = ancho * (1.05 - 0.4 * t) * (0.85 + azar() * 0.3),
          hh = 0.9 + azar() * 1.3,
          ox = (azar() - 0.5) * ancho * 0.3,
          oz = (azar() - 0.5) * ancho * 0.3;
        S.box([ox, y + hh / 2, oz], [w, hh / 2 + 0.25, w * (0.75 + azar() * 0.3)], CAS_ROCA, {
          ...g,
          rd: Math.min(w, hh) * 0.45,
          res: 0.15,
          bump: [0.07, 2.4],
          ax: casEje(azar() * 0.5)
        });
        y += hh;
      }
      // grietas: líneas de puntos más oscuras, hacia abajo
      for (let k = 0; k < 10; k++) {
        const a = azar() * TAU,
          y0 = azar() * alto * 0.9;
        for (let s = 0; s < 14; s++) {
          const y = y0 - s * 0.12,
            w = ancho * (1.05 - 0.4 * (y / alto)) + 0.06;
          B.iso(Math.cos(a) * w, y, Math.sin(a) * w * 0.85, 0.035, P(PA.rocaRosaHonda), 2.6, {});
        }
      }
      if (!musgo) return;
      // musgo encima y chorreando por los lados
      const top = alto + 0.1,
        wt = ancho * 0.7;
      S.ball(
        [0, top, 0],
        [wt * 1.05, 0.35, wt * 0.95],
        { r: [PA.cesped4, PA.musgo1, PA.cesped5, PA.musgo2, PA.cesped6] },
        {
          res: 0.1,
          bump: [0.05, 5]
        }
      );
      for (let k = 0; k < 90; k++) {
        const a = azar() * TAU,
          largo = 0.3 + Math.pow(azar(), 2) * alto * 0.45;
        for (let s = 0; s < largo / 0.08; s++) {
          const y = top - 0.1 - s * 0.08,
            w = ancho * (1.05 - 0.4 * (y / alto)) * (0.95 + azar() * 0.05) + 0.07;
          B.iso(
            Math.cos(a) * w,
            y,
            Math.sin(a) * w * 0.85,
            0.055 * (1 - (s * 0.08) / largo / 2),
            P(s * 0.08 > largo * 0.7 ? PA.musgo2 : PA.musgo1),
            2.6,
            {}
          );
        }
      }
    },
    { choque: { r: ancho * 0.85 } }
  );
// cipreses: husos verde oscuro, altos
for (const [v, h] of [
  [1, 3.4],
  [2, 4.6]
])
  proto(`alba_cipres_${v}`, 'árbol', ({ S }) => {
    S.tube(
      [
        [0, -0.05, 0],
        [0, h * 0.3, 0]
      ],
      0.12,
      0.08,
      { r: [20, 21] },
      { res: 0.04 }
    );
    S.lathe(
      [0, h * 0.12, 0],
      h * 0.88,
      t => (h * 0.2 + 0.18) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8) + 0.02,
      {
        r: [PA.arbusto1, PA.cesped1, PA.cesped2, PA.arbusto4, PA.cesped3]
      },
      { res: 0.095, bump: [0.09, 4] }
    );
  });
// arbustos redondos oscuros (matas de bolas) y un árbol de copa redonda
for (const [v, n, r] of [
  [1, 3, 0.55],
  [2, 5, 0.75],
  [3, 8, 0.95]
])
  proto(`alba_arbusto_${v}`, 'árbol', ({ S, azar }) => {
    const g = S.grp(0.25);
    for (let k = 0; k < n; k++) {
      const a = azar() * TAU,
        d = k ? r * (0.35 + azar() * 0.5) : 0,
        rr = r * (k ? 0.55 + azar() * 0.35 : 0.85);
      S.ball([Math.cos(a) * d, rr * 0.85 + (k ? azar() * r * 0.4 : 0), Math.sin(a) * d], rr, CAS_ARBUSTO, {
        ...g,
        res: 0.085,
        bump: [0.06, 6]
      });
    }
  });
proto('alba_arbol_1', 'árbol', ({ S, azar }) => {
  S.tube(
    [
      [0, -0.05, 0],
      [0.05, 1.1, 0.02],
      [0.12, 1.6, -0.05]
    ],
    0.16,
    0.08,
    { r: [20, 21] },
    { res: 0.04 }
  );
  const g = S.grp(0.3);
  for (let k = 0; k < 7; k++) {
    const a = azar() * TAU,
      d = k ? 0.5 + azar() * 0.4 : 0;
    S.ball([Math.cos(a) * d, 1.9 + azar() * 0.5, Math.sin(a) * d], 0.6 + azar() * 0.35, CAS_ARBUSTO, {
      ...g,
      res: 0.09,
      bump: [0.07, 6]
    });
  }
});
// cantos rosas redondeados en el prado
for (const [v, r] of [
  [1, 0.35],
  [2, 0.6],
  [3, 0.95]
])
  proto(`alba_canto_${v}`, 'roca', ({ S, azar }) => {
    S.box([0, r * 0.35, 0], [r, r * 0.55, r * (0.7 + azar() * 0.3)], CAS_ROCA, {
      rd: r * 0.45,
      res: Math.max(0.035, r * 0.08),
      bump: [r * 0.06, 3],
      ax: casEje(azar() * 2)
    });
  });
// flor amarilla grande (como la de delante del cuadro): cinco pétalos y el centro rojo
proto(
  'alba_flor',
  'decoración',
  () => {
    const L = [];
    L.push([0, 0.12, 0, 0.012, 0.12, 0.012, PACK_TODO[PA.cesped3], 1, 0]);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      L.push([Math.cos(a) * 0.075, 0.25, Math.sin(a) * 0.075, 0.07, 0.02, 0.07, PACK_TODO[PA.florAmarilla], 1, 0]);
    }
    L.push([0, 0.265, 0, 0.035, 0.02, 0.035, PACK_TODO[PA.florRojo], 1, 0]);
    return L;
  },
  { crudo: true, choque: false }
);
// nubes del alba: bolas blandas, azuladas arriba y rosas abajo (las ilumina el sol bajo)
for (const [v, n, ancho] of [
  [1, 7, 7],
  [2, 10, 11],
  [3, 5, 5]
])
  proto(
    `alba_nube_${v}`,
    'decoración',
    ({ azar }) => {
      const L = [],
        bolas = [];
      for (let k = 0; k < n; k++)
        bolas.push([
          (k / (n - 1) - 0.5) * ancho + (azar() - 0.5) * 1.5,
          azar() * 1.2,
          (azar() - 0.5) * ancho * 0.35,
          1.2 + azar() * 1.4
        ]);
      for (const [bx, by, bz, br] of bolas)
        for (let s = 0; s < 90; s++) {
          const u = azar() * 2 - 1,
            a = azar() * TAU,
            q = Math.sqrt(1 - u * u),
            d = Math.pow(azar(), 0.5) * br,
            y = by + u * d * 0.6,
            abajo = y < by - br * 0.15;
          if (y < -0.2) continue;
          const c = abajo
            ? azar() < 0.7
              ? PA.nubeRosa
              : PA.nubeRosaHonda
            : y > by + br * 0.3
              ? azar() < 0.6
                ? PA.nubeAzul
                : PA.nubeRosaClara
              : azar() < 0.5
                ? PA.nubeAzul
                : PA.nubeRosa;
          L.push([bx + Math.cos(a) * q * d, y, bz + Math.sin(a) * q * d * 0.7, 0.5, 0.3, 0.5, PACK_TODO[c], 0.55, 0]);
        }
      return L;
    },
    { crudo: true, choque: false }
  );
// estrellas: puntos que brillan y algunas de cuatro puntas (solo de noche: casPaso)
proto(
  'alba_estrellas',
  'decoración',
  ({ azar }) => {
    const L = [];
    for (let k = 0; k < 260; k++) {
      const a = azar() * TAU,
        e = 0.25 + azar() * 1.1,
        R = 95,
        x = Math.cos(a) * Math.cos(e) * R,
        y = Math.sin(e) * R * 0.8,
        z = Math.sin(a) * Math.cos(e) * R,
        s = 0.12 + azar() * 0.18,
        c = PACK_TODO[azar() < 0.8 ? PA.muroLuz : PA.nubeRosaClara];
      L.push([x, y, z, s, s, s, c, 1, 32]);
      if (azar() < 0.12) {
        L.push([x, y, z, s * 5, s * 0.6, s * 0.6, c, 0.9, 32]);
        L.push([x, y, z, s * 0.6, s * 5, s * 0.6, c, 0.9, 32]);
      }
    }
    return L;
  },
  { crudo: true, choque: false }
);
arteProtoPanza('alba_panza', {
  R: a => CAS_R(a) - 0.4,
  alto: 22,
  capas: [
    [PA.rocaRosaSombra, PA.rocaRosaMedia, PA.rocaRosa, PA.rocaRosaLuz],
    [PA.rocaRosaHonda, PA.rocaRosaSombra, PA.rocaRosaMedia, PA.rocaRosa],
    [PA.muroOscuro, PA.rocaRosaHonda, PA.rocaRosaSombra, PA.rocaRosaMedia],
    [PA.cieloHondo, PA.muroOscuro, PA.rocaRosaHonda, PA.rocaRosaSombra]
  ],
  cuelga: { n: 800, largo: [0.12, 1.8], cols: [PA.cesped4, PA.cesped3, PA.musgo1, PA.cesped2, PA.musgo1] }
});

/* ---------------- el mapa ---------------- */
// piezas del terreno: agujas y mesetas, árboles y arbustos, cantos, flores
function casPiezas(M, c, x0, z0) {
  const P = CAS.meseta,
    libre = (x, z, m = 1.5) => {
      const u = x - M.x,
        v = z - M.z;
      return arteDentro(M, u, v, m) && casCamino(u, v) > 1.8 && Math.hypot(u - P.x, v - P.z) > P.r + 1.2;
    };
  // el acantilado de la meseta: mesetas al pie, por donde cae en pared
  const n = 20;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU,
      m = casMeseta(P.x + Math.cos(a) * (P.r + 1), P.z + Math.sin(a) * (P.r + 1));
    if (m.suave > 0.35) continue;
    const d = m.r + m.ancho * 0.45 + 0.4,
      x = M.x + P.x + Math.cos(a) * d,
      z = M.z + P.z + Math.sin(a) * d;
    if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA || !arteDentro(M, x - M.x, z - M.z, 0.5))
      continue;
    c.piezas.push({
      proto: `alba_penasco_${1 + (k % 3)}`,
      x,
      z,
      dy: -1.2,
      giro: a,
      escala: 0.85 + tpAzar(k, 3, 77) * 0.25
    });
  }
  instPiezas(M, c, x0, z0, {
    casilla: 7,
    prob: 0.32,
    protos: ['alba_arbusto_1', 'alba_arbusto_2', 'alba_arbusto_3', 'alba_cipres_1', 'alba_arbol_1'],
    escala: [0.8, 1.3],
    ok: (x, z) => libre(x, z, 2)
  });
  instPiezas(M, c, x0, z0, {
    casilla: 5,
    prob: 0.35,
    protos: ['alba_canto_1', 'alba_canto_1', 'alba_canto_2', 'alba_canto_3'],
    escala: [0.7, 1.4],
    sal: 2,
    ok: (x, z) => libre(x, z, 1)
  });
  instPiezas(M, c, x0, z0, {
    casilla: 1.7,
    prob: 0.25,
    protos: ['alba_flor'],
    escala: [0.8, 1.6],
    sal: 4,
    ok: (x, z) => libre(x, z, 0.8) && arteMancha(M, x - M.x, z - M.z, 6, 11) > 0.58
  });
  // agujas del prado, en sitios fijos (como las del cuadro, a los lados)
  for (const [u, v, p, e, g] of [
    [-17, 4, 3, 1, 0.3],
    [-14.5, 8.5, 5, 0.9, 1.2],
    [18.5, -3, 3, 0.95, 2],
    [15, 13, 4, 1, 0.7],
    [-6, -21, 5, 1.1, 2.5],
    [12, -14, 1, 0.8, 1.6]
  ]) {
    const x = M.x + u,
      z = M.z + v;
    if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA) continue;
    c.piezas.push({ proto: `alba_penasco_${p}`, x, z, dy: -0.4, giro: g, escala: e });
  }
  // cipreses junto al pie del meseta y del camino
  for (const [u, v, p, e] of [
    [-4.2, 1.5, 2, 1.1],
    [-6, 3, 1, 0.9],
    [5, -1, 2, 0.95],
    [12.5, 5.5, 1, 1],
    [-9.5, 12, 2, 1.15],
    [7, 14, 1, 0.9]
  ]) {
    const x = M.x + u,
      z = M.z + v;
    if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA) continue;
    c.piezas.push({ proto: `alba_cipres_${p}`, x, z, dy: -0.05, giro: u, escala: e });
  }
}
// focos de bichos: conejos en el prado
function casCosas(M, c, x0, z0) {
  for (const [n, [u, v]] of [
    [6, 12],
    [-10, -2]
  ].entries()) {
    const x = M.x + u,
      z = M.z + v;
    if (x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA)
      c.cosas.push({
        tipo: 'mobs',
        id: `alba-conejos-${n}`,
        mob: 'animal',
        x,
        z,
        r: 5,
        max: 2,
        cada: 9999,
        opc: { especie: 'conejo' }
      });
  }
}
function casEntidades(M) {
  const P = CAS.meseta,
    L = [
      {
        id: 'alba-castillo',
        proto: 'alba_castillo',
        pos: [M.x + P.x, M.y + P.alto - 0.08, M.z + P.z],
        giro: 0,
        escala: 1
      },
      {
        id: 'alba-luces',
        proto: 'alba_castillo_luces',
        pos: [M.x + P.x, M.y + P.alto - 0.08, M.z + P.z],
        giro: 0,
        escala: 1
      },
      { id: 'alba-panza', proto: 'alba_panza', pos: [M.x, M.y - 0.3, M.z], giro: 0, escala: 1 },
      { id: 'alba-estrellas', proto: 'alba_estrellas', pos: [M.x, M.y, M.z], giro: 0, escala: 1 }
    ];
  // agujas que flotan alrededor de la isla, a varias alturas
  for (const [k, [a, d, y, p, e]] of [
    [0.4, 44, 2, 1, 1.4],
    [1.5, 52, 7, 3, 1.2],
    [2.6, 47, -4, 2, 1.6],
    [3.7, 58, 10, 5, 1.8],
    [4.7, 42, -1, 1, 1.1],
    [5.6, 55, 4, 3, 1.5]
  ].entries()) {
    const x = M.x + Math.cos(a) * d,
      z = M.z + Math.sin(a) * d;
    L.push({ id: `alba-aguja-${k}`, proto: `alba_penasco_${p}`, pos: [x, M.y + y, z], giro: a * 3, escala: e });
    L.push({
      id: `alba-aguja-panza-${k}`,
      proto: 'alba_canto_3',
      pos: [x, M.y + y - 0.9 * e, z],
      giro: a,
      escala: e * 2.2,
      eje: [1, 1.6, 1]
    });
  }
  // nubes alrededor y por debajo
  for (const [k, [a, d, y, p, e]] of [
    [0.1, 60, -6, 2, 2.2],
    [0.9, 70, 6, 1, 2],
    [1.8, 64, -12, 2, 2.6],
    [2.4, 75, 14, 3, 2.2],
    [3.2, 62, -3, 1, 2.4],
    [4.1, 72, 9, 2, 2.2],
    [5.0, 66, -9, 3, 2.6],
    [5.8, 74, 2, 1, 2.2],
    [0.5, 30, -24, 2, 2.4],
    [3.6, 34, -27, 1, 2.6]
  ].entries())
    L.push({
      id: `alba-nube-${k}`,
      proto: `alba_nube_${p}`,
      pos: [M.x + Math.cos(a) * d, M.y + y, M.z + Math.sin(a) * d],
      giro: -a + Math.PI / 2,
      escala: e
    });
  return L;
}
// de noche, las estrellas y las ventanas encendidas; motas claras que flotan; las nubes se mecen despacio
function casPaso(M, dt) {
  const noche = WX.day > 0.55 || WX.day < 0.1,
    tarde = noche || (WX.day > 0.47 && WX.day < 0.6),
    est = ENTS.get('alba-estrellas'),
    luz = ENTS.get('alba-luces');
  if (est && est.visible !== tarde) entCambiar(est.id, { visible: tarde });
  if (luz && luz.visible !== noche) entCambiar(luz.id, { visible: noche });
  M.tMotas = (M.tMotas || 0) - dt;
  if (M.tMotas > 0) return;
  M.tMotas = 0.09;
  const a = Math.random() * TAU,
    r = 2 + Math.random() * 10,
    p = [hero.x + Math.cos(a) * r, hero.y + 0.5 + Math.random() * 4, hero.z + Math.sin(a) * r];
  fx(
    p,
    [0.3 + Math.random() * 0.3, -0.05 + Math.random() * 0.1, (Math.random() - 0.5) * 0.3],
    4,
    [39, 58, 38],
    0,
    0,
    0.25,
    1.8,
    FXM.DERIVA | FXM.TITILA,
    0.8,
    1.2,
    0.3
  );
}

mapaArte('castillo', {
  nombre: 'El castillo del alba',
  x: CAS.x,
  z: CAS.z,
  y: CAS.y,
  lado: CAS.lado,
  semilla: 3,
  canto: 1.4,
  altura: casAltura,
  material: casMaterial,
  piezas: casPiezas,
  cosas: casCosas,
  entidades: casEntidades,
  paso: casPaso,
  aparicion: [-1.5, 17],
  sitios: { puerta: [-2, -4.6], meseta: [3, -9], borde: [-20, 6] },
  ruta: CAS.camino,
  arte: {
    paleta: [
      'cieloNoche',
      'cieloHondo',
      'cieloAzul',
      'cieloMedio',
      'cieloClaro',
      'nubeAzul',
      'nubeRosa',
      'nubeRosaClara',
      'nubeRosaHonda',
      'muroLuz',
      'muro',
      'muroSombra',
      'muroHondo',
      'muroOscuro',
      'tejado1',
      'tejado2',
      'tejado3',
      'tejado4',
      'ventana',
      'ventanaLuz',
      'banderin',
      'rocaRosaLuz',
      'rocaRosa',
      'rocaRosaMedia',
      'rocaRosaSombra',
      'rocaRosaHonda',
      'cesped1',
      'cesped2',
      'cesped3',
      'cesped4',
      'cesped5',
      'cesped6',
      'musgo1',
      'musgo2',
      'arbusto1',
      'arbusto2',
      'arbusto3',
      'arbusto4',
      'camino1',
      'camino2',
      'camino3',
      'florAmarilla',
      'florAmarillaLuz',
      'florBlanca',
      'florAzul',
      'florRojo'
    ],
    // [fase, tinte, cielo, brillo]: de noche azul marino; al alba y al atardecer, azul con luz rosada
    cielo: [
      [0.0, [120, 135, 215], [14, 22, 60], 0.86],
      [0.08, [250, 200, 215], [52, 64, 150], 0.96],
      [0.13, [255, 228, 232], [70, 96, 196], 1.03],
      [0.18, [255, 250, 246], [62, 92, 196], 1.08],
      [0.42, [255, 250, 240], [58, 84, 184], 1.1],
      [0.48, [255, 228, 228], [64, 78, 178], 1.07],
      [0.52, [255, 205, 214], [78, 74, 170], 1.02],
      [0.6, [170, 160, 232], [32, 40, 110], 0.9],
      [0.68, [120, 135, 215], [14, 22, 60], 0.86],
      [1.0, [120, 135, 215], [14, 22, 60], 0.86]
    ],
    estilo: { satFondo: 1, satObj: 1, satHero: 1, bri: 1.05, con: 0.95, warm: 0, pastel: 0.04 },
    luz: { noche: 0.55, personaje: 0.8 },
    radio: 999
  }
});
