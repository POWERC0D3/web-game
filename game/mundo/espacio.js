/* ---- espacio: el trozo del búfer de splats que se reparte mientras juegas ----
   Al construir el mundo se reserva un espacio vacío (al final de construir/18-reservas-dinamicas.part.js, dentro del
   tramo que aparece poco a poco a tu alrededor). Mapas, entidades y el banco de terreno piden aquí sus tramos y los
   devuelven al quitarse; el gestor junta los huecos vecinos al devolverlos.
   - Los tramos grandes (un mapa, el banco y, más adelante, cada celda de terreno) piden fila: empiezan al principio de
     una fila de 512 splats y se toman del final del espacio. Así cada fila es de una sola cosa y su caja es pequeña: la
     ordenación salta las filas lejanas o fuera de la cámara sin mirarlas (ver engine/src/webgl/parallel-sort-worker.mjs).
   - Los pequeños (entidades) se toman del principio, para no partir los huecos grandes.
   Uso: i = espacioPedir(n, { fila: true }) → primer splat (o -1 si no cabe); espacioRecortar(i, n, m) deja solo los m
   primeros; espacioSoltar(i, n) los vacía (alfa 0) y los devuelve. */
const ESPACIO = { base: 240000, n: 0, i0: 0, libres: null }; // libres: [[inicio, largo], …] absolutos y ordenados
const FILA = 512;

function espacioHuecos() {
  if (!ESPACIO.libres) ESPACIO.libres = ESPACIO.n ? [[ESPACIO.i0, ESPACIO.n]] : [];
  return ESPACIO.libres;
}
function espacioPedir(n, { fila = false } = {}) {
  const L = espacioHuecos();
  if (n <= 0) return -1;
  if (!fila) {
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
  // desde el final: el último hueco donde quepa empezando en una fila
  for (let k = L.length - 1; k >= 0; k--) {
    const [h, hn] = L[k],
      i = Math.floor((h + hn - n) / FILA) * FILA;
    if (i < h) continue;
    const antes = i - h,
      despues = h + hn - (i + n),
      nuevos = [];
    if (antes) nuevos.push([h, antes]);
    if (despues) nuevos.push([i + n, despues]);
    L.splice(k, 1, ...nuevos);
    return i;
  }
  return -1;
}
// devolver sin tocar los splats (quien llama ya los ha vaciado o los va a vaciar)
function espacioDevolver(i, n) {
  if (n <= 0) return;
  const L = espacioHuecos();
  let k = 0;
  while (k < L.length && L[k][0] < i) k++;
  L.splice(k, 0, [i, n]);
  // junta con el de después y con el de antes si se tocan
  if (L[k + 1] && i + n === L[k + 1][0]) L.splice(k, 2, [i, n + L[k + 1][1]]);
  if (k > 0 && L[k - 1][0] + L[k - 1][1] === L[k][0]) L.splice(k - 1, 2, [L[k - 1][0], L[k - 1][1] + L[k][1]]);
}
function espacioSoltar(i, n) {
  if (i < 0 || n <= 0) return;
  const D = G.D;
  for (let j = i; j < i + n; j++) D[j * 16 + 3] = 0;
  espacioMarcar(i, n);
  espacioDevolver(i, n);
}
// de un tramo de n, quedarse con los m primeros (los de detrás, sin escribir, vuelven al espacio)
function espacioRecortar(i, n, m) {
  if (i >= 0 && m < n) espacioSoltar(i + m, n - m);
}
const espacioLibre = () => espacioHuecos().reduce((a, [, n]) => a + n, 0);
// marca las filas del tramo para que se vuelvan a subir a la gráfica
function espacioMarcar(i, n) {
  for (let r = i >> 9; r <= (i + n - 1) >> 9; r++) G.stage.rows[r] = 1;
}
