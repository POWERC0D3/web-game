/* ---- banco de pruebas del terreno por celdas ----
   Un terreno grande generado por código (colinas, un valle, prado, pinos y rocas). El generador solo escribe los datos
   de una celda cuando se los piden (bancoCelda, la fuente del terreno: ver mundo/terreno.js); el gestor de anillos
   (mundo/terreno-anillos.js) decide cuáles tienen splats según te mueves. Así puede ser tan grande como se quiera: el
   coste depende de lo cercano. Sirve para medir y como generador de terreno base para pruebas.
   Solo existe si se pide, porque su espacio (BANCO.n splats: lo que cabe en los anillos) se suma al construir el mundo
   al que se reparte al jugar (ver mundo/espacio.js): /stream banco <lado> guarda el lado en el navegador (isla-banco) y
   recarga; /stream banco off lo quita. Se va con /tp mapa banco. */
const BANCO_LADOS = [64, 160, 640, 2000],
  BANCO_POR_CELDA = 45000; // splats que se reservan por celda (suelo 16 k, hierba ~17 k y piezas)
const BANCO = (() => {
  let c = {};
  try {
    c = JSON.parse(localStorage.getItem('isla-banco') || '{}');
  } catch (e) {}
  const lado = BANCO_LADOS.includes(c.lado) ? c.lado : 0;
  return {
    lado,
    x: Number.isFinite(c.x) ? c.x : -2000, // lejos de la isla y del mapa de prueba
    z: 0,
    y: GY,
    n: lado ? Math.min((lado / TER_CELDA) ** 2, TER_ANILLO.celdas) * BANCO_POR_CELDA : 0,
    T: null, // su terreno, mientras está generado
    hecho: false,
    celdas: lado / TER_CELDA // por lado
  };
})();

/* ---------------- la forma del terreno ---------------- */
// ruido suave entre 0 y 1 con longitud de onda l (el de las manchas del suelo, a otra escala)
const bancoRuido = (x, z, l) => sueloMancha((x * 0.6) / l, (z * 0.6) / l);
function bancoAltura(x, z) {
  const u = x - BANCO.x,
    v = z - BANCO.z;
  let h =
    6.4 * (bancoRuido(u, v, 26) - 0.5) +
    2.4 * (bancoRuido(u + 40, v - 17, 9) - 0.5) +
    0.5 * (bancoRuido(u - 3, v + 8, 3) - 0.5);
  h -= 1.8 * bancoValle(x, z);
  // llano alrededor de la aparición
  const c = Math.hypot(u, v);
  if (c < 7) h *= smooth01((c - 3) / 4);
  return BANCO.y + h;
}
// un valle que serpentea de oeste a este: 1 en su fondo, 0 lejos
function bancoValle(x, z) {
  const u = x - BANCO.x,
    v = z - BANCO.z,
    d = Math.abs(v - 9 - 8 * Math.sin(u / 14));
  return Math.exp(-((d / 3.2) ** 2));
}
function bancoNormal(x, z) {
  const e = 0.08,
    dx = bancoAltura(x + e, z) - bancoAltura(x - e, z),
    dz = bancoAltura(x, z + e) - bancoAltura(x, z - e);
  return norm([-dx, 2 * e, -dz]);
}
// el material de un punto (ny: lo plano que es): roca en las cuestas, tierra en el fondo del valle, manchas de prado y
// el resto hierba
function bancoMaterial(x, z, ny) {
  if (ny < 0.78) return TER_MAT.roca;
  if (bancoValle(x, z) > 0.55) return TER_MAT.tierra;
  return bancoRuido(x - BANCO.x + 11, z - BANCO.z - 5, 7) > 0.66 ? TER_MAT.prado : TER_MAT.hierba;
}

