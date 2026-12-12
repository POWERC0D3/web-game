/* ---- medir el mundo: lo que hace falta para la carga por celdas ----
   /stream: qué hay en el búfer de splats (tramos, cuántos están vivos, memoria) y en qué celda estás; /stream load:
   lo que tardó de verdad cada paso de la construcción; /stream bench <lado>: el terreno de pruebas (mundo/banco-terreno.js).
   /route [andar | parapente | rapido]: el personaje recorre solo un camino fijo del mapa en el que estás (MAPAS[m].ruta)
   mientras se mide cada fotograma; al acabar deja un informe (fps, peor 1 %, tirones, ordenación, memoria) que se
   copia con /route copy. Siempre igual, para comparar una fase con otra. */
const CELDA = 16; // lado de una celda (m): de momento solo para decir en cuál estás
const RUTA_VEL = { andar: MV.max, parapente: 6, rapido: 11 };
const RUTA = { on: false, informe: null };

/* ---------------- /route ---------------- */
function rutaEmpezar(modo) {
  const mapa = mapaEn(hero.x, hero.z),
    m = MAPAS[mapa];
  if (!m.ruta) throw new Error(`${m.nombre} no tiene recorrido.`);
  if (m.generar && !m.cargado()) m.generar();
  const pts = m.ruta(),
    seg = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]));
  Object.assign(RUTA, {
    on: true,
    mapa,
    modo,
    vel: RUTA_VEL[modo],
    pts,
    seg,
    largo: seg.reduce((a, b) => a + b, 0),
    d: 0,
    suelo: hero.y,
    perfAntes: PERF.on,
    fotos: [],
    dib: 0,
    edad: 0,
    jobs: null,
    ordenes: [],
    mirados: [],
    huecos: 0, // fotogramas con celdas del terreno a la vista aún sin splats
    huecoMax: 0,
    celdasMax: 0,
    nucleos: 0,
    t0: performance.now()
  });
  if (!PERF.on) perfSet(true);
  cam.yawT = cam.yaw = 0; // la cámara siempre igual: si no, lo que se ve (y lo que cuesta) cambia de una vez a otra
  [hero.x, hero.z] = pts[0];
}
// cada fotograma, en lugar de stepHero: lleva al personaje por el camino (andando pegado al suelo; en parapente o
// rápido, 2,5 por encima). Devuelve la velocidad, como stepHero
function rutaPaso(dt) {
  const R = RUTA;
  R.d += R.vel * dt;
  if (R.d >= R.largo) {
    rutaAcabar();
    return 0;
  }
  let d = R.d,
    k = 0;
  while (k < R.seg.length - 1 && d > R.seg[k]) d -= R.seg[k++];
  const [ax, az] = R.pts[k],
    [bx, bz] = R.pts[k + 1],
    f = R.seg[k] ? d / R.seg[k] : 1,
    x = ax + (bx - ax) * f,
    z = az + (bz - az) * f,
    g = groundAt(x, z, 999);
  if (g !== null) R.suelo = g; // sobre el vacío (entre islas) sigue a la altura del último suelo
  hero.vx = R.seg[k] ? ((bx - ax) / R.seg[k]) * R.vel : 0;
  hero.vz = R.seg[k] ? ((bz - az) / R.seg[k]) * R.vel : 0;
  hero.vy = 0;
  hero.x = x;
  hero.z = z;
  hero.y = R.suelo + (R.modo === 'andar' ? 0 : 2.5);
  hero.face = Math.atan2(hero.vx, hero.vz);
  hero.ground = R.modo === 'andar';
  hero.gliding = R.modo !== 'andar';
  return R.vel;
}
// tras cada fotograma medido (desde perfEnd): se guarda aparte, porque PERF solo recuerda los últimos 600
// La ordenación en varios núcleos no pasa por __inkPerf.sortMs: se mira cada orden nuevo (jobs) y su tiempo
function rutaMedir(f) {
  const R = RUTA,
    W = G.world,
    par = globalThis.__inkPerf && globalThis.__inkPerf.parallel;
  R.fotos.push(f);
  R.dib += W.drawn ?? W.count;
  R.edad += W.sortAge || 0;
  for (const T of TERRENOS)
    if (T.fuente) {
      if (T.huecos) R.huecos++;
      R.huecoMax = Math.max(R.huecoMax, T.huecos);
      let n = 0;
      for (const c of T.celdas.values()) if (c.estado === 'lista') n++;
      R.celdasMax = Math.max(R.celdasMax, n);
    }
  if (par && par.jobs !== R.jobs) {
    if (R.jobs !== null) {
      R.ordenes.push(par.lastMs);
      R.mirados.push(par.mirados || 0);
    }
    R.jobs = par.jobs;
    R.nucleos = par.workers;
  }
}
function rutaAcabar() {
  const R = RUTA;
  R.on = false;
  hero.gliding = false;
  const F = R.fotos.slice(3), // los primeros, aún con el salto de sitio
    dts = F.map(f => f.dt).sort((a, b) => a - b),
    media = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null),
    med = dts[dts.length >> 1] || 0,
    gpu = F.map(f => f.gpu).filter(v => v !== null),
    ord = F.filter(f => f.sorts),
    heap = F.map(f => f.heap).filter(Boolean),
    r1 = v => (v === null ? null : Math.round(v * 10) / 10),
    mb = v => Math.round(v / 1048576);
  R.informe = {
    version: VERSION_JUEGO,
    fecha: new Date().toISOString(),
    mapa: R.mapa,
    modo: R.modo,
    velocidad: R.vel,
    metros: Math.round(R.largo),
    segundos: r1((performance.now() - R.t0) / 1000),
    fotogramas: F.length,
    fps: r1(1000 / media(dts)),
    ms: r1(media(dts)),
    mediana: r1(med),
    peor1: r1(dts[Math.min(dts.length - 1, Math.floor(dts.length * 0.99))]),
    peorFotograma: r1(dts[dts.length - 1]),
    tirones: {
      mas33ms: dts.filter(v => v > 33.4).length,
      mas50ms: dts.filter(v => v > 50).length,
      dobleDeLaMediana: dts.filter(v => v > med * 2).length
    },
    cpu: r1(media(F.map(f => f.cpu))),
    gpu: r1(gpu.length ? media(gpu) : null),
    ordenar: r1(ord.length ? media(ord.map(f => f.sortMs)) : 0),
    ordenarCada: r1(ord.length ? F.length / ord.length : 0),
    ordenarParalelo: R.ordenes.length
      ? {
          nucleos: R.nucleos,
          msPorOrden: r1(media(R.ordenes)),
          peorOrden: r1(Math.max(...R.ordenes)),
          splatsMirados: Math.round(media(R.mirados)),
          ordenesPorSegundo: r1(R.ordenes.length / ((performance.now() - R.t0) / 1000)),
          fotogramasConElMismoOrden: r1(R.edad / Math.max(1, R.fotos.length))
        }
      : null,
    splats: G.world.count,
    dibujados: Math.round(R.dib / Math.max(1, R.fotos.length)),
    memoria: { montonIni: heap.length ? mb(heap[0]) : null, montonFin: heap.length ? mb(heap.at(-1)) : null },
    bufer: streamMemoria(),
    terreno: TERRENOS.some(T => T.fuente)
      ? {
          fotogramasConHuecos: r1((100 * R.huecos) / Math.max(1, R.fotos.length)) + ' %',
          peorHueco: R.huecoMax,
          celdasConSplats: R.celdasMax
        }
      : null,
    equipo: perfHardware()
  };
  if (!R.perfAntes) perfSet(false);
  const I = R.informe;
  chatLinea(
    `Ruta acabada (${I.mapa}, ${I.modo}, ${I.metros} m en ${I.segundos} s): ${I.fps} fps · ${I.ms} ms · peor 1 % ${I.peor1} ms · ` +
      `peor ${I.peorFotograma} ms · tirones >33 ms: ${I.tirones.mas33ms} · ordenar ` +
      (I.ordenarParalelo
        ? `${I.ordenarParalelo.msPorOrden} ms (en ${I.ordenarParalelo.nucleos} núcleos)`
        : `${I.ordenar} ms`) +
      ` · ` +
      `CPU ${I.cpu} ms · GPU ${I.gpu ?? '—'} ms` +
      (I.terreno ? ` · huecos del terreno en ${I.terreno.fotogramasConHuecos} de los fotogramas` : '') +
      '. /route copy para el informe entero.',
    'sis'
  );
}

