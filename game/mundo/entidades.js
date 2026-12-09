/* ---- entidades: copias de los prototipos colocadas en el mundo ----
   Una entidad es { id, proto, pos, giro, escala, capa, visible } más sus datos de juego. Se dibuja copiando el
   prototipo (girado sobre el eje vertical, escalado y movido) a su tramo: un trozo del espacio reservado ENT_POOL
   (al final de construir/18-reservas-dinamicas.part.js, dentro del tramo que aparece poco a poco). El gestor de tramos
   reparte huecos y recupera los que se liberan, juntando los vecinos.
   Uso: entCrear({ proto: 'pino_2', pos: [x, y, z], giro, escala }) → entidad; entCambiar(id, { pos, giro… });
   entBorrar(id). Las entidades nunca escriben fuera de su tramo.
   Cada una choca con la forma de su prototipo (girada, escalada y movida con ella) y se puede estar de pie encima
   (entSuelo, entChocar, desde suelo-y-colisiones.js). Las de cada mapa se guardan solas en el navegador. */
const ENT_POOL = { n: 150000, i0: 0, libres: null }; // libres: [[inicio, largo], …] ordenados (relativos a i0)
const ENTS = new Map();
let entSig = 1;

/* ---------------- tramos ---------------- */
function tramoPedir(n) {
  if (!ENT_POOL.libres) ENT_POOL.libres = [[0, ENT_POOL.n]];
  const L = ENT_POOL.libres;
  for (let k = 0; k < L.length; k++)
    if (L[k][1] >= n) {
      const i = L[k][0];
      L[k][0] += n;
      L[k][1] -= n;
      if (!L[k][1]) L.splice(k, 1);
      return i;
    }
  return -1;
}
function tramoSoltar(i, n) {
  const L = ENT_POOL.libres;
  let k = 0;
  while (k < L.length && L[k][0] < i) k++;
  L.splice(k, 0, [i, n]);
  // junta con el de después y con el de antes si se tocan
  if (L[k + 1] && i + n === L[k + 1][0]) L.splice(k, 2, [i, n + L[k + 1][1]]);
  if (k > 0 && L[k - 1][0] + L[k - 1][1] === L[k][0]) L.splice(k - 1, 2, [L[k - 1][0], L[k - 1][1] + L[k][1]]);
}
const tramoLibre = () => (ENT_POOL.libres || [[0, ENT_POOL.n]]).reduce((a, [, n]) => a + n, 0);
// marca las filas del tramo para que se vuelvan a subir a la gráfica (filas de 512 splats)
function tramoMarcar(i, n) {
  const a = ENT_POOL.i0 + i;
  for (let r = a >> 9; r <= (a + n - 1) >> 9; r++) G.stage.rows[r] = 1;
}

/* ---------------- dibujar ---------------- */
// copia el prototipo a su tramo: p' = R·(s·p) + pos y la forma de cada splat Σ' = s²·R·Σ·Rᵀ (giro sobre y)
function entEstampar(e) {
  const p = protoDatos(e.proto),
    S = p.datos,
    D = G.D,
    c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    k = e.escala,
    k2 = k * k,
    [px, py, pz] = e.pos,
    vis = e.visible ? 1 : 0;
  for (let j = 0; j < p.n; j++) {
    const o = j * 16,
      q = (ENT_POOL.i0 + e.i + j) * 16,
      x = S[o] * k,
      z = S[o + 2] * k;
    D[q] = c * x + s * z + px;
    D[q + 1] = S[o + 1] * k + py;
    D[q + 2] = -s * x + c * z + pz;
    D[q + 3] = S[o + 3] * vis;
    // R = [[c,0,s],[0,1,0],[-s,0,c]]
    const xx = S[o + 4],
      xy = S[o + 5],
      xz = S[o + 6],
      yy = S[o + 8],
      yz = S[o + 9],
      zz = S[o + 10];
    D[q + 4] = k2 * (c * c * xx + 2 * c * s * xz + s * s * zz);
    D[q + 5] = k2 * (c * xy + s * yz);
    D[q + 6] = k2 * (c * s * (zz - xx) + (c * c - s * s) * xz);
    D[q + 7] = S[o + 7];
    D[q + 8] = k2 * yy;
    D[q + 9] = k2 * (c * yz - s * xy);
    D[q + 10] = k2 * (s * s * xx - 2 * c * s * xz + c * c * zz);
    D[q + 11] = S[o + 11] + e.capa * 65536; // (la capa, en los bits 16–19: ver visual/capas.js)
    D[q + 12] = D[q + 13] = D[q + 14] = D[q + 15] = 0;
  }
  tramoMarcar(e.i, p.n);
}
function entApagar(e) {
  const D = G.D;
  for (let j = 0; j < e.n; j++) D[(ENT_POOL.i0 + e.i + j) * 16 + 3] = 0;
  tramoMarcar(e.i, e.n);
}

