/* ---- el Custodio velado: un mob de élite ----
   Un espectro de unos 2,7 m (cuatro veces y media el personaje) con una túnica raída de hueso y rosa, capucha, una
   calavera en sombra con los ojos verdes encendidos y un espadón oscuro casi tan alto como él. Duerme arrodillado,
   apoyado en la espada clavada; al acercarte se levanta despacio, te acecha a paso lento y pesado y ataca con golpes
   que se ven venir (tajo desde arriba, barrido, estocada y una onda al clavar la espada).
   Es un rig (mundo/rig.js): un esqueleto con piel y telas que se mueven solas (la falda en 12 franjas, el manto y los
   jirones), así que la ropa sigue a cada golpe. El modelo, en el espacio del rig (los pies en y = 0, mirando a +z;
   su derecha es −x). El cerebro (qué hace y cuándo golpea) está en compartido/mobs.js; aquí, el dibujo, la animación
   y los efectos. */

/* ---------------- materiales ---------------- */
const CUS_VELO = {
    r: [PA.velo1, PA.velo2, PA.velo3, PA.velo4, PA.velo5, PA.velo5, PA.velo6, PA.velo7],
    wear: { t: 0.12 }
  },
  CUS_ARMA = {
    r: [PA.velo2, PA.velo3, PA.velo4, PA.velo5, PA.velo6, PA.velo7],
    wear: { t: 0.3 },
    gloss: { c: PA.velo7, at: 0.95 }
  },
  CUS_ACERO = {
    r: [PA.acero1, PA.acero2, PA.acero2, PA.acero3, PA.acero3, PA.acero4],
    wear: { t: 0.35 },
    gloss: { c: PA.acero4, at: 0.94 }
  },
  CUS_FILO = { r: [PA.acero3, PA.acero4, PA.acero4, PA.velo5], gloss: { c: PA.velo7, at: 0.9 } },
  CUS_CRANEO = { r: [PA.craneo1, PA.craneo1, PA.craneo2, PA.craneo2, PA.craneo3], wear: { t: 0.3 } },
  CUS_CUERDA = { r: [PA.velo1, PA.velo2, PA.velo2, PA.velo3, PA.velo4] };

/* ---------------- medidas (en reposo) ---------------- */
const CUS = {
  cinto: 1.38, // donde empieza la falda
  hemBase: 0.04,
  mantoArriba: 2.08,
  mantoAbajo: 0.32,
  hoja: 1.32 // lo que mide la hoja
};
const CUS_HUESOS = [
  ['raiz', null, [0, 0, 0]],
  ['cadera', 'raiz', [0, 1.18, 0]],
  ['torso', 'cadera', [0, 1.42, 0]],
  ['pecho', 'torso', [0, 1.78, 0]],
  ['cuello', 'pecho', [0, 2.16, 0.02]],
  ['cabeza', 'cuello', [0, 2.28, 0.04]],
  ['brazoD', 'pecho', [-0.36, 2.06, 0]],
  ['antebrazoD', 'brazoD', [-0.44, 1.6, 0.02]],
  ['manoD', 'antebrazoD', [-0.48, 1.18, 0.06]],
  ['espada', 'manoD', [-0.48, 1.08, 0.08]],
  ['brazoI', 'pecho', [0.36, 2.06, 0]],
  ['antebrazoI', 'brazoI', [0.44, 1.6, 0.02]],
  ['manoI', 'antebrazoI', [0.48, 1.18, 0.06]],
  ['piernaD', 'cadera', [-0.13, 1.1, 0]],
  ['rodillaD', 'piernaD', [-0.14, 0.58, 0.03]],
  ['pieD', 'rodillaD', [-0.14, 0.1, 0]],
  ['piernaI', 'cadera', [0.13, 1.1, 0]],
  ['rodillaI', 'piernaI', [0.14, 0.58, 0.03]],
  ['pieI', 'rodillaI', [0.14, 0.1, 0]]
];
const CUS_ART = Object.fromEntries(CUS_HUESOS.map(([n, , a]) => [n, a]));
// el empuñe (en el modelo): la espada va a lo largo de +y desde aquí
const CUS_PUNO = CUS_ART.espada;

// el azar de la forma (sale igual siempre)
const cusAzar = protoAzar('custodio');
// el bajo de la túnica, roto en jirones: la altura del bajo para cada ángulo (0..1 de vuelta)
const CUS_BAJO = (() => {
  const n = 44,
    L = [];
  for (let i = 0; i < n; i++) L.push(cusAzar() < 0.45 ? 0.05 + cusAzar() * 0.3 : cusAzar() * 0.06);
  return f => {
    const x = (((f % 1) + 1) % 1) * n,
      i = Math.floor(x),
      t = x - i,
      a = L[i % n],
      b = L[(i + 1) % n];
    // dientes: en punta hacia abajo entre dos muescas
    return CUS.hemBase + Math.max(a * (1 - t) ** 2, b * t * t, Math.min(a, b) * 0.5);
  };
})();
// el radio de la falda a una altura (más los pliegues, que se abren hacia abajo)
const cusFaldaR = y => 0.25 + 0.36 * Math.pow(clamp(1 - y / CUS.cinto, 0, 1), 1.25),
  cusPliegue = (th, y) => 0.024 * Math.sin(th * 13 + 0.7 * Math.sin(th * 3)) * clamp(1 - y / CUS.cinto, 0, 1);
// el manto: media anchura, dónde está (z) y su borde de abajo, roto
const cusMantoW = y => 0.32 + 0.12 * clamp(1 - y / CUS.mantoArriba, 0, 1),
  cusMantoZ = (a, y) => {
    const k = clamp(1 - y / CUS.mantoArriba, 0, 1);
    // (con pliegues verticales que se abren hacia abajo)
    return (
      -(0.2 + 0.36 * Math.pow(k, 1.2)) -
      0.07 * (1 - a * a) +
      0.12 * a * a * smooth(1.75, 2.08, y) +
      0.045 * Math.sin(a * 9.4 + 0.6) * Math.min(1, k * 1.6)
    );
  },
  CUS_MANTO_BAJO = (() => {
    const n = 14,
      L = Array.from({ length: n + 1 }, () => (cusAzar() < 0.5 ? cusAzar() * 0.4 : cusAzar() * 0.08));
    return a => {
      const x = ((a + 1) / 2) * n,
        i = clamp(Math.floor(x), 0, n - 1),
        t = x - i;
      return CUS.mantoAbajo + Math.max(L[i] * (1 - t) ** 2, L[i + 1] * t * t);
    };
  })();

/* ---------------- sólidos propios ---------------- */
// una losa a lo largo de un eje: base en c, crece hacia V (ax[1]) hasta L, ancho w(t) (hacia ax[0]) y grueso th (ax[2])
function cusLosa(S, c, ax, L, w, th, mat, o = {}) {
  const wf = typeof w === 'function' ? w : () => w;
  return S.solid(
    c,
    Math.hypot(L, 0.5),
    (x, y, z) => {
      const t = clamp(y / L, 0, 1),
        dw = Math.abs(x) - wf(t) / 2,
        dz = Math.abs(z) - th / 2,
        dy = Math.max(-y, y - L);
      return Math.max(dw, dz, dy);
    },
    (res, f) => {
      const n = Math.ceil(L / res);
      for (let i = 0; i < n; i++) {
        const y = ((i + 0.5) / n) * L,
          W = wf(y / L),
          m = Math.max(1, Math.round(W / res));
        for (let k = 0; k < m; k++) {
          const x = ((k + 0.5) / m - 0.5) * W;
          f(x, y, th / 2);
          f(x, y, -th / 2);
        }
        f(W / 2, y, 0);
        f(-W / 2, y, 0);
      }
    },
    mat,
    { ...o, ax }
  );
}
// la falda: una campana hueca de tela, abierta abajo, con pliegues y el bajo en jirones
function cusFalda(S, mat, o) {
  const th = 0.035,
    top = CUS.cinto;
  S.solid(
    [0, top / 2, 0],
    0.9,
    (x, y, z) => {
      const yy = y + top / 2,
        th0 = Math.atan2(x, z),
        r = Math.hypot(x, z),
        R = cusFaldaR(yy) + cusPliegue(th0, yy),
        ds = (Math.abs(r - R) - th / 2) * 0.8,
        dy = Math.max(CUS_BAJO(th0 / TAU) - yy, yy - top);
      return Math.max(ds, dy);
    },
    (res, f) => {
      const rows = Math.ceil(top / res);
      for (let j = 0; j < rows; j++) {
        const yy = ((j + 0.5) / rows) * top,
          n = Math.ceil((TAU * cusFaldaR(yy)) / res);
        for (let k = 0; k < n; k++) {
          const a = ((k + (j % 2) * 0.5) / n) * TAU;
          if (yy < CUS_BAJO(a / TAU)) continue;
          const R = cusFaldaR(yy) + cusPliegue(a, yy);
          for (const sg of [1, -1])
            f(Math.sin(a) * (R + (sg * th) / 2), yy - top / 2, Math.cos(a) * (R + (sg * th) / 2));
        }
      }
    },
    mat,
    o
  );
}
// el manto: una lámina curva que cae por la espalda desde los hombros
function cusManto(S, mat, o) {
  const th = 0.03,
    y0 = CUS.mantoAbajo,
    y1 = CUS.mantoArriba,
    cy = (y0 + y1) / 2;
  S.solid(
    [0, cy, -0.4],
    1.3,
    (x, y, z) => {
      const yy = y + cy,
        zz = z - 0.4,
        W = cusMantoW(yy),
        a = clamp(x / W, -1.2, 1.2),
        dz = (Math.abs(zz - cusMantoZ(clamp(a, -1, 1), yy)) - th / 2) * 0.7,
        dx = Math.abs(x) - W,
        dy = Math.max(CUS_MANTO_BAJO(clamp(a, -1, 1)) - yy, yy - y1);
      return Math.max(dz, dx, dy);
    },
    (res, f) => {
      const rows = Math.ceil((y1 - y0) / res);
      for (let j = 0; j < rows; j++) {
        const yy = y0 + ((j + 0.5) / rows) * (y1 - y0),
          W = cusMantoW(yy),
          n = Math.ceil((2 * W) / res);
        for (let k = 0; k <= n; k++) {
          const a = -1 + (2 * k) / n;
          if (yy < CUS_MANTO_BAJO(a)) continue;
          const z = cusMantoZ(a, yy);
          f(a * W, yy - cy, z + th / 2 + 0.4);
          f(a * W, yy - cy, z - th / 2 + 0.4);
        }
      }
    },
    mat,
    o
  );
}

