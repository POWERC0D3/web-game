/* ---- generador base del terreno: colinas, valle, charcas, pinos, rocas y cosas vivas, por parámetros ----
   Es la herramienta para empezar un mundo (o para probar): no se juega con él, se edita encima. Escribe los datos de
   una celda cuando se los piden (genCelda, la fuente de un terreno: ver mundo/terreno.js), así que el mundo puede ser
   tan grande como se quiera. Lo que se edita a mano se guarda por celdas y tapa lo generado (ver mundo/mundos.js).
   g = genNuevo({ x, z (el centro), lado (m), ...parámetros }); los parámetros (GEN_PARAMS) y sus valores de cada
   receta (GEN_RECETAS). Con la misma semilla y los mismos parámetros sale siempre lo mismo. */
const GEN_PARAMS = {
  semilla: 'número: otro terreno con los mismos parámetros',
  alto: 'altura de las colinas (1 = normal, 0 = llano)',
  escala: 'anchura de las colinas (1 = normal)',
  valle: 'un valle que serpentea de oeste a este (0 o 1)',
  charcas: 'probabilidad de una charca cada 40 m',
  pinos: 'probabilidad de un pino cada 10 m',
  rocas: 'probabilidad de una roca cada 12 m',
  cosas: 'faroles junto a las charcas, hogueras y focos de slimes (0 o 1)'
};
const GEN_RECETAS = {
  banco: { semilla: 0, alto: 1, escala: 1, valle: 1, charcas: 0.55, pinos: 0.9, rocas: 0.8, cosas: 1 },
  colinas: { semilla: 1, alto: 1.2, escala: 1.4, valle: 0, charcas: 0.4, pinos: 0.6, rocas: 0.5, cosas: 0 },
  llano: { semilla: 2, alto: 0.15, escala: 1, valle: 0, charcas: 0, pinos: 0.25, rocas: 0.2, cosas: 0 },
  vacio: { semilla: 3, alto: 0, escala: 1, valle: 0, charcas: 0, pinos: 0, rocas: 0, cosas: 0 }
};
function genNuevo(opc) {
  const g = { ...GEN_RECETAS.banco, x: 0, z: 0, y: GY, lado: 160, ...opc };
  g.s = (+g.semilla || 0) * 13.7; // (se suma a lo que va al azar: con semilla 0, el banco de siempre)
  g.charcasHechas = new Map();
  g.hoguerasHechas = new Map();
  return g;
}
// los parámetros de un generador (lo que se guarda con el mundo)
const genParams = g => Object.fromEntries(Object.keys(GEN_PARAMS).map(k => [k, g[k]]));

/* ---------------- la forma del terreno ---------------- */
// ruido suave entre 0 y 1 con longitud de onda l (el de las manchas del suelo, a otra escala)
const genRuido = (g, x, z, l) =>
  sueloMancha(((x + g.s * 7.1) * 0.6) / (l * g.escala), ((z - g.s * 3.3) * 0.6) / (l * g.escala));
