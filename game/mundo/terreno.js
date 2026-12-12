/* ---- terreno por celdas: altura + materiales + piezas, guardado como datos ----
   Un terreno (TERRENOS) es una rejilla de celdas de TER_CELDA m con su esquina (0, 0) en (T.x, T.z). Cada celda guarda
   solo datos: TER_N × TER_N cuadros de TER_PASO m (alturas y materiales en sus (N+1)² puntos; el borde se repite en
   la celda vecina), el agua (su altura en esos puntos, o nada), sus piezas (copias de prototipos que forman parte del
   suelo: pinos, rocas…) y sus cosas vivas (entidades, luces, sonidos, focos de mobs: ver mundo/terreno-vivo.js). Los splats no se guardan: los hacen los hilos
   generadores con tpCelda (mundo/terreno-puro.js) al cargar la celda, y se copian a un tramo de ESPACIO.
   - El suelo y los choques salen de los datos, no de los splats: terrenoAltura (bilineal entre los puntos), cuestas
     más empinadas que TER_PENDIENTE no se suben andando, y las piezas chocan con la forma de su prototipo.
   - Cada celda se genera con 2 puntos de margen sacados de sus vecinas: su borde sale igual que el de la de al lado.
   - Formato de archivo de una celda: celdaABinario / celdaDeBinario (alturas en cm).
   - Con fuente (terrenoNuevo(…, { fuente, limites })), los datos de cada celda se piden al hacer falta y el gestor de
     anillos (mundo/terreno-anillos.js) decide cada fotograma qué celdas tienen splats: las cercanas sí, las lejanas no.
     Si la fuente tarda (lee archivos), T.listo(T, cx, cz) dice si ya puede dar esa celda (si no, empieza a leerla y
     la celda espera: terrenoEsperando).
   - Editar: terPunto / terPuntoPoner leen y cambian un punto de la rejilla en todas las celdas que lo comparten (y las
     marcan como cambiadas: T.alEditar); terrenoRehacer vuelve a generar los splats de una celda sin dejar hueco (los
     de antes siguen hasta que llegan los nuevos).
   Uso: T = terrenoNuevo('nombre', x, z, { fuente(T, c) → rellena c.alt, c.mat, c.piezas (y si quiere c.agua y c.cosas),
   limites: [cx0, cz0, cx1, cz1] });
   sin fuente: c = terrenoCelda(T, cx, cz, true), rellenarla y terrenoCargar(T, c). terrenoDescargar(T, c) quita sus
   splats; terrenoQuitar(T) quita el terreno. */
const TER_CELDA = 16,
  TER_N = 32,
  TER_PASO = TER_CELDA / TER_N,
  TER_LAT = 1 / 8, // separación de los splats del suelo
  TER_HIERBA = 0.2, // y de las matas de hierba
  TER_PENDIENTE = 1.2, // la cuesta más empinada que se sube andando (subida por metro, ~50°)
  TER_PRESUPUESTO = 50000; // splats que se copian al búfer como mucho en un fotograma (y al menos una celda)
