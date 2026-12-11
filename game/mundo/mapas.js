/* ---- mapas: la isla y los que se generan al ir (de momento, el mapa de prueba) ----
   Un mapa generado pide su tramo al espacio que se reparte al jugar (ver mundo/espacio.js) la primera vez que vas, se
   escribe ahí (MAPA_POOL es dónde va escribiendo: mapaAbrir … mapaCerrar) y al quitarlo lo devuelve. Cada mapa está partido en
   trozos de 8×8 (TROZO): hoy se cargan todos a la vez; es la base para cargar y descargar por trozos al moverse.
   Añadir un mapa: una entrada en MAPAS con nombre, dentro(x, z), aparicion, sitios y, si se genera, generar/quitar y
   entidades() (su lista de fábrica; lo que se cambie se guarda solo, ver mundo/entidades.js). */
const MAPA_POOL = { max: 90000, i0: -1, n: 0, usados: 0 };
// empezar a escribir un mapa: un tramo de hasta max splats; al cerrar, lo que sobra vuelve al espacio
function mapaAbrir(max = MAPA_POOL.max) {
  const i0 = espacioPedir(max, { fila: true });
  if (i0 < 0) throw new Error(`No queda espacio para el mapa (${max} splats; libres ${espacioLibre()}).`);
  Object.assign(MAPA_POOL, { i0, n: max, usados: 0 });
}
function mapaCerrar() {
  const { i0, n, usados } = MAPA_POOL;
  espacioRecortar(i0, n, usados);
  espacioMarcar(i0, usados);
  Object.assign(MAPA_POOL, { i0: -1, n: 0, usados: 0 });
  return { i0, n: usados };
}
const TROZO = 8;
const SUELO_N = 6, // splats por lado de cada cuadro del suelo del mapa de prueba
  SUELO_R = 0.075, // y su tamaño (poco más de la mitad de la separación, como el suelo de la isla)
  SUELO_BORDE = 0.062, // los de la fila del borde, más estrechos hacia fuera: que no asomen al cuadro de al lado
  SUELO_GROSOR = 0.04; // casi redondos, como el suelo de la isla (planos del todo salen rayas en sus bordes)
// el mapa de prueba: lejos de la isla, para que no se dibujen a la vez
const PRUEBA = { x: 0, z: 2000, medio: 20, y: GY, hecho: false, i0: -1, n: 0, trozos: [], coll: [], ms: 0 };
const MAPAS = {
  isla: {
    nombre: 'La isla',
    dentro: (x, z) => Math.abs(z) < 500 && Math.abs(x) < 500,
    aparicion: () => [SPAWN[0], GY, SPAWN[1]],
    sitios: () => TPS,
    // el recorrido de /route (ui/medir-mundo.js): la capilla, el santuario y el estanque, y luego las islitas en corro
    ruta: () => [
      SPAWN,
      [C[0], C[2]],
      [T[0], T[2]],
      [POND[0], POND[1]],
      SPAWN,
      ...ISLETS.filter((_, k) => islitaAbierta(k))
        .map(([x, z]) => [x, z])
        .sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])),
      SPAWN
    ]
  },
  prueba: {
    nombre: 'Mapa de prueba',
    dentro: (x, z) => Math.abs(x - PRUEBA.x) < PRUEBA.medio + 6 && Math.abs(z - PRUEBA.z) < PRUEBA.medio + 6,
    aparicion: () => [PRUEBA.x, PRUEBA.y, PRUEBA.z + 1],
    sitios: () => ({
      centro: [PRUEBA.x, PRUEBA.y, PRUEBA.z + 1],
      fisicas: [PRUEBA.x + 6, PRUEBA.y, PRUEBA.z - 3],
      tamanos: [PRUEBA.x - 6, PRUEBA.y, PRUEBA.z - 3],
      luces: [PRUEBA.x - 6, PRUEBA.y, PRUEBA.z + 3],
      objetos: [PRUEBA.x + 6, PRUEBA.y, PRUEBA.z + 3],
      torre: [PRUEBA.x + 15.75, PRUEBA.y + 6, PRUEBA.z - 16.75],
      entidades: [PRUEBA.x, PRUEBA.y, PRUEBA.z + 9.5],
      slimes: [PRUEBA.x - 12, PRUEBA.y, PRUEBA.z - 13]
    }),
    ruta: () =>
      [
        [0, 1],
        [-15, -15],
        [15, -15],
        [15, 15],
        [-15, 15],
        [-15, -15],
        [0, 1]
      ].map(([dx, dz]) => [PRUEBA.x + dx, PRUEBA.z + dz]),
    generar: () => generarPrueba(),
    quitar: () => quitarPrueba(),
    entidades: () => entPruebaFabrica(),
    cargado: () => PRUEBA.hecho,
    ms: () => PRUEBA.ms
  }
};
// el mapa en el que cae un punto: el primero (que no sea la isla) que lo contiene; si no, la isla
const mapaEn = (x, z) => {
  for (const k in MAPAS) if (k !== 'isla' && MAPAS[k].dentro(x, z)) return k;
  return 'isla';
};
// ir a un mapa: lo genera si hace falta y te deja en su punto de aparición
function irAMapa(nombre) {
  const m = MAPAS[nombre];
  if (m.generar && !m.cargado()) m.generar();
  const [x, y, z] = m.aparicion();
  irA(x, y, z);
}

