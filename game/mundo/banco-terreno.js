/* ---- banco de pruebas de la carga por celdas ----
   Un terreno grande generado por código (colinas, un valle, pinos y rocas), escrito ENTERO a la vez, sin celdas: sirve
   para medir cuánto cuesta hoy un mundo grande (memoria, ordenación, fps) y comparar cada fase con este punto de
   partida. Solo existe si se pide, porque su espacio (hasta BANCO.n splats) se suma al construir el mundo al que se
   reparte al jugar (ver mundo/espacio.js); al generarlo pide ahí su tramo y al quitarlo lo devuelve:
   /stream banco <lado> guarda el lado en el navegador (isla-banco) y recarga; /stream banco off lo quita.
   Se va con /tp mapa banco. La altura del suelo es una función (bancoAltura): el suelo y la caída salen de ella. */
const BANCO_LADOS = [32, 64, 96, 128, 160];
const BANCO = (() => {
  let c = {};
  try {
    c = JSON.parse(localStorage.getItem('isla-banco') || '{}');
  } catch (e) {}
  const lado = BANCO_LADOS.includes(c.lado) ? c.lado : 0,
    m2 = lado * lado;
  return {
    lado,
    x: Number.isFinite(c.x) ? c.x : -2000, // lejos de la isla y del mapa de prueba
    z: 0,
    y: GY,
    // suelo (36 por m²) + un pino cada ~100 m² (≤ 3000) + una roca cada ~150 m² (≤ 700)
    n: lado ? m2 * 36 + Math.ceil(m2 / 100) * 3000 + Math.ceil(m2 / 150) * 700 : 0,
    i0: -1, // su tramo en el espacio, mientras está generado
    usados: 0,
    hecho: false,
    ms: 0,
    cuenta: { suelo: 0, pinos: 0, rocas: 0 }
  };
})();
const BANCO_PASO = 1 / 6; // separación de los splats del suelo, como el del mapa de prueba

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
const enBanco = (x, z) =>
  BANCO.hecho && Math.abs(x - BANCO.x) < BANCO.lado / 2 && Math.abs(z - BANCO.z) < BANCO.lado / 2;
const sueloBanco = (x, z, y) => {
  const h = bancoAltura(x, z);
  return y > h - 0.6 ? h : null;
};

/* ---------------- escribir ---------------- */
// un splat plano (disco de radio r y grosor t) tumbado según la normal n: Σ = r²·I + (t² − r²)·n·nᵀ
function bancoSplat(x, y, z, n, r, t, color) {
  if (BANCO.usados >= BANCO.n) return false;
  const D = G.D,
    o = (BANCO.i0 + BANCO.usados++) * 16,
    r2 = r * r,
    k = t * t - r2;
  D[o] = x;
  D[o + 1] = y;
  D[o + 2] = z;
  D[o + 3] = 2.2;
  D[o + 4] = r2 + k * n[0] * n[0];
  D[o + 5] = k * n[0] * n[1];
  D[o + 6] = k * n[0] * n[2];
  D[o + 7] = color;
  D[o + 8] = r2 + k * n[1] * n[1];
  D[o + 9] = k * n[1] * n[2];
  D[o + 10] = r2 + k * n[2] * n[2];
  D[o + 11] = D[o + 12] = D[o + 13] = D[o + 14] = D[o + 15] = 0;
  return true;
}
const BANCO_TONOS = { hierba: [9, 10, 11, 12, 13, 14], roca: [3, 4, 5, 6], tierra: [16, 17, 18, 19] };
function bancoColor(x, z, n) {
  const r = n[1] < 0.78 ? BANCO_TONOS.roca : bancoValle(x, z) > 0.55 ? BANCO_TONOS.tierra : BANCO_TONOS.hierba,
    l = Math.max(0, Math.min(0.999, 0.35 + 0.65 * (n[0] * SOL_MAPA[0] + n[1] * SOL_MAPA[1] + n[2] * SOL_MAPA[2])));
  return sueloTono(PAL[r[Math.floor(l * r.length)]], x, z);
}
function generarBanco() {
  if (!BANCO.n) throw new Error('El banco no está reservado: /stream banco <lado> (recarga el juego).');
  const t0 = performance.now(),
    { x: X, z: Z, lado: L } = BANCO,
    M = L / 2,
    N = Math.round(L / BANCO_PASO);
  BANCO.i0 = espacioPedir(BANCO.n, { fila: true });
  if (BANCO.i0 < 0) throw new Error(`No queda espacio para el banco (${BANCO.n} splats; libres ${espacioLibre()}).`);
  BANCO.usados = 0;
  // suelo: rejilla con algo de desorden (en filas perfectas salen rayas, ver el suelo del mapa de prueba)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X - M + (i + 0.5) * BANCO_PASO + (sueloAzar(i * 1.37, j * 0.91) - 0.5) * 0.07,
        z = Z - M + (j + 0.5) * BANCO_PASO + (sueloAzar(i * 0.73, j * 1.29) - 0.5) * 0.07,
        h = bancoAltura(x, z),
        n = bancoNormal(x, z);
      bancoSplat(x, h - SUELO_GROSOR * 0.5, z, n, SUELO_R, SUELO_GROSOR, bancoColor(x, z, n));
    }
  BANCO.cuenta.suelo = BANCO.usados;
  // pinos y rocas: uno por casilla, en un sitio al azar de ella (fijo), fuera del valle, de las cuestas y del centro
  const poner = (casilla, protos, prob, k0, k1, clave) => {
    let c = 0;
    for (let cz = -M; cz < M; cz += casilla)
      for (let cx = -M; cx < M; cx += casilla) {
        const a = sueloAzar(cx * 0.37 + k0, cz * 0.53 - k1);
        if (a > prob) continue;
        const x = X + cx + casilla * (0.15 + 0.7 * sueloAzar(cx + 3.1, cz - 7.7)),
          z = Z + cz + casilla * (0.15 + 0.7 * sueloAzar(cx - 5.3, cz + 2.9)),
          h = bancoAltura(x, z),
          n = bancoNormal(x, z);
        if (n[1] < 0.85 || bancoValle(x, z) > 0.4 || Math.hypot(x - X, z - Z) < 6) continue;
        const p = protoDatos(protos[Math.floor(sueloAzar(cx - 1.1, cz + 4.4) * protos.length)]);
        if (BANCO.usados + p.n > BANCO.n) return c;
        const g = sueloAzar(cx + 9.9, cz - 3.3) * TAU,
          s = 0.8 + 0.5 * sueloAzar(cx - 8.8, cz + 6.6),
          co = Math.cos(g) * s,
          si = Math.sin(g) * s;
        splatsEstampar(p, BANCO.i0 + BANCO.usados, [co, 0, si, 0, s, 0, -si, 0, co], [x, h - 0.02, z]);
        BANCO.usados += p.n;
        c++;
      }
    return c;
  };
  BANCO.cuenta.pinos = poner(10, ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5'], 0.9, 1.7, 2.3);
  BANCO.cuenta.rocas = poner(12, ['roca_1', 'roca_2', 'roca_3'], 0.8, 6.1, 4.2);
  espacioRecortar(BANCO.i0, BANCO.n, BANCO.usados);
  espacioMarcar(BANCO.i0, BANCO.usados);
  BANCO.hecho = true;
  BANCO.ms = performance.now() - t0;
  G.marks = null;
}
function quitarBanco() {
  espacioSoltar(BANCO.i0, BANCO.usados);
  BANCO.i0 = -1;
  BANCO.usados = 0;
  BANCO.hecho = false;
  G.marks = null;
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
