/* ---- mapa de arte «Huerto de la mano» (sin imagen propia: un intento de llegar a mucho detalle con el escultor del
   motor) ----
   Una isla flotante con un huerto viejo de perales. En medio sale del suelo una mano de piedra gigante, con la palma
   hacia ti, que sostiene un astrolabio de latón y verdín. Raíces y hiedra trepan por la piedra. Una senda
   de losas sube desde donde apareces. Alrededor, el mar de nubes y unos cúmulos en un cielo de pergamino.
   Cómo se hace el detalle (todo con el escultor del motor, S.*):
   - SDF: formas que se funden (grupos de S.grp), cortes en negativo (grietas) y relieve (bump);
   - calcas / pintar encima: tex (punteado de la piedra), wear (aristas claras), grime (lo hundido se ensucia de verde),
     top (musgo y hojas en lo que mira arriba);
   - spaghetti: hojas (leaf) sobre las copas y la hiedra, y raíces y ramas como tubos finos. */
const HUE = {
  x: -2800,
  z: -2600,
  y: 12,
  lado: 64,
  R0: 25,
  mano: { x: 0, z: -5 }, // la mano (la palma mira a +z)
  custodio: { x: -14, z: 9 }, // su túmulo (en un claro al oeste, mirando a la senda)
  senda: [
    [0.5, 21],
    [-1.6, 15],
    [0.8, 9.5],
    [0.2, 2.6]
  ]
};
const HUE_SEMILLA = 11;
const HUE_R = (() => arteContorno({ semilla: HUE_SEMILLA }, HUE.R0, 0.13, 3))();
// los perales: [u, v, variante, giro, escala]
const HUE_PERALES = [
  [-9, -9, 1, 0.3, 1.1],
  [9.5, -10, 2, 1.7, 1.05],
  [-13, 2, 3, 2.4, 0.95],
  [12.5, 1, 1, 4.1, 1],
  [-6.5, 10, 2, 5.2, 0.85],
  [8, 12, 3, 0.9, 0.9],
  [-1, -16.5, 3, 3.3, 1.15],
  [-15.5, -8, 2, 1.1, 0.8],
  [16, -6, 3, 2.2, 0.85]
];
const hueHash = (x, y, z) => {
  const v = Math.sin(Math.floor(x) * 127.1 + Math.floor(y) * 311.7 + Math.floor(z) * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function hueSenda(u, v) {
  const L = HUE.senda;
  let mejor = Infinity;
  for (let k = 0; k < L.length - 1; k++) {
    const [ax, az] = L[k],
      [bx, bz] = L[k + 1],
      dx = bx - ax,
      dz = bz - az,
      t = clamp(((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz), 0, 1);
    mejor = Math.min(mejor, Math.hypot(u - ax - dx * t, v - az - dz * t));
  }
  return mejor;
}
function hueAltura(u, v) {
  const r = Math.hypot(u, v),
    R = HUE_R(Math.atan2(v, u));
  if (r > R) return null;
  const M = { semilla: HUE_SEMILLA },
    canto = smooth01((R - r) / 2.4),
    dm = Math.hypot(u - HUE.mano.x, v - HUE.mano.z),
    monte = 0.84 * Math.pow(smooth01(1 - dm / 9), 1.3),
    ondas = 0.6 + 0.8 * arteRuido(M, u, v, 16, 1) + 0.25 * arteRuido(M, u, v, 5, 5);
  let h = ondas + monte;
  const ds = hueSenda(u, v);
  if (ds < 1.1) h -= 0.06 * (1 - ds / 1.1);
  return h * (0.6 + 0.4 * canto) - (1 - canto) * 0.7;
}
let HUE_MAT = null;
function hueMaterial(u, v, h, ny) {
  const T = HUE_MAT,
    M = { semilla: HUE_SEMILLA },
    ds = hueSenda(u, v) + (arteMancha(M, u, v, 1.2, 9) - 0.5) * 0.5;
  if (ny < 0.5) return T.tierra;
  if (ds < 0.55) return T.senda;
  if (ds < 1) return T.pisado;
  // bajo los perales, sombra y hojarasca
  for (const [x, z, , , e] of HUE_PERALES) if (Math.hypot(u - x, v - z) < 3.2 * e) return T.sombra;
  const m = arteMancha(M, u, v, 6, 13);
  if (m > 0.68) return T.flores;
  return T.prado;
}
HUE_MAT = {
  prado: terMaterial({
    nombre: 'huer_prado',
    brizna: 0.7,
    suelo: [PA.salvia2, PA.salvia3, PA.salvia3, PA.salvia4, PA.salvia4],
    hierba: 0.9,
    alto: 0.75,
    hierbaRampa: [PA.salvia2, PA.salvia3, PA.salvia4, PA.salvia5, PA.salvia6],
    flores: 0.05,
    florTam: 0.9,
    florRampa: [PA.florBlanca, PA.florBlanca, PA.florRosa, PA.peraRosa, PA.pera3]
  }),
  flores: terMaterial({
    nombre: 'huer_flores',
    brizna: 0.7,
    suelo: [PA.salvia2, PA.salvia3, PA.salvia4, PA.salvia4, PA.salvia5],
    hierba: 0.95,
    alto: 0.85,
    hierbaRampa: [PA.salvia3, PA.salvia4, PA.salvia4, PA.salvia5, PA.salvia6],
    flores: 0.26,
    florTam: 0.95,
    florRampa: [PA.florBlanca, PA.florRosa, PA.florBlanca, PA.peraRosa, PA.florAmarillaLuz, PA.florBlanca]
  }),
  sombra: terMaterial({
    nombre: 'huer_sombra',
    brizna: 0.7,
    suelo: [PA.salvia1, PA.corteza2, PA.salvia2, PA.corteza3, PA.salvia3],
    hierba: 0.6,
    alto: 0.8,
    hierbaRampa: [PA.salvia1, PA.salvia2, PA.salvia3, PA.salvia4],
    flores: 0.08,
    florTam: 1.1,
    florRampa: [PA.pera2, PA.peraRosa, PA.florBlanca]
  }),
  pisado: terMaterial({
    nombre: 'huer_pisado',
    brizna: 0.7,
    suelo: [PA.corteza3, PA.salvia3, PA.corteza4, PA.salvia4, PA.marmol2],
    hierba: 0.4,
    alto: 0.6,
    hierbaRampa: [PA.salvia3, PA.salvia4, PA.salvia5],
    flores: 0.05,
    florTam: 1.1,
    florRampa: [PA.florBlanca]
  }),
  senda: terMaterial({
    nombre: 'huer_senda',
    suelo: [PA.corteza3, PA.corteza4, PA.corteza4, PA.marmol2, PA.marmol3],
    hierba: 0.05,
    luz: 0.03,
    hierbaRampa: [PA.salvia4],
    florRampa: [PA.florBlanca]
  }),
  tierra: terMaterial({
    nombre: 'huer_tierra',
    suelo: [PA.corteza2, PA.corteza3, PA.corteza3, PA.corteza4],
    hierba: 0.25,
    hierbaRampa: [PA.salvia2, PA.salvia3],
    florRampa: [PA.florBlanca]
  })
};

/* ---------------- materiales del escultor ---------------- */
// mármol viejo: aristas más claras (wear), lo hundido sucio de verde (grime), musgo con hojitas en lo que mira arriba
// (top + leaf) y un punteado fino pintado encima (tex), como la piedra de un grabado
// hojas de tamaño fijo y pequeño (las de por defecto crecen con la resolución y llegan a 20 cm): así todo el mapa tiene
// splats del mismo orden que la isla (2–5 cm) y las copas no «saltan» al reordenarse
const HUE_HOJA = { l: 0.085, w: 0.045 },
  HUE_HOJA_MUSGO = { l: 0.045, w: 0.025 };
const HUE_MARMOL = {
    r: [PA.marmol1, PA.marmol2, PA.marmol2, PA.marmol3, PA.marmol3, PA.marmol4, PA.marmol4, PA.marmol5],
    wear: { t: 0.25 },
    grime: { ramp: [PA.salvia2, PA.salvia3, PA.salvia3, PA.salvia4], from: 0.3, to: 0.6 },
    top: { min: 0.66, r: [PA.salvia2, PA.salvia3, PA.salvia4, PA.salvia5, PA.salvia6], leaf: HUE_HOJA_MUSGO },
    tex: (x, y, z, ny, t) => {
      const h = hueHash(x * 13, y * 13, z * 13);
      return h < 0.07 ? (t > 0.5 ? PA.marmol2 : PA.marmol1) : h > 0.975 ? PA.marmol5 : undefined;
    }
  },
  HUE_CORTEZA = {
    r: [PA.corteza1, PA.corteza2, PA.corteza2, PA.corteza3, PA.corteza3, PA.corteza4],
    wear: { t: 0.2 },
    root: 0.25,
    top: { min: 0.8, r: [PA.salvia3, PA.salvia4, PA.salvia5] }
  },
  HUE_COPA = {
    r: [PA.salvia1, PA.salvia2, PA.salvia2, PA.salvia3, PA.salvia3, PA.salvia4, PA.salvia5, PA.salvia6],
    leaf: HUE_HOJA
  },
  HUE_HIEDRA = { r: [PA.salvia1, PA.salvia2, PA.salvia3, PA.salvia4, PA.salvia5], leaf: HUE_HOJA },
  HUE_LATON = {
    r: [PA.laton1, PA.laton2, PA.laton2, PA.laton3, PA.laton3, PA.laton4],
    wear: { t: 0.3 },
    grime: { ramp: [PA.verdin1, PA.verdin2, PA.verdin3], from: 0.25, to: 0.55 },
    gloss: { c: PA.perg1, at: 0.96 }
  },
  HUE_VERDIN = { r: [PA.verdin1, PA.verdin2, PA.verdin2, PA.verdin3, PA.verdin3, PA.salvia5], wear: { t: 0.3 } };

/* ---------------- prototipos ---------------- */
// la mano: el antebrazo sale del suelo casi recto y la mano se dobla hacia atrás en la muñeca, con la palma mirando
// hacia arriba y adelante, como quien sostiene una esfera; los dedos se abren en abanico y se curvan alrededor del
// astrolabio. Antebrazo, palma y falanges se solapan para cerrar las juntas en movimiento.
const HUE_MUNECA = [0, 2.3, -0.3],
  HUE_INCL = 0.6,
  // ejes de la mano: X (del índice al meñique), Y (de la muñeca a los dedos), Z (hacia donde mira la palma)
  HUE_EJES = [
    [1, 0, 0],
    [0, Math.cos(HUE_INCL), -Math.sin(HUE_INCL)],
    [0, Math.sin(HUE_INCL), Math.cos(HUE_INCL)]
  ],
  hueEnMano = ([x, y, z]) => {
    const [X, Y, Z] = HUE_EJES,
      W = HUE_MUNECA;
    return [0, 1, 2].map(i => W[i] + x * X[i] + y * Y[i] + z * Z[i]);
  },
  // el centro del astrolabio, en el hueco de la palma
  HUE_ASTRO = hueEnMano([0, 1.75, 1.95]);
proto(
  'huer_mano',
  'decoración',
  ({ S, azar }) => {
    const g = S.grp(0.22),
      o = { ...g, res: 0.07, bump: [0.035, 3] },
      eje = HUE_EJES;
    // antebrazo
    S.tube(
      [
        [0, -2.2, -0.65],
        [0, 0.6, -0.45],
        [0, 2.1, -0.32]
      ],
      1.26,
      1.04,
      HUE_MARMOL,
      { ...o, res: 0.09 }
    );
    // grietas: surcos finos en negativo que bajan por el antebrazo
    for (let k = 0; k < 6; k++) {
      const a = -1.2 + azar() * 2.4,
        y0 = -1.2 + azar() * 2.6,
        pts = [];
      for (let j = 0; j < 5; j++) {
        const y = y0 + j * 0.42,
          aa = a + (azar() - 0.5) * 0.35,
          r = 1.23 - (y + 2.2) * 0.045;
        pts.push([Math.sin(aa) * r, y, Math.cos(aa) * r - 0.6 + (y + 2.2) * 0.065]);
      }
      S.tube(pts, 0.07, 0.03, HUE_MARMOL, { neg: true, res: 0.035 });
    }
    // raíces que abrazan el antebrazo: hélices finas de corteza que suben desde el suelo
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + azar() * 0.6,
        vueltas = 0.6 + azar() * 0.5,
        alto = 1.4 + azar() * 1.4,
        pts = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8,
          a = a0 + t * vueltas * TAU,
          y = -0.4 + t * alto,
          r = 1.33 - (y + 2.2) * 0.045;
        pts.push([Math.sin(a) * r, y, Math.cos(a) * r - 0.6 + (y + 2.2) * 0.065]);
      }
      S.tube(pts, 0.17, 0.05, HUE_CORTEZA, { res: 0.05 });
    }

    S.ball(HUE_MUNECA, [1.09, 0.66, 0.86], HUE_MARMOL, o);
  },
  { choque: { cil: [0, -0.45, 1.15], alto: 2.55 } }
);
proto(
  'huer_palma',
  'decoración',
  ({ S }) => {
    const o = { ...S.grp(0.22), res: 0.07, bump: [0.035, 3] },
      eje = HUE_EJES;
    // palma (algo más ancha arriba) y el pulpejo del pulgar
    S.box(hueEnMano([0, 1.35, 0]), [1.4, 1.3, 0.48], HUE_MARMOL, { ...o, rd: 0.42, ax: eje });
    S.ball(hueEnMano([-0.85, 0.75, 0.3]), [0.7, 0.85, 0.42], HUE_MARMOL, { ...o });
    S.ball(hueEnMano([0.9, 0.9, 0.2]), [0.55, 0.85, 0.36], HUE_MARMOL, { ...o });
    // Arco de nudillos y almohadilla del pulgar. Solapan los pivotes incluso en flexión completa.
    for (const x of [-1.12, -0.38, 0.38, 1.12]) S.ball(hueEnMano([x, 2.38, 0.04]), [0.405, 0.5, 0.455], HUE_MARMOL, o);
    S.ball(hueEnMano([-1.18, 0.74, 0.34]), [0.55, 0.76, 0.53], HUE_MARMOL, o);
    S.ball(hueEnMano([0, 0.27, 0]), [1.19, 0.78, 0.73], HUE_MARMOL, { ...o, ax: eje });
    for (const lado of [-1, 1])
      S.tube(
        [
          [lado * 0.65, -0.38, -0.02],
          [lado * 0.82, 0.4, 0.06],
          [lado * 0.97, 1.22, 0.13]
        ].map(hueEnMano),
        0.36,
        0.45,
        HUE_MARMOL,
        o
      );
    // Sello solar incrustado en la palma. El mismo motivo se repite en los aros.
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      const marca = r => hueEnMano([Math.cos(a) * r, 1.52 + Math.sin(a) * r, 0.495]);
      S.tube([marca(0.39), marca(i % 3 ? 0.55 : 0.75)], 0.038, 0.02, HUE_LATON, { res: 0.024 });
    }
    S.ball(hueEnMano([0, 1.52, 0.46]), [0.34, 0.34, 0.19], HUE_VERDIN, { res: 0.035 });
    // pliegues de la palma y de los nudillos (surcos en negativo)
    for (const [a, b] of [
      [
        [-1.2, 2.05, 0.45],
        [1.1, 1.75, 0.45]
      ],
      [
        [-0.5, 0.4, 0.45],
        [0.3, 1.5, 0.48]
      ]
    ])
      S.tube([a, b].map(hueEnMano), 0.06, 0.04, HUE_MARMOL, { neg: true, res: 0.03 });
  },
  { choque: false }
);
// Cada falange termina en dos casquetes. Se orientan entre articulaciones compartidas.
for (let j = 0; j < 3; j++) {
  proto(
    'huer_falange_' + j,
    'decoración',
    ({ S }) => {
      const d = { ...S.grp(0.075), res: 0.055, bump: [0.015, 4] },
        r = [0.327, 0.302, 0.266][j];
      S.tube(
        [
          [0, 0, 0],
          [0, 0.8, 0]
        ],
        r,
        r - 0.025,
        HUE_MARMOL,
        d
      );
      S.ball([0, 0, 0], r + 0.025, HUE_MARMOL, d);
      S.ball([0, 0.8, 0], r, HUE_MARMOL, d);
      if (j === 0) S.torus([0, 0.31, 0], 0.318, 0.032, HUE_LATON, { res: 0.025 });
      if (j === 2)
        S.ball([0, 0.66, -0.226], [0.17, 0.23, 0.053], { r: [PA.marmol2, PA.marmol3, PA.perg1] }, { res: 0.03 });
    },
    { choque: false }
  );
}
const HUE_VIDES = [
  [0.9, 2.2, 2.2],
  [-0.5, 2.5, 1.6],
  [1.3, 1.2, 2.4],
  [-1.2, 1.6, 1.5]
];
proto(
  'huer_vid',
  'decoración',
  ({ S }) => {
    const pts = Array.from({ length: 7 }, (_, i) => [Math.sin(i * 1.3) * 0.1, -i / 6, -i * 0.04]);
    S.tube(pts, 0.095, 0.035, HUE_HIEDRA, { res: 0.055 });
  },
  { choque: false }
);
proto(
  'huer_brote',
  'decoración',
  ({ S, azar }) => {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        h = 0.18 + azar() * 0.28,
        x = Math.cos(a) * 0.23,
        z = Math.sin(a) * 0.23;
      S.tube(
        [
          [x * 0.25, -0.06, z * 0.25],
          [x * 0.6, h * 0.7, z * 0.6],
          [x, h, z]
        ],
        0.032,
        0.009,
        { r: [PA.salvia2, PA.salvia4, PA.salvia6] },
        { res: 0.026 }
      );
    }
  },
  { choque: false }
);
proto(
  'huer_ecuador',
  'decoración',
  ({ S }) => {
    const c = [0, 0, 0];
    S.torus(c, 0.6, 0.07, HUE_LATON, { res: 0.03 });
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TAU;
      S.box([Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68], [0.04, 0.05, 0.04], HUE_LATON, { res: 0.02, ax: arteEje(-a) });
    }

    S.ball([0.69, 0.06, 0], 0.067, HUE_VERDIN, { res: 0.025 });
  },
  { choque: false }
);
// El núcleo, el engranaje lateral y los aros tienen pivotes independientes.
proto(
  'huer_astrolabio',
  'decoración',
  ({ S, B, P, azar }) => {
    const c = [0, 0, 0];
    S.ball(c, 0.58, HUE_VERDIN, { res: 0.05, bump: [0.02, 6] });
    // el eje polar y sus remates
    S.tube(
      [
        [-0.35, -1.35, 0.15],
        [0.35, 1.35, -0.15]
      ],
      0.045,
      0.045,
      HUE_LATON,
      { res: 0.02 }
    );
    S.ball([0.37, 1.42, -0.16], 0.1, HUE_LATON, { res: 0.02 });
    S.ball([-0.37, -1.42, 0.16], 0.1, HUE_LATON, { res: 0.02 });
    // motas de óxido claro pintadas a mano sobre el núcleo
    for (let k = 0; k < 120; k++) {
      const a = azar() * TAU,
        e = Math.asin(azar() * 2 - 1),
        r = 0.6;
      B.iso(
        Math.cos(a) * Math.cos(e) * r,
        Math.sin(e) * r,
        Math.sin(a) * Math.cos(e) * r,
        0.025,
        P(PA.verdin3),
        2.6,
        {}
      );
    }
  },
  { choque: false }
);
proto(
  'huer_rueda',
  'decoración',
  ({ S }) => {
    // un engranaje grande a un lado, con su eje
    S.torus([0, 0, 0], 0.3, 0.05, HUE_LATON, {
      res: 0.025,
      ax: [
        [1, 0, 0],
        [0, 0, 1],
        [0, -1, 0]
      ]
    });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU;
      S.box([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], [0.035, 0.035, 0.04], HUE_LATON, { res: 0.02 });
    }
    S.ball([0, 0, 0.02], 0.08, HUE_LATON, { res: 0.02 });

    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4;
      S.tube(
        [
          [0, 0, 0],
          [0.3 * Math.cos(a), 0.3 * Math.sin(a), 0]
        ],
        0.022,
        0.02,
        HUE_LATON,
        { res: 0.02 }
      );
    }
  },
  { choque: false }
);
// Radio, inclinación inicial, velocidad y esmalte del planeta.
const HUE_AROS = [
  [0.93, 0.25, 0.68, PA.pera3],
  [1.09, 1.25, -0.47, PA.peraRosa],
  [1.25, -0.95, 0.32, PA.laton4],
  [1.46, 0.42, -0.22, PA.verdin3]
];
for (const [i, [r, , , col]] of HUE_AROS.entries()) {
  proto(
    'huer_aro_' + i,
    'decoración',
    ({ S }) => {
      S.torus([0, 0, 0], r, 0.045, HUE_LATON, { res: 0.03 });
      S.ball([r, 0, 0], 0.105, { r: [col, col] }, { res: 0.025 });
      S.ball([-r, 0, 0], 0.072, HUE_LATON, { res: 0.025 });
    },
    { choque: false }
  );
}
// un peral: tronco retorcido con raíces que se abren por el suelo, ramas que se separan y una copa de bultos de hojas
// (cada bulto cubierto de hojitas: leaf), con peras colgando por debajo
// Un peral de copa abierta. Las ramas sostienen abanicos de hojas con huecos entre pisos.
// Las normales de cada grupo se calculan al plantar, una vez conocido el giro del árbol.
function hueCopaAbierta(S, B, P, azar, top, ancho, ramas, copa) {
  const grupo = S.grp(0.09);
  function hoja(c, r) {
    const radios = [r, r * 0.68, r * 0.88];
    S.ball(c, radios, HUE_COPA, { ...grupo, res: 0.073, bump: [0.046, 6] });
    copa.push([...c, ...radios]);
  }
  function pera(x, y, z) {
    const rosa = azar() < 0.26;
    B.iso(x, y + 0.166, z, 0.024, P(PA.corteza2), 2.6, {});
    B.iso(x, y + 0.12, z, 0.026, P(PA.corteza2), 2.6, {});
    // Cuello estrecho, base en sombra y un único destello sobre la piel.
    B.iso(x, y + 0.05, z, 0.045, P(rosa ? PA.peraRosa : PA.pera3), 2.6, {});
    B.iso(x, y - 0.046, z, 0.078, P(rosa ? PA.peraRosa : PA.pera2), 2.6, {});
    B.iso(x + 0.012, y - 0.108, z, 0.05, P(rosa ? PA.corteza4 : PA.pera1), 2.6, {});
    B.iso(x - 0.047, y - 0.008, z - 0.065, 0.024, P(PA.perg2), 2.6, {});
    B.iso(x + 0.012, y + 0.132, z - 0.054, 0.032, P(PA.salvia5), 2.6, {});
  }
  const fase = azar() * TAU;
  for (let k = 0; k <= ramas; k++) {
    const a = fase + k * 2.4 + azar() * 0.22,
      dx = Math.cos(a),
      dz = Math.sin(a),
      cima = k === ramas,
      r = ancho * (0.175 + azar() * 0.035),
      l = ancho * (cima ? 0.12 : 0.59 - (0.22 * k) / ramas + azar() * 0.085),
      h = ancho * (cima ? 0.75 : 0.16 + (0.38 * k) / ramas + azar() * 0.06),
      punto = (u, v, w) => [top[0] + u * dx - w * dz, top[1] + v, top[2] + u * dz + w * dx],
      codo = punto(l * 0.48, h * 0.5 - 0.15, r * 0.33),
      centro = punto(l, h, 0);
    S.tube([top, codo, punto(l * 0.88, h - 0.28, 0), centro], 0.17, 0.048, HUE_CORTEZA, { res: 0.047 });
    hoja(centro, r * 1.14);
    for (const lado of [-1, 1]) {
      const lateral = punto(l * 0.92, h - r * 0.17, lado * r * 1.05);
      S.tube([codo, lateral], 0.083, 0.032, HUE_CORTEZA, { res: 0.049 });
      hoja(lateral, r * 0.8);
      hoja(punto(l + r * 0.8, h - r * 0.34, lado * r * 0.68), r * 0.59);
      const f = punto(l + r * 0.7, h - r * 1.12, lado * r * 0.78);
      pera(...f);
      if (azar() < 0.45) pera(f[0] + 0.18, f[1] + 0.08, f[2] - 0.08);
    }
    hoja(punto(l - r * 0.43, h + r * 0.49, -r * 0.18), r * 0.74);
    hoja(punto(l + r * 1.11, h - r * 0.43, 0), r * 0.52);
  }
}
function hueProtoPeral(nombre, { alto, ancho, ramas }, abierto = false) {
  const copa = [],
    variante = nombre.replace('peral_', 'peral_abierto_');
  proto(
    abierto ? variante : nombre,
    'árbol',
    ({ S, B, P, azar }) => {
      if (abierto) azar = protoAzar(nombre);
      const tr = [[0, -0.3, 0]];
      let x = 0,
        z = 0;
      for (let k = 1; k <= 4; k++) {
        x += (azar() - 0.5) * 0.55;
        z += (azar() - 0.5) * 0.55;
        tr.push([x, (alto * 0.5 * k) / 4, z]);
      }
      S.tube(tr, 0.4, 0.22, HUE_CORTEZA, { res: 0.05, bump: [0.05, 4] });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + azar() * 0.5,
          l = 1.1 + azar() * 1.3;
        S.tube(
          [
            [0, 0.4, 0],
            [Math.cos(a) * l * 0.4, 0.06, Math.sin(a) * l * 0.4],
            [Math.cos(a + 0.35) * l, -0.12, Math.sin(a + 0.35) * l]
          ],
          0.2,
          0.035,
          HUE_CORTEZA,
          { res: 0.04 }
        );
      }
      if (abierto) return hueCopaAbierta(S, B, P, azar, tr[4], ancho, ramas, copa);
      const top = tr[4],
        g = S.grp(0.12),
        bultos = [],
        // un racimo de bultos pequeños alrededor de un punto (la copa en «brócoli»: cada bulto, con su luz arriba y su
        // sombra abajo, se lee por separado)
        racimo = (c, R, n) => {
          for (let j = 0; j < n; j++) {
            const a = azar() * TAU,
              e = Math.asin(azar() * 1.6 - 0.6),
              d = R * Math.sqrt(azar()),
              r = 0.3 + azar() * 0.28,
              b = [
                c[0] + Math.cos(a) * Math.cos(e) * d,
                c[1] + Math.sin(e) * d * 0.8,
                c[2] + Math.sin(a) * Math.cos(e) * d
              ];
            bultos.push([...b, r]);
            S.ball(b, r, HUE_COPA, { ...g, res: 0.062, bump: [0.05, 7] });
          }
        };
      for (let k = 0; k < ramas; k++) {
        const a = (k / ramas) * TAU + azar() * 0.7,
          el = 0.55 + azar() * 0.6,
          L = ancho * (0.42 + azar() * 0.3),
          p1 = [top[0] + Math.cos(a) * L * 0.45, top[1] + L * 0.5 * el, top[2] + Math.sin(a) * L * 0.45],
          p2 = [top[0] + Math.cos(a) * L, top[1] + L * 0.6 * el + 0.3, top[2] + Math.sin(a) * L];
        S.tube([top, p1, p2], 0.19, 0.06, HUE_CORTEZA, { res: 0.04 });
        racimo(p2, 1.0, 11);
        // el relleno de dentro, más grande y oscuro (no se ve, pero tapa los huecos entre racimos)
        S.ball(
          [(p2[0] + top[0]) / 2, p2[1] - 0.1, (p2[2] + top[2]) / 2],
          0.8,
          { r: [PA.salvia1, PA.salvia1, PA.salvia2] },
          { res: 0.07 }
        );
      }
      racimo([top[0], top[1] + ancho * 0.6, top[2]], ancho * 0.38, 16);
      // peras: bajo los bultos de la copa (cuerpo, hombro y rabito)
      for (let k = 0; k < 26; k++) {
        const [bx, by, bz, br] = bultos[(azar() * bultos.length) | 0],
          a = azar() * TAU,
          d = br * (0.75 + azar() * 0.3),
          px = bx + Math.cos(a) * d,
          pz = bz + Math.sin(a) * d,
          py = by - br * (0.35 + azar() * 0.45),
          col = azar() < 0.35 ? PA.peraRosa : azar() < 0.5 ? PA.pera3 : PA.pera2;
        B.iso(px, py, pz, 0.1, P(col), 2.6, {});
        B.iso(px, py + 0.1, pz, 0.065, P(col === PA.pera2 ? PA.pera1 : PA.pera2), 2.6, {});
        B.iso(px, py + 0.19, pz, 0.025, P(PA.corteza1), 2.6, {});
      }
    },
    abierto
      ? { copa, hojas: HUE_COPA.r.map(k => PACK_TODO[k]) }
      : { varianteVisual: () => (GFX.perales ? variante : nombre) }
  );
  if (!abierto) hueProtoPeral(nombre, { alto, ancho, ramas }, true);
}
hueProtoPeral('huer_peral_1', { alto: 3.6, ancho: 3.2, ramas: 5 });
hueProtoPeral('huer_peral_2', { alto: 3.0, ancho: 2.7, ramas: 4 });
hueProtoPeral('huer_peral_3', { alto: 4.2, ancho: 3.6, ramas: 6 });
// una mata de hojas con flores blancas
proto('huer_mata', 'decoración', ({ S, B, P, azar }) => {
  const g = S.grp(0.35);
  for (let k = 0; k < 5; k++) {
    const a = azar() * TAU,
      d = k ? 0.35 + azar() * 0.4 : 0;
    S.ball([Math.cos(a) * d, 0.35 + azar() * 0.2, Math.sin(a) * d], 0.38 + azar() * 0.2, HUE_COPA, {
      ...g,
      res: 0.062
    });
  }
  for (let k = 0; k < 30; k++) {
    const a = azar() * TAU,
      e = azar() * 1.2,
      r = 0.72;
    B.iso(
      Math.cos(a) * Math.cos(e) * r,
      0.35 + Math.sin(e) * r * 0.8,
      Math.sin(a) * Math.cos(e) * r,
      0.045,
      P(azar() < 0.75 ? PA.florBlanca : PA.florRosa),
      2.6,
      {}
    );
  }
});
// Flores pintadas sobre el mismo estrato que las hojas.
proto('huer_mata_radial', 'decoración', ({ B, P }) => {
  function mata(x, y, z) {
    const r = 1 + 0.1 * Math.sin(5 * x + 2 * z) * Math.cos(5 * z - 2 * y) + 0.055 * Math.cos(7 * y + 3 * x);
    return [x * r, 0.38 + 0.65 * y * r, 0.92 * z * r];
  }
  const flores = Array.from({ length: 24 }, (_, i) => {
    const y = 0.04 + (0.94 * (i + 0.5)) / 24,
      a = 2.4 * i,
      r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  });
  superficieRadial(3000, mata, (p, n, t, [x, y, z]) => {
    const luz = 3.1 + 1.6 * y + 1.7 * n[1] - 0.65 * n[0] + 0.55 * Math.sin(16 * x + 9 * y) * Math.cos(13 * z);
    const flor = flores.findIndex(([u, v, w]) => x * u + y * v + z * w > 0.9978);
    const k = flor < 0 ? HUE_COPA.r[Math.max(0, Math.min(7, Math.round(luz)))] : flor % 4 ? PA.florBlanca : PA.florRosa;
    B.disc(...p, n, t, t * 0.26, P(k), 2.6, {});
  });
});
// una losa de la senda y un trozo de piedra caído (un dedo roto, medio hundido, con musgo)
// (piedra gastada y más oscura que la mano, con el canto claro: así se lee cada losa y no una mancha)
const HUE_LOSA = {
  r: [PA.corteza3, PA.marmol1, PA.marmol2, PA.marmol2, PA.marmol3],
  wear: { t: 0.35 },
  grime: { ramp: [PA.salvia2, PA.salvia3], from: 0.3, to: 0.6 }
};
proto('huer_losa', 'roca', ({ S, azar }) => {
  S.box([0, 0.02, 0], [0.36 + azar() * 0.12, 0.06, 0.28 + azar() * 0.1], HUE_LOSA, {
    rd: 0.08,
    res: 0.045,
    bump: [0.015, 3],
    ax: arteEje(azar() * 3)
  });
});
proto('huer_ruina', 'roca', ({ S }) => {
  const g = S.grp(0.2);
  S.tube(
    [
      [-1.6, 0.1, 0],
      [0, 0.35, 0.1],
      [1.2, 0.45, -0.1]
    ],
    0.42,
    0.34,
    HUE_MARMOL,
    { ...g, res: 0.06, bump: [0.03, 3] }
  );
  S.ball([0.05, 0.4, 0.08], 0.44, HUE_MARMOL, { ...g, res: 0.06 });
  S.ball([1.3, 0.5, -0.1], [0.15, 0.22, 0.2], HUE_MARMOL, { res: 0.03 });
  // la rotura: un corte plano al otro extremo
  S.box([-1.9, 0.2, 0], [0.35, 0.8, 0.8], HUE_MARMOL, { neg: true, res: 0.04 });
});
// cúmulos de pergamino y el mar de nubes
for (const [v, ancho, alto, torres, base] of [
  [1, 26, 18, 4, 7],
  [2, 34, 24, 5, 9],
  [3, 44, 5, 2, 12]
])
  arteProtoCumulo(`huer_cumulo_${v}`, {
    bolas: arteBolasCumulo(ancho, alto, { torres, base }),
    rampa: [PA.perg3, PA.perg3, PA.perg2, PA.perg2, PA.perg1, PA.perg1, PA.marmol5],
    paso: v === 3 ? 2.4 : 1.5,
    den: v === 3 ? 0.9 : 0.75,
    alfa: v === 3 ? 0.6 : 0.85,
    abajo: 0.8,
    sol: [-0.6, 0.7, 0.2]
  });