/* ---------------- escribir splats en el espacio reservado ---------------- */
const SOL_MAPA = norm([-0.25, 0.75, -0.6]);
// qué color de la rampa le toca a una cara según le dé el sol (como B.shade al construir, pero sin azar)
const tonoMapa = (rampa, n) => {
  const l = Math.max(0, Math.min(0.999, 0.35 + 0.65 * (n[0] * SOL_MAPA[0] + n[1] * SOL_MAPA[1] + n[2] * SOL_MAPA[2])));
  return PACK[rampa[Math.floor(l * rampa.length)]];
};
let mpFlags = 0,
  mpLista = null; // si hay lista, los splats van a ella (para hacer prototipos, ver protos-prueba.js)
function mpSplat(x, y, z, sx, sy, sz, color, a = 2.2) {
  if (mpLista) return mpLista.push([x, y, z, sx, sy, sz, color, a, mpFlags]) > 0;
  if (MAPA_POOL.usados >= MAPA_POOL.n) return false;
  const D = G.D,
    o = (MAPA_POOL.i0 + MAPA_POOL.usados++) * 16;
  D[o] = x;
  D[o + 1] = y;
  D[o + 2] = z;
  D[o + 3] = a;
  D[o + 4] = sx * sx;
  D[o + 5] = D[o + 6] = D[o + 9] = 0;
  D[o + 7] = color;
  D[o + 8] = sy * sy;
  D[o + 10] = sz * sz;
  D[o + 11] = mpFlags;
  D[o + 12] = D[o + 13] = D[o + 14] = D[o + 15] = 0;
  return true;
}
// una cara plana rellena de splats planos: centro c, ejes u y v (vectores con su largo), normal n
function mpCara(c, u, v, n, rampa, paso = 0.16) {
  const lu = Math.hypot(...u),
    lv = Math.hypot(...v),
    nu = Math.max(1, Math.round(lu / paso)),
    nv = Math.max(1, Math.round(lv / paso)),
    col = tonoMapa(rampa, n),
    su = (lu / nu) * 0.62,
    sv = (lv / nv) * 0.62;
  // el tamaño va por ejes del mundo (las cajas están alineadas), con un grosor mínimo en la normal
  const tam = d => {
    const eu = Math.abs(u[d]) / lu,
      ev = Math.abs(v[d]) / lv;
    return Math.max(0.012, eu * su + ev * sv);
  };
  const sx = tam(0),
    sy = tam(1),
    sz = tam(2);
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = (i + 0.5) / nu - 0.5,
        b = (j + 0.5) / nv - 0.5;
      mpSplat(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b, sx, sy, sz, col);
    }
}
// una caja: caras de arriba y de los lados (la de abajo no se ve); choca y se puede pisar
function mpCaja(x0, x1, y0, y1, z0, z1, rampa, { paso, solida = true } = {}) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    cz = (z0 + z1) / 2,
    dx = x1 - x0,
    dy = y1 - y0,
    dz = z1 - z0;
  mpCara([cx, y1, cz], [dx, 0, 0], [0, 0, dz], [0, 1, 0], rampa, paso);
  mpCara([x0, cy, cz], [0, dy, 0], [0, 0, dz], [-1, 0, 0], rampa, paso);
  mpCara([x1, cy, cz], [0, dy, 0], [0, 0, dz], [1, 0, 0], rampa, paso);
  mpCara([cx, cy, z0], [dx, 0, 0], [0, dy, 0], [0, 0, -1], rampa, paso);
  mpCara([cx, cy, z1], [dx, 0, 0], [0, dy, 0], [0, 0, 1], rampa, paso);
  if (solida && !mpLista) PRUEBA.coll.push({ box: [x0, x1, z0, z1], y0, top: y1 });
}
// una rampa que sube a lo largo de x (de h0 a h1), con sus dos costados
function mpRampa(x0, x1, z0, z1, h0, h1, rampa) {
  const L = x1 - x0,
    H = h1 - h0,
    ln = Math.hypot(L, H),
    n = [-H / ln, L / ln, 0],
    y = PRUEBA.y,
    paso = 0.16,
    ni = Math.max(1, Math.round(ln / paso)),
    nj = Math.max(1, Math.round((z1 - z0) / paso)),
    col = tonoMapa(rampa, n);
  // la superficie inclinada: splats girados con la pendiente (covarianza con término xy)
  const su = (ln / ni) * 0.62,
    sv = ((z1 - z0) / nj) * 0.62,
    ca = L / ln,
    sa = H / ln,
    th = 0.012;
  for (let i = 0; i < ni; i++)
    for (let j = 0; j < nj; j++) {
      const f = (i + 0.5) / ni;
      if (!mpSplat(x0 + L * f, y + h0 + H * f, z0 + ((j + 0.5) / nj) * (z1 - z0), 1, 1, sv, col)) return;
      const o = (MAPA_POOL.i0 + MAPA_POOL.usados - 1) * 16,
        D = G.D;
      // eje a lo largo de la pendiente (ca, sa) con su y grosor th en la normal (-sa, ca)
      D[o + 4] = su * su * ca * ca + th * th * sa * sa;
      D[o + 5] = (su * su - th * th) * ca * sa;
      D[o + 8] = su * su * sa * sa + th * th * ca * ca;
    }
  // costados: triángulos rellenos con columnas
  for (const z of [z0, z1]) {
    const cn = tonoMapa(rampa, [0, 0, z === z0 ? -1 : 1]),
      nc = Math.max(1, Math.round(L / paso));
    for (let i = 0; i < nc; i++) {
      const f = (i + 0.5) / nc,
        hh = h0 + H * f,
        nr = Math.max(1, Math.round(hh / paso));
      for (let k = 0; k < nr; k++)
        mpSplat(x0 + L * f, y + ((k + 0.5) / nr) * hh, z, (L / nc) * 0.62, (hh / nr) * 0.62, 0.012, cn);
    }
  }
  PRUEBA.coll.push({ box: [x0, x1, z0, z1], y0: 0, top: y + Math.max(h0, h1), rampa: [x0, x1, y + h0, y + h1] });
}
function mpEsfera(x, y, z, r, rampa, { em = false, paso = 0.07 } = {}) {
  const n = Math.max(12, Math.round((4 * Math.PI * r * r) / (paso * paso))),
    s = paso * 0.7;
  if (em) mpFlags = 32;
  for (let k = 0; k < n; k++) {
    const yy = 1 - (2 * (k + 0.5)) / n,
      rr = Math.sqrt(1 - yy * yy),
      a = k * 2.399963,
      nv = [rr * Math.cos(a), yy, rr * Math.sin(a)];
    mpSplat(
      x + nv[0] * r,
      y + nv[1] * r,
      z + nv[2] * r,
      s,
      s,
      s,
      em ? PACK[rampa[rampa.length - 1]] : tonoMapa(rampa, nv)
    );
  }
  mpFlags = 0;
}
// una pieza que ya existe en la isla (pino, roca…), copiada tal cual a otro sitio
function mpCopiar(cx, cz, r, ymin, x, z) {
  const D = G.D;
  let n = 0;
  for (let i = 0; i < G.staticEnd; i++) {
    const o = i * 16;
    if (D[o + 3] <= 0 || D[o + 1] < ymin || Math.hypot(D[o] - cx, D[o + 2] - cz) > r) continue;
    if (MAPA_POOL.usados >= MAPA_POOL.n) break;
    const q = (MAPA_POOL.i0 + MAPA_POOL.usados++) * 16;
    for (let k = 0; k < 16; k++) D[q + k] = G.base[o + k];
    D[q] += x - cx;
    D[q + 1] += PRUEBA.y - GY;
    D[q + 2] += z - cz;
    // sin movimiento propio (viento, mecerse): esos tipos dependen de dónde estaba
    const k = D[q + 11];
    D[q + 11] = k - (k % 16);
    D[q + 12] = D[q + 13] = D[q + 14] = D[q + 15] = 0;
    n++;
  }
  return n;
}

