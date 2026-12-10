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
// el giro de una entidad: R = Ry(giro)·Rx(giroX)·Rz(giroZ) (primero se tumba hacia los lados o hacia delante, luego se
// orienta en el suelo), en una matriz 3×3 por filas
function entRot(e) {
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    ca = Math.cos(e.giroX || 0),
    sa = Math.sin(e.giroX || 0),
    cb = Math.cos(e.giroZ || 0),
    sb = Math.sin(e.giroZ || 0),
    // Rx·Rz
    m = [cb, -sb, 0, ca * sb, ca * cb, -sa, sa * sb, sa * cb, ca];
  // Ry·(Rx·Rz), con Ry = [[c,0,s],[0,1,0],[-s,0,c]]
  return [
    c * m[0] + s * m[6],
    c * m[1] + s * m[7],
    c * m[2] + s * m[8],
    m[3],
    m[4],
    m[5],
    -s * m[0] + c * m[6],
    -s * m[1] + c * m[7],
    -s * m[2] + c * m[8]
  ];
}
// A = R·M: M escala (escala × eje [x, y, z], para aplastar y estirar) e inclina hacia delante con la altura (z += inclina·y)
function entMatriz(e) {
  const R = entRot(e),
    k = e.escala,
    ej = e.eje || UNO3,
    kx = k * ej[0],
    ky = k * ej[1],
    kz = k * ej[2],
    sh = k * (e.inclina || 0);
  // M = [[kx,0,0],[0,ky,0],[0,sh,kz]]
  return [
    R[0] * kx,
    R[1] * ky + R[2] * sh,
    R[2] * kz,
    R[3] * kx,
    R[4] * ky + R[5] * sh,
    R[5] * kz,
    R[6] * kx,
    R[7] * ky + R[8] * sh,
    R[8] * kz
  ];
}
// copia el prototipo a su tramo (capaVer: solo cómo se ve; el editor resalta así lo seleccionado)
function entEstampar(e) {
  const p = protoDatos(e.proto);
  splatsEstampar(p, ENT_POOL.i0 + e.i, entMatriz(e), e.pos, e.visible ? 1 : 0, (e.capaVer ?? e.capa) * 65536);
  tramoMarcar(e.i, p.n);
}
// copia los splats de un prototipo a partir del splat q0 de G.D: p' = A·p + pos y la forma de cada splat Σ' = A·Σ·Aᵀ
// (A: matriz 3×3 por filas; vis multiplica el alpha; capa va en los bits 16–19 del tipo). No marca las filas
function splatsEstampar(p, q0, A, pos, vis = 1, capa = 0) {
  const S = p.datos,
    D = G.D,
    [a00, a01, a02, a10, a11, a12, a20, a21, a22] = A,
    [px, py, pz] = pos;
  for (let j = 0; j < p.n; j++) {
    const o = j * 16,
      q = (q0 + j) * 16,
      x = S[o],
      y = S[o + 1],
      z = S[o + 2];
    D[q] = a00 * x + a01 * y + a02 * z + px;
    D[q + 1] = a10 * x + a11 * y + a12 * z + py;
    D[q + 2] = a20 * x + a21 * y + a22 * z + pz;
    D[q + 3] = S[o + 3] * vis;
    const xx = S[o + 4],
      xy = S[o + 5],
      xz = S[o + 6],
      yy = S[o + 8],
      yz = S[o + 9],
      zz = S[o + 10],
      // B = A·Σ
      b00 = a00 * xx + a01 * xy + a02 * xz,
      b01 = a00 * xy + a01 * yy + a02 * yz,
      b02 = a00 * xz + a01 * yz + a02 * zz,
      b10 = a10 * xx + a11 * xy + a12 * xz,
      b11 = a10 * xy + a11 * yy + a12 * yz,
      b12 = a10 * xz + a11 * yz + a12 * zz,
      b20 = a20 * xx + a21 * xy + a22 * xz,
      b21 = a20 * xy + a21 * yy + a22 * yz,
      b22 = a20 * xz + a21 * yz + a22 * zz;
    // Σ' = B·Aᵀ
    D[q + 4] = b00 * a00 + b01 * a01 + b02 * a02;
    D[q + 5] = b00 * a10 + b01 * a11 + b02 * a12;
    D[q + 6] = b00 * a20 + b01 * a21 + b02 * a22;
    D[q + 7] = S[o + 7];
    D[q + 8] = b10 * a10 + b11 * a11 + b12 * a12;
    D[q + 9] = b10 * a20 + b11 * a21 + b12 * a22;
    D[q + 10] = b20 * a20 + b21 * a21 + b22 * a22;
    D[q + 11] = S[o + 11] + capa; // (la capa, en los bits 16–19: ver visual/capas.js)
    D[q + 12] = S[o + 12]; // (la marca del prototipo: agua…)
    D[q + 13] = D[q + 14] = D[q + 15] = 0;
  }
}
const UNO3 = [1, 1, 1];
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
  giroX = 0,
  giroZ = 0,
  escala = 1,
  capa = 0,
  visible = true,
  id,
  mapa = mapaEn(pos[0], pos[2]),
  eje = null,
  inclina = 0,
  guardar = true,
  choca = true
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
    giroX, // (tumbada hacia un lado o hacia delante; los choques siguen siendo los de su huella en el suelo)
    giroZ,
    escala,
    capa,
    visible,
    mapa,
    i,
    n: p.n,
    eje,
    inclina,
    guardar, // false: no va a lo guardado del mapa (los mobs)
    choca
  };
  ENTS.set(e.id, e);
  entEstampar(e);
  entFormar(e);
  G.marks = null;
  if (guardar) entGuardarLuego(e.mapa);
  return e;
}
// moverla y deformarla cada fotograma (mobs): solo se vuelve a dibujar, sin choques ni guardar
function entPose(e, pos, giro, eje, inclina = 0) {
  e.pos[0] = pos[0];
  e.pos[1] = pos[1];
  e.pos[2] = pos[2];
  e.giro = giro;
  e.eje = eje;
  e.inclina = inclina;
  entEstampar(e);
}
const ENT_CAMPOS = ['proto', 'pos', 'giro', 'giroX', 'giroZ', 'escala', 'eje', 'capa', 'visible'];
function entCambiar(id, cambio) {
  const e = ENTS.get(id);
  if (!e) throw new Error(`No hay ninguna entidad «${id}».`);
  // otro prototipo (otra variante): otro tramo del tamaño del nuevo; el resto (sitio, giro, escala…) se queda
  if (cambio.proto !== undefined && cambio.proto !== e.proto) {
    const p = protoDatos(cambio.proto),
      i = tramoPedir(p.n);
    if (i < 0) throw new Error(`No queda espacio para «${cambio.proto}» (${p.n} splats; libres ${tramoLibre()}).`);
    entApagar(e);
    tramoSoltar(e.i, e.n);
    Object.assign(e, { proto: cambio.proto, i, n: p.n });
  }
  // solo la capa: basta con reescribir el tipo de cada splat (no hace falta volver a colocarlo)
  if (Object.keys(cambio).every(k => k === 'capa')) {
    e.capa = cambio.capa;
    const S = protoDatos(e.proto).datos,
      D = G.D;
    for (let j = 0; j < e.n; j++) D[(ENT_POOL.i0 + e.i + j) * 16 + 11] = S[j * 16 + 11] + e.capa * 65536;
    tramoMarcar(e.i, e.n);
    if (e.guardar) entGuardarLuego(e.mapa);
    return e;
  }
  for (const k of ENT_CAMPOS) if (cambio[k] !== undefined) e[k] = Array.isArray(cambio[k]) ? [...cambio[k]] : cambio[k];
  entEstampar(e);
  entFormar(e);
  G.marks = null;
  if (e.guardar) entGuardarLuego(e.mapa);
  return e;
}
function entBorrar(id, guardar = true) {
  const e = ENTS.get(id);
  if (!e) return false;
  entApagar(e);
  tramoSoltar(e.i, e.n);
  ENTS.delete(id);
  G.marks = null;
  if (guardar && e.guardar) entGuardarLuego(e.mapa);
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
  const f = e.choca ? protoDatos(e.proto).choque : null;
  if (!f) return (e.forma = null);
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    q = e.eje || UNO3, // (escala por ejes)
    kx = e.escala * q[0],
    kz = e.escala * q[2],
    mundo = (x, z) => [e.pos[0] + c * x * kx + s * z * kz, e.pos[2] - s * x * kx + c * z * kz],
    y0 = e.pos[1],
    top = e.pos[1] + f.alto * e.escala * q[1];
  if (f.cil) {
    const [x, z] = mundo(f.cil[0], f.cil[1]),
      r = f.cil[2] * Math.max(kx, kz);
    e.forma = { c: [x, z, r], y0, top, rad: r };
  } else {
    const [x0, x1, z0, z1] = f.caja,
      [x, z] = mundo((x0 + x1) / 2, (z0 + z1) / 2),
      hx = ((x1 - x0) / 2) * kx,
      hz = ((z1 - z0) / 2) * kz;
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
      .filter(e => e.mapa === mapa && e.guardar)
      .map(e => ({
        id: e.id,
        proto: e.proto,
        pos: e.pos.map(r3),
        giro: r3(e.giro),
        ...(e.giroX ? { giroX: r3(e.giroX) } : {}),
        ...(e.giroZ ? { giroZ: r3(e.giroZ) } : {}),
        escala: r3(e.escala),
        capa: e.capa,
        visible: e.visible,
        ...(e.eje ? { eje: e.eje.map(r3) } : {})
      })),
    // los ids de la lista de fábrica de ahora: al cargar, lo que se haya añadido a la fábrica después también sale
    fabrica: MAPAS[mapa] && MAPAS[mapa].entidades ? MAPAS[mapa].entidades().map(d => d.id) : undefined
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
  if (datos && datos.version === ENT_VERSION) {
    const vistas = new Set(datos.fabrica || datos.entidades.map(d => d.id));
    datos.entidades.push(...fabrica.filter(d => !vistas.has(d.id)));
    return entCargar(mapa, datos);
  }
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