// materiales: rampas de la paleta del suelo y de la hierba (como la de la isla), cuánta hierba (0–1), su alto y flores
const TER_MATS = [
  {
    nombre: 'hierba',
    suelo: [9, 10, 11, 12, 13, 14],
    hierba: 0.85,
    hierbaRampa: [10, 11, 12, 13, 14],
    flores: 0.025,
    florRampa: [58, 32, 37, 58]
  },
  {
    nombre: 'prado',
    suelo: [9, 10, 11, 12, 13, 14],
    hierba: 1,
    alto: 1.3,
    hierbaRampa: [10, 11, 12, 13, 14],
    flores: 0.06,
    florRampa: [58, 32, 37, 58]
  },
  { nombre: 'tierra', suelo: [16, 17, 18, 19], hierba: 0.05, hierbaRampa: [10, 11, 12, 13, 14], florRampa: [58] },
  { nombre: 'roca', suelo: [2, 3, 4, 5, 6], hierba: 0, hierbaRampa: [10], florRampa: [58] },
  { nombre: 'camino', suelo: [1, 2, 3, 4, 5], hierba: 0, luz: 0.08, hierbaRampa: [10], florRampa: [58] },
  // (los nuevos, siempre al final: el número de cada material va en los archivos de las celdas)
  { nombre: 'arenisca', suelo: [18, 19, 59, 60], hierba: 0.02, hierbaRampa: [16, 17, 18], florRampa: [59] }
];
const TER_MAT = Object.fromEntries(TER_MATS.map((m, k) => [m.nombre, k]));
// los materiales sin suelo (nada: true): ni se dibujan ni se pisan (los añade mundo/mapas-arte.js)
const TER_NADA = new Set();
// añadir materiales (al final, para no mover los números de los que ya hay): devuelve su número
function terMaterial(def) {
  if (TER_MAT[def.nombre] !== undefined) return TER_MAT[def.nombre];
  TER_MATS.push(def);
  TER_MAT[def.nombre] = TER_MATS.length - 1;
  if (def.nada) TER_NADA.add(TER_MATS.length - 1);
  return TER_MATS.length - 1;
}
const TERRENOS = [];
const terClave = (cx, cz) => cx + ',' + cz;
const terCuantizar = h => Math.round(h * 100) / 100; // las alturas van en cm (así el archivo las guarda exactas)

// (lat, hierba: otra separación de los splats del suelo y de las matas, si este terreno la quiere: TER_LAT, TER_HIERBA)
function terrenoNuevo(
  nombre,
  x,
  z,
  { fuente = null, limites = null, listo = null, alEditar = null, lat = 0, hierba = 0 } = {}
) {
  const T = {
    nombre,
    lat: lat || TER_LAT,
    hierba: hierba || TER_HIERBA,
    x,
    z,
    fuente,
    limites,
    listo,
    alEditar,
    centro: [x, z], // (dónde mira el gestor de anillos)
    huecos: 0,
    tLlegada: 0,
    msListo: 0,
    datosHechos: 0,
    msDatos: 0,
    celdas: new Map(),
    listas: [],
    pendientes: 0,
    splats: 0,
    msHilo: 0,
    msCopia: 0,
    msEntrada: 0,
    copiadas: 0,
    generadas: 0,
    t0: 0,
    ms: 0
  };
  TERRENOS.push(T);
  return T;
}
function terrenoCelda(T, cx, cz, crear = false) {
  let c = T.celdas.get(terClave(cx, cz));
  if (!c && crear) {
    const P = (TER_N + 1) * (TER_N + 1);
    c = {
      cx,
      cz,
      alt: new Float32Array(P),
      mat: new Uint8Array(P),
      agua: null, // Float32Array(P) con la altura del agua (NaN donde no hay), o null si no hay nada
      piezas: [],
      cosas: [],
      formas: null,
      i0: -1,
      n: 0,
      estado: 'datos',
      vez: 0
    };
    T.celdas.set(terClave(cx, cz), c);
  }
  return c || null;
}
const terDentro = (T, cx, cz) =>
  !T.limites || (cx >= T.limites[0] && cz >= T.limites[1] && cx < T.limites[2] && cz < T.limites[3]);