/* ---------------- el mapa de prueba ---------------- */
const MP = {
  suelo: [7, 7],
  sueloB: [58, 58],
  linea: [4, 4],
  ejeX: [27, 27],
  ejeZ: [24, 24],
  piedra: [3, 4, 5, 6],
  claro: [5, 6, 7],
  blanco: [6, 7, 58],
  madera: [20, 21, 59],
  marca: [
    [31, 31],
    [34, 34]
  ]
};
// el tono de cada splat del suelo: el color del cuadro con manchas suaves y algo de grano, fijos al mundo. Sin ellos,
// un cuadro entero de un solo tono cae entre dos colores de la paleta y el tramado de la imagen final (fijo a la
// pantalla) se ve continuo y parece moverse con la cámara; con la textura se disimula, como en el suelo de las islas
const sueloAzar = (x, z) => {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
function sueloMancha(x, z) {
  // ruido de valor: el azar en una rejilla de 0,6 m, suavizado entre sus esquinas
  const gx = x / 0.6,
    gz = z / 0.6,
    ix = Math.floor(gx),
    iz = Math.floor(gz),
    fx = gx - ix,
    fz = gz - iz,
    sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz),
    a = sueloAzar(ix, iz),
    b = sueloAzar(ix + 1, iz),
    c = sueloAzar(ix, iz + 1),
    d = sueloAzar(ix + 1, iz + 1);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}
