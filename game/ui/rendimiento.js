/* ---------------- rendimiento (admin → sistema) ----------------
   Mide cada fotograma solo mientras el perfil está abierto o la prueba automática corre:
   - CPU por partes (perfMark): jugador, cada trozo de updateWorld, carga de islas, cielo, escena del motor,
     preparación, render (con la ordenación de splats aparte, que la cuenta el motor en globalThis.__inkPerf) y lo de después;
   - GPU del render entero con EXT_disjoint_timer_query_webgl2 (el resultado llega unos fotogramas más tarde);
   - llamadas de dibujo y subidas de datos a la GPU, montón de memoria de JS y tareas largas (> 50 ms).
   La prueba automática pone una escena fija y va quitando un efecto cada vez para ver cuánto cuesta cada uno. */
const PERF = {
  on: false,
  t: 0,
  cur: {},
  frames: [], // últimos fotogramas: { dt, cpu, parts, sortMs, gpu, draws, uploads }
  max: 600,
  gpu: [], // consultas de tiempo de GPU pendientes: [query, índice del fotograma]
  draws: 0,
  uploads: 0,
  long: 0,
  rowsCur: {},
  rowsSeen: 0,
  bench: null,
  report: null
};
globalThis.__inkPerf = null; // el motor suma aquí la ordenación de splats mientras exista
const perfGl = canvas.getContext('webgl2'),
  perfTq = perfGl && perfGl.getExtension('EXT_disjoint_timer_query_webgl2');
// cuenta llamadas de dibujo y subidas a la GPU (envolver cuesta nada cuando el perfil está apagado)
if (perfGl)
  for (const [names, k] of [
    [['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'], 'draws'],
    [['texSubImage2D', 'texImage2D', 'bufferSubData', 'bufferData', 'texSubImage3D'], 'uploads']
  ])
    for (const n of names) {
      const f = perfGl[n];
      if (typeof f !== 'function') continue;
      perfGl[n] = function () {
        if (PERF.on) PERF[k]++;
        return f.apply(this, arguments);
      };
    }
try {
  new PerformanceObserver(l => {
    if (PERF.on) PERF.long += l.getEntries().length;
  }).observe({ entryTypes: ['longtask'] });
} catch (e) {}

