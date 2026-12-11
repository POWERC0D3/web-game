/* ---- mapa de calor de splats: cuántos hay por metro cúbico, para ver dónde se amontonan ----
   Se enciende con /toggle heatmap, /heatmap o en admin → Estilo («Mapa de calor»). Cada medio segundo se cuentan los splats
   visibles del búfer (G.D) en una caja de metros cúbicos alrededor de la cámara (CALOR.nx × ny × nz); eso va al motor
   como una textura 3D (frame.dens, ver islaDensidad en engine/src/webgl/renderer.mjs) y el shader pinta cada splat
   con el color de su casilla: azul oscuro pocos, luego azul, verde, amarillo y rojo muchos (escala logarítmica hasta
   CALOR.escala, o hasta lo más caliente de la caja si es «auto»). Abajo, una leyenda con la escala y las cifras. */
const CALOR = {
  on: false,
  nx: 160,
  ny: 48,
  nz: 160,
  abajo: 16, // (m de la caja por debajo de la cámara)
  escala: 4000, // splats por m³ que ya son rojo del todo (o 'auto'). Medido: suelo del mundo ~70, de la isla ~800
  cada: 0.5,
  t: 0,
  ver: 0,
  datos: null,
  x0: 0,
  y0: 0,
  z0: 0,
  tope: 1,
  info: null,
  el: null
};

function calorPoner(on) {
  CALOR.on = !!on;
  CALOR.t = 0;
  calorLeyenda();
}

// contar: cada splat visible del búfer, en su metro cúbico de la caja (donde está guardado: lo que el shader mueve,
// como la hierba que se aparta o lo que se anima, cuenta en su sitio de reposo)
function calorContar() {
  const C = CALOR,
    D = G.D,
    n = G.world.count,
    { nx, ny, nz } = C,
    x0 = Math.floor(RC.tx) - nx / 2,
    y0 = Math.floor(RC.ty) - C.abajo,
    z0 = Math.floor(RC.tz) - nz / 2,
    A = C.datos || (C.datos = new Float32Array(nx * ny * nz)),
    t0 = performance.now();
  A.fill(0);
  let dentro = 0;
  for (let i = 0, q = 0; i < n; i++, q += 16) {
    if (D[q + 3] <= 0.004 || D[q + 4] + D[q + 8] + D[q + 10] < 1e-8) continue; // (apagados, o de tamaño cero: no se ven)
    const fx = D[q] - x0,
      fy = D[q + 1] - y0,
      fz = D[q + 2] - z0;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= nx || fy >= ny || fz >= nz) continue;
    A[((fz | 0) * ny + (fy | 0)) * nx + (fx | 0)]++;
    dentro++;
  }
  // cifras: lo más caliente y lo típico de las casillas con algo
  const llenas = [];
  for (let k = 0; k < A.length; k++) if (A[k]) llenas.push(A[k]);
  llenas.sort((a, b) => a - b);
  const pc = p => (llenas.length ? llenas[Math.min(llenas.length - 1, Math.floor(llenas.length * p))] : 0);
  Object.assign(C, { x0, y0, z0, ver: C.ver + 1 });
  C.info = {
    dentro,
    llenas: llenas.length,
    mediana: pc(0.5),
    p95: pc(0.95),
    max: llenas.length ? llenas[llenas.length - 1] : 0,
    ms: Math.round(performance.now() - t0)
  };
  C.tope = C.escala === 'auto' ? Math.max(8, C.info.p95 * 1.5) : C.escala;
}

function calorPaso(dt) {
  if (!CALOR.on) return;
  CALOR.t -= dt;
  if (CALOR.t > 0) return;
  CALOR.t = CALOR.cada;
  calorContar();
  calorLeyenda();
}

// lo que va al motor (frame.dens), o nada
function calorFrame() {
  const C = CALOR;
  if (!C.on || !C.datos || !C.ver) return undefined;
  return {
    datos: C.datos,
    nx: C.nx,
    ny: C.ny,
    nz: C.nz,
    ver: C.ver,
    box: [C.x0, C.y0, C.z0, 1],
    n: [C.nx, C.ny, C.nz, Math.log2(1 + C.tope)]
  };
}

/* ---------------- la leyenda ---------------- */
// los mismos colores que el shader (engine/src/webgl/shaders.mjs, «mapa de calor»)
const CALOR_COLORES = ['#0d0d59', '#1a73ff', '#1ae680', '#ffe61a', '#ff1a0d'];
function calorLeyenda() {
  const C = CALOR;
  if (!C.on) {
    if (C.el) C.el.hidden = true;
    return;
  }
  if (!C.el) {
    C.el = document.createElement('div');
    C.el.id = 'calorLeyenda';
    document.body.appendChild(C.el);
  }
  C.el.hidden = false;
  const fmt = v => Math.round(v).toLocaleString('es-ES'),
    marcas = [0, 0.25, 0.5, 0.75, 1].map(h => fmt(Math.pow(2, h * Math.log2(1 + C.tope)) - 1)),
    I = C.info;
  C.el.innerHTML =
    `<b>Splats por m³</b>` +
    `<div class="barra" style="background:linear-gradient(90deg,${CALOR_COLORES.join(',')})"></div>` +
    `<div class="marcas">${marcas.map(m => `<span>${m}</span>`).join('')}</div>` +
    (I
      ? `<small>Caja de ${C.nx}×${C.ny}×${C.nz} m: ${fmt(I.dentro)} splats en ${fmt(I.llenas)} m³ con algo · ` +
        `mediana ${fmt(I.mediana)}, 95 % ${fmt(I.p95)}, máx. ${fmt(I.max)} · escala ${C.escala === 'auto' ? 'auto' : 'fija'}</small>`
      : '<small>Contando…</small>');
}