function sueloTono(hex, x, z) {
  const k = 1 + (sueloMancha(x, z) - 0.5) * 0.06 + (sueloAzar(x * 3.1, z * 2.7) - 0.5) * 0.05,
    c = s => Math.min(255, Math.round(((hex >> s) & 255) * k));
  return c(16) + c(8) * 256 + c(0) * 65536;
}
// un poco fuera de su sitio (los de dentro; los del borde no, para no asomar al cuadro de al lado): en filas perfectas,
// las filas de splats interfieren con los píxeles de la pantalla y salen rayas de guiones que se mueven con la cámara
const sueloMueve = (k, x, z) => (k % (SUELO_N - 1) ? (sueloAzar(x * 1.37, z * 0.91) - 0.5) * 0.07 : 0);
function generarPrueba() {
  const t0 = performance.now(),
    { x: X, z: Z, medio: M, y: Y } = PRUEBA;
  PRUEBA.coll.length = 0;
  PRUEBA.trozos.length = 0;
  mapaAbrir();
  // el suelo, trozo a trozo (8×8): cuadros de 1 en dos tonos claros. Splats pequeños y juntos, como el suelo de las islas:
  // grandes (los de antes, 4×4 de 0,16) se metían en el cuadro de al lado y, a la misma altura, el orden de dibujo
  // cambiaba con la cámara (bordes ondulados que bailan, y tapaban lo que se pone encima). Por eso, además, un tono va
  // 3 mm más alto: así siempre se sabe cuál queda encima
  for (let tz = -M; tz < M; tz += TROZO)
    for (let tx = -M; tx < M; tx += TROZO) {
      const a = MAPA_POOL.i0 + MAPA_POOL.usados;
      for (let cz = 0; cz < TROZO; cz++)
        for (let cx = 0; cx < TROZO; cx++) {
          const u = tx + cx,
            v = tz + cz,
            claro = (u + v) & 1,
            base = PAL[(claro ? MP.suelo : MP.sueloB)[0]],
            y = Y - SUELO_GROSOR + (claro ? 0 : 0.003);
          for (let j = 0; j < SUELO_N; j++)
            for (let i = 0; i < SUELO_N; i++)
              mpSplat(
                X + u + (i + 0.5) / SUELO_N + sueloMueve(i, X + u + i, Z + v + j * 1.7),
                y,
                Z + v + (j + 0.5) / SUELO_N + sueloMueve(j, X + u + i * 2.3, Z + v + j),
                i % (SUELO_N - 1) ? SUELO_R : SUELO_BORDE,
                SUELO_GROSOR,
                j % (SUELO_N - 1) ? SUELO_R : SUELO_BORDE,
                sueloTono(base, X + u + i / SUELO_N, Z + v + j / SUELO_N)
              );
        }
      PRUEBA.trozos.push({ tx, tz, i0: a, i1: MAPA_POOL.i0 + MAPA_POOL.usados }); // (en el búfer)
    }
  // líneas de medida cada 5 y los ejes (x rojo, z azul)
  for (let k = -M; k <= M; k += 5) {
    const cx = k === 0 ? PACK[MP.ejeZ[0]] : PACK[MP.linea[0]],
      cz = k === 0 ? PACK[MP.ejeX[0]] : PACK[MP.linea[0]],
      w = k === 0 ? 0.035 : 0.022;
    for (let s = -M; s < M; s += 0.25) {
      mpSplat(X + k, Y + 0.002, Z + s + 0.125, w, 0.01, 0.16, cx);
      mpSplat(X + s + 0.125, Y + 0.002, Z + k, 0.16, 0.01, w, cz);
    }
  }
  // murete del borde, con una marca de color en cada trozo
  for (let k = -M; k < M; k += TROZO) {
    const r = MP.marca[((k + M) / TROZO) & 1];
    for (const [x0, x1, z0, z1] of [
      [X + k, X + k + TROZO, Z - M - 0.3, Z - M],
      [X + k, X + k + TROZO, Z + M, Z + M + 0.3],
      [X - M - 0.3, X - M, Z + k, Z + k + TROZO],
      [X + M, X + M + 0.3, Z + k, Z + k + TROZO]
    ]) {
      mpCaja(x0, x1, Y, Y + 0.18, z0, z1, MP.piedra);
      mpCaja(
        (x0 + x1) / 2 - (x1 - x0 > 1 ? 0.3 : 0.16),
        (x0 + x1) / 2 + (x1 - x0 > 1 ? 0.3 : 0.16),
        Y + 0.18,
        Y + 0.22,
        (z0 + z1) / 2 - (z1 - z0 > 1 ? 0.3 : 0.16),
        (z0 + z1) / 2 + (z1 - z0 > 1 ? 0.3 : 0.16),
        r,
        { paso: 0.1, solida: false }
      );
    }
  }
  // centro: cuatro flechas en el suelo hacia cada zona (la farola es una entidad)
  for (const [dx, dz, c] of [
    [1, -1, 33],
    [-1, -1, 32],
    [-1, 1, 30],
    [1, 1, 34]
  ]) {
    const col = PACK[c];
    for (let s = 0; s < 14; s++) {
      const d = 1.2 + s * 0.12;
      mpSplat(X + dx * d * 0.707, Y + 0.004, Z + dz * d * 0.707, 0.05, 0.01, 0.05, col);
    }
    for (let s = 1; s < 6; s++) {
      const d = 2.9 - s * 0.1,
        e = s * 0.1;
      mpSplat(X + (dx * d - dz * e) * 0.707, Y + 0.004, Z + (dz * d + dx * e) * 0.707, 0.045, 0.01, 0.045, col);
      mpSplat(X + (dx * d + dz * e) * 0.707, Y + 0.004, Z + (dz * d - dx * e) * 0.707, 0.045, 0.01, 0.045, col);
    }
  }
  zonaFisicas(X, Y, Z);
  zonaTamanos(X, Y, Z);
  zonaLuces(X, Y, Z);
  zonaObjetos(X, Y, Z);
  zonaEntidades();
  zonaSlimes();
  Object.assign(PRUEBA, mapaCerrar()); // i0, n: su tramo en el búfer
  PRUEBA.hecho = true;
  PRUEBA.ms = performance.now() - t0;
  G.marks = null;
}
function quitarPrueba() {
  espacioSoltar(PRUEBA.i0, PRUEBA.n);
  PRUEBA.i0 = -1;
  PRUEBA.n = 0;
  mobBorrarTodos('prueba');
  entBorrarMapa('prueba');
  PRUEBA.coll.length = 0;
  PRUEBA.trozos.length = 0;
  PRUEBA.hecho = false;
  G.marks = null;
}
// entidades: árboles y rocas sacados de los prototipos, con giros y escalas distintos (al sur del centro)
const ENT_PRUEBA = [
  ['pino_1', -12, 12, 0.3, 1],
  ['pino_2', -9, 14.5, 1.2, 1],
  ['pino_3', -6, 11.5, 2.1, 0.9],
  ['pino_4', -3, 15, 0.7, 1.1],
  ['pino_5', 0, 12.5, 2.8, 1],
  ['pino_1', 3, 15.5, 4.0, 1.3],
  ['pino_2', 6, 12, 5.1, 0.8],
  ['pino_3', 9, 14.5, 3.3, 1],
  ['pino_4', 12, 11.5, 1.6, 0.9],
  ['pino_5', 13, 16, 0.2, 1.2],
  ['pino_3', -13.5, 16, 5.7, 0.7],
  ['pino_1', -1, 17, 2.4, 1],
  ['roca_1', -10.5, 11, 0.5, 1],
  ['roca_2', -4.5, 13.5, 1.9, 1],
  ['roca_3', 1.8, 11.2, 3.1, 1],
  ['roca_1', 4.5, 13.8, 4.4, 1.5],
  ['roca_2', 7.6, 16.2, 2.6, 1.2],
  ['roca_3', 10.6, 13, 0.9, 0.8],
  ['roca_1', -7.5, 16.8, 5.2, 0.7],
  ['roca_2', 14.5, 13.5, 3.8, 1],
  // lo que antes era parte fija del mapa (se añade al final: los ids de arriba no cambian)
  ['farola', 0, 0, 0, 1],
  ['pino_1', 5, 5, 0, 1],
  ['roca_1', 8, 5, 0, 1.4],
  ['caja_1', 11, 5, 0, 1.2],
  ['farol', 14, 5, 0, 1],
  ['bombilla_roja', -5, 12, 0, 1],
  ['bombilla_verde', -6.5, 12, 0, 1],
  ['bombilla_azul', -8, 12, 0, 1],
  ['esfera_piedra', -5, 15, 0, 1],
  ['esfera_azul', -7, 15, 0, 1],
  ['esfera_luz', -9, 15, 0, 1],
  ['cubo_025', -4.125, -5, 0, 1],
  ['cubo_05', -5.5, -5, 0, 1],
  ['cubo_1', -7.25, -5, 0, 1],
  ['cubo_2', -9.75, -5, 0, 1],
  ['puerta_instancia', 0, -14, 0, 1]
];
// la lista de fábrica, como la guarda entDatos (si hay una guardada en el navegador, se usa esa)
const entPruebaFabrica = () =>
  ENT_PRUEBA.map(([proto, dx, dz, giro, escala], k) => ({
    id: `${proto}-p${k + 1}`,
    proto,
    pos: [PRUEBA.x + dx, PRUEBA.y, PRUEBA.z + dz],
    giro,
    escala
  }));
