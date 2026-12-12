/* ---- panel de rendimiento (/perf): lo que mide rendimiento.js, a la vista ----
   Arriba a la izquierda mientras el perfil está abierto: fps, gráfica de los últimos fotogramas, CPU y GPU (lo que
   tardan en cada fotograma, en %), memoria, en qué se va la CPU y los tirones con su causa. «Copiar resumen» (o
   /perf copy) copia lo que se ve. El navegador no deja leer el uso real de la GPU ni de la CPU del equipo:
   se mide lo que tarda el juego en cada una. */
const PP = {
  el: null,
  cv: null,
  tTexto: 0,
  tGraf: 0,
  base: 0, // lo que dura un fotograma normal (media lenta, sin los tirones)
  medias: {}, // lo normal de cada parte de la CPU, para saber cuál se disparó en un tirón
  tirones: [], // { t, ms, f, parte, exceso, gc }
  memoria: [] // [segundos, MB] de los últimos segundos, para la tendencia
};
const PP_TIRON = 25, // ms: a partir de aquí se nota
  PP_LATIGAZO = 50;
// las partes de un fotograma, con la ordenación de splats aparte del render
const ppPartes = f => {
  const p = { ...f.parts, ordenar: f.sortMs };
  if (p.render !== undefined) p.render = Math.max(0, p.render - f.sortMs);
  return p;
};
const ppNombre = k => (k.startsWith('m:') ? 'mundo → ' + k.slice(2) : PART_NAME[k] || k);
const ppUmbral = () => Math.max(PP_TIRON, PP.base * 2.2, PP.base + 10);

// desde perfEnd, cada fotograma: lo normal de cada parte y si ha habido un tirón. Un hueco largo entre dos fotogramas
// es culpa de lo que hizo el anterior (o de lo que pasó entre medias: limpieza de memoria, la GPU, el navegador)
function ppFotograma() {
  const F = PERF.frames,
    f = F[F.length - 1],
    p = F[F.length - 2];
  if (!p) return;
  if ((PERF.total || 0) > 30 && f.dt > ppUmbral()) {
    const partes = ppPartes(p);
    let parte = '',
      exceso = 0;
    for (const k in partes) {
      const e = partes[k] - (PP.medias[k] || 0);
      if (e > exceso) [parte, exceso] = [k, e];
    }
    const gc = p.heap && f.heap && f.heap < p.heap - 2e6 ? (p.heap - f.heap) / 1048576 : 0;
    PP.tirones.push({ t: performance.now(), ms: f.dt, f: p, parte, exceso, gc });
    const viejo = performance.now() - 60000;
    while (PP.tirones.length && PP.tirones[0].t < viejo) PP.tirones.shift();
  }
  PP.base = PP.base ? PP.base + (Math.min(f.dt, PP.base * 2) - PP.base) * 0.03 : f.dt;
  const partes = ppPartes(f);
  for (const k in partes) PP.medias[k] = (PP.medias[k] ?? partes[k]) + (partes[k] - (PP.medias[k] ?? partes[k])) * 0.05;
  ppPintar();
}
// por qué fue: la parte que más se pasó de lo normal; si no, la limpieza de memoria o la GPU (que llega más tarde)
function ppCausa(x) {
  if (x.parte && x.exceso > x.ms * 0.35) return `${ppNombre(x.parte)} (+${x.exceso.toFixed(0)} ms)`;
  if (x.gc) return `limpieza de memoria (−${x.gc.toFixed(0)} MB)`;
  if (x.f.gpu !== null && x.f.gpu > x.ms * 0.5) return `GPU (${x.f.gpu.toFixed(0)} ms)`;
  if (x.parte && x.exceso > 4) return `${ppNombre(x.parte)} (+${x.exceso.toFixed(0)} ms)`;
  return 'fuera del juego (navegador, GPU o sistema)';
}

function ppCrear() {
  const el = document.createElement('div');
  el.id = 'perfPanel';
  el.innerHTML =
    '<div class="pp-cab"></div><canvas></canvas><div class="pp-graf"></div><div class="pp-rec"></div>' +
    '<div class="pp-cpu"></div><div class="pp-tir"></div><button type="button">Copiar resumen</button>';
  document.body.appendChild(el);
  el.querySelector('button').onclick = () => perfCopiar();
  PP.el = el;
  PP.cv = el.querySelector('canvas');
}
const ppBarra = (k, color) =>
  `<span class="pp-b"><i style="width:${Math.round(Math.min(1, Math.max(0, k)) * 100)}%;background:${color}"></i></span>`;
const ppF = (v, d = 1) => (v === null || v === undefined || !isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));