/* ---------------- crear, cambiar, borrar ---------------- */
function entCrear({
  proto: nombre,
  pos,
  giro = 0,
  escala = 1,
  capa = 0,
  visible = true,
  id,
  mapa = mapaEn(pos[0], pos[2])
}) {
  const p = protoDatos(nombre);
  if (id && ENTS.has(id)) throw new Error(`Ya hay una entidad «${id}».`);
  const i = tramoPedir(p.n);
  if (i < 0) throw new Error(`No queda espacio para «${nombre}» (${p.n} splats; libres ${tramoLibre()}).`);
  const e = {
    id: id || `${nombre}-${entSig++}`,
    proto: nombre,
    pos: [...pos],
    giro,
    escala,
    capa,
    visible,
    mapa,
    i,
    n: p.n
  };
  ENTS.set(e.id, e);
  entEstampar(e);
  entFormar(e);
  G.marks = null;
  entGuardarLuego(e.mapa);
  return e;
}
const ENT_CAMPOS = ['pos', 'giro', 'escala', 'capa', 'visible'];
function entCambiar(id, cambio) {
  const e = ENTS.get(id);
  if (!e) throw new Error(`No hay ninguna entidad «${id}».`);
  // solo la capa: basta con reescribir el tipo de cada splat (no hace falta volver a colocarlo)
  if (Object.keys(cambio).every(k => k === 'capa')) {
    e.capa = cambio.capa;
    const S = protoDatos(e.proto).datos,
      D = G.D;
    for (let j = 0; j < e.n; j++) D[(ENT_POOL.i0 + e.i + j) * 16 + 11] = S[j * 16 + 11] + e.capa * 65536;
    tramoMarcar(e.i, e.n);
    entGuardarLuego(e.mapa);
    return e;
  }
  for (const k of ENT_CAMPOS) if (cambio[k] !== undefined) e[k] = k === 'pos' ? [...cambio[k]] : cambio[k];
  entEstampar(e);
  entFormar(e);
  G.marks = null;
  entGuardarLuego(e.mapa);
  return e;
}
function entBorrar(id, guardar = true) {
  const e = ENTS.get(id);
  if (!e) return false;
  entApagar(e);
  tramoSoltar(e.i, e.n);
  ENTS.delete(id);
  G.marks = null;
  if (guardar) entGuardarLuego(e.mapa);
  return true;
}
// las de un mapa, sin tocar lo guardado (al quitar el mapa)
function entBorrarMapa(mapa) {
  for (const e of [...ENTS.values()]) if (e.mapa === mapa) entBorrar(e.id, false);
}
// la más cercana a un punto (en el suelo), o null
function entCerca(x, z, max = 99) {
  let mejor = null,
    d0 = max;
  for (const e of ENTS.values()) {
    const d = Math.hypot(e.pos[0] - x, e.pos[2] - z);
    if (d < d0) [mejor, d0] = [e, d];
  }
  return mejor;
}

/* ---------------- choques ---------------- */
// la forma de la entidad en el mundo: cilindro { c: [x, z, r] } o caja girada { o: [x, z, cos, sen, hx, hz] }, con
// y0 (pie) y top (arriba); también un radio para descartar rápido
function entFormar(e) {
  const f = protoDatos(e.proto).choque;
  if (!f) return (e.forma = null);
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    k = e.escala,
    mundo = (x, z) => [e.pos[0] + c * x * k + s * z * k, e.pos[2] - s * x * k + c * z * k],
    y0 = e.pos[1],
    top = e.pos[1] + f.alto * k;
  if (f.cil) {
    const [x, z] = mundo(f.cil[0], f.cil[1]);
    e.forma = { c: [x, z, f.cil[2] * k], y0, top, rad: f.cil[2] * k };
  } else {
    const [x0, x1, z0, z1] = f.caja,
      [x, z] = mundo((x0 + x1) / 2, (z0 + z1) / 2),
      hx = ((x1 - x0) / 2) * k,
      hz = ((z1 - z0) / 2) * k;
    e.forma = { o: [x, z, c, s, hx, hz], y0, top, rad: Math.hypot(hx, hz) };
  }
}
// un punto del mundo en el espacio de la caja girada
const entLocal = (o, x, z) => {
  const dx = x - o[0],
    dz = z - o[1];
  return [o[2] * dx - o[3] * dz, o[3] * dx + o[2] * dz];
};
const entDentro = (f, x, z) => {
  if (f.c) return Math.hypot(x - f.c[0], z - f.c[1]) < f.c[2] * 0.9;
  const [u, v] = entLocal(f.o, x, z);
  return Math.abs(u) < f.o[4] && Math.abs(v) < f.o[5];
};
// lo más alto sobre lo que se puede estar de pie en (x, z), o null
function entSuelo(x, z, y) {
  let top = null;
  for (const e of ENTS.values()) {
    const f = e.forma;
    if (!f || !e.visible || Math.abs(x - e.pos[0]) > f.rad + 2 || Math.abs(z - e.pos[2]) > f.rad + 2) continue;
    if (y > f.top - 0.35 && entDentro(f, x, z) && (top === null || f.top > top)) top = f.top;
  }
  return top;
}
// empuja fuera de las entidades (r: el radio del personaje). Por encima (o por debajo) de una, no choca
function entChocar(nx, nz, y, r = 0.14) {
  for (const e of ENTS.values()) {
    const f = e.forma;
    if (!f || !e.visible || Math.abs(nx - e.pos[0]) > f.rad + 2 || Math.abs(nz - e.pos[2]) > f.rad + 2) continue;
    if (y >= f.top - 0.15 || y + 0.45 < f.y0) continue;
    if (f.c) {
      const dx = nx - f.c[0],
        dz = nz - f.c[1],
        d = Math.hypot(dx, dz),
        m = f.c[2] + r;
      if (d < m && d > 1e-4) {
        nx = f.c[0] + (dx / d) * m;
        nz = f.c[1] + (dz / d) * m;
      }
      continue;
    }
    const o = f.o,
      [u, v] = entLocal(o, nx, nz),
      hx = o[4] + r,
      hz = o[5] + r;
    if (Math.abs(u) >= hx || Math.abs(v) >= hz) continue;
    // sale por el lado más cercano y vuelve al mundo
    let a = u,
      b = v;
    if (hx - Math.abs(u) < hz - Math.abs(v)) a = Math.sign(u || 1) * hx;
    else b = Math.sign(v || 1) * hz;
    nx = o[0] + o[2] * a + o[3] * b;
    nz = o[1] - o[3] * a + o[2] * b;
  }
  return [nx, nz];
}

