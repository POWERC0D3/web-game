/* ---- editor: barra de herramientas, biblioteca y panel de propiedades ----
   Barra (arriba a la izquierda): mover, girar, escalar y abrir la biblioteca.
   Biblioteca (B): los prototipos por categoría y los mobs, una entrada por familia (pino_1…pino_5 = «pino»: la
   variante, el color o el tamaño se eligen luego en el panel). Arrastrar uno al mundo lo pone bajo el ratón (se ve mientras
   lo arrastras; soltarlo fuera del mundo lo cancela); un clic sin arrastrar lo pone en el centro de la cámara.
   Propiedades (a la derecha): lo elegido en números (variante, posición, giro en x/y/z, escala, escala por ejes, capa,
   visible; de un mob, sus características y su vida); cada cambio se puede deshacer. */
// familias: el nombre sin lo que va tras el último «_» (pino_3 → pino, bombilla_roja → bombilla), en su categoría
const edFamilia = n => (n.includes('_') ? n.slice(0, n.lastIndexOf('_')) : n);
const edVariantes = n =>
  Object.values(PROTOS)
    .filter(p => p.cat === PROTOS[n].cat && edFamilia(p.nombre) === edFamilia(n))
    .map(p => p.nombre);
const edVarTexto = n => (n.includes('_') ? n.slice(n.lastIndexOf('_') + 1) : n);
let edPanelesHechos = false;
function edPaneles() {
  if (edPanelesHechos) return edBarra();
  edPanelesHechos = true;
  const barra = document.createElement('div');
  barra.className = 'ed-barra ed-panel';
  barra.innerHTML = [
    ['mover', 'G', 'mover'],
    ['girar', 'R', 'girar'],
    ['escalar', 'S', 'escalar'],
    ['pincel', 'P', 'pincel'],
    ['lib', 'B', 'biblioteca']
  ]
    .map(([k, t, n]) => `<button data-h="${k}" title="${n} (${t})"><i>${t}</i>${n}</button>`)
    .join('');
  barra.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    b.blur();
    if (b.dataset.h === 'lib') edBiblioteca();
    else edHerramienta(b.dataset.h);
  });
  const lib = document.createElement('div');
  lib.className = 'ed-lib ed-panel';
  lib.id = 'edLib';
  const props = document.createElement('div');
  props.className = 'ed-props ed-panel';
  props.id = 'edProps';
  edHudEl.append(barra, lib, props);
  edLibHacer(lib);
  edBarra();
}
function edBarra() {
  const lib = document.getElementById('edLib');
  document.querySelectorAll('#edHud .ed-barra button').forEach(b => {
    b.classList.toggle('on', b.dataset.h === 'lib' ? !!lib && !lib.hidden : b.dataset.h === ED.modo);
  });
}
function edBiblioteca() {
  const lib = document.getElementById('edLib');
  if (!lib) return;
  lib.hidden = !lib.hidden;
  edBarra();
}