function zonaEntidades() {
  entCargarMapa('prueba', entPruebaFabrica());
}
// slimes: tres grandes de colores en el rincón libre del noroeste (no se guardan: salen de nuevo cada vez; con online,
// del servidor)
function zonaSlimes() {
  const X = PRUEBA.x - 12,
    Z = PRUEBA.z - 15;
  [
    ['verde', -2.5, 0],
    ['azul', 2.5, 0.5],
    ['rosa', 0, 2.5]
  ].forEach(([color, dx, dz]) =>
    mobFijo(`prueba-slime-${color}`, 'slime', [X + dx, PRUEBA.y, Z + dz], { color, tam: 'g' })
  );
}
// físicas: rampas, escaleras, plataformas a varias alturas, huecos, paredes para el wall jump y una torre
function zonaFisicas(X, Y, Z) {
  const H = 0.8;
  [15, 30, 45, 60].forEach((g, k) => {
    const L = H / Math.tan((g * Math.PI) / 180),
      z0 = Z - 5 - k * 2;
    mpRampa(X + 4, X + 4 + L, z0 - 0.6, z0 + 0.6, 0, H, MP.claro);
    mpCaja(X + 4 + L, X + 5 + L, Y, Y + H, z0 - 0.6, z0 + 0.6, MP.piedra);
  });
  [0.1, 0.2, 0.3].forEach((e, k) => {
    const z0 = Z - 5 - k * 2;
    for (let s = 0; s < 5; s++)
      mpCaja(X + 10 + s * 0.4, X + 10.4 + s * 0.4, Y, Y + e * (s + 1), z0 - 0.6, z0 + 0.6, MP.piedra);
  });
  [0.25, 0.5, 0.75, 1].forEach((h, k) => mpCaja(X + 15, X + 16, Y, Y + h, Z - 5.5 - k * 2, Z - 4.5 - k * 2, MP.claro));
  // huecos de 1, 2, 3 y 4 entre plataformas de 0,5
  let u = 4;
  for (const g of [0, 1, 2, 3, 4]) {
    u += g;
    mpCaja(X + u, X + u + 1, Y, Y + 0.5, Z - 14.5, Z - 13.5, MP.claro);
    u += 1;
  }
  // dos paredes altas enfrentadas (wall jump)
  mpCaja(X + 4, X + 10, Y, Y + 3, Z - 16.9, Z - 16.6, MP.blanco);
  mpCaja(X + 4, X + 10, Y, Y + 3, Z - 18.3, Z - 18, MP.blanco);
  // torre de 6 con escalones en espiral alrededor
  mpCaja(X + 15, X + 16.5, Y, Y + 6, Z - 17.5, Z - 16, MP.piedra);
  for (let s = 0; s < 17; s++) {
    const a = s * 0.55,
      cx = X + 15.75 + Math.cos(a) * 1.25,
      cz = Z - 16.75 + Math.sin(a) * 1.25;
    mpCaja(cx - 0.28, cx + 0.28, Y + (s + 1) * 0.35 - 0.1, Y + (s + 1) * 0.35, cz - 0.28, cz + 0.28, MP.madera, {
      paso: 0.1
    });
  }
}
// tamaños: cubos de referencia, postes con marcas cada 0,5 y ocho huecos para poner personajes en fila
function zonaTamanos(X, Y, Z) {
  // (los cubos de referencia son entidades: cubo_*)
  [1, 2, 3].forEach((h, k) => {
    const x = X - 4 - k * 2.5,
      z = Z - 9;
    for (let m = 0; m < h / 0.5; m++)
      mpCaja(x - 0.08, x + 0.08, Y + m * 0.5, Y + (m + 1) * 0.5, z - 0.08, z + 0.08, m & 1 ? MP.piedra : MP.blanco, {
        paso: 0.08,
        solida: m === h / 0.5 - 1
      });
  });
  for (let k = 0; k < 8; k++) {
    const x = X - 4 - k * 1.4,
      z = Z - 13,
      col = PACK[MP.marca[k & 1][0]];
    for (let s = 0; s < 8; s++) {
      const e = -0.3 + s * 0.085;
      mpSplat(x + e, Y + 0.004, z - 0.3, 0.05, 0.01, 0.02, col);
      mpSplat(x + e, Y + 0.004, z + 0.3, 0.05, 0.01, 0.02, col);
      mpSplat(x - 0.3, Y + 0.004, z + e, 0.02, 0.01, 0.05, col);
      mpSplat(x + 0.3, Y + 0.004, z + e, 0.02, 0.01, 0.05, col);
    }
  }
}
// luces: un pabellón con techo (sombra), tres bombillas de color, esferas de varios materiales y una pared blanca
function zonaLuces(X, Y, Z) {
  for (const [px, pz] of [
    [-15, 4],
    [-10.2, 4],
    [-15, 8.8],
    [-10.2, 8.8]
  ])
    mpCaja(X + px, X + px + 0.2, Y, Y + 1.6, Z + pz, Z + pz + 0.2, MP.piedra, { paso: 0.1 });
  mpCaja(X - 15.3, X - 9.7, Y + 1.6, Y + 1.75, Z + 3.7, Z + 9.3, MP.madera);
  // (las bombillas y las esferas son entidades)
  mpCaja(X - 16, X - 4, Y, Y + 2, Z + 18, Z + 18.25, MP.blanco);
}
// objetos: muestras copiadas de la isla (pino, roca), una caja, un farol y un sitio libre para lanzar hechizos
function zonaObjetos(X, Y, Z) {
  // (el pino, la roca, la caja y el farol son entidades)
  // diana en el suelo para los hechizos
  for (const [r, c] of [
    [2.5, 27],
    [1.6, 38],
    [0.7, 27]
  ]) {
    const n = Math.round((TAU * r) / 0.1);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      mpSplat(X + 11 + Math.cos(a) * r, Y + 0.004, Z + 13 + Math.sin(a) * r, 0.05, 0.01, 0.05, PACK[c]);
    }
  }
}

