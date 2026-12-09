/* ---- editor: el pincel (P) ----
   Pinta un material (hierba, agua: ver mundo/pincel.js) en el suelo bajo el ratón: un círculo de radio ED.pincel.r que
   llena con una mancha cada celda de la rejilla PINCEL_PASO que caiga dentro (sin repetir celda). Con Shift (o con
   «borrar» en el panel) quita las manchas de ese material. Un trazo entero (pulsar, arrastrar y soltar) es un solo paso
   de deshacer. El círculo que se ve es una entidad del editor (ed_pincel) puesta en el suelo. */
ED.pincel = { mat: 'hierba', r: 1, borrar: false, trazo: null, pos: null };
// el círculo del pincel: un anillo de radio 1 en el suelo (se escala con el radio)
proto(
  'ed_pincel',
  'editor',
  () => {
    const L = [];
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * TAU;
      L.push([Math.sin(a), 0.03, Math.cos(a), 0.012, 0.012, 0.012, PACK[i % 8 < 5 ? 50 : 38], 2.6, 32]);
    }
    return L;
  },
  { crudo: true, choque: false }
);
// las manchas de un material cerca de un punto
const pincelManchas = (mat, x, z, r) =>
  [...ENTS.values()].filter(
    e => pincelMat(e.proto) === mat && Math.abs(e.pos[0] - x) <= r && Math.abs(e.pos[2] - z) <= r
  );
// una pincelada en p: llena (o vacía) las celdas del círculo
function pincelPintar(p) {
  const P = ED.pincel,
    T = P.trazo,
    M = PINCEL_MAT[P.mat],
    r = P.r,
    g = PINCEL_PASO;
  if (P.borrar || T.borrar) {
    for (const e of pincelManchas(P.mat, p[0], p[2], r + g)) {
      if (Math.hypot(e.pos[0] - p[0], e.pos[2] - p[2]) > r) continue;
      T.borrados.push(edDatos(e).datos);
      entBorrar(e.id);
    }
    return;
  }
  // las celdas ocupadas alrededor (por cualquier mancha de este material)
  const ya = new Set(
    pincelManchas(P.mat, p[0], p[2], r + g).map(e => Math.round(e.pos[0] / g) + ',' + Math.round(e.pos[2] / g))
  );
  for (let i = Math.floor((p[0] - r) / g); i <= Math.ceil((p[0] + r) / g); i++)
    for (let j = Math.floor((p[2] - r) / g); j <= Math.ceil((p[2] + r) / g); j++) {
      const x = i * g,
        z = j * g;
      if (Math.hypot(x - p[0], z - p[2]) > r || ya.has(i + ',' + j)) continue;
      const y = groundAt(x, z, p[1] + 1);
      if (y === null || y === undefined) continue;
      // un poco de azar (variante, giro, sitio) para que no se vea la rejilla
      const h = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1,
        v = 1 + Math.floor(h * M.variantes),
        sx = (((h * 7) % 1) - 0.5) * 2 * M.salto,
        sz = (((h * 13) % 1) - 0.5) * 2 * M.salto;
      try {
        const e = entCrear({ proto: `${P.mat}_${v}`, pos: [x + sx, y, z + sz], giro: h * TAU, choca: false });
        T.creados.push(edDatos(e).datos);
        ya.add(i + ',' + j);
      } catch (err) {
        edAviso(err.message);
        return;
      }
    }
}
// el ratón con el pincel: devuelve true si lo ha usado
function pincelRaton(tipo, ev) {
  const P = ED.pincel;
  if (tipo === 'mover') {
    P.pos = edSueloRaton(ev.clientX, ev.clientY);
    if (!P.trazo || !P.pos) return !!P.trazo;
    // una pincelada cada medio radio recorrido
    const u = P.trazo.ult;
    if (!u || Math.hypot(P.pos[0] - u[0], P.pos[2] - u[2]) > Math.max(0.2, P.r * 0.5)) {
      pincelPintar(P.pos);
      P.trazo.ult = P.pos;
    }
    return true;
  }
  if (tipo === 'bajar') {
    if (ev.button !== 0) return false;
    P.pos = edSueloRaton(ev.clientX, ev.clientY);
    P.trazo = { creados: [], borrados: [], borrar: ev.shiftKey, ult: P.pos };
    if (P.pos) pincelPintar(P.pos);
    return true;
  }
  // soltar: el trazo entero, un paso de deshacer
  const T = P.trazo;
  P.trazo = null;
  if (T && (T.creados.length || T.borrados.length)) {
    edApuntar({ tipo: 'trazo', id: P.mat, creados: T.creados, borrados: T.borrados });
    edAviso(
      T.creados.length ? `${P.mat}: ${T.creados.length} manchas` : `${P.mat}: quitadas ${T.borrados.length} manchas`
    );
  }
  return !!T;
}
// deshacer o rehacer un trazo
function pincelAplicar(paso, alReves) {
  const quitar = alReves ? paso.creados : paso.borrados,
    poner = alReves ? paso.borrados : paso.creados;
  for (const d of quitar) entBorrar(d.id);
  for (const d of poner)
    try {
      if (!ENTS.has(d.id)) entCrear({ ...d, choca: false });
    } catch (err) {
      edAviso(err.message);
    }
}
// el panel del pincel (en el sitio del de propiedades)
function pincelPanelHtml() {
  const P = ED.pincel;
  return (
    '<div class="ed-props-t">pincel</div>' +
    '<div class="ed-props-s">clic y arrastra para pintar · Shift: borrar</div>' +
    `<label><span>material</span><select data-p="mat">${Object.keys(PINCEL_MAT)
      .map(k => `<option value="${k}"${k === P.mat ? ' selected' : ''}>${PINCEL_MAT[k].nombre}</option>`)
      .join('')}</select></label>` +
    `<label><span>radio</span><input type="number" step="0.25" min="0.25" max="6" data-p="r" value="${P.r}"></label>` +
    `<label><span>borrar</span><input type="checkbox" data-p="borrar"${P.borrar ? ' checked' : ''}></label>`
  );
}
addEventListener('change', ev => {
  const i = ED.on && ev.target.dataset && ev.target.dataset.p;
  if (!i) return;
  const P = ED.pincel;
  if (i === 'mat') P.mat = ev.target.value;
  else if (i === 'r') P.r = clamp(+ev.target.value || 1, 0.25, 6);
  else if (i === 'borrar') P.borrar = ev.target.checked;
});
