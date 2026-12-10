/* ---- banco de pruebas del terreno por celdas ----
   Un terreno grande generado por código (colinas, un valle, pinos y rocas). El generador solo escribe datos: la altura,
   el material y las piezas de cada celda (ver mundo/terreno.js); los splats los hacen los hilos generadores al cargarlas.
   Sirve para medir (memoria, ordenación, fps, lo que tarda una celda) y como generador de terreno base para pruebas.
   Solo existe si se pide, porque su espacio (hasta BANCO.n splats) se suma al construir el mundo al que se reparte al
   jugar (ver mundo/espacio.js): /stream banco <lado> guarda el lado en el navegador (isla-banco) y recarga;
   /stream banco off lo quita. Se va con /tp mapa banco. Hasta que llegue la carga por anillos (fase 3) se cargan a la
   vez como mucho BANCO_CELDAS celdas, las más cercanas al centro; el suelo y los choques valen en todas. */
const BANCO_LADOS = [32, 64, 96, 128, 160],
  BANCO_CELDAS = 36,
  BANCO_POR_CELDA = 45000; // splats que se reservan por celda (suelo 16 k, hierba ~17 k y piezas)
const BANCO = (() => {
  let c = {};
  try {
    c = JSON.parse(localStorage.getItem('isla-banco') || '{}');
  } catch (e) {}
  const lado = BANCO_LADOS.includes(c.lado) ? c.lado : 0,
    celdas = (lado / TER_CELDA) ** 2;
  return {
    lado,
    x: Number.isFinite(c.x) ? c.x : -2000, // lejos de la isla y del mapa de prueba
    z: 0,
    y: GY,
    n: Math.min(celdas, BANCO_CELDAS) * BANCO_POR_CELDA,
    T: null, // su terreno, mientras está generado
    hecho: false,
    ms: 0,
    cuenta: { celdas: 0, cargadas: 0, pinos: 0, rocas: 0 }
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
// el material de un punto: roca en las cuestas, tierra en el fondo del valle, manchas de prado y el resto hierba
function bancoMaterial(x, z) {
  if (bancoNormal(x, z)[1] < 0.78) return TER_MAT.roca;
  if (bancoValle(x, z) > 0.55) return TER_MAT.tierra;
  return bancoRuido(x - BANCO.x + 11, z - BANCO.z - 5, 7) > 0.66 ? TER_MAT.prado : TER_MAT.hierba;
}

/* ---------------- generar los datos ---------------- */
function generarBanco() {
  if (!BANCO.n) throw new Error('El banco no está reservado: /stream banco <lado> (recarga el juego).');
  const t0 = performance.now(),
    { x: X, z: Z, lado: L } = BANCO,
    M = L / 2,
    nc = L / TER_CELDA,
    T = (BANCO.T = terrenoNuevo('banco', X - M, Z - M)),
    P = TER_N + 1;
  for (let cz = 0; cz < nc; cz++)
    for (let cx = 0; cx < nc; cx++) {
      const c = terrenoCelda(T, cx, cz, true);
      for (let b = 0; b < P; b++)
        for (let a = 0; a < P; a++) {
          const x = T.x + (cx * TER_N + a) * TER_PASO,
            z = T.z + (cz * TER_N + b) * TER_PASO;
          c.alt[a + b * P] = terCuantizar(bancoAltura(x, z));
          c.mat[a + b * P] = bancoMaterial(x, z);
        }
    }
  // pinos y rocas: uno por casilla, en un sitio al azar de ella (fijo), fuera del valle, de las cuestas y del centro
  const poner = (casilla, protos, prob, k0, k1) => {
    let n = 0;
    for (let cz = -M; cz < M; cz += casilla)
      for (let cx = -M; cx < M; cx += casilla) {
        if (sueloAzar(cx * 0.37 + k0, cz * 0.53 - k1) > prob) continue;
        const x = X + cx + casilla * (0.15 + 0.7 * sueloAzar(cx + 3.1, cz - 7.7)),
          z = Z + cz + casilla * (0.15 + 0.7 * sueloAzar(cx - 5.3, cz + 2.9));
        if (bancoNormal(x, z)[1] < 0.85 || bancoValle(x, z) > 0.4 || Math.hypot(x - X, z - Z) < 6) continue;
        const c = terCeldaEn(T, x, z);
        if (!c) continue;
        c.piezas.push({
          proto: protos[Math.floor(sueloAzar(cx - 1.1, cz + 4.4) * protos.length)],
          x,
          z,
          dy: -0.02,
          giro: Math.round(sueloAzar(cx + 9.9, cz - 3.3) * TAU * 1000) / 1000,
          escala: Math.round((0.8 + 0.5 * sueloAzar(cx - 8.8, cz + 6.6)) * 1000) / 1000
        });
        n++;
      }
    return n;
  };
  BANCO.cuenta.pinos = poner(10, ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5'], 0.9, 1.7, 2.3);
  BANCO.cuenta.rocas = poner(12, ['roca_1', 'roca_2', 'roca_3'], 0.8, 6.1, 4.2);
  BANCO.ms = performance.now() - t0;
  // los splats: las celdas más cercanas al centro primero, hasta BANCO_CELDAS
  const orden = [...T.celdas.values()].sort(
    (a, b) =>
      Math.hypot(a.cx + 0.5 - nc / 2, a.cz + 0.5 - nc / 2) - Math.hypot(b.cx + 0.5 - nc / 2, b.cz + 0.5 - nc / 2)
  );
  BANCO.cuenta.celdas = orden.length;
  BANCO.cuenta.cargadas = Math.min(orden.length, BANCO_CELDAS);
  for (const c of orden.slice(0, BANCO_CELDAS)) terrenoCargar(T, c);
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
    // el recorrido de /ruta: un cuadrado al 35 % del borde y la diagonal de vuelta
    ruta: () => {
      const q = BANCO.lado * 0.35;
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
    cargado: () => BANCO.hecho,
    ms: () => BANCO.ms
  };