arteProtoEstrellas('huer_estrellas', [PA.perg1, PA.marmol5, PA.pera3]);
arteProtoPanza('huer_panza', {
  R: a => HUE_R(a) - 0.45,
  alto: 18,
  bulto: 1.1,
  puntas: 5,
  capas: [
    [PA.corteza3, PA.corteza4, PA.corteza4, PA.marmol2],
    [PA.corteza2, PA.corteza3, PA.corteza4, PA.marmol2],
    [PA.corteza2, PA.corteza2, PA.corteza3, PA.corteza4],
    [PA.corteza1, PA.corteza2, PA.corteza2, PA.corteza3]
  ],
  cuelga: { n: 1000, largo: [0.2, 2.2], cols: [PA.salvia3, PA.salvia2, PA.corteza2, PA.salvia4, PA.salvia1] }
});

/* ---------------- el mapa ---------------- */
function huePiezas(M, c, x0, z0) {
  const en = (x, z) => x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA,
    pon = (u, v, p, g, e, dy = -0.05) => {
      const x = M.x + u,
        z = M.z + v;
      if (en(x, z)) c.piezas.push({ proto: p, x, z, dy, giro: g, escala: e });
    };
  for (const [u, v, k, g, e] of HUE_PERALES) pon(u, v, `huer_peral_${k}`, g, e, -0.1);
  // losas a lo largo de la senda
  const L = HUE.senda;
  for (let k = 0; k < L.length - 1; k++) {
    const [ax, az] = L[k],
      [bx, bz] = L[k + 1],
      n = Math.round(Math.hypot(bx - ax, bz - az) / 1.05);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        h = hueHash(k * 31 + j, 7, 3);
      pon(ax + (bx - ax) * t + (h - 0.5) * 0.4, az + (bz - az) * t, 'huer_losa', h * 6, 0.9 + h * 0.3, 0.02);
    }
  }
  for (const [u, v, g, e] of [
    [-4.5, 4, 0.4, 1],
    [5.5, 5.5, 2.2, 0.9],
    [-10, -3.5, 1.3, 1.1],
    [10.5, -4, 4.2, 1],
    [3, -12, 5.1, 0.9],
    [-4, 15, 2.8, 0.8],
    [13, 7.5, 0.7, 0.85]
  ])
    pon(
      u,
      v,
      u === -4.5 && new URLSearchParams(location.search).get('radial') === '1' ? 'huer_mata_radial' : 'huer_mata',
      g,
      e
    );
  pon(7, 3.5, 'huer_ruina', 0.6, 1, 0.05);
}
function hueEntidades(M) {
  const H = HUE.mano,
    yh = arteAltura(M, H.x, H.z),
    base = [M.x + H.x, yh - 0.1, M.z + H.z],
    // (el astrolabio, entre los dedos: en el sitio de la mano, girado con ella)
    centro = [base[0] + HUE_ASTRO[0], base[1] + HUE_ASTRO[1], base[2] + HUE_ASTRO[2]],
    // el Custodio velado, arrodillado en su túmulo, mirando a la senda (mob-custodio.js)
    C = HUE.custodio,
    yc = arteAltura(M, C.x, C.z),
    L = [
      { id: 'huer-mano', proto: 'huer_mano', pos: base, giro: 0, escala: 1 },
      { id: 'huer-astrolabio', proto: 'huer_astrolabio', pos: centro, giro: 0.3, escala: 1 },

      { id: 'huer-palma', proto: 'huer_palma', pos: base, giro: 0, escala: 1 },
      { id: 'huer-gema', proto: 'huer_gema', pos: centro, giro: 0, escala: 1 },
      ...['haz', 'ecuador', ...Array.from({ length: 6 }, (_, i) => 'eclipse-' + i)].map(id => ({
        id: 'huer-' + id,
        proto: 'huer_' + (id.startsWith('eclipse') ? 'corona' : id),
        pos: centro,
        giro: 0,
        escala: 1
      })),
      { id: 'huer-rueda', proto: 'huer_rueda', pos: centro, giro: 0, escala: 1 },
      ...Array.from({ length: 15 }, (_, i) => ({
        id: 'huer-f-' + i,
        proto: 'huer_falange_' + (i % 3),
        pos: base,
        giro: 0,
        escala: 1
      })),
      ...HUE_AROS.map((_, i) => ({ id: 'huer-aro-' + i, proto: 'huer_aro_' + i, pos: centro, giro: 0, escala: 1 })),
      ...HUE_VIDES.map(([, , l], i) => ({
        id: 'huer-vid-' + i,
        proto: 'huer_vid',
        pos: base,
        giro: 0,
        escala: 1,
        eje: [1, l, 1]
      })),
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i * TAU) / 12,
          x = H.x + Math.cos(a) * 1.21,
          z = H.z - 0.45 + Math.sin(a) * 1.21;
        return {
          id: 'huer-brote-' + i,
          proto: 'huer_brote',
          pos: [M.x + x, arteAltura(M, x, z) - 0.02, M.z + z],
          giro: a,
          escala: 0.8 + 0.22 * Math.sin(i * 4)
        };
      }),
      { id: 'huer-panza', proto: 'huer_panza', pos: [M.x, M.y - 0.4, M.z], giro: 0, escala: 1 },
      { id: 'huer-tumulo', proto: 'cus_tumulo', pos: [M.x + C.x, yc, M.z + C.z], giro: 0.4, escala: 1 },
      { id: 'huer-estrellas', proto: 'huer_estrellas', pos: [M.x, M.y, M.z], giro: 0, escala: 1 }
    ];
  for (const [k, [a, d, y, p, e]] of [
    [4.7, 150, -24, 2, 2.1],
    [4.0, 145, -20, 1, 1.9],
    [5.4, 150, -22, 1, 2],
    [3.2, 160, -24, 2, 2.3],
    [0.9, 160, -26, 1, 1.9],
    [2.1, 150, -20, 2, 1.8],
    [1.2, 95, -60, 3, 1.6],
    [4.3, 95, -62, 3, 1.7],
    [2.8, 100, -64, 3, 1.6],
    [5.7, 100, -58, 3, 1.5]
  ].entries())
    L.push({
      id: `huer-cumulo-${k}`,
      proto: `huer_cumulo_${p}`,
      pos: [M.x + Math.cos(a) * d, M.y + y, M.z + Math.sin(a) * d],
      giro: -a + Math.PI / 2,
      escala: e
    });
  mobFijo('huer-jefe', 'mano', base, { giro: 0 });
  mobFijo('huer-custodio', 'custodio', [M.x + C.x, yc + 0.3, M.z + C.z], { giro: 1.5 });
  return L;
}
// Pose visual local: no alterar lo que guarda el editor ni reconstruir la reja de choques.
function huePaso(M, dt) {
  const noche = WX.day > 0.56 || WX.day < 0.09,
    est = ENTS.get('huer-estrellas');
  if (est && est.visible !== noche) entCambiar(est.id, { visible: noche });
  if (!ED.on) hueAnimarMano(M, dt);
  M.tPetalo = (M.tPetalo || 0) - dt;
  if (M.tPetalo > 0) return;
  M.tPetalo = noche ? 0.12 : 0.07;
  const a = Math.random() * TAU,
    r = 1.5 + Math.random() * 12,
    p = [hero.x + Math.cos(a) * r, hero.y + 0.3 + Math.random() * (noche ? 1.5 : 3), hero.z + Math.sin(a) * r];
  if (noche)
    fx(
      p,
      [(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3],
      5,
      [PA.florAmarillaLuz, PA.pera3],
      0,
      0,
      0.3,
      2.4,
      FXM.DERIVA | FXM.TITILA,
      0.4, // (pequeñas, del tamaño de los demás splats)
      1.4,
      0.3
    );
  else
    fx(
      p,
      [0.8 + Math.random() * 0.5, -0.1 + Math.random() * 0.2, 0.3 + Math.random() * 0.3],
      5,
      [PA.florBlanca, PA.florBlanca, PA.florRosa],
      0,
      0.05,
      0.2,
      2.6,
      FXM.HOJA,
      0.35,
      2.2,
      0.4
    );
}

mapaArte('huerto', {
  nombre: 'Huerto de la mano',
  x: HUE.x,
  z: HUE.z,
  y: HUE.y,
  lado: HUE.lado,
  semilla: HUE_SEMILLA,
  lat: 1 / 10, // (suelo y hierba tan densos como los de la isla: splats del mismo tamaño en todo el mapa)
  hierba: 0.16,
  canto: 1.2,
  altura: hueAltura,
  material: hueMaterial,
  piezas: huePiezas,
  entidades: hueEntidades,
  paso: huePaso,
  cerrar: M => {
    manoRestaurar(M);
    M.apoyo = M.caida = M.extraido = M.premio = null;
    M.jefe = null;
  },
  aparicion: [0.5, 20],
  sitios: { mano: [0.6, 1], borde: [22, 3] },
  ruta: HUE.senda,
  arte: {
    paleta: [
      'perg1',
      'perg2',
      'perg3',
      'cieloNoche',
      'cieloHondo',
      'salvia1',
      'salvia2',
      'salvia3',
      'salvia4',
      'salvia5',
      'salvia6',
      'marmol1',
      'marmol2',
      'marmol3',
      'marmol4',
      'marmol5',
      'laton1',
      'laton2',
      'laton3',
      'laton4',
      'verdin1',
      'verdin2',
      'verdin3',
      'pera1',
      'pera2',
      'pera3',
      'peraRosa',
      'florRojo',
      'corteza1',
      'corteza2',
      'corteza3',
      'corteza4',
      'florBlanca',
      'florRosa',
      'florAmarillaLuz',
      // (el Custodio velado)
      'velo2',
      'velo3',
      'velo4',
      'velo5',
      'velo6',
      'acero2',
      'acero4',
      'ojo1',
      'ojo2',
      'ocaso1',
      'ocaso3'
    ],
    // [fase, tinte, cielo, brillo]: de día, un cielo claro de pergamino; al atardecer, ámbar; de noche, azul hondo
    cielo: [
      [0.0, [120, 130, 180], [14, 20, 40], 0.84],
      [0.08, [250, 210, 180], [120, 110, 120], 0.96],
      [0.13, [255, 238, 214], [190, 184, 160], 1.02],
      [0.18, [255, 250, 236], [200, 198, 178], 1.06],
      [0.42, [255, 248, 230], [198, 196, 176], 1.06],
      [0.47, [255, 230, 196], [210, 186, 150], 1.04],
      [0.51, [255, 204, 150], [200, 150, 110], 1.0],
      [0.545, [240, 176, 130], [150, 110, 110], 0.96],
      [0.58, [190, 150, 180], [70, 60, 100], 0.9],
      [0.62, [140, 140, 200], [26, 32, 70], 0.86],
      [0.68, [120, 130, 180], [14, 20, 40], 0.84],
      [1.0, [120, 130, 180], [14, 20, 40], 0.84]
    ],
    estilo: { satFondo: 0.9, satObj: 0.95, satHero: 1, bri: 1.02, con: 1.02, warm: 0.08, pastel: 0 },
    luz: { noche: 0.5, personaje: 0.8 }
  }
});
