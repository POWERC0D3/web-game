/* ---- entidades: copias de los prototipos colocadas en el mundo ----
   Una entidad es { id, proto, pos, giro, escala, capa, visible } más sus datos de juego. Se dibuja copiando el
   prototipo (girado sobre el eje vertical, escalado y movido) a su tramo: un trozo del espacio reservado ENT_POOL
   (al final de construir/18-reservas-dinamicas.part.js, dentro del tramo que aparece poco a poco). El gestor de tramos
   reparte huecos y recupera los que se liberan, juntando los vecinos.
   Uso: entCrear({ proto: 'pino_2', pos: [x, y, z], giro, escala }) → entidad; entCambiar(id, { pos, giro… });
   entBorrar(id). Las entidades nunca escriben fuera de su tramo. */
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
    D[q + 11] = S[o + 11];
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
  G.marks = null;
  return e;
}
const ENT_CAMPOS = ['pos', 'giro', 'escala', 'capa', 'visible'];
function entCambiar(id, cambio) {
  const e = ENTS.get(id);
  if (!e) throw new Error(`No hay ninguna entidad «${id}».`);
  for (const k of ENT_CAMPOS) if (cambio[k] !== undefined) e[k] = k === 'pos' ? [...cambio[k]] : cambio[k];
  entEstampar(e);
  G.marks = null;
  return e;
}
function entBorrar(id) {
  const e = ENTS.get(id);
  if (!e) return false;
  entApagar(e);
  tramoSoltar(e.i, e.n);
  ENTS.delete(id);
  G.marks = null;
  return true;
}
// las de un mapa (al quitarlo)
function entBorrarMapa(mapa) {
  for (const e of [...ENTS.values()]) if (e.mapa === mapa) entBorrar(e.id);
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