/* ---------------- las partes (prototipos en el espacio del modelo) ---------------- */
const CUS_EJE = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1]
];
// los ejes de un giro (columnas de la matriz: lo que el escultor llama ax)
const cusEje = e => {
  const A = rigEuler(e);
  return [0, 1, 2].map(c => [A[c], A[3 + c], A[6 + c]]);
};
// la luz con la que se cuecen sus piezas: de delante y de su izquierda (se ve de cara casi siempre), algo más clara
const cusBien = S => Object.assign(S, { pixel: true, amb: 0.2, sky: 0.14, sunK: 0.72, sun: norm([0.4, 0.7, 0.6]) });
// el cuerpo: pecho, vientre y cuello cubiertos por la túnica, con el cinto de cuerda
proto(
  'cus_cuerpo',
  'mob',
  ({ S }) => {
    cusBien(S);
    const g = S.grp(0.12),
      o = { ...g, res: 0.058, bump: [0.012, 7] };
    S.ball([0, 1.86, -0.01], [0.3, 0.3, 0.2], CUS_VELO, o);
    S.tube(
      [
        [0, 1.22, 0],
        [0, 1.5, 0.01],
        [0, 1.74, 0]
      ],
      0.23,
      0.27,
      CUS_VELO,
      o
    );
    S.ball([0, 2.08, -0.03], [0.32, 0.1, 0.17], CUS_VELO, o);
    S.tube(
      [
        [0, 2.1, 0],
        [0, 2.26, 0.03]
      ],
      0.09,
      0.07,
      CUS_VELO,
      o
    );
    // el cinto: una cuerda dos veces y un nudo
    S.torus([0, CUS.cinto + 0.01, 0], 0.265, 0.03, CUS_CUERDA, { res: 0.022 });
    S.torus([0, CUS.cinto - 0.05, 0.01], 0.27, 0.022, CUS_CUERDA, { res: 0.02, ax: cusEje([0.08, 0, 0.05]) });
    S.ball([0.12, CUS.cinto - 0.02, 0.24], 0.045, CUS_CUERDA, { res: 0.02 });
  },
  { choque: false }
);
// la calavera, en sombra dentro de la capucha (con las cuencas)
proto(
  'cus_craneo',
  'mob',
  ({ S }) => {
    cusBien(S);
    const g = S.grp(0.04),
      o = { ...g, res: 0.022 };
    S.ball([0, 2.38, 0.08], [0.115, 0.135, 0.13], CUS_CRANEO, o);
    S.box([0, 2.26, 0.12], [0.075, 0.035, 0.06], CUS_CRANEO, { ...o, rd: 0.03 });
    for (const sx of [-1, 1]) S.ball([sx * 0.048, 2.385, 0.195], 0.034, CUS_CRANEO, { neg: true, res: 0.015 });
    S.ball([0, 2.33, 0.205], [0.02, 0.025, 0.02], CUS_CRANEO, { neg: true, res: 0.015 });
  },
  { choque: false }
);
// los ojos: brillan (dos puntos verdes y un halo)
proto(
  'cus_ojos',
  'mob',
  () => {
    const L = [];
    for (const sx of [-1, 1]) {
      const c = [sx * 0.048, 2.385, 0.19];
      L.push([c[0], c[1], c[2], 0.016, 0.016, 0.012, PACK_TODO[PA.ojo2], 1, 32]);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        L.push([
          c[0] + Math.cos(a) * 0.014,
          c[1] + Math.sin(a) * 0.012,
          c[2] - 0.004,
          0.012,
          0.012,
          0.01,
          PACK_TODO[PA.ojo1],
          1,
          32
        ]);
      }
      L.push([c[0], c[1], c[2] + 0.01, 0.045, 0.04, 0.02, PACK_TODO[PA.ojo1], 0.28, 32]);
    }
    return L;
  },
  { crudo: true, choque: false }
);
// la capucha: hueca, abierta por delante, con su caída sobre los hombros y la punta atrás
proto(
  'cus_capucha',
  'mob',
  ({ S }) => {
    cusBien(S);
    const g = S.grp(0.06),
      o = { ...g, res: 0.04, bump: [0.012, 6] };
    S.ball([0, 2.4, 0.01], [0.21, 0.235, 0.225], CUS_VELO, o);
    S.ball([0, 2.55, -0.1], [0.09, 0.1, 0.1], CUS_VELO, o);
    S.lathe([0, 2.03, -0.02], 0.3, [0.33, 0.2], CUS_VELO, o);
    // por dentro y la abertura de delante
    S.ball([0, 2.38, 0.05], [0.175, 0.205, 0.2], CUS_VELO, { neg: true, res: 0.03 });
    S.lathe([0, 2.0, -0.02], 0.3, [0.3, 0.16], CUS_VELO, { neg: true, res: 0.03 });
    S.box([0, 2.36, 0.25], [0.12, 0.17, 0.1], CUS_VELO, { neg: true, rd: 0.08, res: 0.03 });
  },
  { choque: false }
);
// las hombreras: dos láminas por hombro, claras y gastadas
proto(
  'cus_hombreras',
  'mob',
  ({ S }) => {
    cusBien(S);
    for (const sx of [-1, 1]) {
      const g = S.grp(0.03),
        o = { ...g, res: 0.04 };
      S.ball([sx * 0.35, 2.1, -0.01], [0.17, 0.085, 0.16], CUS_ARMA, o);
      S.ball([sx * 0.4, 2.01, -0.01], [0.15, 0.065, 0.145], CUS_ARMA, o);
      S.ball([sx * 0.35, 2.07, -0.01], [0.15, 0.07, 0.14], CUS_ARMA, { neg: true, res: 0.028 });
      S.ball([sx * 0.4, 1.98, -0.01], [0.135, 0.05, 0.13], CUS_ARMA, { neg: true, res: 0.028 });
    }
  },
  { choque: false }
);
// mangas: arriba ceñida y una campana ancha del codo a la muñeca (una por lado)
for (const [lado, sx] of [
  ['D', -1],
  ['I', 1]
])
  proto(
    `cus_manga${lado}`,
    'mob',
    ({ S }) => {
      cusBien(S);
      const A = CUS_ART['brazo' + lado],
        B = CUS_ART['antebrazo' + lado],
        C = CUS_ART['mano' + lado],
        g = S.grp(0.06),
        o = { ...g, res: 0.044, bump: [0.012, 6] };
      S.tube([A, B], 0.11, 0.12, CUS_VELO, o);
      S.lathe([C[0] + sx * 0.005, C[1] - 0.06, C[2] - 0.01], 0.52, [0.19, 0.12], CUS_VELO, o);
      S.lathe([C[0] + sx * 0.005, C[1] - 0.08, C[2] - 0.01], 0.4, [0.16, 0.08], CUS_VELO, { neg: true, res: 0.03 });
    },
    { choque: false }
  );
// las manos: huesudas y oscuras, cerradas (la derecha, sobre el puño de la espada)
for (const [lado, sx] of [
  ['D', -1],
  ['I', 1]
])
  proto(
    `cus_mano${lado}`,
    'mob',
    ({ S }) => {
      cusBien(S);
      const C = CUS_ART['mano' + lado],
        g = S.grp(0.025),
        o = { ...g, res: 0.018 };
      S.ball([C[0], C[1] - 0.07, C[2]], [0.055, 0.075, 0.06], CUS_CRANEO, o);
      for (let k = 0; k < 4; k++) {
        const y = C[1] - 0.04 - k * 0.032;
        S.tube(
          [
            [C[0] - sx * 0.02, y, C[2] + 0.05],
            [C[0] - sx * 0.06, y - 0.01, C[2] + 0.04],
            [C[0] - sx * 0.065, y - 0.015, C[2] - 0.01]
          ],
          0.016,
          0.013,
          CUS_CRANEO,
          o
        );
      }
      S.tube(
        [
          [C[0] + sx * 0.03, C[1] - 0.05, C[2] + 0.04],
          [C[0] - sx * 0.03, C[1] - 0.1, C[2] + 0.07]
        ],
        0.018,
        0.014,
        CUS_CRANEO,
        o
      );
    },
    { choque: false }
  );
const CUS_HOJA_W = t => (t > 0.86 ? 0.15 * (1 - (t - 0.86) / 0.14) + 0.008 : 0.15 - t * 0.03);
// el espadón: hoja oscura con su vaceo, guarda caída, puño de cuero y pomo
proto(
  'cus_espada',
  'mob',
  ({ S }) => {
    cusBien(S);
    const P = CUS_PUNO,
      yG = P[1] + 0.17;
    cusLosa(S, [P[0], yG, P[2]], CUS_EJE, CUS.hoja, CUS_HOJA_W, 0.03, CUS_ACERO, { res: 0.032 });
    // los filos, más claros: dibujan la hoja contra la túnica
    for (const sx of [-1, 1])
      S.tube(
        [0.02, 0.3, 0.6, 0.86, 0.99].map(t => [P[0] + sx * (CUS_HOJA_W(t) / 2 - 0.005), yG + t * CUS.hoja, P[2]]),
        0.008,
        0.006,
        CUS_FILO,
        { res: 0.018 }
      );
    // el vaceo (una ranura en cada cara)
    for (const sz of [-1, 1])
      S.box([P[0], yG + 0.55, P[2] + sz * 0.016], [0.013, 0.45, 0.007], CUS_ACERO, { neg: true, res: 0.012 });
    // guarda: barra con los extremos caídos hacia la hoja
    S.box([P[0], yG, P[2]], [0.2, 0.026, 0.038], CUS_ACERO, { res: 0.018, rd: 0.012 });
    for (const sx of [-1, 1])
      S.tube(
        [
          [P[0] + sx * 0.19, yG, P[2]],
          [P[0] + sx * 0.25, yG + 0.05, P[2]],
          [P[0] + sx * 0.27, yG + 0.11, P[2]]
        ],
        0.026,
        0.014,
        CUS_ACERO,
        { res: 0.016 }
      );
    S.tube(
      [
        [P[0], P[1] - 0.19, P[2]],
        [P[0], yG, P[2]]
      ],
      0.028,
      0.03,
      { r: [PA.corteza1, PA.corteza2, PA.corteza2, PA.corteza3] },
      { res: 0.016, bump: [0.006, 30] }
    );
    S.ball([P[0], P[1] - 0.22, P[2]], 0.05, CUS_ACERO, { res: 0.016 });
  },
  { choque: false }
);
// piernas (casi siempre bajo la túnica) y botas de acero
proto(
  'cus_piernas',
  'mob',
  ({ S }) => {
    cusBien(S);
    for (const lado of ['D', 'I']) {
      const A = CUS_ART['pierna' + lado],
        B = CUS_ART['rodilla' + lado],
        C = CUS_ART['pie' + lado];
      S.tube([A, B], 0.1, 0.085, CUS_CUERDA, { res: 0.05 });
      S.tube([B, C], 0.08, 0.065, CUS_ACERO, { res: 0.045 });
      S.ball([C[0], C[1] - 0.04, C[2] + 0.06], [0.075, 0.06, 0.15], CUS_ACERO, { res: 0.035 });
    }
  },
  { choque: false }
);
proto('cus_falda', 'mob', ({ S }) => (cusBien(S), cusFalda(S, CUS_VELO, { res: 0.048 })), { choque: false });
// (el manto se ve de espaldas: su luz viene de detrás, para que no sea una tabla oscura)
proto(
  'cus_manto',
  'mob',
  ({ S }) => (cusBien(S), (S.sun = norm([0.3, 0.75, -0.6])), cusManto(S, CUS_VELO, { res: 0.04 })),
  {
    choque: false
  }
);