function perfSet(on) {
  PERF.on = on;
  globalThis.__inkPerf = on ? { sortMs: 0, sorts: 0, sorted: 0 } : null;
  if (!on) {
    PERF.frames.length = 0;
    ppOcultar();
  }
}
// principio del fotograma, una marca tras cada parte y el final
function perfStart() {
  if (!PERF.on) return;
  PERF.cur = {};
  PERF.rowsCur = {};
  PERF.rowsSeen = 0;
  PERF.draws = PERF.uploads = 0;
  PERF.t = PERF.t0 = performance.now();
  const ip = globalThis.__inkPerf;
  ip.sortMs = 0;
  ip.sorts = 0;
}
function perfMark(name) {
  if (!PERF.on) return;
  const n = performance.now();
  PERF.cur[name] = (PERF.cur[name] || 0) + n - PERF.t;
  // filas de 512 splats que esta parte ha marcado para subir a la GPU (cada una son 32 KB)
  const rows = G.stage && G.stage.rows;
  if (rows) {
    let c = 0;
    for (let i = 0; i < rows.length; i++) if (rows[i]) c++;
    if (c > PERF.rowsSeen) PERF.rowsCur[name] = (PERF.rowsCur[name] || 0) + c - PERF.rowsSeen;
    PERF.rowsSeen = c;
  }
  PERF.t = performance.now();
}
// GPU por pasada del motor (perfPasos(true)): el motor corta la medida al empezar cada pasada
// (globalThis.__inkPasos.paso en renderer.mjs); las medidas no se pueden anidar, así que entonces no hay la del total
function perfPasos(on) {
  globalThis.__inkPasos = on && perfTq ? { paso: perfPaso, cola: [], q: null, name: '', frame: 0 } : null;
}
function perfPaso(name) {
  const P = globalThis.__inkPasos;
  if (!P) return;
  if (P.q) {
    perfGl.endQuery(perfTq.TIME_ELAPSED_EXT);
    P.cola.push([P.q, P.name, P.frame]);
    P.q = null;
  }
  if (name && P.cola.length < 120) {
    P.q = perfGl.createQuery();
    P.name = name;
    perfGl.beginQuery(perfTq.TIME_ELAPSED_EXT, P.q);
  }
}
function perfGpuBegin() {
  const P = globalThis.__inkPasos;
  if (PERF.on && P) {
    P.frame = PERF.frames.length;
    perfPaso('previo');
    return 'pasos';
  }
  if (!PERF.on || !perfTq || PERF.gpu.length > 6) return null;
  const q = perfGl.createQuery();
  perfGl.beginQuery(perfTq.TIME_ELAPSED_EXT, q);
  return q;
}
function perfGpuEnd(q) {
  if (q === 'pasos') return perfPaso(null);
  if (!q) return;
  perfGl.endQuery(perfTq.TIME_ELAPSED_EXT);
  PERF.gpu.push([q, PERF.frames.length]);
}
function perfEnd(dt) {
  if (!PERF.on) return;
  const ip = globalThis.__inkPerf,
    cpu = performance.now() - PERF.t0;
  PERF.frames.push({
    dt: dt * 1000,
    cpu,
    parts: PERF.cur,
    rows: PERF.rowsCur,
    sortMs: ip.sortMs,
    sorts: ip.sorts,
    gpu: null,
    pasos: null,
    draws: PERF.draws,
    uploads: PERF.uploads,
    heap: performance.memory ? performance.memory.usedJSHeapSize : 0
  });
  PERF.total = (PERF.total || 0) + 1;
  if (PERF.frames.length > PERF.max) {
    PERF.frames.shift();
    for (const g of PERF.gpu) g[1]--;
    if (globalThis.__inkPasos) for (const g of globalThis.__inkPasos.cola) g[2]--;
  }
  // resultados de GPU que ya han llegado (sin esperar: si no está, se mira el fotograma siguiente)
  while (PERF.gpu.length) {
    const [q, i] = PERF.gpu[0];
    if (!perfGl.getQueryParameter(q, perfGl.QUERY_RESULT_AVAILABLE)) break;
    const bad = perfGl.getParameter(perfTq.GPU_DISJOINT_EXT),
      ns = perfGl.getQueryParameter(q, perfGl.QUERY_RESULT);
    if (!bad && i >= 0 && PERF.frames[i]) PERF.frames[i].gpu = ns / 1e6;
    perfGl.deleteQuery(q);
    PERF.gpu.shift();
  }
  const P = globalThis.__inkPasos;
  while (P && P.cola.length) {
    const [q, name, i] = P.cola[0];
    if (!perfGl.getQueryParameter(q, perfGl.QUERY_RESULT_AVAILABLE)) break;
    const bad = perfGl.getParameter(perfTq.GPU_DISJOINT_EXT),
      ms = perfGl.getQueryParameter(q, perfGl.QUERY_RESULT) / 1e6,
      fr = PERF.frames[i];
    if (!bad && i >= 0 && fr) {
      fr.pasos = fr.pasos || {};
      fr.pasos[name] = (fr.pasos[name] || 0) + ms;
      fr.gpu = (fr.gpu || 0) + ms;
    }
    perfGl.deleteQuery(q);
    P.cola.shift();
  }
  ppFotograma();
  if (PERF.bench) benchStep();
  if (RUTA.on) rutaMedir(PERF.frames[PERF.frames.length - 1]);
}
// resumen de los últimos n fotogramas
function perfSummary(n = 120) {
  const F = PERF.frames.slice(-n);
  if (!F.length) return null;
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null),
    dts = F.map(f => f.dt).sort((a, b) => a - b),
    gp = F.map(f => f.gpu).filter(v => v !== null),
    parts = {};
  const rows = {},
    pasos = {},
    conPasos = F.filter(f => f.pasos);
  for (const f of conPasos) for (const k in f.pasos) pasos[k] = (pasos[k] || 0) + f.pasos[k] / conPasos.length;
  for (const f of F) for (const k in f.parts) parts[k] = (parts[k] || 0) + f.parts[k] / F.length;
  for (const f of F) for (const k in f.rows) rows[k] = (rows[k] || 0) + f.rows[k] / F.length;
  const sortF = F.filter(f => f.sorts);
  const heap = F.map(f => f.heap).filter(Boolean);
  let drops = 0;
  for (let i = 1; i < heap.length; i++) if (heap[i] < heap[i - 1] - 2e5) drops++;
  return {
    frames: F.length,
    fps: 1000 / avg(dts),
    ms: avg(dts),
    p99: dts[Math.min(dts.length - 1, Math.floor(dts.length * 0.99))],
    cpu: avg(F.map(f => f.cpu)),
    parts,
    rows,
    rowsMB: (Object.values(rows).reduce((a, v) => a + v, 0) * 512 * 64) / 1048576,
    sort: avg(F.map(f => f.sortMs)),
    sortEach: sortF.length ? avg(sortF.map(f => f.sortMs)) : 0,
    sortEvery: sortF.length ? F.length / sortF.length : 0,
    gpu: gp.length ? avg(gp) : null,
    pasos,
    draws: avg(F.map(f => f.draws)),
    uploads: avg(F.map(f => f.uploads)),
    heapMB: heap.length ? heap[heap.length - 1] / 1048576 : null,
    gcPerS: heap.length ? drops / ((avg(dts) * F.length) / 1000) : null,
    long: PERF.long
  };
}
// qué limita: la CPU (hilo principal), la GPU o la pantalla (vsync)
function perfVerdict(s) {
  if (!s) return '';
  const hz = [60, 75, 90, 120, 144, 165, 240].find(h => Math.abs(s.ms - 1000 / h) < 0.6);
  const busy = Math.max(s.cpu, s.gpu ?? 0);
  if (hz && busy < s.ms * 0.8) return `la pantalla (vsync a ${hz} Hz): sobra potencia`;
  if (s.gpu !== null && s.gpu > s.cpu * 1.15) return `la GPU (${Math.round((s.gpu / s.ms) * 100)} % del fotograma)`;
  return `la CPU: hilo principal ocupado el ${Math.round((s.cpu / s.ms) * 100)} % del fotograma`;
}
const PART_NAME = {
  jugador: 'jugador',
  titeres: 'títeres (otros jugadores)',
  mundo: 'mundo',
  carga: 'carga de islas',
  cielo: 'cielo',
  escena: 'escena del motor',
  prep: 'preparación',
  render: 'render (envío)',
  despues: 'después del render'
};
// el equipo y el navegador, para el informe
function perfHardware() {
  const dbg = perfGl && perfGl.getExtension('WEBGL_debug_renderer_info'),
    ua = navigator.userAgentData;
  return {
    gpu: dbg ? perfGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : perfGl ? perfGl.getParameter(perfGl.RENDERER) : '—',
    gpuVendor: dbg ? perfGl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : '—',
    powerPreference: perfGl ? perfGl.getContextAttributes().powerPreference : '—',
    timerQuery: !!perfTq,
    cores: navigator.hardwareConcurrency || null,
    memoryGB: navigator.deviceMemory || null,
    browser: ua ? ua.brands.map(b => b.brand + ' ' + b.version).join(', ') : navigator.userAgent,
    platform: ua ? ua.platform : navigator.platform,
    screen: `${screen.width}×${screen.height} @${devicePixelRatio}x`,
    window: `${innerWidth}×${innerHeight}`,
    internal: `${AW}×${AH}`,
    splats: G.world.count
  };
}

