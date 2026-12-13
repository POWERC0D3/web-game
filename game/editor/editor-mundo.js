/* ---- editor: lo del mundo (marcas de lo que no se ve, lista, capas, archivos, miniaturas) ----
   - Marcas: las luces, los sonidos y los focos de mobs de las celdas del terreno no se ven; con el editor abierto cada
     uno tiene una marca de vóxeles (ed_marca_<tipo>: ver terMarca en mundo/terreno-vivo.js) que se elige, se mueve,
     se copia y se borra como una entidad más, y cuyos datos se cambian en el panel (cada cambio, un paso de deshacer).
     Se ponen desde la biblioteca (sección «terreno»; un mob soltado en un terreno es un foco de un solo mob).
   - Lista (L): lo que se puede elegir, de lo más cercano a lo más lejano, con buscador. Clic elige y centra; Shift+clic
     añade a lo elegido; «todo» elige todo lo que sale. Guarda y carga las entidades del mapa en un JSON.
   - Capas (K): cuántas entidades hay en cada capa; el ojo las esconde mientras el editor está abierto (no cambia la
     capa) y el nombre elige todas las suyas.
   - Miniaturas: un dibujo de cada prototipo de la biblioteca, hecho a mano a partir de sus splats (sin el motor). */
const ED_COSAS = {
  luz: {
    nombre: 'luz',
    alto: 1.2, // (sale a esta altura sobre el suelo)
    datos: () => ({ tipo: 'luz', r: 3, color: [1, 0.78, 0.5], k: 1.2, parpadeo: 0 })
  },
  sonido: { nombre: 'sonido', alto: 0.3, datos: () => ({ tipo: 'sonido', clase: 'agua', r: 6, vol: 1 }) },
  mobs: {
    nombre: 'foco de mobs',
    alto: 0,
    datos: () => ({ tipo: 'mobs', mob: Object.keys(MOB_TIPOS)[0], opc: {}, max: 3, r: 3, cada: 30 })
  }
};

/* ---------------- las marcas ---------------- */
const ED_MV = 0.045; // vóxel de las marcas
// luz: una bombilla (un rombo de vóxeles amarillos con el centro blanco)
proto(
  'ed_marca_luz',
  'editor',
  () => {
    const L = [];
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++) {
          const d = Math.abs(i) + Math.abs(j) + Math.abs(k);
          if (d > 3 || (d < 3 && Math.abs(i) + Math.abs(k) < 2 && d > 1)) continue;
          L.push(edVox(i * ED_MV, j * ED_MV, k * ED_MV, d <= 1 ? 39 : d === 2 ? 32 : 31, ED_MV));
        }
    return L;
  },
  { crudo: true, choque: false }
);
// sonido: un altavoz (una caja, su bocina y dos ondas)
proto(
  'ed_marca_sonido',
  'editor',
  () => {
    const L = [],
      v = (i, j, k, c) => L.push(edVox(i * ED_MV, j * ED_MV, k * ED_MV, c, ED_MV));
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (let i = -2; i <= -1; i++) v(i, j, k, 22);
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (Math.abs(j) + Math.abs(k) < 4) v(0, j, k, 34);
    for (const [r, c] of [
      [3, 57],
      [5, 34]
    ])
      for (let a = -50; a <= 50; a += 14) {
        const w = (a * Math.PI) / 180;
        v(Math.round(Math.cos(w) * r), Math.round(Math.sin(w) * r), 0, c);
      }
    return L;
  },
  { crudo: true, choque: false }
);
// foco de mobs: un corro en el suelo y una calavera encima
proto(
  'ed_marca_mobs',
  'editor',
  () => {
    const L = [],
      v = (i, j, k, c) => L.push(edVox(i * ED_MV, j * ED_MV, k * ED_MV, c, ED_MV));
    for (let a = 0; a < 40; a++) {
      const w = (a / 40) * TAU;
      if (a % 4 < 3) L.push(edVox(Math.cos(w) * 0.4, 0.02, Math.sin(w) * 0.4, 28, ED_MV));
    }
    for (let i = -2; i <= 2; i++)
      for (let j = 5; j <= 9; j++)
        for (let k = -2; k <= 2; k++) {
          if (Math.abs(i) === 2 && Math.abs(k) === 2) continue;
          const ojo = k === 2 && j === 7 && Math.abs(i) === 1,
            boca = k === 2 && j === 5 && i === 0;
          v(i, j, k, ojo || boca ? 29 : j === 5 && Math.abs(i) === 2 ? 58 : 39);
        }
    return L;
  },
  { crudo: true, choque: false }
);