function ppPintar() {
  if (!PP.el) ppCrear();
  PP.el.style.display = 'block';
  const ahora = performance.now();
  if (ahora - PP.tGraf > 100) {
    PP.tGraf = ahora;
    ppGrafica();
  }
  if (ahora - PP.tTexto < 350) return;
  PP.tTexto = ahora;
  const s = perfSummary();
  if (!s) return;
  const q = PP.el.querySelector.bind(PP.el),
    col = s.p99 > 33 || s.fps < 30 ? '#ff6b6b' : s.p99 > 20 || s.fps < 55 ? '#ffd166' : '#7be08a';
  q('.pp-cab').innerHTML =
    `<b style="color:${col}">${Math.round(s.fps)} fps</b> ${ppF(s.ms)} ms · peor 1 %: ${ppF(s.p99)} ms` +
    `<br><small>Limita: ${perfVerdict(s)} · ${AW}×${AH} · ${(G.world.drawn ?? G.world.count).toLocaleString('es-ES')} splats</small>`;
  // memoria: la tendencia de los últimos ~6 s
  const mb = s.heapMB;
  if (mb) {
    PP.memoria.push([ahora / 1000, mb]);
    while (PP.memoria.length && PP.memoria[0][0] < ahora / 1000 - 6) PP.memoria.shift();
  }
  const dMem = PP.memoria.length > 1 ? mb - PP.memoria[0][1] : 0,
    flecha = dMem > 4 ? ' ↗ sube' : dMem < -4 ? ' ↘ baja' : ' → estable',
    gpuMB = (G.world.count * 64) / 1048576;
  q('.pp-rec').innerHTML =
    `<div><span class="pp-n">CPU</span>${ppBarra(s.cpu / s.ms, '#a99bff')}${Math.round((s.cpu / s.ms) * 100)} % · ${ppF(s.cpu)} ms</div>` +
    `<div><span class="pp-n">GPU</span>${
      s.gpu === null
        ? '<small>no medible en este navegador</small>'
        : `${ppBarra(s.gpu / s.ms, '#ffd166')}${Math.round((s.gpu / s.ms) * 100)} % · ${ppF(s.gpu)} ms`
    }</div>` +
    `<div><span class="pp-n">RAM</span>${mb ? `JS ${ppF(mb, 0)} MB${flecha} · ${ppF(s.gcPerS)} limpiezas/s` : '—'}</div>` +
    `<div><span class="pp-n">VRAM</span>splats ≈ ${ppF(gpuMB, 0)} MB (aprox.) · subidas ${ppF(s.rowsMB)} MB/fot. · ${Math.round(s.draws)} dibujos</div>`;
  // en qué se va la CPU: cada parte, de más a menos (el mundo, con sus tres trozos más caros)
  const P = s.parts,
    mundo = Object.entries(P)
      .filter(([k]) => k.startsWith('m:'))
      .sort((a, b) => b[1] - a[1]),
    par = globalThis.__inkPerf && globalThis.__inkPerf.parallel,
    filas = [
      ['mundo', mundo.reduce((a, [, v]) => a + v, 0)],
      ...['jugador', 'carga', 'cielo', 'escena', 'prep', 'despues'].map(k => [k, P[k] || 0]),
      ['render', Math.max(0, (P.render || 0) - s.sort)],
      ['ordenar', s.sort]
    ].sort((a, b) => b[1] - a[1]),
    max = Math.max(0.5, filas[0][1]);
  q('.pp-cpu').innerHTML =
    '<div class="pp-t">En qué se va la CPU (ms por fotograma)</div>' +
    filas
      .slice(0, 6)
      .map(
        ([k, v]) =>
          `<div><span class="pp-n2">${k === 'ordenar' ? 'ordenar' : PART_NAME[k] || k}</span>${ppBarra(v / max, '#8b7fd8')}${ppF(v, 2)}` +
          (k === 'mundo'
            ? `<div class="pp-sub">${mundo
                .slice(0, 3)
                .map(([n, x]) => n.slice(2) + ' ' + ppF(x, 2))
                .join(' · ')}</div>`
            : k === 'ordenar' && par
              ? `<div class="pp-sub">y en ${par.workers} núcleos aparte: ${ppF(par.lastMs)} ms</div>`
              : '') +
          '</div>'
      )
      .join('');
  // tirones del último minuto
  const T = PP.tirones.filter(x => x.t > ahora - 60000),
    lat = T.filter(x => x.ms >= PP_LATIGAZO).length;
  q('.pp-tir').innerHTML =
    `<div class="pp-t">Tirones del último minuto: <b style="color:${T.length ? '#ff8f6b' : '#7be08a'}">${T.length}</b>` +
    (T.length ? ` (${lat} latigazos de más de ${PP_LATIGAZO} ms)` : '') +
    ` · tareas largas ${s.long}</div>` +
    T.slice(-5)
      .reverse()
      .map(
        x =>
          `<div><small>hace ${Math.round((ahora - x.t) / 1000)} s</small> <b style="color:${x.ms >= PP_LATIGAZO ? '#ff6b6b' : '#ffb36b'}">${Math.round(x.ms)} ms</b> → ${ppCausa(x)}</div>`
      )
      .join('');
}
// la gráfica: una barra por fotograma (alto = lo que duró). Dentro, en morado, lo que tardó la CPU; el punto amarillo,
// la GPU. En rojo, los tirones. Las rayas: 60 y 30 fps
function ppGrafica() {
  const cv = PP.cv,
    dpr = devicePixelRatio || 1,
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) [cv.width, cv.height] = [Math.round(w * dpr), Math.round(h * dpr)];
  const c = cv.getContext('2d'),
    F = PERF.frames.slice(-w),
    top = 40,
    y = ms => h - (Math.min(ms, top) / top) * h,
    um = ppUmbral();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const x0 = w - F.length;
  F.forEach((f, i) => {
    const x = x0 + i,
      malo = f.dt > um;
    c.fillStyle = malo ? '#ff5d5d' : '#3d3470';
    c.fillRect(x, y(f.dt), 1, h - y(f.dt));
    if (!malo) {
      c.fillStyle = '#a99bff';
      c.fillRect(x, y(f.cpu), 1, h - y(f.cpu));
    }
    if (f.gpu !== null) {
      c.fillStyle = '#ffd166';
      c.fillRect(x, y(f.gpu), 1, 1);
    }
  });
  c.fillStyle = 'rgba(255,255,255,.35)';
  for (const ms of [1000 / 60, 1000 / 30]) c.fillRect(0, Math.round(y(ms)), w, 1);
  const seg = F.reduce((a, f) => a + f.dt, 0) / 1000;
  PP.el.querySelector('.pp-graf').innerHTML =
    `<small>últimos ${ppF(seg)} s · raya de abajo 60 fps, de arriba 30 · <span style="color:#a99bff">CPU</span> ` +
    `<span style="color:#ffd166">GPU</span> <span style="color:#ff5d5d">tirón</span></small>`;
}
function ppOcultar() {
  if (PP.el) PP.el.style.display = 'none';
  PP.tirones.length = 0;
  PP.memoria.length = 0;
  PP.base = 0;
  PP.medias = {};
}