/* ---------------- los datos de una celda ---------------- */
// las piezas: una por casilla (de lado fijo, contadas desde la esquina del banco), en un sitio al azar de ella (fijo),
// fuera del valle, de las cuestas y del centro. Cada celda se queda con las que caen dentro de ella
const BANCO_PIEZAS = [
  { casilla: 10, protos: ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5'], prob: 0.9, k0: 1.7, k1: 2.3 },
  { casilla: 12, protos: ['roca_1', 'roca_2', 'roca_3'], prob: 0.8, k0: 6.1, k1: 4.2 }
];
function bancoCelda(T, c) {
  const P = TER_N + 1,
    Q = P + 2, // con un punto más por lado, para las normales
    h = new Float32Array(Q * Q),
    x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA;
  for (let b = 0; b < Q; b++)
    for (let a = 0; a < Q; a++) h[a + b * Q] = bancoAltura(x0 + (a - 1) * TER_PASO, z0 + (b - 1) * TER_PASO);
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const k = a + 1 + (b + 1) * Q,
        gx = (h[k + 1] - h[k - 1]) / (2 * TER_PASO),
        gz = (h[k + Q] - h[k - Q]) / (2 * TER_PASO);
      c.alt[a + b * P] = terCuantizar(h[k]);
      c.mat[a + b * P] = bancoMaterial(x0 + a * TER_PASO, z0 + b * TER_PASO, 1 / Math.sqrt(1 + gx * gx + gz * gz));
    }
  const X = BANCO.x,
    Z = BANCO.z,
    M = BANCO.lado / 2;
  for (const { casilla, protos, prob, k0, k1 } of BANCO_PIEZAS) {
    // las casillas que tocan la celda (en coordenadas desde la esquina del banco, como cx, cz de antes)
    const i0 = Math.floor((x0 - (X - M)) / casilla) - 1,
      i1 = Math.floor((x0 + TER_CELDA - (X - M)) / casilla),
      j0 = Math.floor((z0 - (Z - M)) / casilla) - 1,
      j1 = Math.floor((z0 + TER_CELDA - (Z - M)) / casilla);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const cx = -M + i * casilla,
          cz = -M + j * casilla;
        if (sueloAzar(cx * 0.37 + k0, cz * 0.53 - k1) > prob) continue;
        const x = X + cx + casilla * (0.15 + 0.7 * sueloAzar(cx + 3.1, cz - 7.7)),
          z = Z + cz + casilla * (0.15 + 0.7 * sueloAzar(cx - 5.3, cz + 2.9));
        if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA) continue;
        if (bancoNormal(x, z)[1] < 0.85 || bancoValle(x, z) > 0.4 || Math.hypot(x - X, z - Z) < 6) continue;
        c.piezas.push({
          proto: protos[Math.floor(sueloAzar(cx - 1.1, cz + 4.4) * protos.length)],
          x,
          z,
          dy: -0.02,
          giro: Math.round(sueloAzar(cx + 9.9, cz - 3.3) * TAU * 1000) / 1000,
          escala: Math.round((0.8 + 0.5 * sueloAzar(cx - 8.8, cz + 6.6)) * 1000) / 1000
        });
      }
  }
}
function generarBanco() {
  if (!BANCO.n) throw new Error('El banco no está reservado: /stream banco <lado> (recarga el juego).');
  const M = BANCO.lado / 2;
  BANCO.T = terrenoNuevo('banco', BANCO.x - M, BANCO.z - M, {
    fuente: bancoCelda,
    limites: [0, 0, BANCO.celdas, BANCO.celdas]
  });
  BANCO.hecho = true;
}
function quitarBanco() {
  if (BANCO.T) terrenoQuitar(BANCO.T);
  BANCO.T = null;
  BANCO.hecho = false;
}

// (solo existe si está reservado)
if (BANCO.n)
  MAPAS.banco = {
    nombre: 'Banco de terreno',
    dentro: (x, z) =>
      BANCO.n > 0 && Math.abs(x - BANCO.x) < BANCO.lado / 2 + 40 && Math.abs(z - BANCO.z) < BANCO.lado / 2 + 40,
    aparicion: () => [BANCO.x, bancoAltura(BANCO.x, BANCO.z + 1), BANCO.z + 1],
    sitios: () => {
      const q = BANCO.lado * 0.35,
        s = (dx, dz) => [BANCO.x + dx, bancoAltura(BANCO.x + dx, BANCO.z + dz) + 0.1, BANCO.z + dz];
      return { centro: s(0, 1), norte: s(0, -q), sur: s(0, q), este: s(q, 0), oeste: s(-q, 0) };
    },
    // el recorrido de /ruta: un cuadrado al 35 % del borde (como mucho, de 160 m de lado) y la diagonal de vuelta
    ruta: () => {
      const q = Math.min(BANCO.lado * 0.35, 80);
      return [
        [0, 0],
        [-q, -q],
        [q, -q],
        [q, q],
        [-q, q],
        [-q, -q],
        [0, 0]
      ].map(([dx, dz]) => [BANCO.x + dx, BANCO.z + dz]);
    },
    generar: () => generarBanco(),
    quitar: () => quitarBanco(),
    cargado: () => BANCO.hecho
  };