// los datos de una celda: los que hay o, si el terreno tiene fuente, se piden ahora (null fuera del terreno)
function terrenoDatos(T, cx, cz) {
  let c = T.celdas.get(terClave(cx, cz));
  if (c || !T.fuente || !terDentro(T, cx, cz)) return c || null;
  if (T.listo && !T.listo(T, cx, cz)) return null; // (aún leyéndola)
  const t0 = performance.now();
  c = terrenoCelda(T, cx, cz, true);
  T.fuente(T, c);
  T.datosHechos++;
  T.msDatos += performance.now() - t0;
  return c;
}
// la celda de un punto del mundo
const terCeldaEn = (T, x, z) => terrenoDatos(T, Math.floor((x - T.x) / TER_CELDA), Math.floor((z - T.z) / TER_CELDA));
// el terreno que tiene (o puede tener) datos en (x, z), o null
function terrenoEn(x, z) {
  for (const T of TERRENOS) if (terCeldaEn(T, x, z)) return T;
  return null;
}
// ¿hay en (x, z) un terreno cuyos datos aún se están leyendo? (el personaje espera ahí sin caerse)
function terrenoEsperando(x, z) {
  for (const T of TERRENOS) {
    if (!T.listo) continue;
    const cx = Math.floor((x - T.x) / TER_CELDA),
      cz = Math.floor((z - T.z) / TER_CELDA);
    if (terDentro(T, cx, cz) && !T.celdas.has(terClave(cx, cz)) && !T.listo(T, cx, cz)) return true;
  }
  return false;
}
// la altura del suelo en (x, z): bilineal entre los cuatro puntos de su cuadro (null fuera de las celdas con datos)
function terrenoAltura(T, x, z) {
  const u = (x - T.x) / TER_PASO,
    v = (z - T.z) / TER_PASO,
    cx = Math.floor(u / TER_N),
    cz = Math.floor(v / TER_N),
    c = terrenoDatos(T, cx, cz);
  if (!c) return null;
  const lu = u - cx * TER_N,
    lv = v - cz * TER_N,
    i = Math.min(TER_N - 1, Math.floor(lu)),
    j = Math.min(TER_N - 1, Math.floor(lv)),
    fu = lu - i,
    fv = lv - j,
    M = TER_N + 1,
    k = i + j * M,
    A = c.alt;
  // (en el vacío no hay suelo: el borde de una isla flotante. Cuenta el punto más cercano)
  if (TER_NADA.size && TER_NADA.has(c.mat[k + (fu > 0.5 ? 1 : 0) + (fv > 0.5 ? M : 0)])) return null;
  return (A[k] * (1 - fu) + A[k + 1] * fu) * (1 - fv) + (A[k + M] * (1 - fu) + A[k + M + 1] * fu) * fv;
}

/* ---------------- suelo y choques ---------------- */
function terFormas(T, c) {
  if (!c.formas)
    c.formas = c.piezas.map(p => {
      const y = (terrenoAltura(T, p.x, p.z) ?? 0) + (p.dy || 0);
      return formaDe(protoDatos(p.proto).choque, [p.x, y, p.z], p.giro || 0, p.escala || 1);
    });
  return c.formas;
}
// las formas de las piezas de la celda de (x, z) y de sus vecinas (una pieza puede asomar a la de al lado)
function terFormasCerca(T, x, z, fn) {
  const cx = Math.floor((x - T.x) / TER_CELDA),
    cz = Math.floor((z - T.z) / TER_CELDA);
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const c = terrenoDatos(T, cx + dx, cz + dz);
      if (c && c.piezas.length) for (const f of terFormas(T, c)) fn(f);
    }
}
function terrenoSuelo(T, x, z, y) {
  const h = terrenoAltura(T, x, z);
  let top = h !== null && y > h - 0.6 ? h : null;
  terFormasCerca(T, x, z, f => {
    const t = formaSobre(f, x, z, y);
    if (t !== null && (top === null || t > top)) top = t;
  });
  return top;
}
// las cuestas demasiado empinadas no se suben: el personaje se queda, o resbala por el eje que sí puede. Cuenta lo que
// sube el terreno entre donde está y adonde va (los pasos son de 1–2 cm); por encima del suelo (saltando, en
// parapente) no frena
function terrenoChocar(T, nx, nz) {
  const ox = hero.x,
    oz = hero.z,
    h0 = terrenoAltura(T, ox, oz),
    puede = (x, z) => {
      const h = terrenoAltura(T, x, z);
      if (h === null || h0 === null || hero.y > h + 0.05) return true;
      return h - h0 <= 1e-4 + Math.hypot(x - ox, z - oz) * TER_PENDIENTE;
    };
  if (!puede(nx, nz)) [nx, nz] = puede(nx, oz) ? [nx, oz] : puede(ox, nz) ? [ox, nz] : [ox, oz];
  terFormasCerca(T, nx, nz, f => ([nx, nz] = formaEmpujar(f, nx, nz, hero.y)));
  return [nx, nz];
}