/* ---- prueba automática: escena fija y un efecto menos cada vez ---- */
const BENCH_PHASES = [
  ['Normal', () => {}],
  ['Sin luces', () => (GFX.lights = false)],
  ['Sin nubes', () => (GFX.clouds = false)],
  ['Sin viento', () => (GFX.wind = false)],
  ['Ordenar cada fotograma', () => (GFX.sort = 1)],
  ['Ordenar cada 6', () => (GFX.sort = 6)],
  ['Resolución 250', () => ((GFX.res = 250), size())],
  ['Resolución 400', () => ((GFX.res = 400), size())],
  ['Contorno 14', () => (GFX.outline = 14)],
  ['Carga de todo el mapa', () => ((GFX.radius = 99), (GFX.pop = 32))],
  ['Cámara lejos', () => (cam.zoom = 1.5)],
  ['Sin filtro píxel', () => ((ADM.nopix = true), size())]
];
const BENCH_WARM = 1.2,
  BENCH_MEASURE = 3;
function benchStart(onDone) {
  if (PERF.bench) return;
  if (!PERF.on) perfSet(true);
  const keep = {
    gfx: { ...GFX },
    nopix: ADM.nopix,
    day: WX.day,
    len: WX.len,
    zoom: cam.zoom,
    yaw: cam.yawT,
    pos: [hero.x, hero.y, hero.z]
  };
  PERF.bench = { i: -1, t: 0, keep, results: [], onDone, hw: perfHardware() };
  benchNext();
}
function benchScene() {
  const k = PERF.bench.keep;
  Object.assign(GFX, k.gfx);
  ADM.nopix = k.nopix;
  size();
  WX.day = 0.5; // mediodía
  WX.len = 1e9; // el tiempo quieto
  hero.x = 0.4;
  hero.z = 2.8;
  hero.y = GY;
  hero.vx = hero.vy = hero.vz = 0;
  cam.yawT = cam.yaw = 0;
  cam.zoom = 1.32;
}
function benchNext() {
  const B = PERF.bench;
  B.i++;
  if (B.i >= BENCH_PHASES.length) return benchFinish();
  benchScene();
  BENCH_PHASES[B.i][1]();
  B.t = performance.now();
  B.n0 = null;
}
function benchStep() {
  const B = PERF.bench,
    el = (performance.now() - B.t) / 1000;
  if (el < BENCH_WARM) return;
  if (B.n0 === null) B.n0 = PERF.total || 0;
  if (el < BENCH_WARM + BENCH_MEASURE) return;
  // fotogramas de esta fase, con el contador total (la lista guarda solo los últimos 600)
  const n = Math.max(1, Math.min(PERF.frames.length, (PERF.total || 0) - B.n0)),
    s = perfSummary(n);
  const par = globalThis.__inkPerf && globalThis.__inkPerf.parallel;
  B.results.push({
    fase: BENCH_PHASES[B.i][0],
    ...s,
    splats: G.world.drawn ?? G.world.count,
    res: `${AW}×${AH}`,
    par: par ? { nucleos: par.workers, ms: +par.lastMs.toFixed(2) } : null
  });
  benchNext();
}
function benchFinish() {
  const B = PERF.bench,
    k = B.keep;
  Object.assign(GFX, k.gfx);
  ADM.nopix = k.nopix;
  size();
  WX.day = k.day;
  WX.len = k.len;
  cam.zoom = k.zoom;
  cam.yawT = k.yaw;
  [hero.x, hero.y, hero.z] = k.pos;
  PERF.bench = null;
  const base = B.results[0];
  PERF.report = {
    version: VERSION_JUEGO,
    fecha: new Date().toISOString(),
    equipo: B.hw,
    veredicto: perfVerdict(base),
    fases: B.results.map(r => ({
      fase: r.fase,
      fps: +r.fps.toFixed(1),
      ms: +r.ms.toFixed(2),
      peor1: +r.p99.toFixed(2),
      cpu: +r.cpu.toFixed(2),
      gpu: r.gpu === null ? null : +r.gpu.toFixed(2),
      ordenar: +r.sortEach.toFixed(2),
      ordenarCada: +r.sortEvery.toFixed(1),
      ordenarParalelo: r.par,
      dibujos: Math.round(r.draws),
      splats: r.splats,
      res: r.res,
      partes: Object.fromEntries(Object.entries(r.parts).map(([a, v]) => [a, +v.toFixed(2)])),
      filas: Object.fromEntries(Object.entries(r.rows).map(([a, v]) => [a, Math.round(v)])),
      subidaMB: +r.rowsMB.toFixed(2),
      ahorro: +(base.ms - r.ms).toFixed(2)
    }))
  };
  if (B.onDone) B.onDone(PERF.report);
}
function benchTable(R) {
  const pad = (s, n) => String(s).padEnd(n),
    num = (v, n) => (v === null ? '—' : v.toFixed(1)).padStart(n);
  return (
    `${R.equipo.gpu}\n${R.equipo.cores} núcleos · ${R.equipo.browser.split(',')[0]} · limita: ${R.veredicto}\n\n` +
    pad('Fase', 24) +
    '   fps   ms  peor   CPU   GPU  orden\n' +
    R.fases
      .map(
        f =>
          pad(f.fase, 24) +
          num(f.fps, 6) +
          num(f.ms, 5) +
          num(f.peor1, 6) +
          num(f.cpu, 6) +
          num(f.gpu, 6) +
          num(f.ordenarParalelo ? f.ordenarParalelo.ms : f.ordenar, 6)
      )
      .join('\n')
  );
}
if (GFX.prof) perfSet(true);
