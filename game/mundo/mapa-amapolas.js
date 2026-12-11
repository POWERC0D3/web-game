/* ---- mapa de arte «Campo de amapolas» (referencia: un campo rojo hasta el horizonte, una casita blanca sola y
   cúmulos enormes en un cielo azul de verano) ----
   Una isla flotante casi llana, cubierta de amapolas altas que se mecen con el viento, con una loma suave donde está
   la casita blanca de tejado gris. Una senda pisada sube desde donde apareces hasta la puerta, y un árbol solo hace de
   contrapunto. Alrededor, islotes de amapolas a varias alturas (el campo sigue hasta el horizonte) y cúmulos de verano
   enormes, en 3D; debajo, un mar de nubes. De día vuelan pétalos; de noche, luciérnagas, estrellas y la ventana
   encendida. Su paleta: rojos de amapola, verdes de tallo, azul de verano y blancos de nube. */
const AMA = {
  x: -2000,
  z: -2600,
  y: 12,
  lado: 64,
  R0: 28.5,
  loma: { x: 3, z: -6, r: 11, alto: 1.5 }, // la loma de la casa
  casa: { x: 3, z: -6 }, // la casa (la puerta mira a +z)
  senda: [
    [0.5, 25],
    [-1.8, 17],
    [0.6, 9.5],
    [3.6, 3],
    [3, -2.6]
  ]
};
const AMA_SEMILLA = 5;
const AMA_R = (() => arteContorno({ semilla: AMA_SEMILLA }, AMA.R0, 0.12, 2))();
function amaSenda(u, v) {
  const L = AMA.senda;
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
function amaAltura(u, v) {
  const r = Math.hypot(u, v),
    R = AMA_R(Math.atan2(v, u));
  if (r > R) return null;
  const M = { semilla: AMA_SEMILLA },
    canto = smooth01((R - r) / 2.2),
    L = AMA.loma,
    dl = Math.hypot(u - L.x, v - L.z),
    loma = L.alto * Math.pow(smooth01(1 - dl / L.r), 1.2),
    ondas = 0.5 + 0.9 * arteRuido(M, u, v, 20, 1) + 0.2 * arteRuido(M, u, v, 6, 5);
  let h = ondas + loma;
  // bajo la casa, llano
  const dc = Math.max(Math.abs(u - AMA.casa.x) - 3.2, Math.abs(v - AMA.casa.z) - 2.6, 0);
  if (dc < 2) h = lerp(L.alto + 0.5 + 0.9 * arteRuido(M, AMA.casa.x, AMA.casa.z, 20, 1), h, smooth01(dc / 2));
  const ds = amaSenda(u, v);
  if (ds < 1.2) h -= 0.05 * (1 - ds / 1.2);
  return h * (0.6 + 0.4 * canto) - (1 - canto) * 0.6;
}
let AMA_MAT = null;
function amaMaterial(u, v, h, ny) {
  const T = AMA_MAT,
    M = { semilla: AMA_SEMILLA },
    ds = amaSenda(u, v) + (arteMancha(M, u, v, 1.1, 9) - 0.5) * 0.6,
    dc = Math.max(Math.abs(u - AMA.casa.x) - 3.4, Math.abs(v - AMA.casa.z) - 2.8, 0);
  if (ny < 0.5) return T.tierra;
  if (ds < 0.6) return T.senda;
  if (ds < 1.1 || dc < 0.6) return T.pisado;
  if (dc < 3) return T.prado;
  const m = arteMancha(M, u, v, 7, 13);
  if (m < 0.17) return T.verde; // (claros verdes: el rojo se lee mejor)
  if (m > 0.7) return T.denso;
  return T.amapolas;
}
const AMA_FLORES = [
  PA.amapola3,
  PA.amapola4,
  PA.amapola3,
  PA.amapola2,
  PA.amapola4,
  PA.amapola3,
  PA.amapola3,
  PA.amapola2,
  PA.amapola4,
  PA.amapola3,
  PA.amapola5
];
AMA_MAT = {
  amapolas: terMaterial({
    nombre: 'amap_amapolas',
    suelo: [PA.tallo1, PA.tallo1, PA.tallo2, PA.tallo2, PA.amapola1],
    hierba: 1,
    alto: 1.9,
    hierbaRampa: [PA.tallo1, PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo4],
    flores: 0.55,
    florTam: 1.6,
    florRampa: AMA_FLORES
  }),
  denso: terMaterial({
    nombre: 'amap_denso',
    suelo: [PA.tallo1, PA.amapola1, PA.tallo2, PA.amapola1, PA.amapola2],
    hierba: 1,
    alto: 2.1,
    hierbaRampa: [PA.tallo1, PA.tallo2, PA.tallo3, PA.tallo3, PA.tallo4],
    flores: 0.8,
    florTam: 1.75,
    florRampa: AMA_FLORES
  }),
  verde: terMaterial({
    nombre: 'amap_verde',
    suelo: [PA.tallo1, PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo3],
    hierba: 0.95,
    alto: 1.6,
    hierbaRampa: [PA.tallo1, PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo3],
    flores: 0.2,
    florTam: 1.4,
    florRampa: [PA.amapola3, PA.amapola4, PA.casaLuz, PA.amapola3, PA.amapola2, PA.florAzul]
  }),
  prado: terMaterial({
    nombre: 'amap_prado',
    suelo: [PA.tallo1, PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo3],
    hierba: 0.85,
    alto: 0.9,
    hierbaRampa: [PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo3, PA.tallo4],
    flores: 0.06,
    florTam: 1.5,
    florRampa: [PA.casaLuz, PA.amapola4, PA.florAmarillaLuz]
  }),
  pisado: terMaterial({
    nombre: 'amap_pisado',
    suelo: [PA.pardo3, PA.tallo2, PA.pardo4, PA.tallo3, PA.pardo4],
    hierba: 0.45,
    alto: 0.7,
    hierbaRampa: [PA.tallo2, PA.tallo3, PA.tallo4],
    flores: 0.05,
    florTam: 1.4,
    florRampa: [PA.amapola4, PA.casaLuz]
  }),
  senda: terMaterial({
    nombre: 'amap_senda',
    suelo: [PA.pardo3, PA.pardo4, PA.pardo4, PA.pardo5, PA.pardo5],
    hierba: 0.04,
    luz: 0.03,
    hierbaRampa: [PA.tallo3],
    florRampa: [PA.casaLuz]
  }),
  tierra: terMaterial({
    nombre: 'amap_tierra',
    suelo: [PA.pardo2, PA.pardo3, PA.pardo3, PA.pardo4],
    hierba: 0.2,
    hierbaRampa: [PA.tallo2, PA.tallo3],
    florRampa: [PA.amapola3]
  })
};

/* ---------------- prototipos ---------------- */
const AMA_CAL = { r: [PA.casaSombra, PA.casa, PA.casa, PA.casaLuz, PA.casaLuz] },
  AMA_TEJA = { r: [PA.tejaGris1, PA.tejaGris1, PA.tejaGris2, PA.tejaGris2, PA.tejaGris3] },
  AMA_COPA = { r: [PA.tallo1, PA.tallo2, PA.tallo2, PA.tallo3, PA.tallo3, PA.tallo4] },
  AMA_CRISTAL = { r: [PA.veranoHondo, PA.veranoHondo, PA.veranoAzul] };
// la casita: blanca, de 5 × 3,6 m, tejado gris a dos aguas (la cumbrera a lo largo de x), chimenea; puerta a +z
proto(
  'amap_casa',
  'decoración',
  ({ S, B, P, azar }) => {
    const X = 2.5,
      Z = 1.8,
      H = 2.5,
      SUBE = 1.7,
      VUELO = 0.38,
      th = Math.atan2(SUBE, Z),
      c = Math.cos(th),
      s = Math.sin(th);
    // zócalo de piedra gris y paredes encaladas
    S.box([0, 0.05, 0], [X + 0.08, 0.3, Z + 0.08], AMA_TEJA, { res: 0.07, bump: [0.025, 5] });
    S.box([0, H / 2, 0], [X, H / 2 + 0.02, Z], AMA_CAL, { res: 0.08, bump: [0.012, 3] });
    // los hastiales: el triángulo de pared bajo el tejado (por los lados ±x)
    S.extrude(
      [
        [
          [-Z, 0],
          [Z, 0],
          [0, SUBE]
        ]
      ],
      [0, H, 0],
      X * 2,
      AMA_CAL,
      {
        res: 0.08,
        ax: [
          [0, 0, 1],
          [0, 1, 0],
          [1, 0, 0]
        ]
      }
    );
    // los dos faldones del tejado, con vuelo, y la cumbrera
    const Lr = Math.hypot(Z, SUBE) + VUELO;
    for (const lado of [1, -1]) {
      S.box(
        [0, H + SUBE - (s * Lr) / 2 + c * 0.08, lado * ((c * Lr) / 2 + s * 0.08)],
        [X + VUELO, 0.08, Lr / 2],
        AMA_TEJA,
        {
          res: 0.07,
          bump: [0.015, 8],
          ax: [
            [1, 0, 0],
            [0, c, lado * s],
            [0, -s, lado * c]
          ]
        }
      );
      // hileras de tejas: líneas más oscuras a lo largo
      for (let f = 0.1; f < 1; f += 0.12) {
        const zz = lado * (c * f * Lr + s * 0.17),
          yy = H + SUBE - s * f * Lr + c * 0.17;
        for (let x = -X - VUELO + 0.05; x < X + VUELO; x += 0.11)
          B.iso(x, yy, zz, 0.03, P(azar() < 0.75 ? PA.tejaGris1 : PA.tejaGris3), 2.6, {});
      }
    }
    S.tube(
      [
        [-X - VUELO, H + SUBE + 0.12, 0],
        [X + VUELO, H + SUBE + 0.12, 0]
      ],
      0.09,
      0.09,
      AMA_TEJA,
      { res: 0.04 }
    );
    // chimenea
    S.box([1.4, H + SUBE * 0.7, -0.75], [0.3, SUBE * 0.7 + 0.25, 0.3], AMA_CAL, { res: 0.05 });
    S.box([1.4, H + SUBE * 1.4 + 0.3, -0.75], [0.36, 0.07, 0.36], AMA_TEJA, { res: 0.04 });
    // la puerta (madera), con su escalón, y las ventanas con marco gris y contraventanas verdes
    S.box([-0.2, 0.95, Z + 0.01], [0.42, 0.95, 0.05], { r: [20, 21, 21] }, { res: 0.03 });
    S.box([-0.2, 1.92, Z + 0.03], [0.5, 0.06, 0.06], AMA_TEJA, { res: 0.03 });
    S.box([-0.2, 0.05, Z + 0.3], [0.6, 0.1, 0.25], AMA_TEJA, { res: 0.04 });
    const ventana = (x, y, z, eje, ancho = 0.32) => {
      const ax = eje === 'x' ? [[0, 0, 1], [0, 1, 0], [1, 0, 0]] : undefined; // prettier-ignore
      S.box([x, y, z], [ancho, 0.38, 0.05], AMA_CRISTAL, { res: 0.03, ax });
      S.box([x, y - 0.42, z], [ancho + 0.08, 0.05, 0.09], AMA_TEJA, { res: 0.03, ax });
      for (const k of [-1, 1]) {
        const d = (ancho + 0.16) * k,
          p = eje === 'x' ? [x, y, z + d] : [x + d, y, z];
        S.box(p, [0.14, 0.38, 0.03], { r: [PA.tallo2, PA.tallo3] }, { res: 0.03, ax });
      }
    };
    ventana(1.25, 1.45, Z + 0.02, 'z');
    ventana(-1.55, 1.45, Z + 0.02, 'z', 0.28);
    ventana(0.6, 1.45, -Z - 0.02, 'z');
    ventana(X + 0.02, 1.45, 0, 'x');
    ventana(-X - 0.02, 1.45, 0.3, 'x', 0.26);
    // el ventanuco del desván (en el hastial de +x)
    S.ball([X + 0.04, H + 0.6, 0], [0.04, 0.2, 0.2], AMA_CRISTAL, { res: 0.03 });
    // manchas de la cal: pinceladas algo más oscuras abajo, como en un cuadro
    for (let k = 0; k < 700; k++) {
      const cara = (azar() * 4) | 0,
        t = azar() * 2 - 1,
        y = Math.pow(azar(), 1.6) * H,
        x = cara < 2 ? t * X : cara === 2 ? X + 0.015 : -X - 0.015,
        z = cara === 0 ? Z + 0.015 : cara === 1 ? -Z - 0.015 : t * Z;
      B.iso(x, y, z, 0.04 + azar() * 0.03, P(y < 0.6 && azar() < 0.6 ? PA.casaSombra : PA.casa), 2.6, {});
    }
    // amapolas y hierba al pie de las paredes
    for (let k = 0; k < 160; k++) {
      const cara = (azar() * 4) | 0,
        t = azar() * 2 - 1,
        x = cara < 2 ? t * (X + 0.2) : cara === 2 ? X + 0.15 + azar() * 0.2 : -X - 0.15 - azar() * 0.2,
        z = cara === 0 ? Z + 0.15 + azar() * 0.2 : cara === 1 ? -Z - 0.15 - azar() * 0.2 : t * (Z + 0.2);
      if (cara === 0 && Math.abs(x + 0.2) < 0.7) continue;
      const h = 0.15 + azar() * 0.35;
      B.iso(x, h * 0.5, z, 0.05, P(PA.tallo2), 2.6, {});
      B.iso(x, h, z, 0.07, P(azar() < 0.7 ? PA.amapola3 : PA.tallo3), 2.6, {});
    }
  },
  { choque: { cajas: [[-2.7, 2.7, -2, 2.1]], alto: 4.4 } }
);
// la luz de la casa de noche (aparte: solo se ve de noche)
proto(
  'amap_casa_luces',
  'decoración',
  () => {
    const L = [],
      luz = (x, y, z, sx, sz) => {
        L.push([x, y, z, sx, 0.34, sz, PACK_TODO[PA.ventanaLuz], 1, 32]);
        L.push([x, y, z, sx * 3 + 0.3, 1, sz * 3 + 0.3, PACK_TODO[PA.florAmarillaLuz], 0.14, 32]);
      };
    luz(1.25, 1.45, 1.85, 0.28, 0.03);
    luz(-1.55, 1.45, 1.85, 0.24, 0.03);
    luz(2.55, 1.45, 0, 0.03, 0.28);
    return L;
  },
  { crudo: true, choque: false, luz: { y: 1.6, r: 8, color: [1, 0.72, 0.42], k: 1.1, parpadeo: 0.06 } }
);
// el árbol solo: tronco corto y copa ancha de bolas verdes oscuras
proto('amap_arbol', 'árbol', ({ S, azar }) => {
  S.tube(
    [
      [0, -0.1, 0],
      [0.1, 1.4, 0.05],
      [0.25, 2.3, -0.05]
    ],
    0.28,
    0.14,
    { r: [20, 21] },
    { res: 0.05 }
  );
  S.tube(
    [
      [0.1, 1.5, 0.05],
      [-0.7, 2.4, 0.3]
    ],
    0.12,
    0.07,
    { r: [20, 21] },
    { res: 0.04 }
  );
  const g = S.grp(0.45);
  for (let k = 0; k < 11; k++) {
    const a = azar() * TAU,
      d = k ? 0.9 + azar() * 1.3 : 0;
    S.ball([Math.cos(a) * d, 2.9 + azar() * 1 - d * 0.25, Math.sin(a) * d], 0.9 + azar() * 0.6, AMA_COPA, {
      ...g,
      res: 0.12,
      bump: [0.09, 5]
    });
  }
});
// una piedra gris en el borde de la senda
proto('amap_piedra', 'roca', ({ S, azar }) => {
  S.box(
    [0, 0.12, 0],
    [0.32, 0.2, 0.24],
    { r: [PA.tejaGris1, PA.tejaGris2, PA.tejaGris3] },
    {
      rd: 0.14,
      res: 0.04,
      bump: [0.02, 3],
      ax: arteEje(azar() * 3)
    }
  );
});
/* Un islote de amapolas (lejos: solo para la vista): un disco rojo y verde ondulado, con su borde de hierba que
   cuelga y una panza de tierra parda que baja en punta. Crudo y barato. */
for (const [v, R] of [
  [1, 6],
  [2, 9],
  [3, 13]
])
  proto(
    `amap_islote_${v}`,
    'decoración',
    ({ azar }) => {
      const L = [],
        sem = (azar() * 1e5) | 0,
        Rr = a => R * (1 + 0.16 * (tpMancha(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, 1, sem) - 0.5) * 2),
        paso = 0.32;
      for (let x = -R * 1.2; x < R * 1.2; x += paso)
        for (let z = -R * 1.2; z < R * 1.2; z += paso) {
          const xx = x + (azar() - 0.5) * paso,
            zz = z + (azar() - 0.5) * paso,
            r = Math.hypot(xx, zz),
            Ra = Rr(Math.atan2(zz, xx));
          if (r > Ra) continue;
          const y = 0.35 * (1 - (r / Ra) ** 2) + (tpMancha(xx, zz, 3, sem + 1) - 0.5) * 0.4,
            m = tpMancha(xx, zz, 4, sem + 2),
            rojo = azar() < (m > 0.35 ? 0.62 : 0.15),
            col = rojo
              ? [PA.amapola2, PA.amapola3, PA.amapola3, PA.amapola4, PA.amapola5][(azar() * 5) | 0]
              : [PA.tallo1, PA.tallo2, PA.tallo3, PA.tallo4][(azar() * 4) | 0],
            s = paso * 0.6;
          L.push([xx, y + (rojo ? 0.18 : 0.05), zz, s, s * 0.55, s, PACK_TODO[col], 1, 0]);
        }
      // la panza: anillos que se estrechan hacia abajo
      const alto = R * 1.3;
      for (let y = 0; y < alto; y += paso) {
        const t = y / alto,
          rm = R * Math.pow(1 - t, 0.8),
          n = Math.max(5, Math.round((TAU * rm) / paso));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + azar() * 0.1,
            r = Rr(a) * Math.pow(1 - t, 0.8) * (0.92 + azar() * 0.1),
            l = 0.3 + 0.55 * Math.max(0, Math.cos(a - 2.3)) * (1 - t * 0.5) + (azar() - 0.5) * 0.2,
            rampa =
              t < 0.12 ? [PA.pardo2, PA.pardo3, PA.pardo4, PA.pardo5] : [PA.pardo1, PA.pardo2, PA.pardo3, PA.pardo4];
          L.push([
            Math.cos(a) * r,
            -y,
            Math.sin(a) * r,
            paso * 0.7,
            paso * 0.7,
            paso * 0.7,
            PACK_TODO[rampa[clamp(Math.floor(l * 4), 0, 3)]],
            1,
            0
          ]);
        }
      }
      // hierba que cuelga del borde
      for (let i = 0, n = Math.round(R * 14); i < n; i++) {
        const a = (i / n) * TAU,
          r = Rr(a),
          largo = 0.2 + Math.pow(azar(), 2) * 1.2;
        for (let y = 0; y < largo; y += 0.12)
          L.push([
            Math.cos(a) * r,
            0.05 - y,
            Math.sin(a) * r,
            0.06,
            0.08,
            0.06,
            PACK_TODO[y > largo * 0.6 ? PA.tallo1 : PA.tallo2],
            1,
            0
          ]);
      }
      return L;
    },
    { crudo: true, choque: false }
  );
