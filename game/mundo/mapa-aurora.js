// Faro de la Aurora. La senda y la terraza usan la misma altura que la física.
const aurRadio = arteContorno({ semilla: 47 }, 19, 0.13, 3);
const aurCamino = z => 2.4 * Math.sin((z + 4) * 0.31);
function aurAltura(x, z) {
  const margen = aurRadio(Math.atan2(z, x)) - Math.hypot(x, z);
  if (margen < 0) return null;
  const terraza = smooth01((13 - Math.hypot(x, z + 7)) / 9);
  return (
    0.35 +
    2.7 * terraza +
    0.38 * (1 - terraza) * Math.cos(x * 0.52) * Math.sin(z * 0.45) -
    0.65 * smooth01(1 - margen / 2)
  );
}
const AUR_COBRE = { r: [PA.verdin1, PA.verdin2, PA.verdin3, PA.estanque3], wear: { t: 0.18 } },
  AUR_ORO = { r: [PA.laton1, PA.laton2, PA.laton3, PA.laton4] },
  AUR_LUZ = { r: [PA.laton4, PA.perg1, PA.espuma] };
proto(
  'aur_faro',
  'decoración',
  ({ S }) => {
    const tramo = (y, h, a, b, mat, res = 0.1) => S.lathe([0, y, 0], h, [a, b], mat, { res });
    tramo(-0.45, 1.3, 2.7, 2.15, AUR_COBRE);
    tramo(0.75, 7.4, 2.14, 1.32, {
      r: [PA.marmol3, PA.marmol4, PA.marmol5, PA.espuma],
      tex: (x, y, z) => (y > 3.5 && y < 4.4 ? PA.peraRosa : undefined)
    });
    for (const [y, r] of [
      [0.8, 2.23],
      [3.5, 1.91],
      [4.4, 1.8],
      [8, 1.55]
    ])
      tramo(y, 0.14, r, r, AUR_ORO, 0.07);
    // Puerta de arco y ventanas encastradas en el muro.
    for (const [y, r, w, h] of [
      [1.55, 2.01, 0.62, 0.82],
      [5.98, 1.54, 0.36, 0.58]
    ]) {
      for (const [d, mat] of [
        [0.13, AUR_ORO],
        [0, y < 2 ? HUE_CORTEZA : AUR_LUZ]
      ]) {
        const z = r - d;
        S.box([0, y, z], [w + d, h, 0.24], mat, { res: 0.06 });
        S.ball([0, y + h, z], [w + d, w + d, 0.24], mat, { res: 0.06 });
      }
    }
    tramo(8.1, 0.55, 1.4, 2.22, AUR_COBRE);
    tramo(8.65, 0.16, 2.26, 2.26, AUR_ORO);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        x = Math.cos(a),
        z = Math.sin(a);
      S.tube(
        [
          [x * 1.25, 8.8, z * 1.25],
          [x * 1.25, 11, z * 1.25]
        ],
        0.09,
        0.07,
        AUR_COBRE,
        { res: 0.06 }
      );
      S.tube(
        [
          [x * 1.8, 8.6, z * 1.8],
          [x * 1.34, 6.8, z * 1.34]
        ],
        0.13,
        0.08,
        AUR_ORO,
        { res: 0.08 }
      );
    }
    tramo(10.95, 0.18, 2, 2, AUR_ORO);
    tramo(11.1, 0.62, 2.08, 1.04, AUR_COBRE);
    tramo(11.7, 1.45, 1.08, 0.12, AUR_COBRE);
    S.ball([0, 13.2, 0], 0.26, AUR_ORO, { res: 0.065 });
    S.ball([0, 9.9, 0], [0.65, 0.94, 0.65], AUR_LUZ, { res: 0.08 });
  },
  { choque: { r: 2.38, alto: 11 }, luz: { y: 9.9, r: 7, color: [1, 0.65, 0.25], k: 1.55 } }
);
proto(
  'aur_fanal',
  'decoración',
  ({ S }) => {
    S.lathe([0, -0.15, 0], 0.85, [0.25, 0.13], AUR_COBRE, { res: 0.065 });
    S.ball([0, 0.84, 0], [0.18, 0.27, 0.18], AUR_LUZ, { res: 0.045 });
    S.lathe([0, 1.04, 0], 0.25, [0.28, 0.02], AUR_ORO, { res: 0.05 });
  },
  { choque: { r: 0.2, alto: 1.2 }, luz: { y: 0.84, r: 4.2, color: [1, 0.56, 0.23], k: 1.45 } }
);
proto(
  'aur_haz',
  'decoración',
  () => {
    const L = [];
    for (const s of [-1, 1])
      for (let i = 0; i < 42; i++) {
        const d = 1 + i * 0.42,
          w = 0.28 + 0.07 * d;
        L.push([s * d, -d * 0.12, 0, 0.6, w, w, PACK_TODO[PA.laton4], 0.16 * (1 - i / 42), 32]);
      }
    return L;
  },
  { crudo: true, choque: false }
);
proto(
  'aur_lente',
  'decoración',
  ({ S }) => {
    for (const s of [-1, 1]) {
      S.ball([s * 0.86, 0, 0], [0.2, 0.76, 0.52], AUR_ORO, { res: 0.11 });
      S.ball([s * 1.02, 0, 0], [0.18, 0.59, 0.41], AUR_LUZ, { res: 0.1 });
    }
  },
  { choque: false }
);
arteProtoPanza('aur_roca', {
  R: a => aurRadio(a) - 0.4,
  alto: 14,
  capas: [
    [PA.verdin2, PA.verdin3, PA.salvia4, PA.salvia5],
    [PA.verdin1, PA.niebla3, PA.verdin3, PA.marmol2],
    [PA.verdin1, PA.verdin2, PA.niebla3, PA.verdin3]
  ],
  cuelga: { n: 440, largo: [0.3, 2.8], cols: [PA.salvia2, PA.salvia4, PA.verdin2] }
});
function aurEntidades(M) {
  const base = arteAltura(M, 0, -7);
  const lista = [];
  function poner(id, proto, x, y, z, giro = 0, escala = 1) {
    lista.push({ id: 'aur-' + id, proto, pos: [M.x + x, y, M.z + z], giro, escala });
  }
  poner('roca', 'aur_roca', 0, M.y - 0.45, 0);
  poner('torre', 'aur_faro', 0, base, -7);
  poner('lente', 'aur_lente', 0, base + 9.9, -7);
  poner('haz', 'aur_haz', 0, base + 9.9, -7);
  for (let i = 0; i < 5; i++) {
    const z = 13 - i * 4,
      x = aurCamino(z) + (i % 2 ? 1.38 : -1.38);
    poner('fanal' + i, 'aur_fanal', x, arteAltura(M, x, z), z);
  }
  poner('cielo', 'huer_estrellas', 0, M.y, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7;
    poner(
      'nube' + i,
      'huer_cumulo_' + (1 + (i % 2)),
      105 * Math.cos(a),
      M.y - 5 + 9 * Math.sin(3 * a),
      105 * Math.sin(a),
      a,
      1.7
    );
  }
  return lista;
}
function aurPiezas(M, c, x0, z0) {
  function poner(u, v, proto, giro, escala, dy = -0.08) {
    const x = M.x + u,
      z = M.z + v;
    if (x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA)
      c.piezas.push({ proto, x, z, giro, escala, dy });
  }
  for (let i = 0; i < 24; i++) {
    const v = 15 - i * 0.82;
    poner(aurCamino(v) + 0.13 * Math.sin(i * 4), v, 'huer_losa', i * 2.4, 1.12, 0.04);
  }
  for (const [x, z, k, e] of [
    [-7, 11, 1, 1],
    [6, 9, 2, 0.78],
    [10, 3, 1, 1.1],
    [-5, 1, 3, 0.88],
    [-11, -6, 2, 1.2],
    [8, -11, 3, 1],
    [-6, -13, 1, 0.8]
  ]) {
    poner(x, z, 'huer_peral_' + k, z, e);
    poner(x + 1.6, z + 0.6, 'huer_mata', x, e);
    poner(x - 1, z + 2, 'huer_ruina', z, e * 0.65);
  }
}
mapaArte('aurora', {
  nombre: 'Faro de la Aurora',
  x: -3400,
  z: -2600,
  y: 12,
  lado: 48,
  semilla: 47,
  lat: 0.1,
  hierba: 0.18,
  canto: 1.2,
  altura: aurAltura,
  material(x, z, h, ny) {
    if (ny < 0.5) return HUE_MAT.tierra;
    const d = Math.min(Math.hypot(x, z + 7) - 2.4, z >= -5 ? Math.abs(x - aurCamino(z)) : Infinity);
    if (d < 0.66) return HUE_MAT.senda;
    if (d < 1.1) return HUE_MAT.pisado;
    return Math.sin(x * 0.81 + z * 0.32) + Math.cos(z * 0.95) > 0.42 ? HUE_MAT.flores : HUE_MAT.prado;
  },
  piezas: aurPiezas,
  entidades: aurEntidades,
  paso(M) {
    const est = ENTS.get('aur-cielo'),
      noche = WX.day > 0.56 || WX.day < 0.09;
    if (est && est.visible !== noche) entCambiar(est.id, { visible: noche });
    // Cadencia de animación independiente del refresco de pantalla.
    const fotograma = Math.floor(M.t * 24);
    if (fotograma !== M.ultimo && ENTS.has('aur-lente')) {
      M.ultimo = fotograma;
      const giro = ((fotograma % 240) * TAU) / 240;
      entCambiar('aur-lente', { giro });
      const haz = ENTS.get('aur-haz');
      if (haz && (noche || haz.visible)) entCambiar(haz.id, { giro, visible: noche });
    }
  },
  aparicion: [aurCamino(15), 15],
  llegada: { pitch: 0.29, dist: 48, alto: 4.8, avance: 9 },
  sitios: { faro: [0, -4], mirador: [11, 0] },
  ruta: [15, 10, 5, 0, -4].map(z => [aurCamino(z), z]),
  arte: {
    paleta: [...ARTE.mapas.huerto.def.arte.paleta, 'niebla3', 'niebla4', 'niebla5', 'estanque3', 'espuma'],
    cielo: [
      [0, [142, 153, 220], [17, 25, 61], 0.9],
      [0.1, [255, 196, 160], [240, 152, 137], 1],
      [0.18, [255, 245, 219], [134, 197, 208], 1.04],
      [0.42, [255, 248, 226], [118, 180, 205], 1.04],
      [0.51, [255, 192, 132], [229, 133, 126], 1],
      [0.57, [210, 166, 224], [87, 78, 144], 0.96],
      [0.66, [142, 153, 220], [17, 25, 61], 0.9],
      [1, [142, 153, 220], [17, 25, 61], 0.9]
    ],
    estilo: { satFondo: 0.86, satObj: 1.08, satHero: 1.04, bri: 1, con: 1.08, warm: 0.04, pastel: 0 },
    luz: { noche: 0.57, personaje: 1.1, brillo: 0.23 }
  }
});