/* ---------------- jirones: tiras que cuelgan (cinto, mangas, hombros) ---------------- */
// [padre, arriba (en el modelo), largo, ancho, giro alrededor de y (hacia dónde mira la tira)]
const CUS_JIRONES = [
  ['cadera', [0.1, CUS.cinto - 0.04, 0.25], 0.95, 0.075, 0.2],
  ['cadera', [-0.19, CUS.cinto - 0.04, 0.2], 0.7, 0.065, -0.6],
  ['cadera', [0.24, CUS.cinto - 0.04, -0.12], 0.8, 0.06, 2.2],
  ['antebrazoD', [-0.56, 1.1, -0.06], 0.55, 0.06, -1.6],
  ['antebrazoD', [-0.42, 1.1, 0.1], 0.42, 0.05, 0.4],
  ['antebrazoI', [0.56, 1.1, -0.06], 0.6, 0.06, 1.6],
  ['antebrazoI', [0.42, 1.1, 0.1], 0.38, 0.05, -0.4],
  ['pecho', [-0.3, 1.98, -0.18], 0.75, 0.07, 3.0],
  ['pecho', [0.28, 1.96, -0.19], 0.62, 0.06, -3.0]
];
const cusJiron = ([, c, L, w, gy]) => {
  const cy = Math.cos(gy),
    sy = Math.sin(gy);
  // ejes: ancho (lado), largo (hacia abajo), cara
  return { c, L, w, X: [cy, 0, -sy], Y: [0, -1, 0], Z: [sy, 0, cy] };
};
CUS_JIRONES.forEach((J, k) =>
  proto(
    `cus_jiron${k}`,
    'mob',
    ({ S }) => {
      cusBien(S);
      const { c, L, w, X, Y, Z } = cusJiron(J),
        a = cusAzar() * 0.2;
      cusLosa(
        S,
        c,
        [X, Y, Z],
        L,
        t => w * (1 - t * 0.45) * (t > 0.85 ? 1 - (t - 0.85) * 3 * (0.5 + a) : 1),
        0.018,
        CUS_VELO,
        {
          res: 0.03
        }
      );
    },
    { choque: false }
  )
);

/* ---------------- el rig ---------------- */
const cusTramos = (y, L) => {
  // mezcla entre huesos según la altura: L = [[y, hueso], …] de abajo arriba
  if (y <= L[0][0]) return [[L[0][1], 1]];
  for (let i = 0; i < L.length - 1; i++) {
    const [y0, a] = L[i],
      [y1, b] = L[i + 1];
    if (y <= y1) {
      const t = smooth(y0, y1, y);
      return a === b
        ? [[a, 1]]
        : [
            [a, 1 - t],
            [b, t]
          ];
    }
  }
  return [[L[L.length - 1][1], 1]];
};
rigDef('custodio', {
  huesos: CUS_HUESOS,
  choques: [
    { hueso: 'piernaD', a: CUS_ART.piernaD, b: CUS_ART.rodillaD, r: 0.13, grupo: 'piernas' },
    { hueso: 'rodillaD', a: CUS_ART.rodillaD, b: CUS_ART.pieD, r: 0.12, grupo: 'piernas' },
    { hueso: 'piernaI', a: CUS_ART.piernaI, b: CUS_ART.rodillaI, r: 0.13, grupo: 'piernas' },
    { hueso: 'rodillaI', a: CUS_ART.rodillaI, b: CUS_ART.pieI, r: 0.12, grupo: 'piernas' },
    { hueso: 'cadera', a: [0, 0.3, 0], b: [0, 0.62, 0], r: 0.46, grupo: 'falda' },
    { hueso: 'cadera', a: [0, 0.62, 0], b: [0, 1.0, 0], r: 0.38, grupo: 'falda' },
    { hueso: 'torso', a: [0, 1.0, 0], b: [0, 1.4, 0], r: 0.3, grupo: 'falda' },
    { hueso: 'pecho', a: [0, 1.5, -0.02], b: [0, 1.95, -0.02], r: 0.29, grupo: 'cuerpo' }
  ],
  telas: [
    {
      nombre: 'falda',
      padre: 'cadera',
      S: 12,
      K: 4,
      cerrada: true,
      rig: [0, 16, 9, 6, 4],
      gravedad: 2.5,
      amort: 0.9,
      estira: 1.6,
      choca: ['piernas'],
      nodo: (s, j) => {
        const a = (s / 12) * TAU,
          y = CUS.cinto - (j / 4) * (CUS.cinto - CUS.hemBase),
          r = cusFaldaR(y);
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      },
      coord: (x, y, z) => [((Math.atan2(x, z) / TAU) * 12 + 12) % 12, ((CUS.cinto - y) / (CUS.cinto - CUS.hemBase)) * 4]
    },
    {
      nombre: 'manto',
      padre: 'pecho',
      S: 6,
      K: 4,
      rig: [0, 9, 3, 1.2, 0.6], // (abajo casi suelto: cuelga y se mueve con el paso, no va tieso con el pecho)
      gravedad: 6,
      amort: 0.9,
      estira: 1.3,
      choca: ['piernas', 'falda', 'cuerpo'],
      nodo: (s, j) => {
        const a = -1 + (2 * s) / 5,
          y = CUS.mantoArriba - (j / 4) * (CUS.mantoArriba - CUS.mantoAbajo);
        return [a * cusMantoW(y), y, cusMantoZ(a, y)];
      },
      coord: (x, y, z) => [
        ((clamp(x / cusMantoW(y), -1, 1) + 1) / 2) * 5,
        ((CUS.mantoArriba - y) / (CUS.mantoArriba - CUS.mantoAbajo)) * 4
      ]
    },
    ...CUS_JIRONES.map((J, k) => {
      const { c, L, w, X } = cusJiron(J);
      return {
        nombre: 'jiron' + k,
        padre: J[0],
        S: 2,
        K: 3,
        rig: [0, 7, 4, 2.5],
        gravedad: 4,
        amort: 0.93,
        estira: 1.2,
        choca: J[0] === 'cadera' ? ['piernas', 'falda'] : [],
        nodo: (s, j) => [c[0] + X[0] * (s - 0.5) * w, c[1] - (j / 3) * L, c[2] + X[2] * (s - 0.5) * w],
        coord: (x, y, z) => [((x - c[0]) * X[0] + (z - c[2]) * X[2]) / w + 0.5, ((c[1] - y) / L) * 3]
      };
    })
  ],
  partes: [
    {
      proto: 'cus_cuerpo',
      piel: (x, y) =>
        cusTramos(y, [
          [1.3, 'cadera'],
          [1.55, 'torso'],
          [1.8, 'pecho'],
          [2.12, 'pecho'],
          [2.22, 'cuello']
        ])
    },
    { proto: 'cus_craneo', hueso: 'cabeza' },
    { proto: 'cus_ojos', hueso: 'cabeza', brilla: true },
    {
      proto: 'cus_capucha',
      piel: (x, y) =>
        cusTramos(y, [
          [2.06, 'pecho'],
          [2.24, 'cuello'],
          [2.34, 'cabeza']
        ])
    },
    {
      proto: 'cus_hombreras',
      piel: x => [
        ['pecho', 0.45],
        [x < 0 ? 'brazoD' : 'brazoI', 0.55]
      ]
    },
    ...['D', 'I'].map(l => ({
      proto: 'cus_manga' + l,
      piel: (x, y) =>
        cusTramos(y, [
          [1.52, 'antebrazo' + l],
          [1.7, 'brazo' + l],
          [1.98, 'brazo' + l],
          [2.12, 'pecho']
        ])
    })),
    { proto: 'cus_manoD', hueso: 'manoD' },
    { proto: 'cus_manoI', hueso: 'manoI' },
    { proto: 'cus_espada', hueso: 'espada' },
    {
      proto: 'cus_piernas',
      piel: (x, y) => {
        const l = x < 0 ? 'D' : 'I';
        return cusTramos(y, [
          [0.18, 'pie' + l],
          [0.26, 'rodilla' + l],
          [0.52, 'rodilla' + l],
          [0.64, 'pierna' + l]
        ]);
      }
    },
    { proto: 'cus_falda', tela: 'falda' },
    { proto: 'cus_manto', tela: 'manto' },
    ...CUS_JIRONES.map((J, k) => ({ proto: 'cus_jiron' + k, tela: 'jiron' + k }))
  ]
});