// los nombres de las zonas del mapa de prueba (para el mapa y /pos)
function marcasPrueba() {
  if (!PRUEBA.hecho) return [];
  const S = MAPAS.prueba.sitios(),
    D = {
      centro: 'aparición',
      fisicas: 'rampas, escaleras, saltos, wall jump',
      tamanos: 'cubos, postes y huecos para personajes',
      luces: 'pabellón, bombillas, esferas, pared blanca',
      objetos: 'pino, roca, caja, farol y diana',
      entidades: 'pinos y rocas hechos de prototipos',
      slimes: 'tres slimes para pegarles',
      torre: '6 de alto, para el parapente'
    };
  return Object.entries(S).map(([k, p]) => ({ n: 'Prueba · ' + k, d: D[k], p: [p[0], p[1] + 0.3, p[2]] }));
}

/* ---------------- suelo y choques del mapa de prueba (formas simples, sin mirar los splats) ---------------- */
const enPrueba = (x, z) =>
  PRUEBA.hecho && Math.abs(x - PRUEBA.x) < PRUEBA.medio && Math.abs(z - PRUEBA.z) < PRUEBA.medio;
const PASO_SUBIR = 0.15; // lo que se sube andando sin saltar
function alturaForma(c, x, z) {
  if (c.c) return Math.hypot(x - c.c[0], z - c.c[1]) < c.c[2] ? c.top : null;
  const [x0, x1, z0, z1] = c.box;
  if (x < x0 || x > x1 || z < z0 || z > z1) return null;
  if (c.rampa) {
    const [a, b, h0, h1] = c.rampa;
    return h0 + ((x - a) / (b - a)) * (h1 - h0);
  }
  return c.top;
}
function sueloPrueba(x, z, y) {
  let top = PRUEBA.y;
  for (const c of PRUEBA.coll) {
    const h = alturaForma(c, x, z);
    if (h !== null && h > top && y > h - 0.35) top = h;
  }
  return top;
}
function chocarPrueba(nx, nz) {
  const r = 0.14;
  for (const c of PRUEBA.coll) {
    if (c.rampa) continue;
    if (hero.y >= c.top - PASO_SUBIR || hero.y + 0.45 < (c.y0 ?? 0)) continue;
    if (c.c) {
      const dx = nx - c.c[0],
        dz = nz - c.c[1],
        d = Math.hypot(dx, dz),
        m = c.c[2] + r;
      if (d < m && d > 1e-4) {
        nx = c.c[0] + (dx / d) * m;
        nz = c.c[1] + (dz / d) * m;
      }
      continue;
    }
    const [x0, x1, z0, z1] = c.box;
    if (nx > x0 - r && nx < x1 + r && nz > z0 - r && nz < z1 + r) {
      const px = Math.min(nx - (x0 - r), x1 + r - nx),
        pz = Math.min(nz - (z0 - r), z1 + r - nz);
      if (px < pz) nx = nx - (x0 - r) < x1 + r - nx ? x0 - r : x1 + r;
      else nz = nz - (z0 - r) < z1 + r - nz ? z0 - r : z1 + r;
    }
  }
  return [nx, nz];
}