// los cúmulos: torres de verano (ancho y alto en m, a escala 1) y el mar de nubes de abajo (ancho y bajo)
for (const [v, ancho, alto, torres, base] of [
  [1, 26, 22, 4, 7],
  [2, 36, 30, 6, 9],
  [3, 18, 12, 3, 6],
  [4, 46, 5, 2, 12]
])
  arteProtoCumulo(`amap_cumulo_${v}`, {
    bolas: arteBolasCumulo(ancho, alto, { torres, base }),
    rampa: [PA.cumulo5, PA.cumulo5, PA.cumulo4, PA.cumulo4, PA.cumulo3, PA.cumulo3, PA.cumulo2, PA.cumulo1],
    paso: v === 4 ? 2.4 : 1.5,
    den: v === 4 ? 0.9 : 0.75,
    alfa: v === 4 ? 0.6 : 0.85,
    abajo: 0.8,
    sol: [-0.75, 0.6, 0.05]
  });
// estrellas (solo de noche)
proto(
  'amap_estrellas',
  'decoración',
  ({ azar }) => {
    const L = [];
    for (let k = 0; k < 320; k++) {
      const a = azar() * TAU,
        e = 0.2 + azar() * 1.2,
        R = 110,
        x = Math.cos(a) * Math.cos(e) * R,
        y = Math.sin(e) * R * 0.8,
        z = Math.sin(a) * Math.cos(e) * R,
        s = 0.12 + azar() * 0.2,
        c = PACK_TODO[azar() < 0.85 ? PA.cumulo1 : PA.florAmarillaLuz];
      L.push([x, y, z, s, s, s, c, 1, 32]);
      if (azar() < 0.1) {
        L.push([x, y, z, s * 5, s * 0.6, s * 0.6, c, 0.9, 32]);
        L.push([x, y, z, s * 0.6, s * 5, s * 0.6, c, 0.9, 32]);
      }
    }
    return L;
  },
  { crudo: true, choque: false }
);
arteProtoPanza('amap_panza', {
  R: a => AMA_R(a) - 0.45,
  alto: 19,
  bulto: 1,
  puntas: 4,
  capas: [
    [PA.pardo3, PA.pardo4, PA.pardo4, PA.pardo5],
    [PA.pardo2, PA.pardo3, PA.pardo4, PA.pardo5],
    [PA.pardo2, PA.pardo2, PA.pardo3, PA.pardo4],
    [PA.pardo1, PA.pardo2, PA.pardo2, PA.pardo3]
  ],
  cuelga: { n: 900, largo: [0.15, 1.6], cols: [PA.tallo3, PA.tallo2, PA.amapola3, PA.tallo2, PA.tallo1] }
});