/* ---------------- hilos generadores ---------------- */
// el código del worker son las funciones de terreno-puro.js (toString) más su bucle de mensajes. Los prototipos se le
// mandan una vez y los guarda. Si no se pueden crear hilos, se genera en el principal (más lento, pero igual)
const TER_HILOS = { lista: null, cola: [], sig: 1, enCurso: new Map(), fallo: false };
function terHiloBucle() {
  const PROTOS = {};
  let MATS, PAL, SOL;
  self.onmessage = ({ data: m }) => {
    if (m.tipo === 'config') {
      MATS = m.mats;
      PAL = m.pal;
      SOL = m.sol;
      return;
    }
    if (m.tipo === 'proto') {
      PROTOS[m.nombre] = m;
      return;
    }
    const t0 = performance.now(),
      e = m.e;
    e.mats = MATS;
    e.pal = PAL;
    e.sol = SOL;
    for (const p of e.piezas) p.d = PROTOS[p.proto].d;
    const r = tpCelda(e);
    self.postMessage({ id: m.id, r, ms: performance.now() - t0 }, [r.datos.buffer]);
  };
}
// que un hilo tenga ya un prototipo (se le manda una vez)
function terHiloProto(h, nombre) {
  if (h.protos.has(nombre)) return;
  const pd = protoDatos(nombre);
  h.w.postMessage({ tipo: 'proto', nombre, d: pd.datos, n: pd.n });
  h.protos.add(nombre);
}
function terHilos() {
  if (TER_HILOS.lista || TER_HILOS.fallo) return TER_HILOS.lista;
  try {
    const src =
        [tpAzar, tpMancha, tpTono, tpSombras, tpCopa, splatsCopiar, tpMaximo, tpCelda, terHiloBucle]
          .map(String)
          .join('\n') + '\nterHiloBucle();',
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })),
      n = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 4)));
    TER_HILOS.lista = [];
    for (let k = 0; k < n; k++) {
      const w = new Worker(url);
      const h = { w, libre: true, protos: new Set() };
      w.onmessage = ({ data }) => terHiloAcabo(h, data);
      // si un hilo falla, lo que tenían a medias se vuelve a hacer aquí
      w.onerror = () => {
        TER_HILOS.fallo = true;
        for (const t of TER_HILOS.enCurso.values()) TER_HILOS.cola.unshift(t);
        TER_HILOS.enCurso.clear();
        terRepartir();
      };
      w.postMessage({ tipo: 'config', mats: TER_MATS, pal: PACK_TODO, sol: SOL_MAPA });
      TER_HILOS.lista.push(h);
    }
  } catch (err) {
    TER_HILOS.fallo = true;
    TER_HILOS.lista = null;
  }
  return TER_HILOS.lista;
}
// la entrada de tpCelda para una celda: sus datos con 2 puntos de margen sacados de las vecinas (sin vecina, se repite
// su propio borde) y sus piezas
function terrenoEntrada(T, c) {
  const N = TER_N,
    M = N + 5,
    P = N + 1,
    alt = new Float32Array(M * M),
    mat = new Uint8Array(M * M),
    vecinas = [];
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) vecinas.push(T.celdas.get(terClave(c.cx + dx, c.cz + dz)) || null);
  for (let b = 0; b < M; b++)
    for (let a = 0; a < M; a++) {
      let gu = c.cx * N + a - 2,
        gv = c.cz * N + b - 2,
        ccx = Math.floor(gu / N),
        ccz = Math.floor(gv / N),
        v = vecinas[ccx - c.cx + 1 + (ccz - c.cz + 1) * 3];
      if (!v) {
        v = c;
        gu = Math.min(c.cx * N + N, Math.max(c.cx * N, gu));
        gv = Math.min(c.cz * N + N, Math.max(c.cz * N, gv));
        ccx = c.cx;
        ccz = c.cz;
      }
      const k = gu - ccx * N + (gv - ccz * N) * P;
      alt[a + b * M] = v.alt[k];
      mat[a + b * M] = v.mat[k];
    }
  const K = Math.round(TER_CELDA / T.lat),
    KH = Math.round(TER_CELDA / T.hierba);
  return {
    x0: T.x + c.cx * TER_CELDA,
    z0: T.z + c.cz * TER_CELDA,
    N,
    paso: TER_PASO,
    alt,
    mat,
    lat: T.lat,
    ix0: c.cx * K,
    iz0: c.cz * K,
    hierba: T.hierba,
    hx0: c.cx * KH,
    hz0: c.cz * KH,
    agua: c.agua ? c.agua.slice() : null,
    aguaCol: terAguaColores(),
    sombras: campoSombras(vecinas),
    piezas: c.piezas.map(p => {
      // Solo se cambia la representación visual. Los datos del mapa y las colisiones siguen intactos.
      const nombre = T.arte ? (PROTOS[p.proto]?.opc.varianteVisual?.() ?? p.proto) : p.proto,
        pd = protoDatos(nombre),
        g = p.giro || 0,
        s = p.escala || 1,
        co = Math.cos(g) * s,
        si = Math.sin(g) * s;
      return {
        proto: nombre,
        n: pd.n,
        copa: pd.opc.copa,
        hojas: pd.opc.hojas,
        A: [co, 0, si, 0, s, 0, -si, 0, co],
        pos: [p.x, (terrenoAltura(T, p.x, p.z) ?? 0) + (p.dy || 0), p.z]
      };
    })
  };
}
// mandar a generar una celda (cuando hay hilo libre: si no, a la cola)
function terrenoCargar(T, c) {
  if (c.estado === 'generando' || c.estado === 'lista') return;
  c.estado = 'generando';
  c.vez++;
  T.pendientes++;
  if (!T.t0) T.t0 = performance.now();
  TER_HILOS.cola.push({ T, c, vez: c.vez });
  terRepartir();
}
function terRepartir() {
  const hilos = terHilos();
  while (TER_HILOS.cola.length) {
    const h = hilos && hilos.find(x => x.libre);
    if (hilos && !TER_HILOS.fallo && !h) return;
    const tarea = TER_HILOS.cola.splice(terMasCercana(TER_HILOS.cola), 1)[0],
      te = performance.now(),
      e = terrenoEntrada(tarea.T, tarea.c);
    tarea.T.msEntrada += performance.now() - te;
    if (!hilos || TER_HILOS.fallo) {
      // sin hilos: aquí mismo (con las piezas ya como datos)
      const t0 = performance.now();
      for (const p of e.piezas) {
        const pd = protoDatos(p.proto);
        p.d = pd.datos;
      }
      const r = tpCelda(Object.assign(e, { mats: TER_MATS, pal: PACK_TODO, sol: SOL_MAPA }));
      terCeldaHecha(tarea, r, performance.now() - t0);
      continue;
    }
    for (const p of e.piezas) terHiloProto(h, p.proto);
    const id = TER_HILOS.sig++;
    TER_HILOS.enCurso.set(id, tarea);
    h.libre = false;
    h.w.postMessage({ id, e }, [e.alt.buffer, e.mat.buffer, ...(e.agua ? [e.agua.buffer] : [])]);
  }
}
// la tarea de la cola cuya celda queda más cerca de donde mira su terreno (al moverse o teletransportarse, lo nuevo va antes)
function terMasCercana(cola) {
  let k = 0,
    d0 = Infinity;
  for (let i = 0; i < cola.length; i++) {
    const d = terDistancia(cola[i].T, cola[i].c);
    if (d < d0) [k, d0] = [i, d];
  }
  return k;
}
// distancia de donde mira el terreno (T.centro) al cuadrado de una celda (0 si está dentro)
function terDistancia(T, c) {
  const x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA,
    [x, z] = T.centro,
    dx = Math.max(x0 - x, 0, x - x0 - TER_CELDA),
    dz = Math.max(z0 - z, 0, z - z0 - TER_CELDA);
  return Math.hypot(dx, dz);
}
function terHiloAcabo(h, { id, r, ms }) {
  h.libre = true;
  const tarea = TER_HILOS.enCurso.get(id);
  TER_HILOS.enCurso.delete(id);
  if (tarea) terCeldaHecha(tarea, r, ms);
  terRepartir();
}
function terCeldaHecha(tarea, r, ms) {
  const { T, c, vez, rehacer } = tarea;
  T.msHilo += ms;
  T.generadas++;
  if (rehacer) return T.listas.push({ c, vez, r, rehacer });
  if (c.vez !== vez || c.estado !== 'generando') return T.pendientes--; // la descargaron mientras tanto
  T.listas.push({ c, vez, r });
}
// la celda con splats más lejana de todos los terrenos (cada una medida desde su terreno), si pasa de d
function terMasLejana(T0, d) {
  let mejor = null;
  for (const T of TERRENOS)
    for (const c of T.celdas.values()) {
      if (c.estado !== 'lista') continue;
      const dc = terDistancia(T, c);
      if (dc > d && (!mejor || dc > mejor.d)) mejor = { T, c, d: dc };
    }
  return mejor;
}
// cada fotograma: el gestor de anillos de los terrenos con fuente y copiar al búfer las celdas ya generadas, sin pasar
// de TER_PRESUPUESTO splats
function terrenoPaso() {
  for (const T of TERRENOS) if (T.fuente) terAnillo(T);
  if (VIVOS.focos.size) terFocosPaso(G.now);
  for (const T of TERRENOS) {
    let hechos = 0;
    while (T.listas.length && (hechos === 0 || hechos + T.listas[0].r.n <= TER_PRESUPUESTO)) {
      const { c, vez, r, rehacer } = T.listas.shift();
      if (rehacer) {
        hechos += terRehecha(T, c, vez, r);
        continue;
      }
      T.pendientes--;
      if (c.vez !== vez || c.estado !== 'generando') continue;
      // (una celda sin nada que dibujar, como una de vacío alrededor de una isla de arte: lista, sin tramo)
      let i0 = r.n ? espacioPedir(r.n, { fila: true }) : -1;
      if (!r.n) i0 = 0;
      // sin sitio: fuera la celda con splats más lejana (si está más lejos que esta) y otra vez
      while (i0 < 0) {
        const lejos = terMasLejana(T, terDistancia(T, c));
        if (!lejos) break;
        terrenoDescargar(lejos.T, lejos.c);
        i0 = espacioPedir(r.n, { fila: true });
      }
      if (i0 < 0) {
        c.estado = 'sin sitio';
        continue;
      }
      const tc = performance.now();
      if (r.n) {
        G.D.set(r.datos, i0 * 16);
        espacioMarcar(i0, r.n);
      } else i0 = -1;
      Object.assign(c, {
        i0,
        n: r.n,
        estado: 'lista',
        aguaI: i0 + r.suelo,
        aguaN: r.agua,
        aguaVista: false,
        modelos: r.modelos,
        cuenta: { suelo: r.suelo, agua: r.agua, hierba: r.hierba, piezas: r.piezas }
      });
      T.splats += r.n;
      hechos += r.n + terVivosPoner(T, c);
      T.msCopia += performance.now() - tc;
      T.copiadas++;
      if (c.otraVez) terrenoRehacer(T, c); // (la editaron mientras se generaba)
      G.marks = null;
    }
    if (T.t0 && !T.pendientes) {
      T.ms = performance.now() - T.t0;
      T.t0 = 0;
    }
  }
}
function terrenoDescargar(T, c) {
  if (c.estado === 'lista') {
    terVivosQuitar(T, c);
    espacioSoltar(c.i0, c.n);
    T.splats -= c.n;
    G.marks = null;
  }
  // si aún esperaba en la cola, fuera de ella (si ya la tiene un hilo, al volver se tira: ver terCeldaHecha)
  for (let k = TER_HILOS.cola.length - 1; k >= 0; k--)
    if (TER_HILOS.cola[k].c === c) {
      if (!TER_HILOS.cola[k].rehacer) T.pendientes--;
      TER_HILOS.cola.splice(k, 1);
    }
  c.vez++;
  Object.assign(c, { i0: -1, n: 0, aguaN: 0, estado: 'datos', rehaciendo: false, otraVez: false });
}
// volver a generar los splats de una celda con splats (tras editarla). Los de antes se quedan hasta que llegan los
// nuevos; si ya se estaba rehaciendo, se rehace otra vez al acabar
function terrenoRehacer(T, c) {
  if (c.estado === 'generando' || c.rehaciendo) {
    c.otraVez = true;
    return;
  }
  c.otraVez = false;
  if (c.estado !== 'lista') return;
  c.rehaciendo = true;
  TER_HILOS.cola.push({ T, c, vez: c.vez, rehacer: true });
  terRepartir();
}
// llegan los splats rehechos: a un tramo nuevo y fuera el de antes (sin sitio, se queda lo de antes). Devuelve los
// splats copiados
function terRehecha(T, c, vez, r) {
  c.rehaciendo = false;
  if (c.vez !== vez || c.estado !== 'lista') return 0;
  const i0 = espacioPedir(r.n, { fila: true });
  if (i0 < 0) {
    if (c.otraVez) terrenoRehacer(T, c);
    return 0;
  }
  G.D.set(r.datos, i0 * 16);
  espacioMarcar(i0, r.n);
  espacioSoltar(c.i0, c.n);
  T.splats += r.n - c.n;
  Object.assign(c, {
    i0,
    n: r.n,
    aguaI: i0 + r.suelo,
    aguaN: r.agua,
    aguaVista: false,
    modelos: r.modelos,
    cuenta: { suelo: r.suelo, agua: r.agua, hierba: r.hierba, piezas: r.piezas }
  });
  G.marks = null;
  if (c.otraVez) terrenoRehacer(T, c);
  return r.n;
}