/* ---------------- guardar y cargar ---------------- */
// cada mapa guarda su lista en el navegador (isla-ents1-<mapa>). Formato con versión, para poder cambiarlo sin perderla
const ENT_VERSION = 1,
  entClave = mapa => 'isla-ents1-' + mapa,
  entGuardando = {};
let entCargando = false;
const r3 = v => Math.round(v * 1000) / 1000;
function entDatos(mapa) {
  return {
    version: ENT_VERSION,
    mapa,
    entidades: [...ENTS.values()]
      .filter(e => e.mapa === mapa)
      .map(e => ({
        id: e.id,
        proto: e.proto,
        pos: e.pos.map(r3),
        giro: r3(e.giro),
        escala: r3(e.escala),
        capa: e.capa,
        visible: e.visible
      }))
  };
}
function entGuardarLuego(mapa) {
  if (entCargando || entGuardando[mapa]) return;
  entGuardando[mapa] = setTimeout(() => {
    entGuardando[mapa] = 0;
    try {
      localStorage.setItem(entClave(mapa), JSON.stringify(entDatos(mapa)));
    } catch (e) {}
  }, 500);
}
// al cerrar la página, lo que estuviera pendiente se guarda ya
addEventListener('pagehide', () => {
  for (const mapa in entGuardando)
    if (entGuardando[mapa]) {
      clearTimeout(entGuardando[mapa]);
      entGuardando[mapa] = 0;
      try {
        localStorage.setItem(entClave(mapa), JSON.stringify(entDatos(mapa)));
      } catch (e) {}
    }
});
// pone las entidades de una lista (lo guardado o la de fábrica). Las que no se pueden poner se cuentan y se saltan
function entCargar(mapa, datos) {
  if (!datos || datos.version !== ENT_VERSION || !Array.isArray(datos.entidades))
    throw new Error('Eso no es una lista de entidades (versión ' + ENT_VERSION + ').');
  entBorrarMapa(mapa);
  entCargando = true;
  let fallos = 0;
  try {
    for (const d of datos.entidades)
      try {
        entCrear({ ...d, mapa });
        const n = +String(d.id).split('-').pop();
        if (n >= entSig) entSig = n + 1;
      } catch (e) {
        fallos++;
      }
  } finally {
    entCargando = false;
  }
  return fallos;
}
// al generar un mapa: lo guardado si lo hay; si no, la lista de fábrica
function entCargarMapa(mapa, fabrica) {
  let datos = null;
  try {
    datos = JSON.parse(localStorage.getItem(entClave(mapa)) || 'null');
  } catch (e) {}
  if (datos && datos.version === ENT_VERSION) return entCargar(mapa, datos);
  return entCargar(mapa, { version: ENT_VERSION, entidades: fabrica });
}
// vuelve a la lista de fábrica y olvida lo guardado
function entReiniciar(mapa, fabrica) {
  clearTimeout(entGuardando[mapa]); // (un guardado pendiente lo volvería a escribir)
  entGuardando[mapa] = 0;
  try {
    localStorage.removeItem(entClave(mapa));
  } catch (e) {}
  entCargar(mapa, { version: ENT_VERSION, entidades: fabrica });
}