/* ---------------- el panel de una marca ---------------- */
// los datos de la cosa de una marca, sin sitio ni id (lo que cambia el panel)
function edCosaDatos(e) {
  const d = { ...e.cosa.it.d };
  for (const k of ['tipo', 'id', 'x', 'z', 'dy']) delete d[k];
  return JSON.parse(JSON.stringify(d));
}
const edHex = c =>
  '#' +
  c
    .map(v =>
      Math.round(clamp(v, 0, 1) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
function edCosaPanelHtml(e) {
  const d = e.cosa.it.d,
    num = (k, paso, v) => `<input type="number" step="${paso}" data-c="${k}" value="${v}">`,
    fila = (n, campos) => `<label><span>${n}</span>${campos}</label>`,
    sel = (k, ops, v) =>
      `<select data-c="${k}">${ops.map(([o, t]) => `<option value="${o}"${o === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`,
    xyz = ['p0', 'p1', 'p2'].map(k => `<input type="number" step="0.25" data-k="${k}">`).join('');
  let h = `<div class="ed-props-t">${e.id}</div><div class="ed-props-s">${ED_COSAS[d.tipo]?.nombre || d.tipo} · en la celda ${e.cosa.c.cx}, ${e.cosa.c.cz}</div>`;
  h += fila('pos', xyz);
  if (d.tipo === 'luz') {
    h +=
      fila('alcance', num('r', 0.5, d.r ?? 2)) +
      fila('fuerza', num('k', 0.1, d.k ?? 1)) +
      fila('color', `<input type="color" data-c="color" value="${edHex(d.color || [1, 0.78, 0.5])}">`) +
      fila('parpadeo', num('parpadeo', 0.05, d.parpadeo ?? 0)) +
      fila('haz', `<input type="checkbox" data-c="haz"${d.haz ? ' checked' : ''}>`);
  } else if (d.tipo === 'sonido') {
    h +=
      fila(
        'clase',
        sel(
          'clase',
          VIVO_CLASES.map(c => [c, c]),
          d.clase
        )
      ) +
      fila('alcance', num('r', 0.5, d.r ?? 6)) +
      fila('volumen', num('vol', 0.1, d.vol ?? 1));
  } else if (d.tipo === 'mobs') {
    const props = MOB_TIPOS[d.mob]?.props || [];
    h +=
      fila(
        'mob',
        sel(
          'mob',
          Object.keys(MOB_TIPOS)
            .filter(t => !MOB_TIPOS[t].fijo)
            .map(t => [t, t]),
          d.mob
        )
      ) +
      props
        .map(p => fila(p.nombre, sel('o-' + p.k, [['', 'al azar'], ...p.opciones], (d.opc || {})[p.k] ?? '')))
        .join('') +
      fila('cuántos', num('max', 1, d.max ?? 3)) +
      fila('radio', num('r', 0.5, d.r ?? 3)) +
      fila('cada', num('cada', 5, d.cada ?? 30) + '<span class="ed-de">s</span>');
  }
  return (
    h + '<div class="ed-props-b"><button data-a="copiar">copiar</button><button data-a="borrar">borrar</button></div>'
  );
}
// un campo de la marca cambiado: sus datos de nuevo, aplicados y apuntados para deshacer
function edCosaCambio(el) {
  const e = ENTS.get(ED.sel);
  if (!e || !e.marca) return;
  const antes = edCosaDatos(e),
    d = JSON.parse(JSON.stringify(antes)),
    q = k => el.querySelector(`[data-c="${k}"]`),
    n = (k, a, b, def) => clamp(isFinite(+q(k)?.value) && q(k)?.value !== '' ? +q(k).value : def, a, b);
  if (e.cosa.it.d.tipo === 'luz') {
    d.r = n('r', 0.2, 30, 2);
    d.k = n('k', 0, 5, 1);
    const h = q('color').value;
    d.color = [1, 3, 5].map(i => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 1000) / 1000);
    d.parpadeo = n('parpadeo', 0, 1, 0);
    if (q('haz').checked) d.haz = true;
    else delete d.haz;
  } else if (e.cosa.it.d.tipo === 'sonido') {
    d.clase = q('clase').value;
    d.r = n('r', 0.5, 60, 6);
    d.vol = n('vol', 0, 2, 1);
  } else {
    const mob = q('mob').value;
    d.opc = {};
    if (mob === antes.mob)
      for (const p of MOB_TIPOS[mob]?.props || []) {
        const v = q('o-' + p.k)?.value;
        if (v) d.opc[p.k] = v;
      }
    d.mob = mob;
    d.max = Math.round(n('max', 1, 20, 3));
    d.r = n('r', 0.5, 30, 3);
    d.cada = n('cada', 1, 3600, 30);
  }
  if (JSON.stringify(d) === JSON.stringify(antes)) return;
  try {
    terCosaCambiar(e, d);
  } catch (err) {
    edAviso(err.message);
    terCosaCambiar(e, antes);
    return edPropsRehacer();
  }
  edApuntar({ tipo: 'cosa', id: e.id, antes, despues: edCosaDatos(e) });
  edPropsRehacer();
}
addEventListener('change', ev => {
  if (ED.on && ev.target.dataset && ev.target.dataset.c) edCosaCambio(ev.target.closest('#edProps'));
});

/* ---------------- lista ---------------- */
const ED_LISTA = { q: '', firma: '', t: 0, max: 200 };
function edListaHacer(el) {
  el.innerHTML =
    '<div class="ed-lista-cab"><input type="text" data-l="q" placeholder="buscar…" spellcheck="false">' +
    '<button data-la="todo" title="elegir todo lo de la lista">todo</button></div>' +
    '<div class="ed-lista-b"><button data-la="exportar">guardar JSON</button>' +
    '<button data-la="importar">cargar JSON</button></div>' +
    '<div class="ed-lista-l" id="edListaL"></div>';
  el.addEventListener('input', ev => {
    if (ev.target.dataset.l !== 'q') return;
    ED_LISTA.q = sinTilde(ev.target.value.trim());
    edListaPintar(true);
  });
  el.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (b) {
      b.blur();
      if (b.dataset.la === 'todo') edListaTodo();
      else if (b.dataset.la === 'exportar') edJsonGuardar();
      else if (b.dataset.la === 'importar') edJsonCargar();
      return;
    }
    const it = ev.target.closest('.ed-lista-it');
    if (!it) return;
    const e = ENTS.get(it.dataset.id);
    if (!e) return;
    if (ev.shiftKey) edMultiCambiar(e.id);
    else {
      edSeleccionar(e.id);
      ED.foco = edCentro(e);
    }
    edListaPintar(true);
  });
  // Intro en el buscador: devuelve las teclas al editor
  el.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === 'Escape') ev.target.blur();
  });
}
const edNombre = e => (e.mob ? e.mob.id : e.id);
const edTipo = e => (e.mob ? 'mob ' + e.mob.tipo : e.marca ? e.cosa.it.d.tipo : e.proto);
// lo que sale en la lista: lo que se puede elegir y casa con lo buscado, de cerca a lejos
function edListaCosas() {
  const f = ED.foco,
    q = ED_LISTA.q,
    L = [];
  for (const e of ENTS.values()) {
    if (!edEditable(e)) continue;
    if (q && !sinTilde(edNombre(e) + ' ' + edTipo(e)).includes(q)) continue;
    L.push([e, Math.hypot(e.pos[0] - f[0], e.pos[2] - f[2])]);
  }
  return L.sort((a, b) => a[1] - b[1]);
}
function edListaPintar(forzar) {
  const el = document.getElementById('edListaL');
  if (!el || el.parentElement.hidden) return;
  const L = edListaCosas(),
    vis = L.slice(0, ED_LISTA.max),
    firma =
      vis.map(([e, d]) => e.id + ((d / 4) | 0)).join() + '|' + ED.sel + '|' + [...ED.multi].join() + '|' + L.length;
  if (!forzar && firma === ED_LISTA.firma) return;
  ED_LISTA.firma = firma;
  el.innerHTML =
    vis
      .map(([e, d]) => {
        const on = e.id === ED.sel ? ' on' : ED.multi.has(e.id) ? ' tb' : '';
        return `<div class="ed-lista-it${on}" data-id="${e.id}">${edNombre(e)}<small>${edTipo(e)} · ${d.toFixed(0)} m</small></div>`;
      })
      .join('') +
    (L.length > vis.length ? `<div class="ed-lista-mas">y ${L.length - vis.length} más lejos</div>` : '') +
    (!L.length ? '<div class="ed-lista-mas">nada</div>' : '');
}
function edListaPaso() {
  const t = performance.now();
  if (t - ED_LISTA.t < 600) return;
  ED_LISTA.t = t;
  edListaPintar(false);
}
function edListaTodo() {
  const L = edListaCosas().slice(0, ED_LISTA.max);
  if (!L.length) return;
  edElegirVarias(L.map(([e]) => e.id));
  edAviso(`Elegidas ${L.length} cosas.`);
  edListaPintar(true);
}

// elegir varias de una vez (la primera, la principal)
function edElegirVarias(ids) {
  edSeleccionar(ids[0]);
  for (const id of ids.slice(1)) {
    ED.multi.add(id);
    edResaltar(ENTS.get(id), true);
  }
  edHudInfo();
}

/* ---------------- capas ---------------- */
ED.capasOcultas = new Map(); // capa → su opacidad de antes (se devuelve al cerrar el editor)
function edCapasPintar() {
  const el = document.getElementById('edCapas');
  if (!el || el.hidden) return;
  const n = new Array(16).fill(0);
  for (const e of ENTS.values()) if (edEditable(e)) n[e.capa || 0]++;
  el.innerHTML =
    '<div class="ed-lista-s">el ojo: esconder mientras editas · el nombre: elegir todas</div>' +
    CAPAS.map(
      (c, k) =>
        `<div class="ed-capa"><input type="checkbox" data-cv="${k}"${ED.capasOcultas.has(k) ? '' : ' checked'} title="ver"><span data-ce="${k}">${k} ${c.nombre}</span><small>${n[k] || ''}</small></div>`
    ).join('');
}
function edCapasVer(on, k) {
  if (k === undefined) {
    // todas a la vista (al cerrar el editor)
    for (const [c, op] of ED.capasOcultas) CAPAS[c].opacidad = op;
    ED.capasOcultas.clear();
    return capasSubir();
  }
  if (on && ED.capasOcultas.has(k)) {
    CAPAS[k].opacidad = ED.capasOcultas.get(k);
    ED.capasOcultas.delete(k);
  } else if (!on && !ED.capasOcultas.has(k)) {
    ED.capasOcultas.set(k, CAPAS[k].opacidad);
    CAPAS[k].opacidad = 0;
  }
  capasSubir();
}
addEventListener('change', ev => {
  const k = ED.on && ev.target.dataset && ev.target.dataset.cv;
  if (k === undefined || k === false) return;
  edCapasVer(ev.target.checked, +k);
  ev.target.blur();
});
addEventListener('click', ev => {
  const s = ED.on && ev.target.closest && ev.target.closest('[data-ce]');
  if (!s) return;
  const k = +s.dataset.ce,
    L = [...ENTS.values()].filter(e => edEditable(e) && (e.capa || 0) === k);
  if (!L.length) return edAviso('No hay nada en la capa ' + k + '.');
  edElegirVarias(L.map(e => e.id));
  edAviso(`Elegidas ${L.length} cosas de la capa ${k}.`);
});

/* ---------------- guardar y cargar las entidades del mapa en un JSON ---------------- */
const edMapa = () => mapaEn(ED.foco[0], ED.foco[2]);
function edJsonGuardar() {
  const mapa = edMapa();
  if (MAPAS[mapa]?.mundo)
    return edAviso('En un mundo, lo puesto va con el mundo: «guardar mundo» en la herramienta de terreno (T).');
  const datos = entDatos(mapa),
    a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }));
  a.download = `entidades-${mapa}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  edAviso(`Guardadas ${datos.entidades.length} entidades de ${mapa}.`);
}
function edJsonCargar() {
  const mapa = edMapa();
  if (MAPAS[mapa]?.mundo) return edAviso('En un mundo, lo puesto se carga con el mundo.');
  const i = document.createElement('input');
  i.type = 'file';
  i.accept = '.json,application/json';
  i.onchange = async () => {
    try {
      edCargarDatos(mapa, JSON.parse(await i.files[0].text()));
    } catch (err) {
      edAviso(err.message);
    }
  };
  i.click();
}
// poner una lista de entidades en un mapa (lo de antes se va; no se puede deshacer)
function edCargarDatos(mapa, datos) {
  if (datos.mapa && datos.mapa !== mapa)
    throw new Error(`Ese archivo es del mapa «${datos.mapa}»: ve allí para cargarlo.`);
  edSeleccionar(null);
  const fallos = entCargar(mapa, datos);
  entGuardarLuego(mapa);
  ED.deshacer.length = ED.rehacer.length = 0; // (lo apuntado era de las de antes)
  edAviso(
    `Cargadas ${datos.entidades.length - fallos} entidades en ${mapa}${fallos ? ` (${fallos} no se pudieron)` : ''}.`
  );
}

/* ---------------- miniaturas de la biblioteca ---------------- */
// dibujar un prototipo en un lienzo: sus splats vistos desde arriba y delante, de atrás adelante, como cuadraditos
function edMiniatura(cv, nombre) {
  const p = protoDatos(nombre),
    D = p.datos,
    yaw = 0.65,
    pit = 0.5,
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pit),
    sp = Math.sin(pit),
    P = [];
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (let j = 0; j < p.n; j++) {
    const o = j * 16,
      a = D[o + 3];
    if (!(a > 0.02)) continue;
    const x = D[o],
      y = D[o + 1],
      z = D[o + 2],
      rx = x * cy - z * sy,
      rz = x * sy + z * cy,
      sx = rx,
      sv = -(y * cp - rz * sp),
      r = Math.sqrt(Math.max(D[o + 4], D[o + 8], D[o + 10], 1e-8));
    P.push([sx, sv, y * sp + rz * cp, r, D[o + 7], Math.min(1, a)]);
    x0 = Math.min(x0, sx - r);
    x1 = Math.max(x1, sx + r);
    y0 = Math.min(y0, sv - r);
    y1 = Math.max(y1, sv + r);
  }
  const g = cv.getContext('2d'),
    W = cv.width,
    k = (W - 2) / Math.max(x1 - x0, y1 - y0, 1e-3),
    ox = (W - (x1 - x0) * k) / 2,
    oy = (W - (y1 - y0) * k) / 2;
  g.clearRect(0, 0, W, W);
  P.sort((a, b) => a[2] - b[2]);
  for (const [sx, sv, , r, c, a] of P) {
    const s = Math.max(1, Math.round(r * 2 * k));
    g.globalAlpha = a;
    g.fillStyle = `rgb(${c % 256},${Math.floor(c / 256) % 256},${Math.floor(c / 65536) % 256})`;
    g.fillRect(Math.round(ox + (sx - x0) * k - s / 2), Math.round(oy + (sv - y0) * k - s / 2), s, s);
  }
  g.globalAlpha = 1;
}
// las de la biblioteca que faltan, unas pocas cada fotograma (hacer un prototipo puede costar)
function edMiniaturas() {
  const lib = document.getElementById('edLib');
  if (!lib || lib.hidden || edMiniaturas.va) return;
  const falta = [...lib.querySelectorAll('canvas[data-mini]:not([data-hecha])')];
  if (!falta.length) return;
  edMiniaturas.va = true;
  const paso = () => {
    const t0 = performance.now();
    while (falta.length && performance.now() - t0 < 6) {
      const cv = falta.shift();
      cv.dataset.hecha = '1';
      try {
        edMiniatura(cv, cv.dataset.mini);
      } catch (err) {}
    }
    if (falta.length && ED.on && !lib.hidden) requestAnimationFrame(paso);
    else edMiniaturas.va = false;
  };
  requestAnimationFrame(paso);
}