/* ---------------- editar puntos de la rejilla ---------------- */
// un punto de la rejilla del terreno (gu, gv: índices globales, desde la esquina T.x, T.z) está en hasta 4 celdas (las
// que lo tienen en su borde). Leerlo de la suya; null si no hay datos
function terPunto(T, gu, gv, campo = 'alt') {
  const N = TER_N,
    c = terrenoDatos(T, Math.floor(gu / N), Math.floor(gv / N));
  if (!c) return null;
  const k = gu - c.cx * N + (gv - c.cz * N) * (N + 1);
  return campo === 'agua' ? (c.agua ? c.agua[k] : NaN) : c[campo][k];
}
// cambiarlo en todas sus celdas (las que tengan datos); devuelve las celdas tocadas (en ok, un Set)
function terPuntoPoner(T, gu, gv, campo, v, ok) {
  const N = TER_N,
    P = N + 1,
    cxs = gu % N === 0 ? [gu / N - 1, gu / N] : [Math.floor(gu / N)],
    czs = gv % N === 0 ? [gv / N - 1, gv / N] : [Math.floor(gv / N)];
  for (const cx of cxs)
    for (const cz of czs) {
      const c = terrenoDatos(T, cx, cz);
      if (!c) continue;
      const k = gu - cx * N + (gv - cz * N) * P;
      if (campo === 'agua') {
        if (!c.agua) {
          if (!(v === v)) continue;
          c.agua = new Float32Array(P * P).fill(NaN);
        }
        c.agua[k] = v;
      } else c[campo][k] = v;
      c.formas = null; // (las piezas se ponen a la altura del suelo)
      c.editada = true; // (no se olvida al alejarse: ver terAnillo)
      if (ok) ok.add(c);
    }
}
// tras editar unas celdas: avisar a quien guarda (el mundo) y rehacer sus splats y los de las vecinas que comparten
// el margen (2 puntos: ver terrenoEntrada). Quien sabe qué puntos ha tocado puede dar ya las celdas que rehacer
// una celda editada: se apunta para el mapa (ui/mapa-mundo.js la vuelve a dibujar) y se avisa al dueño del terreno
function terAvisar(T, c) {
  (T.mapaCambios ||= new Set()).add(terClave(c.cx, c.cz));
  if (T.alEditar) T.alEditar(T, c);
}
function terrenoEditado(T, celdas, rehacer = null) {
  const todas = !rehacer;
  rehacer ||= new Set();
  for (const c of celdas) {
    terAvisar(T, c);
    if (todas)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const v = T.celdas.get(terClave(c.cx + dx, c.cz + dz));
          if (v) rehacer.add(v);
        }
  }
  for (const c of rehacer) terrenoRehacer(T, c);
}
function terrenoQuitar(T) {
  for (const c of T.celdas.values()) terrenoDescargar(T, c);
  const k = TERRENOS.indexOf(T);
  if (k >= 0) TERRENOS.splice(k, 1);
}