/* ---------------- poses ---------------- */
// Una pose: { hueso: [rx, ry, rz] } (respecto a su padre), '@hueso': [dx, dy, dz] (desplazado), '#pieD' / '#pieI':
// [x, y, z] (dónde va cada pie, en el modelo: las piernas van solas, con cinemática inversa), '=espada': [x, y, z, rx,
// ry, rz] (el puño y el giro de la espada, en el modelo: el brazo derecho la sigue) y '=manoI': [d, peso] (la mano
// izquierda, en la espada a d metros a lo largo de la hoja; peso 0 = suelta, con su pose).
// Signos: rx > 0 inclina el tronco o la cabeza hacia delante y dobla las rodillas; rx < 0 lleva un brazo hacia
// delante; ry > 0 gira hacia su izquierda (+x); rz > 0 abre el brazo izquierdo. La espada en reposo apunta a +y: rx = π/2,
// hacia delante; rx = π, hacia abajo.
const PI = Math.PI;
const CUS_BASE = {
  cadera: [0, 0, 0],
  '@cadera': [0, -0.05, 0],
  torso: [0.06, 0, 0],
  pecho: [0.06, 0, 0],
  cuello: [0.04, 0, 0],
  cabeza: [0.12, 0, 0],
  brazoI: [0.08, 0, 0.16],
  antebrazoI: [-0.35, 0, 0],
  '#pieD': [-0.17, 0.1, 0.05],
  '#pieI': [0.17, 0.1, -0.03],
  '=espada': [-0.44, 1.16, 0.36, 2.05, -0.15, 0],
  '=manoI': [0.1, 0]
};
const cusP = o => ({ ...CUS_BASE, ...o });
const CUS_G = cusP({});
const CUS_DORMIDO = cusP({
  '@cadera': [0, -0.55, -0.02],
  torso: [0.24, 0, 0],
  pecho: [0.12, 0, 0],
  cuello: [0.15, 0, 0],
  cabeza: [0.5, 0, 0],
  '#pieD': [-0.17, 0.07, -0.5],
  '#pieI': [0.18, 0.1, 0.42],
  '=espada': [-0.02, 1.3, 0.62, PI, 0, 0],
  '=manoI': [-0.11, 1]
});
const CUS_DE_PIE_ESPADA = cusP({
  '@cadera': [0, -0.07, 0],
  torso: [0.12, 0, 0],
  cabeza: [0.1, 0, 0],
  '=espada': [-0.02, 1.3, 0.62, PI, 0, 0],
  '=manoI': [-0.11, 1]
});
const CUS_JOLT = cusP({
  '@cadera': [0, -0.1, -0.15],
  torso: [-0.35, 0.2, 0.1],
  cabeza: [-0.3, 0, 0.1],
  brazoI: [0.3, 0, 0.7],
  '=espada': [-0.78, 1.25, 0.1, 2.4, -0.8, 0]
});
const CUS_CLIPS = {
  // [tiempo, pose, cómo llega a ella]
  despierta: [
    [0, CUS_DORMIDO],
    [0.9, { ...CUS_DORMIDO, cabeza: [0.08, 0, 0], cuello: [0, 0, 0] }, 'io'],
    [1.3, { ...CUS_DORMIDO, cabeza: [0.05, 0, 0], cuello: [0, 0, 0], torso: [0.3, 0, 0] }, 'io'],
    [2.3, CUS_DE_PIE_ESPADA, 'io'],
    [2.75, { ...CUS_DE_PIE_ESPADA, '=espada': [-0.1, 1.78, 0.55, PI - 0.2, 0, 0], '=manoI': [-0.11, 0.6] }, 'in'],
    [3.1, cusP({ '=espada': [-0.5, 1.35, 0.35, 1.6, -0.4, 0], torso: [0, -0.15, 0] }), 'out'],
    [3.4, CUS_G, 'io']
  ],
  tajo: [
    [0, CUS_G],
    [0.4, cusP({ '@cadera': [0, -0.08, 0], '=espada': [-0.3, 1.55, 0.35, 1.0, 0, 0], '=manoI': [-0.11, 0.8] }), 'io'],
    [
      1.05,
      cusP({
        '@cadera': [0, -0.1, -0.06],
        torso: [-0.18, 0, 0],
        pecho: [-0.12, 0, 0],
        cabeza: [-0.1, 0, 0],
        '=espada': [-0.12, 2.62, -0.12, -0.55, 0, 0],
        '=manoI': [-0.11, 1],
        '#pieD': [-0.17, 0.1, -0.12],
        '#pieI': [0.17, 0.1, 0.14]
      }),
      'io'
    ],
    [
      1.45,
      cusP({
        '@cadera': [0, -0.12, -0.08],
        torso: [-0.22, 0, 0],
        pecho: [-0.14, 0, 0],
        cabeza: [-0.12, 0, 0],
        '=espada': [-0.1, 2.66, -0.2, -0.8, 0, 0],
        '=manoI': [-0.11, 1],
        '#pieD': [-0.17, 0.1, -0.12],
        '#pieI': [0.17, 0.1, 0.14]
      }),
      'io'
    ],
    [
      1.62,
      cusP({
        '@cadera': [0, -0.22, 0.18],
        torso: [0.5, 0, 0],
        pecho: [0.25, 0, 0],
        cabeza: [0.15, 0, 0],
        '=espada': [-0.12, 0.98, 0.95, 2.5, 0, 0],
        '=manoI': [-0.11, 1],
        '#pieD': [-0.18, 0.1, 0.5],
        '#pieI': [0.18, 0.1, -0.25]
      }),
      'golpe'
    ],
    [
      2.3,
      cusP({
        '@cadera': [0, -0.2, 0.15],
        torso: [0.42, 0, 0],
        pecho: [0.22, 0, 0],
        cabeza: [0.2, 0, 0],
        '=espada': [-0.12, 0.98, 0.95, 2.5, 0, 0],
        '=manoI': [-0.11, 1],
        '#pieD': [-0.18, 0.1, 0.5],
        '#pieI': [0.18, 0.1, -0.25]
      }),
      'out'
    ],
    [
      2.6,
      cusP({
        '@cadera': [0, -0.1, 0.05],
        torso: [0.2, 0, 0],
        '=espada': [-0.32, 1.32, 0.7, 2.0, -0.1, 0],
        '=manoI': [-0.11, 0.3],
        '#pieD': [-0.18, 0.1, 0.3]
      }),
      'in'
    ],
    [3.0, CUS_G, 'io']
  ],
  barrido: [
    [0, CUS_G],
    [
      1.0,
      cusP({
        '@cadera': [0.05, -0.14, 0],
        torso: [0.1, -0.45, 0],
        pecho: [0.05, -0.3, 0],
        cabeza: [0, 0.55, 0],
        brazoI: [-0.6, 0, 0.5],
        '=espada': [-0.62, 0.92, -0.25, 2.0, -2.3, 0],
        '#pieD': [-0.22, 0.1, -0.2],
        '#pieI': [0.2, 0.1, 0.25]
      }),
      'io'
    ],
    [
      1.12,
      cusP({
        '@cadera': [0.05, -0.15, 0],
        torso: [0.1, -0.5, 0],
        pecho: [0.05, -0.33, 0],
        cabeza: [0, 0.6, 0],
        brazoI: [-0.62, 0, 0.52],
        '=espada': [-0.65, 0.9, -0.32, 2.02, -2.45, 0],
        '#pieD': [-0.22, 0.1, -0.2],
        '#pieI': [0.2, 0.1, 0.25]
      }),
      'io'
    ],
    [
      1.29,
      cusP({
        '@cadera': [0, -0.17, 0.05],
        torso: [0.15, 0.1, 0],
        pecho: [0.08, 0.15, 0],
        cabeza: [0.05, 0, 0],
        brazoI: [0.2, 0, 0.6],
        '=espada': [-0.05, 0.85, 0.78, 2.0, -0.1, 0],
        '#pieD': [-0.22, 0.1, -0.1],
        '#pieI': [0.2, 0.1, 0.25]
      }),
      'in'
    ],
    [
      1.46,
      cusP({
        '@cadera': [-0.04, -0.16, 0.05],
        torso: [0.12, 0.6, 0],
        pecho: [0.05, 0.4, 0],
        cabeza: [0, -0.5, 0],
        brazoI: [0.5, 0, 0.8],
        '=espada': [0.55, 0.88, 0.38, 2.0, 1.9, 0],
        '#pieD': [-0.22, 0.1, 0.0],
        '#pieI': [0.2, 0.1, 0.2]
      }),
      'lin'
    ],
    [
      2.0,
      cusP({
        '@cadera': [-0.05, -0.14, 0.03],
        torso: [0.15, 0.75, 0],
        pecho: [0.05, 0.45, 0],
        cabeza: [0.05, -0.6, 0],
        brazoI: [0.35, 0, 0.7],
        '=espada': [0.62, 0.9, 0.05, 2.1, 2.4, 0],
        '#pieD': [-0.22, 0.1, 0.0],
        '#pieI': [0.2, 0.1, 0.2]
      }),
      'out'
    ],
    [2.8, CUS_G, 'io']
  ],
  estocada: [
    [0, CUS_G],
    [
      0.85,
      cusP({
        '@cadera': [0, -0.12, -0.1],
        torso: [-0.05, -0.35, 0],
        pecho: [0, -0.2, 0],
        cabeza: [0, 0.4, 0],
        brazoI: [-1.2, 0, 0.3],
        antebrazoI: [-0.2, 0, 0],
        '=espada': [-0.42, 1.2, -0.3, 1.75, 0.05, 0],
        '#pieD': [-0.2, 0.1, -0.3],
        '#pieI': [0.18, 0.1, 0.3]
      }),
      'io'
    ],
    [
      1.12,
      cusP({
        '@cadera': [0, -0.2, 0.2],
        torso: [0.4, 0.1, 0],
        pecho: [0.15, 0.05, 0],
        cabeza: [-0.05, -0.1, 0],
        brazoI: [0.5, 0, 0.4],
        '=espada': [-0.18, 0.92, 1.05, 1.92, 0, 0],
        '#pieD': [-0.2, 0.1, 0.65],
        '#pieI': [0.18, 0.1, -0.45]
      }),
      'golpe'
    ],
    [
      1.55,
      cusP({
        '@cadera': [0, -0.18, 0.15],
        torso: [0.34, 0.08, 0],
        pecho: [0.12, 0.05, 0],
        brazoI: [0.4, 0, 0.35],
        '=espada': [-0.2, 0.9, 0.98, 1.95, 0, 0],
        '#pieD': [-0.2, 0.1, 0.6],
        '#pieI': [0.18, 0.1, -0.4]
      }),
      'out'
    ],
    [2.7, CUS_G, 'io']
  ],
  onda: [
    [0, CUS_G],
    [
      0.5,
      cusP({
        torso: [-0.1, 0, 0],
        cabeza: [-0.15, 0, 0],
        '=espada': [-0.05, 2.15, 0.45, PI, 0, 0],
        '=manoI': [-0.1, 1]
      }),
      'io'
    ],
    [
      0.95,
      cusP({
        '@cadera': [0, -0.32, 0.05],
        torso: [0.35, 0, 0],
        pecho: [0.15, 0, 0],
        cabeza: [0.3, 0, 0],
        '=espada': [-0.05, 1.05, 0.8, PI - 0.15, 0, 0],
        '=manoI': [-0.1, 1],
        '#pieD': [-0.24, 0.1, -0.1],
        '#pieI': [0.24, 0.1, 0.05]
      }),
      'golpe'
    ],
    [
      1.7,
      cusP({
        '@cadera': [0, -0.3, 0.05],
        torso: [0.3, 0, 0],
        pecho: [0.12, 0, 0],
        cabeza: [0.25, 0, 0],
        '=espada': [-0.05, 1.05, 0.8, PI - 0.15, 0, 0],
        '=manoI': [-0.1, 1],
        '#pieD': [-0.24, 0.1, -0.1],
        '#pieI': [0.24, 0.1, 0.05]
      }),
      'out'
    ],
    [2.1, cusP({ '=espada': [-0.2, 1.5, 0.5, 2.6, 0, 0], '=manoI': [-0.1, 0.3] }), 'in'],
    [2.5, CUS_G, 'io']
  ],
  // aturdido (se le acabó el aguante): el golpe lo echa atrás, da un traspié, cae sobre una rodilla con la espada
  // clavada, se queda grogui (la cabeza le da vueltas: ver cusPoseDe) y se levanta apoyándose en ella
  tambalea: [
    [0, CUS_G],
    [0.14, CUS_JOLT, 'out'],
    [
      0.38,
      cusP({
        '@cadera': [0, -0.14, -0.1],
        torso: [-0.15, 0.1, 0.12],
        pecho: [-0.05, 0, 0],
        cabeza: [-0.1, 0, 0.18],
        brazoI: [0.2, 0, 0.6],
        '=espada': [-0.7, 1.1, 0.15, 2.6, -0.6, 0],
        '#pieD': [-0.2, 0.1, -0.15],
        '#pieI': [0.2, 0.1, 0.05]
      }),
      'io'
    ],
    [
      0.64,
      cusP({
        '@cadera': [0.05, -0.2, -0.12],
        torso: [0.12, -0.15, -0.12],
        pecho: [0.08, 0, 0],
        cabeza: [0.3, 0, -0.2],
        brazoI: [-0.3, 0, 0.5],
        '=espada': [-0.55, 1.0, 0.35, 2.8, -0.3, 0],
        '#pieD': [-0.22, 0.1, -0.35],
        '#pieI': [0.2, 0.1, 0.12]
      }),
      'io'
    ],
    [
      1.05,
      cusP({
        '@cadera': [0, -0.42, 0],
        torso: [0.42, 0, -0.1],
        pecho: [0.22, 0, 0],
        cabeza: [0.5, 0, 0],
        '#pieD': [-0.17, 0.07, -0.45],
        '#pieI': [0.18, 0.1, 0.35],
        '=espada': [-0.4, 1.0, 0.6, 2.95, 0, 0],
        '=manoI': [-0.11, 0.6]
      }),
      'in'
    ],
    [
      1.2,
      cusP({
        '@cadera': [0, -0.38, 0],
        torso: [0.38, 0, -0.08],
        pecho: [0.2, 0, 0],
        cabeza: [0.42, 0, 0],
        '#pieD': [-0.17, 0.07, -0.45],
        '#pieI': [0.18, 0.1, 0.35],
        '=espada': [-0.4, 1.0, 0.6, 2.95, 0, 0],
        '=manoI': [-0.11, 0.8]
      }),
      'out'
    ],
    [
      2.05,
      cusP({
        '@cadera': [0, -0.36, 0],
        torso: [0.34, 0, -0.05],
        pecho: [0.18, 0, 0],
        cabeza: [0.35, 0, 0],
        '#pieD': [-0.17, 0.07, -0.45],
        '#pieI': [0.18, 0.1, 0.35],
        '=espada': [-0.4, 1.0, 0.6, 2.95, 0, 0],
        '=manoI': [-0.11, 0.8]
      }),
      'io'
    ],
    [
      2.4,
      cusP({
        '@cadera': [0, -0.2, 0.02],
        torso: [0.28, 0, 0],
        pecho: [0.12, 0, 0],
        cabeza: [0.05, 0, 0],
        '#pieD': [-0.18, 0.09, -0.2],
        '#pieI': [0.18, 0.1, 0.2],
        '=espada': [-0.38, 1.05, 0.55, 2.9, 0, 0],
        '=manoI': [-0.11, 0.5]
      }),
      'io'
    ],
    [2.8, CUS_G, 'io']
  ],
  muere: [
    [0, CUS_G],
    [0.25, CUS_JOLT, 'out'],
    [
      1.2,
      cusP({
        '@cadera': [0, -0.62, 0.05],
        torso: [0.3, 0, 0],
        pecho: [0.15, 0, 0],
        cabeza: [0.5, 0, 0],
        '#pieD': [-0.17, 0.07, -0.48],
        '#pieI': [0.17, 0.07, -0.45],
        '=espada': [-0.3, 1.1, 0.55, PI - 0.08, 0, 0],
        '=manoI': [-0.09, 1]
      }),
      'io'
    ],
    [
      2.8,
      cusP({
        '@cadera': [0, -0.66, 0.05],
        torso: [0.55, 0, 0.05],
        pecho: [0.2, 0, 0],
        cabeza: [0.75, 0, 0],
        '#pieD': [-0.17, 0.07, -0.48],
        '#pieI': [0.17, 0.07, -0.45],
        '=espada': [-0.3, 1.08, 0.55, PI - 0.08, 0, 0],
        '=manoI': [-0.09, 1]
      }),
      'io'
    ]
  ]
};
const CUS_EASE = {
  lin: u => u,
  io: u => u * u * (3 - 2 * u),
  in: u => u * u * u,
  out: u => 1 - (1 - u) ** 3,
  golpe: u => u * u * u * u
};
function cusMezcla(A, B, t) {
  const o = {};
  for (const k in A) o[k] = B[k] ? A[k].map((v, i) => v + (B[k][i] - v) * t) : A[k];
  for (const k in B) if (!A[k]) o[k] = B[k];
  return o;
}
function cusClip(K, t) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++)
    if (t <= K[i][0]) {
      const [t0, A] = K[i - 1],
        [t1, B, e = 'io'] = K[i];
      return cusMezcla(A, B, CUS_EASE[e]((t - t0) / (t1 - t0)));
    }
  return K[K.length - 1][1];
}