// el resumen para copiar: lo que se ve ahora, en texto
function perfResumen() {
  const s = perfSummary();
  if (!s) return null;
  const hw = perfHardware(),
    ahora = performance.now(),
    P = s.parts,
    partes = Object.entries({ ...P, render: Math.max(0, (P.render || 0) - s.sort), ordenar: s.sort })
      .sort((a, b) => b[1] - a[1])
      .filter(([, v]) => v >= 0.05),
    T = PP.tirones.filter(x => x.t > ahora - 60000);
  return [
    `RENDIMIENTO isla flotante v${VERSION_JUEGO} (${COMMIT_JUEGO}) · ${new Date().toLocaleString('es-ES')}`,
    `equipo: ${hw.gpu} · ${hw.cores} núcleos · ${hw.memoryGB ?? '?'} GB · ${hw.browser} · ${hw.platform}`,
    `pantalla ${hw.screen} · ventana ${hw.window} · interno ${hw.internal} · ${hw.splats} splats (${G.world.drawn ?? '?'} dibujados)`,
    `ajustes: ${JSON.stringify(GFX)} · sin píxel ${ADM.nopix}`,
    '',
    `${ppF(s.fps)} fps · ${ppF(s.ms, 2)} ms · peor 1 %: ${ppF(s.p99, 2)} ms (${s.frames} fotogramas)`,
    `limita: ${perfVerdict(s)}`,
    `CPU ${ppF(s.cpu, 2)} ms (${Math.round((s.cpu / s.ms) * 100)} %) · GPU ${s.gpu === null ? 'no medible' : ppF(s.gpu, 2) + ' ms (' + Math.round((s.gpu / s.ms) * 100) + ' %)'}`,
    `memoria JS ${ppF(s.heapMB, 0)} MB · ${ppF(s.gcPerS)} limpiezas/s · splats en GPU ≈ ${ppF((G.world.count * 64) / 1048576, 0)} MB · subidas ${ppF(s.rowsMB, 2)} MB/fot. · ${Math.round(s.draws)} dibujos · tareas largas ${s.long}`,
    '',
    'CPU por partes (ms por fotograma):',
    ...partes.map(([k, v]) => `  ${ppNombre(k).padEnd(24)} ${ppF(v, 2)}`),
    ...(Object.keys(s.pasos).length
      ? [
          '',
          'GPU por pasada (ms por fotograma):',
          ...Object.entries(s.pasos).map(([k, v]) => `  ${k.padEnd(24)} ${ppF(v, 2)}`)
        ]
      : []),
    '',
    `tirones del último minuto: ${T.length || 'ninguno'}`,
    ...T.map(x => `  hace ${Math.round((ahora - x.t) / 1000)} s · ${Math.round(x.ms)} ms → ${ppCausa(x)}`)
  ].join('\n');
}
async function perfCopiar() {
  const txt = perfResumen();
  if (!txt) return chatLinea('Abre antes el rendimiento (/perf) y espera un segundo.', 'error');
  try {
    await navigator.clipboard.writeText(txt);
    chatLinea('Rendimiento copiado al portapapeles.', 'sis');
  } catch (e) {
    depVentana(txt);
  }
}