/* ---------------- biblioteca ---------------- */
const ED_LIB_FUERA = ['editor', 'mob', 'pincel']; // (las piezas de los mobs salen como mobs enteros, abajo)
function edLibHacer(el) {
  let h = '';
  for (const cat of PROTO_CATS) {
    if (ED_LIB_FUERA.includes(cat)) continue;
    const fams = new Map();
    for (const p of Object.values(PROTOS))
      if (p.cat === cat && !fams.has(edFamilia(p.nombre))) fams.set(edFamilia(p.nombre), p.nombre);
    if (!fams.size) continue;
    h += `<div class="ed-lib-cat">${cat}</div>`;
    for (const [f, n] of fams) {
      const k = edVariantes(n).length;
      h += `<div class="ed-lib-it" data-proto="${n}">${f.replace(/_/g, ' ')}${k > 1 ? ` <small>×${k}</small>` : ''}</div>`;
    }
  }
  h += '<div class="ed-lib-cat">mobs</div>';
  for (const tipo in MOB_TIPOS) h += `<div class="ed-lib-it" data-mob="${tipo}">${tipo}</div>`;
  el.innerHTML = h;
  el.addEventListener('pointerdown', ev => {
    const it = ev.target.closest('.ed-lib-it');
    if (!it || ev.button !== 0) return;
    ev.preventDefault();
    const d = it.dataset,
      fant = document.createElement('div');
    fant.className = 'ed-lib-fant';
    fant.textContent = it.textContent;
    document.body.appendChild(fant);
    ED.lib = {
      // un mob sale con la primera opción de cada característica (luego se cambia en el panel)
      cosa: d.mob
        ? {
            mob: {
              tipo: d.mob,
              opc: Object.fromEntries((MOB_TIPOS[d.mob].props || []).map(p => [p.k, p.opciones[0][0]]))
            }
          }
        : { proto: d.proto },
      x0: ev.clientX,
      y0: ev.clientY,
      movido: false,
      id: null,
      fant
    };
    edLibMover(ev);
  });
}
const edEnPanel = ev => !!(ev.target && ev.target.closest && ev.target.closest('.ed-panel'));
// mientras se arrastra: un rótulo sigue al ratón y, sobre el mundo, la entidad ya se ve en su sitio
function edLibMover(ev) {
  const L = ED.lib;
  if (!L) return;
  L.fant.style.left = ev.clientX + 12 + 'px';
  L.fant.style.top = ev.clientY + 8 + 'px';
  if (Math.hypot(ev.clientX - L.x0, ev.clientY - L.y0) > 5) L.movido = true;
  const p = !edEnPanel(ev) && edSueloRaton(ev.clientX, ev.clientY);
  L.pos = p || null;
  if (!L.cosa.proto) return; // (un mob sale al soltarlo)
  if (p) {
    try {
      if (!L.id)
        // sin choque mientras se arrastra (si no, se subiría encima de sí mismo)
        L.id = entCrear({ proto: L.cosa.proto, pos: p, giro: 0, choca: false, guardar: false }).id;
      else entCambiar(L.id, { pos: p, visible: true });
    } catch (err) {
      edAviso(err.message);
      edLibAcabar(true);
    }
  } else if (L.id) entCambiar(L.id, { visible: false });
}
function edLibAcabar(cancelar) {
  const L = ED.lib;
  if (!L) return;
  ED.lib = null;
  L.fant.remove();
  let pos = L.pos;
  if (!L.movido) {
    // un clic: en el centro de la cámara
    const f = ED.foco;
    pos = [f[0], groundAt(f[0], f[2], f[1] + 2) ?? f[1], f[2]];
  }
  if (L.id) entBorrar(L.id, false); // (lo de arrastrar era una vista; se crea de verdad abajo, para poder deshacerlo)
  if (cancelar || !pos) return;
  edCrear(L.cosa.mob ? { mob: { ...L.cosa.mob, pos } } : { datos: { proto: L.cosa.proto, pos, giro: 0, escala: 1 } });
}
addEventListener('pointermove', edLibMover);
addEventListener('pointerup', () => edLibAcabar(false));
addEventListener('keydown', e => {
  if (e.code === 'Escape' && ED.lib) edLibAcabar(true);
});