/* ---------------- cinemática inversa ---------------- */
const cusT = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
const cusDesde = (a, b) => {
  // el giro más corto que lleva la dirección a a la b
  const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1),
    ax = cross(a, b);
  return Math.hypot(ax[0], ax[1], ax[2]) < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : rotM(ax, Math.acos(c));
};
const cusSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// dos huesos (hombro/cadera → codo/rodilla → mano/pie) hacia T, con el codo hacia «polo». Devuelve las dos direcciones
function cusDosHuesos(S, T, L1, L2, polo) {
  const v = cusSub(T, S),
    D = clamp(Math.hypot(v[0], v[1], v[2]), 0.05, L1 + L2 - 1e-3),
    u = norm(v),
    a = (L1 * L1 - L2 * L2 + D * D) / (2 * D),
    h = Math.sqrt(Math.max(0, L1 * L1 - a * a)),
    k = polo[0] * u[0] + polo[1] * u[1] + polo[2] * u[2],
    p = norm([polo[0] - k * u[0], polo[1] - k * u[1], polo[2] - k * u[2]]),
    E = [S[0] + u[0] * a + p[0] * h, S[1] + u[1] * a + p[1] * h, S[2] + u[2] * a + p[2] * h],
    T2 = [S[0] + u[0] * D, S[1] + u[1] * D, S[2] + u[2] * D];
  return [norm(cusSub(E, S)), norm(cusSub(T2, E))];
}
const CUS_L = (() => {
  const d = (a, b) => Math.hypot(...cusSub(CUS_ART[a], CUS_ART[b]));
  return {
    muslo: d('rodillaD', 'piernaD'),
    pierna: d('pieD', 'rodillaD'),
    brazo: d('antebrazoD', 'brazoD'),
    ante: d('manoD', 'antebrazoD') + 0.1,
    dir: n => norm(cusSub(CUS_ART[n[1]], CUS_ART[n[0]]))
  };
})();
// las piernas: en el espacio del modelo (con la cadera ya girada y desplazada)
function cusPiernas(R, P) {
  const Rc = rigEuler(P.cadera || [0, 0, 0]),
    oc = P['@cadera'] || [0, 0, 0],
    ca = CUS_ART.cadera;
  for (const l of ['D', 'I']) {
    const ha = CUS_ART['pierna' + l],
      q = mv(Rc, cusSub(ha, ca)),
      S = [ca[0] + oc[0] + q[0], ca[1] + oc[1] + q[1], ca[2] + oc[2] + q[2]],
      T = P['#pie' + l],
      [d1, d2] = cusDosHuesos(S, T, CUS_L.muslo, CUS_L.pierna, [0, 0.2, 1]),
      Rt = cusT(Rc),
      L1 = cusDesde(CUS_L.dir(['pierna' + l, 'rodilla' + l]), mv(Rt, d1)),
      W1 = mul(Rc, L1),
      L2 = cusDesde(CUS_L.dir(['rodilla' + l, 'pie' + l]), mv(cusT(W1), d2)),
      W2 = mul(W1, L2);
    R.loc['pierna' + l] = L1;
    R.loc['rodilla' + l] = L2;
    R.loc['pie' + l] = cusT(W2); // (el pie, plano)
  }
}
// un brazo hacia un punto del mundo (después de una pasada del cuerpo)
function cusBrazo(R, l, T, polo) {
  const iB = R.D.idx.get('brazo' + l),
    S = R.W[iB].p,
    Pw = R.W[R.D.idx.get('pecho')].A,
    [d1, d2] = cusDosHuesos(S, T, CUS_L.brazo, CUS_L.ante, polo),
    L1 = cusDesde(CUS_L.dir(['brazo' + l, 'antebrazo' + l]), mv(cusT(Pw), d1)),
    W1 = mul(Pw, L1),
    L2 = cusDesde(CUS_L.dir(['antebrazo' + l, 'mano' + l]), mv(cusT(W1), d2));
  R.loc['brazo' + l] = L1;
  R.loc['antebrazo' + l] = L2;
  return mul(W1, L2);
}
// mezcla dos giros (y los deja ortonormales)
function cusGiroMezcla(A, B, t) {
  const M = A.map((v, i) => v + (B[i] - v) * t),
    c0 = norm([M[0], M[3], M[6]]),
    c1n = [M[1], M[4], M[7]],
    k = c0[0] * c1n[0] + c0[1] * c1n[1] + c0[2] * c1n[2],
    c1 = norm([c1n[0] - k * c0[0], c1n[1] - k * c0[1], c1n[2] - k * c0[2]]),
    c2 = cross(c0, c1);
  return [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
}
// la pose entera al rig: tronco y brazo izquierdo con sus giros, piernas y brazos con cinemática inversa
function cusPosar(R, P, pos, giro, dt, suelo) {
  R.loc = {};
  for (const h of R.D.H) {
    R.rot[h.n] = P[h.n] || [0, 0, 0];
    R.off[h.n] = P['@' + h.n] || [0, 0, 0];
  }
  cusPiernas(R, P);
  // primera pasada (solo el cuerpo): dónde quedan los hombros
  rigPaso(R, pos, giro, dt, suelo, true);
  const Ry = rotM([0, 1, 0], giro),
    E = P['=espada'],
    G0 = mv(Ry, [E[0], E[1], E[2]]),
    Gw = [pos[0] + G0[0], pos[1] + G0[1], pos[2] + G0[2]],
    Rs = mul(Ry, rigEuler([E[3], E[4], E[5]])),
    fuera = (sx, y, z) => mv(Ry, norm([sx, y, z])),
    Wa = cusBrazo(R, 'D', Gw, fuera(-0.6, -0.5, -0.6));
  // la espada: su giro, y su punto justo en el puño
  const Wmano = mul(Wa, rigEuler(P.manoD || [0, 0, 0]));
  R.loc.espada = mul(cusT(Wmano), Rs);
  const pB = R.W[R.D.idx.get('brazoD')].p,
    Pw = R.W[R.D.idx.get('pecho')].A,
    codo = mv(Pw, mv(R.loc.brazoD, cusSub(CUS_ART.antebrazoD, CUS_ART.brazoD))),
    muneca = mv(Wa, cusSub(CUS_ART.manoD, CUS_ART.antebrazoD)),
    puno = mv(Wmano, cusSub(CUS_ART.espada, CUS_ART.manoD)),
    real = [
      pB[0] + codo[0] + muneca[0] + puno[0],
      pB[1] + codo[1] + muneca[1] + puno[1],
      pB[2] + codo[2] + muneca[2] + puno[2]
    ];
  R.off.espada = mv(cusT(Wmano), cusSub(Gw, real));
  // la mano izquierda en la espada (si toca)
  const [dI, wI] = P['=manoI'] || [0, 0];
  if (wI > 0.01) {
    const pI = mv(Rs, [0, dI, 0]),
      TI = [Gw[0] + pI[0], Gw[1] + pI[1], Gw[2] + pI[2]];
    const libreB = rigEuler(P.brazoI || [0, 0, 0]),
      libreA = rigEuler(P.antebrazoI || [0, 0, 0]);
    cusBrazo(R, 'I', TI, fuera(0.6, -0.5, -0.5));
    if (wI < 0.99) {
      R.loc.brazoI = cusGiroMezcla(libreB, R.loc.brazoI, wI);
      R.loc.antebrazoI = cusGiroMezcla(libreA, R.loc.antebrazoI, wI);
    }
  }
}

/* ---------------- la pose de cada momento ---------------- */
const CUS_ARRASTRA = cusP({
  '@cadera': [0, -0.12, 0],
  torso: [0.16, 0, 0],
  cabeza: [0.2, 0, 0],
  '=espada': [-0.52, 1.0, 0.02, 2.8, -0.3, 0]
});
// andar: cada pie apoyado medio ciclo (se queda quieto en el suelo mientras el cuerpo pasa) y en el aire el otro medio
function cusAndar(base, fase, k) {
  const S = CUSTODIO_ZANCADA,
    P = { ...base },
    f = fase % 2,
    u = f % 1,
    s = Math.sin(Math.PI * f);
  for (const [l, x, d] of [
    ['D', -0.18, 0],
    ['I', 0.18, 1]
  ]) {
    const g = (f + d) % 2,
      v = g % 1;
    // apoyado (g < 1): de delante a atrás; en el aire: vuelve delante, levantando el pie
    P['#pie' + l] =
      g < 1 ? [x, 0.1, S / 2 - v * S] : [x, 0.1 + 0.2 * Math.sin(Math.PI * v), -S / 2 + CUS_EASE.io(v) * S];
  }
  // la cadera baja al apoyar (pesa) y sube a media zancada; se balancea de lado
  P['@cadera'] = [0.03 * s, -0.17 + 0.07 * Math.sin(Math.PI * u), 0.04];
  P.cadera = [0, 0.1 * s, 0.05 * s];
  P.torso = [base.torso[0] + 0.06, -0.12 * s, -0.04 * s];
  P.cabeza = [base.cabeza[0], base.cabeza[1] + 0.06 * s, 0];
  P.brazoI = [base.brazoI[0] + 0.3 * s * k, base.brazoI[1], base.brazoI[2]];
  const E = base['=espada'];
  P['=espada'] = [E[0], E[1] + 0.04 * Math.cos(2 * Math.PI * u), E[2] - 0.08 * s, E[3], E[4], E[5]];
  return P;
}
const CUSTODIO_ZANCADA = 0.85; // (= MOBC.CUSTODIO.zancada)
const cusDifAng = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
function cusPoseDe(m, dt) {
  const A = m.anim,
    C = CUS_CLIPS;
  let P;
  switch (m.est) {
    case 'duerme':
      P = { ...CUS_DORMIDO, pecho: [0.12 + 0.025 * Math.sin(G.now * 0.9), 0, 0] };
      break;
    case 'despierta':
      P = cusClip(C.despierta, m.t);
      break;
    case 'arrodilla':
      P = cusClip(C.despierta, Math.max(0, 3.4 - m.t * (3.4 / MOBC.CUS_DURA.arrodilla)));
      break;
    case 'ataque':
      P = cusClip(C[m.ataque] || C.tajo, m.t);
      break;
    case 'tambalea': {
      // grogui: encima de la pose, la cabeza y el tronco se mecen (más en medio, nada al principio ni al final)
      P = cusClip(C.tambalea, m.t);
      const w = smooth(0.5, 1.0, m.t) * (1 - smooth(2.1, 2.5, m.t)),
        t = m.t;
      P = {
        ...P,
        cabeza: [
          P.cabeza[0] + 0.06 * Math.sin(t * 2.3) * w,
          P.cabeza[1] + 0.14 * Math.sin(t * 2.1) * w,
          P.cabeza[2] + 0.18 * Math.sin(t * 3.2) * w
        ],
        cuello: [P.cuello[0], P.cuello[1], P.cuello[2] + 0.08 * Math.sin(t * 3.2 + 0.6) * w],
        torso: [P.torso[0], P.torso[1], P.torso[2] + 0.06 * Math.sin(t * 1.6) * w],
        pecho: [P.pecho[0] + 0.04 * Math.sin(t * 3.2) * w, P.pecho[1], P.pecho[2]]
      };
      break;
    }
    case 'muere':
      P = cusClip(C.muere, m.t);
      break;
    default: {
      // en guardia; andando, con la capa de andar encima (más o menos según lo deprisa que va)
      A.w += ((m.v > 0.05 ? 1 : 0) - A.w) * (1 - Math.exp(-dt * 5));
      const base = m.est === 'vuelve' ? CUS_ARRASTRA : CUS_G;
      P = A.w > 0.01 ? cusMezcla(base, cusAndar(base, m.fase || 0, A.w), A.w) : base;
      // respira
      P = { ...P, pecho: [P.pecho[0] + 0.02 * Math.sin(G.now * 1.3), P.pecho[1], P.pecho[2]] };
    }
  }
  // al cambiar de estado o de ataque, un fundido corto desde la pose de antes
  const clave = m.est + (m.est === 'ataque' ? m.ataque : '');
  if (clave !== A.clave) {
    A.clave = clave;
    A.de = A.ult;
    A.k = A.de ? 0 : 1;
  }
  if (A.k < 1) {
    A.k = Math.min(1, A.k + dt / 0.3);
    P = cusMezcla(A.de, P, CUS_EASE.io(A.k));
  }
  // mira al jugador (la cabeza y el cuello), despierto
  if (A.mira && m.est !== 'duerme' && m.est !== 'muere') {
    const a = clamp(cusDifAng(A.mira, m.giro), -0.8, 0.8);
    A.cab += (a - A.cab) * (1 - Math.exp(-dt * 3));
  } else A.cab *= Math.exp(-dt * 2);
  P = {
    ...P,
    cabeza: [P.cabeza[0], P.cabeza[1] + A.cab * 0.6, P.cabeza[2]],
    cuello: [P.cuello[0], P.cuello[1] + A.cab * 0.3, P.cuello[2]]
  };
  A.ult = P;
  return P;
}

/* ---------------- el mob ---------------- */
const CUS_VERDE = [13, 33, 38],
  CUS_POLVO = [34, 25, 53],
  CUS_PUNTA = [CUS_PUNO[0], CUS_PUNO[1] + 0.17 + CUS.hoja, CUS_PUNO[2]],
  CUS_GUARDA = [CUS_PUNO[0], CUS_PUNO[1] + 0.25, CUS_PUNO[2]],
  CUS_OJOS = [0, 2.385, 0.2];
const cusLejos = m => Math.hypot(m.pos[0] - hero.x, m.pos[2] - hero.z);
function cusSacudir(m, k, R = 16) {
  const d = cusLejos(m);
  if (d < R) HOL.shake = Math.max(HOL.shake, k * (1 - d / R));
}
function cusSon(m, fn, R = 22) {
  const d = cusLejos(m);
  if (d < R) fn(1 - d / R);
}
function cusPolvo(p, n, v = 1.6) {
  burst([p[0], p[1] + 0.05, p[2]], n, v, CUS_POLVO, 0, 0.7, 2, 0.6);
}
// te da: empujón, por el aire y un rato aturdido. Con la voltereta o el dash en ese momento, no
function cusDar(m, dir, fuerza, aturde, sube = 4.5) {
  if (m.anim.dio) return;
  m.anim.dio = true;
  if (hero.roll > 0 || hero.dashFx > 0) {
    cusSon(m, k => Snd.burst(1800, 0.12, 0.1 * k, 'bandpass'));
    return;
  }
  hero.vx = dir[0] * fuerza;
  hero.vz = dir[1] * fuerza;
  hero.vy = sube;
  hero.ground = false;
  hero.aturdido = Math.max(hero.aturdido || 0, aturde);
  vidaQuitar(Math.round(fuerza * 0.8), { de: 'el Custodio velado' });
  // (que se vea claro: estrellas que saltan de la cabeza y una campanada)
  burst([hero.x, hero.y + 0.7, hero.z], 12, 1.6, [48, 49, 39], 1, 0.5, 3, 1.2);
  Snd.tone(1320, 1280, 0.9, 0.05, 'triangle');
  ATURDIDO.pio = 0.25;
  HOL.shake = Math.max(HOL.shake, 0.8);
  flash(0.28, 90);
  Snd.burst(160, 0.35, 0.4, 'lowpass');
  Snd.tone(220, 70, 0.4, 0.12, 'triangle');
  burst([hero.x, hero.y + 0.3, hero.z], 14, 2.2, [39, 51, 62], 0, 0.4);
}
// la dirección de m a ti (o hacia donde mira, si estás encima)
function cusHacia(m) {
  const dx = hero.x - m.pos[0],
    dz = hero.z - m.pos[2],
    d = Math.hypot(dx, dz);
  return d > 1e-3 ? [dx / d, dz / d] : [Math.sin(m.giro), Math.cos(m.giro)];
}
// ¿la hoja (de la guarda a la punta) toca al jugador? (en vertical: de sus pies a su cabeza)
function cusHojaToca(m, r = 0.38) {
  const R = m.R,
    a = rigHueso(R, 'espada', CUS_GUARDA),
    b = rigHueso(R, 'espada', CUS_PUNTA);
  for (let k = 0; k <= 8; k++) {
    const u = k / 8,
      x = a[0] + (b[0] - a[0]) * u,
      y = a[1] + (b[1] - a[1]) * u,
      z = a[2] + (b[2] - a[2]) * u;
    if (Math.hypot(x - hero.x, z - hero.z) < r && y > hero.y - 0.1 && y < hero.y + 0.62) return true;
  }
  return false;
}
// los ataques: sus momentos (efectos, sonido, viento en la ropa) y si te dan
function cusAtaque(m, t0, t1) {
  const A = MOBC.CUS_ATAQUES[m.ataque],
    cruza = x => t0 < x && t1 >= x,
    R = m.R,
    f = [Math.sin(m.giro), Math.cos(m.giro)],
    dentro = (a, b) => t1 >= a && t0 <= b;
  if (t0 <= 0.0001) m.anim.dio = false;
  // la estela de la punta mientras corta
  const corta =
    m.ataque === 'tajo'
      ? dentro(1.45, 1.66)
      : m.ataque === 'onda'
        ? dentro(0.6, 0.97)
        : dentro(A.desde - 0.08, A.hasta);
  if (corta) {
    const p = rigHueso(R, 'espada', CUS_PUNTA),
      q = rigHueso(R, 'espada', [CUS_PUNTA[0], CUS_PUNTA[1] - 0.5, CUS_PUNTA[2]]);
    for (const s of [p, q]) fx(s, [0, 0.2, 0], 0.35, [62, 51, 39], 0, 0, 2, 2.4);
  }
  switch (m.ataque) {
    case 'tajo': {
      if (cruza(0.4)) cusSon(m, k => Snd.tone(90, 140, 0.9, 0.05 * k, 'sawtooth'));
      if (cruza(1.5)) {
        cusSon(m, k => Snd.burst(500, 0.25, 0.18 * k, 'bandpass'));
        R.empuje[1] += 2.5;
      }
      if (cruza(A.golpe)) {
        const p = [m.pos[0] + f[0] * A.alcance, m.pos[1], m.pos[2] + f[1] * A.alcance];
        p[1] = groundAt(p[0], p[2], m.pos[1] + 1) ?? m.pos[1];
        cusPolvo(p, 46, 3.4);
        burst([p[0], p[1] + 0.1, p[2]], 18, 4.2, [25, 53, 4], 1, 0.6, 9, 3); // piedritas
        pulse('p4', p, 3.2, 1, 0, 0.6);
        cusSacudir(m, 1.1, 20);
        cusSon(m, k => {
          Snd.burst(90, 0.7, 0.55 * k, 'lowpass');
          Snd.tone(70, 32, 0.9, 0.22 * k, 'sine');
        });
        R.empuje[0] -= f[0] * 3;
        R.empuje[2] -= f[1] * 3;
        // de lleno o por la onda del golpe (solo en el suelo)
        const d = Math.hypot(hero.x - p[0], hero.z - p[2]),
          suelo = hero.ground || hero.y - p[1] < 0.3;
        if (d < A.radio + 0.3) cusDar(m, cusHacia(m), 7, 1.0, 5.5);
        else if (d < A.onda && suelo) cusDar(m, [(hero.x - p[0]) / d, (hero.z - p[2]) / d], 5, 0.5, 3.2);
        m.anim.clavada = p;
      }
      if (cruza(2.55) && m.anim.clavada) {
        cusPolvo(m.anim.clavada, 14, 1.2);
        cusSon(m, k => Snd.burst(300, 0.3, 0.14 * k, 'lowpass'));
      }
      break;
    }
    case 'barrido':
      if (cruza(0.5)) cusSon(m, k => Snd.tone(110, 70, 0.8, 0.05 * k, 'sawtooth'));
      if (cruza(A.desde)) {
        cusSon(m, k => Snd.burst(700, 0.45, 0.22 * k, 'bandpass'));
        R.empuje[0] += f[1] * 4;
        R.empuje[2] -= f[0] * 4;
      }
      if (dentro(A.desde, A.hasta)) {
        // la hoja pasa a ras de suelo, levantando la hierba
        const p = rigHueso(R, 'espada', CUS_PUNTA);
        if (Math.random() < 0.5) cusPolvo([p[0], groundAt(p[0], p[2], p[1] + 1) ?? p[1], p[2]], 3, 1.2);
        if (cusHojaToca(m)) {
          const d = cusHacia(m);
          cusDar(m, [d[0] * 0.5 - f[1] * 0.85, d[1] * 0.5 + f[0] * 0.85], 7.5, 0.8, 4);
        }
      }
      if (cruza(A.hasta)) pulse('p4', [m.pos[0] + f[0] * 1.2, m.pos[1], m.pos[2] + f[1] * 1.2], 2.6, 0.7, 0, 0.5);
      break;
    case 'estocada':
      if (cruza(0.3)) cusSon(m, k => Snd.tone(130, 95, 0.6, 0.05 * k, 'sawtooth'));
      if (cruza(A.desde)) {
        cusSon(m, k => Snd.burst(900, 0.3, 0.2 * k, 'bandpass'));
        cusPolvo(m.pos, 16, 2);
        R.empuje[0] -= f[0] * 5;
        R.empuje[2] -= f[1] * 5;
      }
      if (dentro(A.desde, A.hasta) && cusHojaToca(m, 0.42)) cusDar(m, f, 6.5, 0.9, 3.5);
      if (cruza(A.hasta)) cusSacudir(m, 0.35);
      break;
    case 'onda':
      if (cruza(0.2)) cusSon(m, k => Snd.tone(60, 120, 0.7, 0.07 * k, 'sine'));
      if (cruza(A.golpe)) {
        const p = rigHueso(R, 'espada', CUS_PUNTA);
        p[1] = groundAt(p[0], p[2], m.pos[1] + 1) ?? m.pos[1];
        cusPolvo(p, 30, 2.6);
        cusSacudir(m, 1.0, 22);
        pulse('p5', p, A.radio, 1.2, 0, 0.9);
        cusSon(m, k => {
          Snd.burst(70, 0.9, 0.5 * k, 'lowpass');
          Snd.tone(300, 900, 0.7, 0.05 * k, 'sine');
        });
        R.empuje[1] += 4;
        m.anim.onda = { p, r: 0.4 };
      }
      break;
  }
}
// un corro de estrellas que gira (aturdido): c, el centro; r, el radio. Cada estrella deja una estela corta
const CUS_ESTRELLA = [48, 49, 39];
function cusEstrellas(c, r, n, k = 1) {
  const t = G.now * 3.6;
  for (let j = 0; j < n; j++) {
    const a = t + (j / n) * TAU;
    fx(
      [c[0] + Math.cos(a) * r, c[1] + 0.07 * Math.sin(a * 2 + t), c[2] + Math.sin(a) * r],
      [0, 0, 0],
      0.14 * k,
      CUS_ESTRELLA,
      j % 2,
      0,
      0,
      2.8
    );
  }
}
// aturdido: el golpe que lo rompe (destello, chispas, ropa al aire, clang), la rodilla al suelo, las estrellas y el
// pitido mientras está grogui, y el gruñido al levantarse. t0: el tiempo de antes en este estado (-1 si acaba de entrar)
function cusAturdido(m, t0, t) {
  const R = m.R,
    cruza = x => t0 < x && t >= x,
    f = [Math.sin(m.giro), Math.cos(m.giro)];
  if (t0 < 0) {
    m.destello = 0.18;
    burst(rigHueso(R, 'pecho', [0, 1.9, 0.25]), 26, 3.4, [39, 49, 62], 1, 0.45, 4, 0.8);
    R.empuje[0] -= f[0] * 6;
    R.empuje[1] += 4;
    R.empuje[2] -= f[1] * 6;
    cusSacudir(m, 0.6, 16);
    cusSon(m, k => {
      Snd.burst(2300, 0.3, 0.28 * k, 'bandpass'); // clang
      Snd.tone(940, 900, 1.4, 0.05 * k, 'triangle'); // y queda vibrando
      Snd.tone(170, 55, 1.0, 0.1 * k, 'sawtooth'); // el quejido
    });
  }
  if (cruza(1.05)) {
    const q = rigHueso(R, 'rodillaD', CUS_ART.rodillaD);
    cusPolvo([q[0], m.pos[1], q[2]], 22, 1.8);
    cusSacudir(m, 0.45, 14);
    cusSon(m, k => {
      Snd.burst(110, 0.45, 0.4 * k, 'lowpass');
      Snd.tone(60, 35, 0.4, 0.14 * k, 'sine');
    });
  }
  // grogui: estrellas sobre la capucha y un pitido que sube y baja
  if (t > 0.45 && t < 2.3) {
    cusEstrellas(rigHueso(R, 'cabeza', [0, 2.78, 0.02]), 0.42, 5, t > 2.05 ? 0.6 : 1);
    for (const x of [0.6, 1.15, 1.7])
      if (cruza(x)) cusSon(m, k => Snd.tone(1250 + x * 120, 1650 + x * 120, 0.16, 0.025 * k, 'sine'));
  }
  if (cruza(2.3)) {
    cusPolvo(rigHueso(R, 'espada', CUS_PUNTA), 14, 1.2);
    cusSon(m, k => Snd.tone(70, 140, 0.7, 0.1 * k, 'sawtooth'));
    R.empuje[1] += 2;
  }
}
// la onda verde: un anillo que crece por el suelo; te tira si estás en el suelo cuando pasa
function cusOnda(m, dt) {
  const O = m.anim.onda,
    A = MOBC.CUS_ATAQUES.onda;
  if (!O) return;
  const r0 = O.r;
  O.r += A.vel * dt;
  const n = Math.round(O.r * 7);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + Math.random() * 0.2,
      x = O.p[0] + Math.cos(a) * O.r,
      z = O.p[2] + Math.sin(a) * O.r;
    if (Math.random() < 0.5)
      fx([x, (groundAt(x, z, O.p[1] + 1) ?? O.p[1]) + 0.06, z], [0, 1.1, 0], 0.45, CUS_VERDE, 0, 0, 2, 2.8);
  }
  const d = Math.hypot(hero.x - O.p[0], hero.z - O.p[2]);
  if (d > r0 - A.ancho && d < O.r + A.ancho && (hero.ground || hero.y - O.p[1] < 0.25))
    cusDar(m, [(hero.x - O.p[0]) / (d || 1), (hero.z - O.p[2]) / (d || 1)], 6.5, 0.7, 4);
  if (O.r > A.radio) m.anim.onda = null;
}
// los pasos: polvo, temblor y un golpe sordo
function cusPisada(m, l) {
  const p = rigHueso(m.R, 'pie' + l, CUS_ART['pie' + l]);
  cusPolvo([p[0], m.pos[1], p[2]], 7, 0.9);
  cusSacudir(m, 0.28, 12);
  cusSon(
    m,
    k => {
      Snd.burst(110, 0.25, 0.3 * k, 'lowpass');
      Snd.tone(55, 38, 0.3, 0.12 * k, 'sine');
    },
    18
  );
}
// que no lo atravieses: te saca de su radio
function cusApartar(m) {
  const dx = hero.x - m.pos[0],
    dz = hero.z - m.pos[2],
    d = Math.hypot(dx, dz),
    r = MOBC.CUSTODIO.r + 0.25;
  if (d < r && d > 1e-4 && hero.y < m.pos[1] + 2.2) {
    hero.x = m.pos[0] + (dx / d) * r;
    hero.z = m.pos[2] + (dz / d) * r;
  }
}
// uno del servidor: dónde está (mobRedMover) y su estado, que llega con el ataque dentro; el tiempo en cada estado
// lo lleva cada cliente desde que le llega (las fotos van todas con el mismo retraso)
function cusRed(m, dt) {
  mobRedMover(m, dt);
  const A = m.anim,
    cod = m.est;
  if (cod !== A.cod) {
    A.cod = cod;
    const d = MOBC.mobEstDe(cod);
    m.estRed = d.est;
    if (d.ataque) m.ataque = d.ataque;
    m.t = 0;
  } else m.t = (m.t || 0) + dt;
  m.est = m.estRed || 'duerme';
  if (m.giroObj !== undefined) m.giro += cusDifAng(m.giroObj, m.giro) * Math.min(1, dt * 8);
  m.fase = (m.fase || 0) + (m.v * dt) / CUSTODIO_ZANCADA;
  if (m.est === 'despierta' && m.t === 0) return 'despierta';
  return '';
}
mobTipo('custodio', {
  props: [],
  crear(m) {
    Object.assign(m, MOBC.mobNuevo('custodio', m.pos, {}), { pos: m.pos, giro: m.giro, casa: m.casa });
    m.giroCasa = m.giro;
    m.aguante = MOBC.CUSTODIO.aguante;
    m.R = rigNuevo('custodio');
    m.anim = { w: 0, k: 1, cab: 0, clave: '', paso: 0, dio: false, onda: null, ojos: 0 };
    m.sombra = mobPieza(m, 'sombra', { escala: 1.6 });
    m.cuerpo = mobPieza(m, 'custodio');
    m.luz = vivoLuz(m.pos, { r: 2.4, color: [0.36, 1, 0.55], k: 0 });
  },
  paso(m, dt) {
    const A = m.anim,
      t0 = m.t || 0,
      est0 = m.est,
      fase0 = Math.floor(m.fase || 0);
    const ev = m.red ? cusRed(m, dt) : MOBC.mobPaso(m, dt, mobCtx(m));
    if (ev === 'fuera' || (m.red && m.muerto && m.est === 'muere' && m.t >= MOBC.CUS_DURA.muere)) {
      mobBorrar(m);
      return;
    }
    const J = jugadorCerca(m.pos[0], m.pos[2], m.mapa);
    A.mira = J ? Math.atan2(J.j.x - m.pos[0], J.j.z - m.pos[2]) : 0;
    if (ev === 'despierta' || (m.est === 'despierta' && est0 !== 'despierta')) {
      cusSon(
        m,
        k => {
          Snd.tone(48, 96, 2.4, 0.12 * k, 'sawtooth');
          Snd.tone(196, 98, 2.2, 0.03 * k, 'sine');
        },
        26
      );
      A.ojos = 2.5;
    }
    if (m.est === 'tambalea') cusAturdido(m, est0 === 'tambalea' ? t0 : -1, m.t);
    // el ataque en curso (si no acaba de empezar otro, sigue el tiempo de antes)
    if (m.est === 'ataque') cusAtaque(m, est0 === 'ataque' ? t0 : 0, m.t);
    cusOnda(m, dt);
    if (m.est === 'despierta' && t0 < 2.75 && m.t >= 2.75) {
      cusPolvo(rigHueso(m.R, 'espada', CUS_PUNTA), 16, 1.4);
      cusSon(m, k => Snd.burst(400, 0.35, 0.16 * k, 'lowpass'));
    }
    // la pose y la ropa
    const P = cusPoseDe(m, dt);
    cusPosar(m.R, P, m.pos, m.giro, dt, m.pos[1]);
    const R = m.R;
    R.viento = 0.5 + 0.5 * Math.sin(G.now * 0.4);
    rigPaso(R, m.pos, m.giro, dt, m.pos[1]);
    if (Math.floor(m.fase || 0) !== fase0 && A.w > 0.3) cusPisada(m, Math.floor(m.fase) % 2 ? 'I' : 'D');
    if (!m.muerto && m.est !== 'duerme') cusApartar(m);
    // los ojos: se encienden al despertar; se apagan al morir
    const ojo = rigHueso(R, 'cabeza', CUS_OJOS);
    A.ojos = Math.max(0, A.ojos - dt * 1.5);
    m.luz.p = ojo;
    m.luz.k =
      m.est === 'duerme'
        ? 0.12
        : m.est === 'muere'
          ? Math.max(0, 0.45 - m.t / 5.8)
          : m.est === 'tambalea'
            ? 0.12 + 0.3 * Math.abs(Math.sin(m.t * 9)) // (parpadean: está grogui)
            : 0.4 + A.ojos * 0.25 + 0.05 * Math.sin(G.now * 3);
    // se deshace al final de la muerte
    const corte = m.est === 'muere' ? clamp((m.t - 2.6) / 2.4, 0, 1) * 1.1 : 0;
    if (corte > 0 && Math.random() < 0.6)
      burst(
        [m.pos[0] + rr(0.6), m.pos[1] + 0.5 + Math.random() * 2, m.pos[2] + rr(0.6)],
        2,
        0.4,
        [62, 51, ...CUS_VERDE],
        0,
        1.2,
        -0.6,
        0.6
      );
    m.destello = Math.max(0, (m.destello || 0) - dt);
    rigEstampar(R, m.cuerpo, 1, m.destello > 0 ? 2 : 0, corte);
    m.cuerpo.pos = m.pos;
    m.cuerpo.giro = m.giro;
    entPose(m.sombra, m.pos, 0, null);
  },
  radio: () => MOBC.CUSTODIO.r,
  alto: () => MOBC.CUSTODIO.alto,
  muerteLarga: true,
  golpe(m, dir, empuje, dano) {
    m.destello = 0.1;
    m.R.empuje[0] += dir[0] * 2;
    m.R.empuje[2] += dir[1] * 2;
    if (!m.red) MOBC.golpeCustodio(m, dano);
    cusSon(m, k => Snd.burst(1400, 0.08, 0.1 * k, 'bandpass'));
  },
  morir(m) {
    if (!m.red) MOBC.muereCustodio(m);
    cusSon(
      m,
      k => {
        Snd.tone(220, 40, 3.5, 0.1 * k, 'sawtooth');
        Snd.tone(330, 110, 3, 0.04 * k, 'sine');
      },
      30
    );
  },
  quitar(m) {
    vivoQuitar(m.luz);
  }
});