// la altura sin las charcas
function genAlturaBase(g, x, z) {
  const u = x - g.x,
    v = z - g.z;
  let h =
    6.4 * (genRuido(g, u, v, 26) - 0.5) +
    2.4 * (genRuido(g, u + 40, v - 17, 9) - 0.5) +
    0.5 * (genRuido(g, u - 3, v + 8, 3) - 0.5);
  h -= 1.8 * genValle(g, x, z);
  // llano alrededor de la aparición
  const c = Math.hypot(u, v);
  if (c < 7) h *= smooth01((c - 3) / 4);
  return g.y + h * g.alto;
}
// con las charcas: alrededor, un llano de 1,5 m a la altura del agua (más 6 cm) que se funde con el terreno en 3 m más
// (así el agua no se sale cuesta abajo); dentro, una cubeta de 32 cm de hondo
function genAltura(g, x, z) {
  const h = genAlturaBase(g, x, z),
    c = genCharca(g, x, z);
  if (!c) return h;
  const d = Math.hypot(x - c.x, z - c.z),
    borde = c.L + 0.06;
  if (d >= c.R + 4.5) return h;
  if (d >= c.R + 1.5) return borde + (h - borde) * smooth01((d - c.R - 1.5) / 3);
  if (d >= c.R) return borde;
  return borde - 0.38 * (1 - (d / c.R) ** 2);
}
// una casilla de un lado fijo contada desde la esquina del terreno: sus índices y su esquina (relativa al centro)
function genCasilla(g, x, z, lado) {
  const M = g.lado / 2,
    i = Math.floor((x - g.x + M) / lado),
    j = Math.floor((z - g.z + M) / lado);
  return [i, j, -M + i * lado, -M + j * lado];
}
// azar fijo de una casilla (con la semilla)
const genAzar = (g, a, b) => sueloAzar(a + g.s, b - g.s * 0.61);
// charcas: como mucho una por casilla de 40 m, lejos del borde de su casilla (no se tocan), del valle, del centro y de
// las cuestas. { x, z, R, L (altura del agua) } o null
const GEN_CHARCA = 40;
function genCharca(g, x, z) {
  if (!g.charcas) return null;
  const [i, j, cx, cz] = genCasilla(g, x, z, GEN_CHARCA),
    k = i * 4096 + j;
  if (g.charcasHechas.has(k)) return g.charcasHechas.get(k);
  let c = null;
  if (genAzar(g, cx * 0.71 + 2.2, cz * 0.29 - 5.1) < g.charcas) {
    const px = g.x + cx + GEN_CHARCA * (0.3 + 0.4 * genAzar(g, cx - 1.7, cz + 8.1)),
      pz = g.z + cz + GEN_CHARCA * (0.3 + 0.4 * genAzar(g, cx + 6.3, cz - 0.9)),
      R = 2.5 + 3 * genAzar(g, cx + 4.4, cz - 2.2),
      e = 0.5,
      dx = genAlturaBase(g, px + e, pz) - genAlturaBase(g, px - e, pz),
      dz = genAlturaBase(g, px, pz + e) - genAlturaBase(g, px, pz - e);
    if (genValle(g, px, pz) < 0.15 && Math.hypot(px - g.x, pz - g.z) > 14 && Math.hypot(dx, dz) / (2 * e) < 0.3)
      c = { x: px, z: pz, R, L: terCuantizar(genAlturaBase(g, px, pz) - 0.04), i, j };
  }
  g.charcasHechas.set(k, c);
  return c;
}
// un valle que serpentea de oeste a este: 1 en su fondo, 0 lejos
function genValle(g, x, z) {
  if (!g.valle) return 0;
  const u = x - g.x,
    v = z - g.z,
    d = Math.abs(v - 9 - 8 * Math.sin(u / 14));
  return Math.exp(-((d / 3.2) ** 2));
}
function genNormal(g, x, z) {
  const e = 0.08,
    dx = genAltura(g, x + e, z) - genAltura(g, x - e, z),
    dz = genAltura(g, x, z + e) - genAltura(g, x, z - e);
  return norm([-dx, 2 * e, -dz]);
}
// el material de un punto (ny: lo plano que es): tierra en el fondo de las charcas y alrededor de las hogueras, roca en
// las cuestas, tierra en el fondo del valle, manchas de prado y el resto hierba
function genMaterial(g, x, z, ny) {
  if (genCerca(g, x, z, -0.3) || genJuntoHoguera(g, x, z, 1.4)) return TER_MAT.tierra;
  if (ny < 0.78) return TER_MAT.roca;
  if (genValle(g, x, z) > 0.55) return TER_MAT.tierra;
  return genRuido(g, x - g.x + 11, z - g.z - 5, 7) > 0.66 ? TER_MAT.prado : TER_MAT.hierba;
}
// ¿hay una charca a menos de m de su orilla?
function genCerca(g, x, z, m) {
  const c = genCharca(g, x, z);
  return !!c && Math.hypot(x - c.x, z - c.z) < c.R + m;
}