/* ---------------- /stream ---------------- */
// memoria de los arrays del mundo (lo que crece con los splats): los que miden al menos un dato por splat
function streamMemoria() {
  const n = G.world.count,
    vistos = new Set();
  let cpu = 0;
  for (const obj of [G, G.world, G.stage])
    for (const v of Object.values(obj || {}))
      if (ArrayBuffer.isView(v) && v.length >= n && !vistos.has(v.buffer)) {
        vistos.add(v.buffer);
        cpu += v.buffer.byteLength;
      }
  // en la gráfica: 64 bytes por splat (filas de 512 splats de 32 KB, ver docs/rendimiento.md)
  return { splats: n, cpuMB: Math.round(cpu / 1048576), gpuMB: Math.round((n * 64) / 1048576) };
}
function streamInfo() {
  const n = G.world.count,
    D = G.D;
  let vivos = 0;
  for (let i = 0; i < n; i++) if (D[i * 16 + 3] > 0) vivos++;
  const mem = streamMemoria(),
    f = v => v.toLocaleString('es-ES'),
    heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '—';
  return (
    `Búfer: ${f(n)} splats, ${f(vivos)} vivos (${Math.round((vivos / n) * 100)} %), ${f(G.world.drawn ?? 0)} dibujados.\n` +
    `Tramos: fijo ${f(G.staticEnd)} (hierba ${f(G.staticEnd - G.grassStart)}) · dinámico ${f(n - G.dyn0)} · ` +
    `espacio ${f(ESPACIO.n - espacioLibre())}/${f(ESPACIO.n)} (mapa de prueba ${f(PRUEBA.n || 0)}, entidades ${f(entSplats())}` +
    (BANCO.n ? `, banco ${f(BANCO.T ? BANCO.T.splats : 0)}/${f(BANCO.n)}` : '') +
    ')' +
    `.\nMemoria: ${mem.cpuMB} MB en arrays del mundo, ≈ ${mem.gpuMB} MB en la gráfica, montón de JS ${heap}.\n` +
    `Celda (${CELDA} m): ${Math.floor(hero.x / CELDA)}, ${Math.floor(hero.z / CELDA)} · mapa ${mapaEn(hero.x, hero.z)} · radio ${radioCarga().toFixed(1)}.`
  );
}
// un terreno: celdas con splats, cuántos, lo que tarda cada una en su hilo y lo que tardó en entrar todo
function terrenoInfo(T) {
  if (!T) return 'Sin terreno.';
  const cs = [...T.celdas.values()],
    listas = cs.filter(c => c.estado === 'lista'),
    sin = cs.filter(c => c.estado === 'sin sitio').length,
    f = v => v.toLocaleString('es-ES');
  return (
    `Terreno «${T.nombre}»: ${listas.length}/${cs.length} celdas con splats` +
    (T.pendientes ? ` (${T.pendientes} en camino)` : '') +
    (sin ? ` (${sin} sin sitio)` : '') +
    `, ${f(T.splats)} splats (${f(Math.round(T.splats / Math.max(1, listas.length)))} por celda); ` +
    `${(T.msHilo / Math.max(1, T.generadas)).toFixed(0)} ms por celda en su hilo (${TER_HILOS.lista ? TER_HILOS.lista.length : 0} hilos), ` +
    `${(T.msCopia / Math.max(1, T.copiadas)).toFixed(1)} ms en copiarla al búfer y ${(T.msEntrada / Math.max(1, T.generadas)).toFixed(1)} en prepararla` +
    (T.fuente
      ? `.\nAnillos: con splats hasta ${T.rc.toFixed(0)} m, se quitan a ${T.rd.toFixed(0)} m; ${T.huecos} celdas sin splats a la vista; ` +
        `datos de ${T.datosHechos} celdas, ${(T.msDatos / Math.max(1, T.datosHechos)).toFixed(1)} ms cada una` +
        (T.msListo ? `; al llegar, todo a la vista en ${T.msListo.toFixed(0)} ms.` : '.')
      : T.ms
        ? `; todo dentro en ${T.ms.toFixed(0)} ms.`
        : '.') +
    `\n${vivosInfo(listas)}`
  );
}
// lo vivo de las celdas con splats: entidades, luces, sonidos, focos y sus mobs, y el agua
function vivosInfo(listas) {
  let ents = 0,
    agua = 0,
    fallos = 0;
  for (const c of listas) {
    for (const it of c.vivos || []) if (it.d.tipo === 'ent') ents++;
    agua += c.aguaN || 0;
    fallos += c.fallos || 0;
  }
  let mobs = 0;
  for (const f of VIVOS.focos) mobs += f.mobs.size;
  return (
    `Vivo: ${ents} entidades de celdas (${ENTS.size} en total), ${VIVOS.luces.size} luces, ${VIVOS.sonidos.size} sonidos, ` +
    `${VIVOS.focos.size} focos con ${mobs} mobs (${MOBS.size} en total), ${agua.toLocaleString('es-ES')} splats de agua` +
    (fallos ? `; ${fallos} cosas no se pudieron poner` : '') +
    '.'
  );
}
// Se consulta a petición. No fuerza el horneado de prototipos que aún no se han usado.
function streamArte(terrenos) {
  const grupos = new Map(),
    f = v => v.toLocaleString('es-ES');
  let suelo = 0,
    agua = 0,
    hierba = 0,
    piezas = 0;
  for (const T of terrenos)
    for (const c of T.celdas.values()) {
      if (c.estado !== 'lista' || !c.cuenta) continue;
      suelo += c.cuenta.suelo;
      agua += c.cuenta.agua;
      hierba += c.cuenta.hierba;
      piezas += c.cuenta.piezas;
      for (const [nombre, n] of c.modelos || []) {
        if (!grupos.has(nombre)) grupos.set(nombre, { nombre, n, copias: 0, total: 0 });
        const g = grupos.get(nombre);
        g.copias++;
        g.total += n;
      }
    }
  const total = suelo + agua + hierba + piezas;
  if (!total) return 'Aquí no hay terreno por celdas. Prueba /tp world huerto.';
  const top = [...grupos.values()].sort((a, b) => b.total - a.total).slice(0, 6);
  return [
    'Celdas cargadas · ' + f(total) + ' splats sin contar entidades',
    'Suelo ' + f(suelo) + ' · agua ' + f(agua) + ' · prado ' + f(hierba) + ' · piezas ' + f(piezas),
    ...top.map(
      g =>
        g.nombre +
        ' · ' +
        g.copias +
        ' × ' +
        f(g.n) +
        ' = ' +
        f(g.total) +
        ' (' +
        Math.round((100 * g.total) / total) +
        ' %)'
    ),
    'Espacio libre · ' + f(espacioLibre()) + ' splats'
  ].join('\n');
}
function streamCarga() {
  const M = CARGA_MED,
    s = v => (v / 1000).toFixed(2) + ' s';
  return (
    `Construir el mundo: ${s(M.total)} (acabó a los ${s(M.construido)} de abrir la página; mundo a la vista a los ${s(M.listo)}).\n` +
    CARGA_PASOS.map(([nombre], k) => `${nombre}: ${Math.round(M.pasos[k] ?? 0)} ms`).join(' · ')
  );
}
cmd(
  ['stream'],
  '/stream [arte | load | bench <lado | off> [x]]',
  '«arte» muestra los modelos más costosos de las celdas; «load»: lo que tardó cada paso; «bench»: terreno de pruebas',
  ([a, b, c]) => {
    if (!a) return streamInfo();
    if (sinTilde(a) === 'arte') return streamArte(TERRENOS);
    if (sinTilde(a) === 'load') return streamCarga();
    if (sinTilde(a) === 'bench') {
      if (!b)
        return BANCO.n
          ? `Banco: ${BANCO.lado}×${BANCO.lado} m, ${BANCO.n.toLocaleString('es-ES')} splats reservados` +
              (BANCO.hecho ? `; ${BANCO.celdas ** 2} celdas.\n` + terrenoInfo(BANCO.T) : '. /tp world banco para ir.')
          : `Sin banco. /stream bench <${BANCO_LADOS.join(' | ')}> (recarga el juego).`;
      if (sinTilde(b) === 'off') guardadoQuitar('banco');
      else {
        const lado = +b;
        if (!BANCO_LADOS.includes(lado)) throw new Error(`Lados posibles: ${BANCO_LADOS.join(', ')}.`);
        // x: dónde ponerlo (por defecto -2000); lejos del centro, para ver si la imagen tiembla con coordenadas grandes
        guardadoPoner('banco', JSON.stringify(c !== undefined && isFinite(+c) ? { lado, x: +c } : { lado }));
      }
      setTimeout(() => location.reload(), 400);
      return 'Recargando…';
    }
    throw new Error('Uso: /stream [arte | load | bench <lado | off> [x]]');
  },
  prev =>
    prev.length ? (sinTilde(prev[0]) === 'bench' ? [...BANCO_LADOS.map(String), 'off'] : []) : ['arte', 'load', 'bench']
);
cmd(
  ['route'],
  '/route [walk | glide | fast | stop | copy]',
  'recorre solo un camino fijo del mapa midiendo cada fotograma (para comparar la carga del mundo)',
  ([a]) => {
    const q = sinTilde(a || 'glide');
    if (q === 'copy') {
      if (!RUTA.informe) throw new Error('Aún no hay informe: /route primero.');
      const txt = JSON.stringify(RUTA.informe, null, 1);
      navigator.clipboard.writeText(txt).then(
        () => chatLinea('Informe de la ruta copiado.', 'sis'),
        () => depVentana(txt)
      );
      return '';
    }
    if (q === 'stop') {
      if (!RUTA.on) return 'No hay ninguna ruta en marcha.';
      rutaAcabar();
      return '';
    }
    const modo = { walk: 'andar', glide: 'parapente', fast: 'rapido' }[q];
    if (!modo) throw new Error('Modos: walk, glide, fast.');
    if (RUTA.on) throw new Error('Ya hay una ruta en marcha (/route stop).');
    rutaEmpezar(modo);
    return `Recorriendo ${MAPAS[RUTA.mapa].nombre} (${modo}, ${Math.round(RUTA.largo)} m, ~${Math.round(RUTA.largo / RUTA.vel)} s). No toques nada.`;
  },
  () => ['walk', 'glide', 'fast', 'stop', 'copy']
);