/* ---------------- su sitio: el túmulo ---------------- */
// un montículo de tierra con musgo y flores, donde vela arrodillado (lo pone el mapa: ver mapa-huerto.js)
const CUS_TIERRA = {
  r: [PA.corteza1, PA.corteza2, PA.corteza2, PA.corteza3, PA.salvia2],
  grime: { ramp: [PA.salvia1, PA.salvia2], from: 0.3, to: 0.6 },
  top: { min: 0.45, r: [PA.salvia3, PA.salvia4, PA.salvia5, PA.salvia6], leaf: { l: 0.09, w: 0.05 } }
};
const CUS_PIEDRA = {
  r: [PA.corteza3, PA.marmol1, PA.marmol2, PA.marmol2, PA.marmol3],
  wear: { t: 0.35 },
  grime: { ramp: [PA.salvia2, PA.salvia3], from: 0.3, to: 0.6 }
};
proto(
  'cus_tumulo',
  'decoración',
  ({ S, B, P, azar }) => {
    const g = S.grp(0.3);
    S.ball([0, -0.5, 0], [1.9, 0.78, 1.7], CUS_TIERRA, { ...g, res: 0.1, bump: [0.05, 3] });
    for (let k = 0; k < 5; k++) {
      const a = azar() * TAU,
        d = 0.9 + azar() * 0.6;
      S.ball([Math.cos(a) * d, -0.2, Math.sin(a) * d * 0.9], 0.35 + azar() * 0.25, CUS_TIERRA, { ...g, res: 0.1 });
    }
    // piedras medio hundidas
    for (let k = 0; k < 4; k++) {
      const a = azar() * TAU,
        d = 1.1 + azar() * 0.6;
      S.ball([Math.cos(a) * d, 0.02, Math.sin(a) * d], [0.2 + azar() * 0.12, 0.14, 0.17], CUS_PIEDRA, {
        res: 0.04,
        bump: [0.02, 9]
      });
    }
    // flores blancas y rosas por encima (como en el huerto)
    for (let k = 0; k < 220; k++) {
      const a = azar() * TAU,
        r = Math.sqrt(azar()) * 1.6,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r * 0.9,
        y = -0.5 + 0.78 * Math.sqrt(Math.max(0, 1 - (x / 1.9) ** 2 - (z / 1.7) ** 2)) + 0.03;
      if (y < 0.02) continue;
      B.iso(x, y, z, 0.04 + azar() * 0.02, P(azar() < 0.55 ? PA.florBlanca : PA.florRosa), 2.6, {});
    }
  },
  { choque: true }
);