/* ---------------- los datos de una celda ---------------- */
// las piezas: una por casilla (de lado fijo, contadas desde la esquina del terreno), en un sitio al azar de ella
// (fijo), fuera del valle, de las cuestas, de las charcas y del centro. Cada celda se queda con las que caen dentro
const GEN_PIEZAS = [
  { k: 'pinos', casilla: 10, protos: ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5'], k0: 1.7, k1: 2.3 },
  { k: 'rocas', casilla: 12, protos: ['roca_1', 'roca_2', 'roca_3'], k0: 6.1, k1: 4.2 }
];
function genCelda(g, T, c) {
  const P = TER_N + 1,
    Q = P + 2, // con un punto más por lado, para las normales
    h = new Float32Array(Q * Q),
    x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA;
  for (let b = 0; b < Q; b++)
    for (let a = 0; a < Q; a++) h[a + b * Q] = genAltura(g, x0 + (a - 1) * TER_PASO, z0 + (b - 1) * TER_PASO);
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const k = a + 1 + (b + 1) * Q,
        gx = (h[k + 1] - h[k - 1]) / (2 * TER_PASO),
        gz = (h[k + Q] - h[k - Q]) / (2 * TER_PASO);
      c.alt[a + b * P] = terCuantizar(h[k]);
      c.mat[a + b * P] = genMaterial(g, x0 + a * TER_PASO, z0 + b * TER_PASO, 1 / Math.sqrt(1 + gx * gx + gz * gz));
    }
  const M = g.lado / 2;
  for (const { k, casilla, protos, k0, k1 } of GEN_PIEZAS) {
    if (!g[k]) continue;
    // las casillas que tocan la celda (en coordenadas desde la esquina del terreno)
    const i0 = Math.floor((x0 - (g.x - M)) / casilla) - 1,
      i1 = Math.floor((x0 + TER_CELDA - (g.x - M)) / casilla),
      j0 = Math.floor((z0 - (g.z - M)) / casilla) - 1,
      j1 = Math.floor((z0 + TER_CELDA - (g.z - M)) / casilla);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const cx = -M + i * casilla,
          cz = -M + j * casilla;
        if (genAzar(g, cx * 0.37 + k0, cz * 0.53 - k1) > g[k]) continue;
        const x = g.x + cx + casilla * (0.15 + 0.7 * genAzar(g, cx + 3.1, cz - 7.7)),
          z = g.z + cz + casilla * (0.15 + 0.7 * genAzar(g, cx - 5.3, cz + 2.9));
        if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA) continue;
        if (genNormal(g, x, z)[1] < 0.85 || genValle(g, x, z) > 0.4 || Math.hypot(x - g.x, z - g.z) < 6) continue;
        if (genCerca(g, x, z, 2) || genJuntoHoguera(g, x, z, 2.5)) continue;
        c.piezas.push({
          proto: protos[Math.floor(genAzar(g, cx - 1.1, cz + 4.4) * protos.length)],
          x,
          z,
          dy: -0.02,
          giro: Math.round(genAzar(g, cx + 9.9, cz - 3.3) * TAU * 1000) / 1000,
          escala: Math.round((0.8 + 0.5 * genAzar(g, cx - 8.8, cz + 6.6)) * 1000) / 1000
        });
      }
  }
  genAgua(g, c, x0, z0);
  if (g.cosas) genCosas(g, c, x0, z0);
}
// el agua: la altura de la charca en los puntos a menos de R + 0,3 de su centro (solo se ve donde queda sobre el suelo)
function genAgua(g, c, x0, z0) {
  if (!g.charcas) return;
  const P = TER_N + 1;
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const x = x0 + a * TER_PASO,
        z = z0 + b * TER_PASO,
        ch = genCharca(g, x, z);
      if (!ch || Math.hypot(x - ch.x, z - ch.z) > ch.R + 0.3) continue;
      if (!c.agua) c.agua = new Float32Array(P * P).fill(NaN);
      c.agua[a + b * P] = ch.L;
    }
}
// las cosas vivas: un farol en la orilla de cada charca (y su rumor de agua), hogueras y focos de slimes. Cada una va
// en la celda donde cae, con un id fijo sacado de su casilla
const GEN_HOGUERA = 48,
  GEN_FOCO = 56;