/* ---------------- el mapa ---------------- */
function amaPiezas(M, c, x0, z0) {
  const en = (x, z) => x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA;
  for (const [u, v, p, g, e] of [
    [-15, -10, 'amap_arbol', 0.4, 1.15],
    [-1, 19.5, 'amap_piedra', 1, 1.2],
    [1.3, 12, 'amap_piedra', 2, 0.8],
    [5, 1, 'amap_piedra', 3, 1],
    [-0.6, 7, 'amap_piedra', 4, 0.7]
  ]) {
    const x = M.x + u,
      z = M.z + v;
    if (en(x, z)) c.piezas.push({ proto: p, x, z, dy: -0.05, giro: g, escala: e });
  }
}
function amaEntidades(M) {
  const C = AMA.casa,
    yc = arteAltura(M, C.x, C.z),
    L = [
      { id: 'amap-casa', proto: 'amap_casa', pos: [M.x + C.x, yc - 0.05, M.z + C.z], giro: 0, escala: 1 },
      { id: 'amap-luces', proto: 'amap_casa_luces', pos: [M.x + C.x, yc - 0.05, M.z + C.z], giro: 0, escala: 1 },
      { id: 'amap-panza', proto: 'amap_panza', pos: [M.x, M.y - 0.35, M.z], giro: 0, escala: 1 },
      { id: 'amap-estrellas', proto: 'amap_estrellas', pos: [M.x, M.y, M.z], giro: 0, escala: 1 }
    ];
  // islotes de amapolas alrededor (el campo sigue más allá)
  for (const [k, [a, d, y, p, e]] of [
    [4.4, 46, -2, 3, 1],
    [5.2, 62, 3, 2, 1.1],
    [3.6, 58, -6, 2, 1],
    [0.3, 50, 1, 1, 1.2],
    [1.3, 66, -9, 3, 1.2],
    [2.4, 54, 5, 1, 1],
    [4.9, 88, -1, 3, 1.5],
    [3.9, 92, 6, 2, 1.4]
  ].entries())
    L.push({
      id: `amap-islote-${k}`,
      proto: `amap_islote_${p}`,
      pos: [M.x + Math.cos(a) * d, M.y + y, M.z + Math.sin(a) * d],
      giro: a * 2,
      escala: e
    });
  // cúmulos en el horizonte (suben desde el mar de nubes; los más grandes, detrás de la casa, al norte) y el mar de
  // nubes, muy por debajo
  for (const [k, [a, d, y, p, e]] of [
    [4.71, 160, -26, 2, 2.2],
    [4.1, 150, -22, 1, 1.9],
    [5.35, 155, -24, 1, 2],
    [3.3, 165, -24, 3, 2.4],
    [6.1, 160, -22, 3, 2.1],
    [0.9, 165, -26, 2, 1.9],
    [2.0, 155, -20, 1, 1.8],
    [2.75, 170, -24, 3, 2.3],
    [1.2, 95, -62, 4, 1.6],
    [4.3, 95, -64, 4, 1.7],
    [2.8, 100, -66, 4, 1.6],
    [5.6, 100, -60, 4, 1.5]
  ].entries())
    L.push({
      id: `amap-cumulo-${k}`,
      proto: `amap_cumulo_${p}`,
      pos: [M.x + Math.cos(a) * d, M.y + y, M.z + Math.sin(a) * d],
      giro: -a + Math.PI / 2,
      escala: e
    });
  return L;
}
// de día, pétalos que se lleva el viento; de noche, luciérnagas, estrellas y la ventana encendida
function amaPaso(M, dt) {
  const noche = WX.day > 0.56 || WX.day < 0.09,
    est = ENTS.get('amap-estrellas'),
    luz = ENTS.get('amap-luces');
  if (est && est.visible !== noche) entCambiar(est.id, { visible: noche });
  if (luz && luz.visible !== noche) entCambiar(luz.id, { visible: noche });
  M.tPetalo = (M.tPetalo || 0) - dt;
  if (M.tPetalo > 0) return;
  M.tPetalo = noche ? 0.12 : 0.05;
  const a = Math.random() * TAU,
    r = 1.5 + Math.random() * 12,
    p = [hero.x + Math.cos(a) * r, hero.y + 0.2 + Math.random() * (noche ? 1.5 : 2.5), hero.z + Math.sin(a) * r];
  if (noche)
    fx(
      p,
      [(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3],
      5,
      [PA.florAmarillaLuz, PA.ventanaLuz],
      0,
      0,
      0.3,
      2.4,
      FXM.DERIVA | FXM.TITILA,
      0.7,
      1.4,
      0.3
    );
  else
    fx(
      p,
      [1.1 + Math.random() * 0.6, 0.15 + Math.random() * 0.2, 0.4 + Math.random() * 0.3],
      5,
      [PA.amapola4, PA.amapola3, PA.amapola3],
      0,
      0.05,
      0.2,
      2.6,
      FXM.HOJA,
      0.9,
      2.2,
      0.4
    );
}

mapaArte('amapolas', {
  nombre: 'Campo de amapolas',
  x: AMA.x,
  z: AMA.z,
  y: AMA.y,
  lado: AMA.lado,
  semilla: AMA_SEMILLA,
  canto: 1.2,
  lat: 1 / 6,
  hierba: 0.17,
  altura: amaAltura,
  material: amaMaterial,
  piezas: amaPiezas,
  entidades: amaEntidades,
  paso: amaPaso,
  aparicion: [0.5, 23],
  sitios: { casa: [-0.2, -2.3], arbol: [-13, -7], borde: [24, 4] },
  ruta: AMA.senda,
  arte: {
    paleta: [
      'veranoHondo',
      'veranoAzul',
      'veranoMedio',
      'veranoClaro',
      'cieloNoche',
      'cieloHondo',
      'cumulo1',
      'cumulo2',
      'cumulo3',
      'cumulo4',
      'cumulo5',
      'amapola1',
      'amapola2',
      'amapola3',
      'amapola4',
      'amapola5',
      'tallo1',
      'tallo2',
      'tallo3',
      'tallo4',
      'cesped4',
      'cesped5',
      'casaLuz',
      'casa',
      'casaSombra',
      'tejaGris1',
      'tejaGris2',
      'tejaGris3',
      'ventanaLuz',
      'florAmarillaLuz',
      'florAzul',
      'pardo1',
      'pardo2',
      'pardo3',
      'pardo4',
      'pardo5',
      'nubeRosa',
      'nubeRosaClara',
      'ocaso1',
      'ocaso2',
      'ocaso3'
    ],
    // [fase, tinte, cielo, brillo]: azul de verano hondo; al atardecer, dorado y rosa; de noche, azul marino
    cielo: [
      [0.0, [110, 130, 210], [10, 18, 46], 0.84],
      [0.08, [255, 196, 170], [70, 90, 160], 0.96],
      [0.13, [255, 236, 214], [52, 108, 170], 1.04],
      [0.18, [255, 252, 244], [34, 100, 162], 1.1],
      [0.42, [255, 250, 236], [36, 98, 158], 1.12],
      [0.47, [255, 226, 186], [70, 116, 170], 1.1],
      [0.51, [255, 196, 140], [214, 150, 120], 1.06],
      [0.545, [255, 168, 120], [196, 112, 118], 1.0],
      [0.58, [200, 150, 200], [96, 70, 128], 0.92],
      [0.62, [140, 140, 215], [30, 34, 86], 0.86],
      [0.68, [110, 130, 210], [10, 18, 46], 0.84],
      [1.0, [110, 130, 210], [10, 18, 46], 0.84]
    ],
    estilo: { satFondo: 1, satObj: 1, satHero: 1, bri: 1.04, con: 1, warm: 0.02, pastel: 0.02 },
    luz: { noche: 0.5, personaje: 0.8 },
    radio: 999
  }
});