/* ---------------- formato de archivo de una celda ----------------
   'ICE2', cx, cz (int32), N (uint16), largo del JSON (uint32), altura base en cm (int32),
   alturas en cm desde la base ((N+1)² int16), materiales ((N+1)² uint8), ¿agua? (uint8: 0 o 1),
   [agua en cm desde la base ((N+1)² int16; -32768 = sin agua)], JSON (utf-8) con { piezas, cosas }.
   (Lee también 'ICE1': sin agua y el JSON es solo la lista de piezas) */
const TER_SIN_AGUA = -32768;
function celdaABinario(c) {
  const P = c.alt.length;
  let base = Infinity;
  for (let k = 0; k < P; k++) base = Math.min(base, Math.round(c.alt[k] * 100));
  const json = new TextEncoder().encode(JSON.stringify({ piezas: c.piezas, cosas: c.cosas || [] })),
    ag = c.agua ? P * 2 : 0,
    largo = 23 + P * 3 + ag + json.length,
    buf = new ArrayBuffer(largo),
    dv = new DataView(buf);
  [73, 67, 69, 50].forEach((b, k) => dv.setUint8(k, b));
  dv.setInt32(4, c.cx, true);
  dv.setInt32(8, c.cz, true);
  dv.setUint16(12, Math.round(Math.sqrt(P)) - 1, true);
  dv.setUint32(14, json.length, true);
  dv.setInt32(18, base, true);
  for (let k = 0; k < P; k++) dv.setInt16(22 + k * 2, Math.round(c.alt[k] * 100) - base, true);
  new Uint8Array(buf, 22 + P * 2, P).set(c.mat);
  dv.setUint8(22 + P * 3, c.agua ? 1 : 0);
  if (c.agua)
    for (let k = 0; k < P; k++) {
      const a = c.agua[k];
      dv.setInt16(23 + P * 3 + k * 2, a === a ? Math.round(a * 100) - base : TER_SIN_AGUA, true);
    }
  new Uint8Array(buf, 23 + P * 3 + ag).set(json);
  return buf;
}
function celdaDeBinario(buf) {
  const dv = new DataView(buf),
    firma = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (firma !== 'ICE1' && firma !== 'ICE2') throw new Error('No es una celda de terreno (ICE2).');
  const N = dv.getUint16(12, true),
    P = (N + 1) * (N + 1),
    lj = dv.getUint32(14, true),
    base = dv.getInt32(18, true),
    alt = new Float32Array(P);
  for (let k = 0; k < P; k++) alt[k] = (base + dv.getInt16(22 + k * 2, true)) / 100;
  const c = {
    cx: dv.getInt32(4, true),
    cz: dv.getInt32(8, true),
    N,
    alt,
    mat: new Uint8Array(buf.slice(22 + P * 2, 22 + P * 3)),
    agua: null,
    piezas: [],
    cosas: []
  };
  if (firma === 'ICE1') {
    c.piezas = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 22 + P * 3, lj)));
    return c;
  }
  let o = 23 + P * 3;
  if (dv.getUint8(22 + P * 3)) {
    c.agua = new Float32Array(P);
    for (let k = 0; k < P; k++) {
      const a = dv.getInt16(o + k * 2, true);
      c.agua[k] = a === TER_SIN_AGUA ? NaN : (base + a) / 100;
    }
    o += P * 2;
  }
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o, lj)));
  c.piezas = j.piezas || [];
  c.cosas = j.cosas || [];
  return c;
}