/* ---------------- propiedades ---------------- */
let edPropsDe = null; // de quién está hecho el panel (para rehacerlo solo al cambiar de selección)
const ED_GRADOS = 180 / Math.PI;
function edProps() {
  const el = document.getElementById('edProps');
  if (!el) return;
  // con el pincel, sus opciones
  if (ED.modo === 'pincel') {
    el.hidden = false;
    if (edPropsDe !== 'pincel') el.innerHTML = pincelPanelHtml();
    edPropsDe = 'pincel';
    return;
  }
  const e = ENTS.get(ED.sel);
  el.hidden = !e;
  if (!e) return (edPropsDe = null);
  const de = e.id + '·' + e.proto;
  if (edPropsDe !== de) {
    edPropsDe = de;
    el.innerHTML = edPropsHtml(e);
  }
  // los valores (sin tocar el campo que se está escribiendo)
  const est = edEstado(e),
    pon = (k, v) => {
      const i = el.querySelector(`[data-k="${k}"]`);
      if (!i || i === document.activeElement) return;
      if (i.type === 'checkbox') i.checked = v;
      else i.value = v;
    };
  est.pos.forEach((v, a) => pon('p' + a, v.toFixed(2)));
  if (e.mob) {
    const m = e.mob;
    for (const p of edMobProps(m)) pon('m-' + p.k, m[p.k]);
    pon('vida', m.vida);
    pon('vidaMax', m.vidaMax);
    return;
  }
  pon('proto', est.proto);
  [est.giroX, est.giro, est.giroZ].forEach((g, a) => pon('g' + a, (g * ED_GRADOS).toFixed(1)));
  pon('escala', est.escala.toFixed(2));
  (est.eje || UNO3).forEach((v, a) => pon('e' + a, v.toFixed(2)));
  pon('capa', est.capa);
  pon('visible', est.visible);
}
function edPropsHtml(e) {
  const num = (k, paso) => `<input type="number" step="${paso}" data-k="${k}">`,
    fila = (n, campos) => `<label><span>${n}</span>${campos}</label>`,
    xyz = (pre, paso) => [0, 1, 2].map(a => num(pre + a, paso)).join(''),
    sel = (k, ops) =>
      `<select data-k="${k}">${ops.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
  if (e.mob) {
    const m = e.mob;
    return (
      `<div class="ed-props-t">${m.id}</div>` +
      `<div class="ed-props-s">mob ${m.tipo}</div>` +
      edMobProps(m)
        .map(p => fila(p.nombre, sel('m-' + p.k, p.opciones)))
        .join('') +
      fila('vida', num('vida', 1) + '<span class="ed-de">de</span>' + num('vidaMax', 1)) +
      fila('pos', xyz('p', 0.25)) +
      '<div class="ed-props-b"><button data-a="copiar">copiar</button><button data-a="borrar">borrar</button></div>'
    );
  }
  const vars = edVariantes(e.proto);
  return (
    `<div class="ed-props-t">${e.id}</div>` +
    `<div class="ed-props-s">${edFamilia(e.proto).replace(/_/g, ' ')} · ${protoDatos(e.proto).n} splats</div>` +
    (vars.length > 1
      ? fila(
          'variante',
          sel(
            'proto',
            vars.map(n => [n, edVarTexto(n)])
          )
        )
      : '') +
    fila('pos', xyz('p', 0.25)) +
    fila('giro °', xyz('g', 15)) +
    fila('escala', num('escala', 0.1)) +
    fila('ejes', xyz('e', 0.1)) +
    fila(
      'capa',
      `<select data-k="capa">${CAPAS.map((c, n) => `<option value="${n}">${n} ${c.nombre}</option>`).join('')}</select>`
    ) +
    fila('visible', '<input type="checkbox" data-k="visible">') +
    '<div class="ed-props-b"><button data-a="copiar">copiar</button><button data-a="borrar">borrar</button></div>'
  );
}
// un campo cambiado: todo el estado de nuevo desde el panel, aplicado y apuntado para deshacer
function edPropsCambio() {
  const el = document.getElementById('edProps'),
    e = ENTS.get(ED.sel);
  if (!el || !e) return;
  const v = k => {
      const i = el.querySelector(`[data-k="${k}"]`);
      return i.type === 'checkbox' ? i.checked : +i.value;
    },
    texto = k => el.querySelector(`[data-k="${k}"]`)?.value;
  // un mob: primero sus características y su vida (si cambian, puede rehacerse con otro id)
  if (e.mob) {
    const m = e.mob,
      antes = edMobEstado(m),
      est = {
        opc: Object.fromEntries(edMobProps(m).map(p => [p.k, texto('m-' + p.k)])),
        vida: Math.round(v('vida')) || 1,
        vidaMax: Math.round(v('vidaMax')) || 1
      };
    if (est.vida > est.vidaMax) est.vidaMax = est.vida; // (subir la vida por encima del máximo sube el máximo)
    if (JSON.stringify(est) !== JSON.stringify(antes)) {
      let ne;
      try {
        ne = edMobPoner(e, est);
      } catch (err) {
        edAviso(err.message);
        return edProps();
      }
      edApuntar({ tipo: 'mob', id: ne.id, antes, despues: edMobEstado(ne.mob) });
      return edHudInfo();
    }
  }
  const antes = edEstado(e),
    est = { ...antes, pos: [0, 1, 2].map(a => v('p' + a)) };
  if (!e.mob) {
    est.proto = texto('proto') || e.proto;
    const ang = a => (((v('g' + a) / ED_GRADOS) % TAU) + TAU) % TAU;
    [est.giroX, est.giro, est.giroZ] = [ang(0), ang(1), ang(2)];
    est.escala = clamp(v('escala') || 1, 0.05, 20);
    const q = [0, 1, 2].map(a => clamp(v('e' + a) || 1, 0.05, 20));
    est.eje = q.every(x => x === 1) ? null : q;
    est.capa = clamp(Math.round(v('capa')), 0, 15);
    est.visible = v('visible');
  }
  if (est.pos.some(x => !isFinite(x))) return edProps();
  try {
    edPoner(e, est);
  } catch (err) {
    edAviso(err.message);
    return edProps();
  }
  const despues = edEstado(e);
  if (JSON.stringify(despues) !== JSON.stringify(antes)) edApuntar({ tipo: 'cambiar', id: e.id, antes, despues });
  edHudInfo();
}
addEventListener('change', ev => {
  if (ED.on && ev.target.closest && ev.target.closest('#edProps')) edPropsCambio();
});
addEventListener('click', ev => {
  const b = ED.on && ev.target.closest && ev.target.closest('#edProps button');
  if (!b) return;
  b.blur();
  if (b.dataset.a === 'copiar') edCopiar();
  else if (b.dataset.a === 'borrar') edBorrarSel();
});
// Intro en un campo: lo da por bueno y devuelve las teclas al editor
addEventListener('keydown', ev => {
  if (ED.on && ev.key === 'Enter' && ev.target.closest && ev.target.closest('#edProps')) ev.target.blur();
});