// un sitio llano, fuera del valle, de las charcas y del centro
const genLibre = (g, x, z) =>
  genValle(g, x, z) < 0.3 &&
  !genCerca(g, x, z, 1.5) &&
  Math.hypot(x - g.x, z - g.z) > 10 &&
  genNormal(g, x, z)[1] > 0.9;
// la hoguera de la casilla de (x, z) (como mucho una por casilla de 48 m): { x, z } o null. Su suelo es de tierra
function genHoguera(g, x, z) {
  if (!g.cosas) return null;
  const [i, j, cx, cz] = genCasilla(g, x, z, GEN_HOGUERA),
    k = i * 4096 + j;
  if (g.hoguerasHechas.has(k)) return g.hoguerasHechas.get(k);
  let h = null;
  if (genAzar(g, cx * 0.13 + 7.7, cz * 0.91 + 1.3) <= 0.6) {
    const px = g.x + cx + GEN_HOGUERA * (0.2 + 0.6 * genAzar(g, cx + 2.8, cz + 5.5)),
      pz = g.z + cz + GEN_HOGUERA * (0.2 + 0.6 * genAzar(g, cx - 9.1, cz + 0.4));
    if (genLibre(g, px, pz)) h = { x: px, z: pz };
  }
  g.hoguerasHechas.set(k, h);
  return h;
}
const genJuntoHoguera = (g, x, z, m) => {
  const h = genHoguera(g, x, z);
  return !!h && Math.hypot(x - h.x, z - h.z) < m;
};
function genCosas(g, c, x0, z0) {
  const dentro = (x, z) => x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA,
    casillas = lado => {
      const [i0, j0] = genCasilla(g, x0, z0, lado),
        [i1, j1] = genCasilla(g, x0 + TER_CELDA - 1e-6, z0 + TER_CELDA - 1e-6, lado),
        L = [];
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) L.push([i, j, -g.lado / 2 + i * lado, -g.lado / 2 + j * lado]);
      return L;
    };
  for (const [i, j, cx, cz] of casillas(GEN_CHARCA)) {
    const ch = genCharca(g, g.x + cx + 1, g.z + cz + 1);
    if (!ch) continue;
    const a = genAzar(g, cx + 0.7, cz - 3.3) * TAU,
      fx = ch.x + Math.cos(a) * (ch.R + 1.3),
      fz = ch.z + Math.sin(a) * (ch.R + 1.3);
    if (dentro(fx, fz))
      c.cosas.push({ tipo: 'ent', id: `farol-${i}-${j}`, proto: 'farol', x: fx, z: fz, dy: -0.02, giro: a });
    if (dentro(ch.x, ch.z))
      c.cosas.push({ tipo: 'sonido', id: `charca-${i}-${j}`, x: ch.x, z: ch.z, clase: 'agua', r: ch.R + 5, vol: 0.5 });
  }
  for (const [i, j, cx, cz] of casillas(GEN_HOGUERA)) {
    const h = genHoguera(g, g.x + cx + 1, g.z + cz + 1);
    if (h && dentro(h.x, h.z))
      c.cosas.push({ tipo: 'ent', id: `hoguera-${i}-${j}`, proto: 'hoguera', x: h.x, z: h.z, dy: -0.03 });
  }
  const colores = Object.keys(SLIME_COL);
  for (const [i, j, cx, cz] of casillas(GEN_FOCO)) {
    if (genAzar(g, cx * 0.53 - 4.4, cz * 0.17 + 9.9) > 0.6) continue;
    const x = g.x + cx + GEN_FOCO * (0.2 + 0.6 * genAzar(g, cx + 1.9, cz - 6.6)),
      z = g.z + cz + GEN_FOCO * (0.2 + 0.6 * genAzar(g, cx - 3.7, cz + 2.2));
    if (!dentro(x, z) || !genLibre(g, x, z)) continue;
    const color = colores[Math.floor(genAzar(g, cx + 5.5, cz + 5.5) * colores.length)];
    c.cosas.push({
      tipo: 'mobs',
      id: `slimes-${i}-${j}`,
      mob: 'slime',
      x,
      z,
      r: 4,
      max: 3,
      cada: 30,
      opc: { color, tam: 'm' }
    });
  }
}
