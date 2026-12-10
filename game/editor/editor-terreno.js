/* ---- editor: el terreno (T) ----
   Esculpe y pinta los terrenos por celdas (el banco, los mundos): con el ratón pulsado, cada fotograma da una
   pincelada en el círculo bajo el ratón, más fuerte en el centro (subir, bajar, suavizar, allanar a la altura de donde
   se empezó, pintar un material, poner o quitar agua: llena hasta un poco por encima de donde se empieza lo que queda por debajo). Shift hace lo contrario (bajar ↔ subir, quitar agua). Cambia
   los puntos de la rejilla (terPuntoPoner, en todas las celdas que los comparten) y pide rehacer las celdas cuyos
   splats los usan (terrenoEditado); al soltar, las cosas de esas celdas vuelven a su altura sobre el suelo nuevo. Un
   trazo entero es un paso de deshacer (lo de antes y lo de después de cada celda tocada). En un mundo, lo editado se
   guarda con «guardar mundo» (mundoGuardar: sus regiones). El círculo que se ve es un anillo de vóxeles que sigue el
   suelo. Teclas con la herramienta: 1–6 el modo, [ y ] el radio. */
ED.ter = {
  modo: 'subir',
  r: 3,
  fuerza: 1,
  mat: TER_MAT.tierra,
  prof: 0.3, // el agua queda a esta altura sobre el suelo de donde se empieza
  trazo: null,
  pos: null, // bajo el ratón: { T, p } o null
  infoT: 0
};
const TER_ED_MODOS = ['subir', 'bajar', 'suavizar', 'allanar', 'pintar', 'agua'];
const TER_ED_ANILLO = 48; // vóxeles del anillo
proto('ed_punto', 'editor', () => [edVox(0, 0, 0, 50, ED_VOX * 1.6)], { crudo: true, choque: false });

/* ---------------- dónde está el ratón ---------------- */
// la altura de un terreno en (x, z) solo con lo que ya se ve (sin pedir celdas nuevas), o null
function terEdAltura(T, x, z) {
  const u = (x - T.x) / TER_PASO,
    v = (z - T.z) / TER_PASO,
    cx = Math.floor(u / TER_N),
    cz = Math.floor(v / TER_N),
    c = T.celdas.get(terClave(cx, cz));
  if (!c || c.estado !== 'lista') return null;
  return terrenoAltura(T, x, z);
}
// el punto del terreno bajo el ratón: se avanza por el rayo hasta pasar bajo el suelo y se afina a la mitad
function terEdRayo(mx, my) {
  const ray = edRayo(mx, my);
  if (!ray || !TERRENOS.length) return null;
  const en = t => [ray.o[0] + ray.d[0] * t, ray.o[1] + ray.d[1] * t, ray.o[2] + ray.d[2] * t],
    bajo = t => {
      const [x, y, z] = en(t);
      for (const T of TERRENOS) {
        const h = terEdAltura(T, x, z);
        if (h !== null) return y <= h ? T : false;
      }
      return false;
    };
  let a = 0.2,
    T = null;
  for (let t = 0.2, i = 0; i < 1500 && t < 700; i++) {
    T = bajo(t);
    if (T) {
      let b = t;
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2;
        if (bajo(m)) b = m;
        else a = m;
      }
      const [x, , z] = en(b);
      return { T, p: [x, terEdAltura(T, x, z) ?? en(b)[1], z] };
    }
    a = t;
    t += Math.max(0.15, t * 0.006);
  }
  return null;
}

/* ---------------- pinceladas ---------------- */
// guardar cómo estaban las celdas de unos puntos (una vez por trazo), para deshacerlo
const terEdFotoDe = c => ({ alt: c.alt.slice(), mat: c.mat.slice(), agua: c.agua ? c.agua.slice() : null });
function terEdFoto(S, T, gu0, gu1, gv0, gv1) {
  const N = TER_N;
  for (let cz = Math.floor((gv0 - 1) / N); cz <= Math.floor(gv1 / N); cz++)
    for (let cx = Math.floor((gu0 - 1) / N); cx <= Math.floor(gu1 / N); cx++) {
      const c = T.celdas.get(terClave(cx, cz));
      if (c && c.alt && !S.antes.has(c)) S.antes.set(c, terEdFotoDe(c));
    }
}
// las celdas cuyos splats usan algún punto de [gu0, gu1] × [gv0, gv1] (su margen es de 2 puntos)
function terEdRehacer(T, gu0, gu1, gv0, gv1) {
  const N = TER_N,
    s = new Set();
  for (let cz = Math.ceil((gv0 - 2 - N) / N); cz <= Math.floor((gv1 + 2) / N); cz++)
    for (let cx = Math.ceil((gu0 - 2 - N) / N); cx <= Math.floor((gu1 + 2) / N); cx++) {
      const c = T.celdas.get(terClave(cx, cz));
      if (c && c.alt) s.add(c);
    }
  return s;
}
// una pincelada (dt: lo que ha durado el fotograma; las de subir, bajar, suavizar y allanar van por tiempo)
function terEdPincelada(dt) {
  const P = ED.ter,
    S = P.trazo,
    q = P.pos;
  if (!S || !q || q.T !== S.T) return;
  const T = S.T,
    p = q.p,
    r = P.r,
    gu0 = Math.ceil((p[0] - r - T.x) / TER_PASO),
    gu1 = Math.floor((p[0] + r - T.x) / TER_PASO),
    gv0 = Math.ceil((p[2] - r - T.z) / TER_PASO),
    gv1 = Math.floor((p[2] + r - T.z) / TER_PASO);
  terEdFoto(S, T, gu0 - 1, gu1 + 1, gv0 - 1, gv1 + 1);
  const ok = new Set(),
    modo = S.modo,
    k = P.fuerza * Math.min(dt, 0.05),
    alt = (gu, gv) => S.h.get(gu + ',' + gv) ?? terPunto(T, gu, gv, 'alt');
  for (let gv = gv0; gv <= gv1; gv++)
    for (let gu = gu0; gu <= gu1; gu++) {
      const d = Math.hypot(T.x + gu * TER_PASO - p[0], T.z + gv * TER_PASO - p[2]);
      if (d > r) continue;
      const f = 1 - d / r,
        w = f * f * (3 - 2 * f),
        h = alt(gu, gv);
      if (h === null || h === undefined) continue;
      let nh = h;
      if (modo === 'subir' || modo === 'bajar') nh = h + (modo === 'subir' ? 1 : -1) * k * w * 2.5;
      else if (modo === 'suavizar') {
        let s = 0,
          n = 0;
        for (const [a, b] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
          [0, 0]
        ]) {
          const v = alt(gu + a, gv + b);
          if (v !== null && v !== undefined) [s, n] = [s + v, n + 1];
        }
        nh = h + (s / n - h) * Math.min(1, k * w * 10);
      } else if (modo === 'allanar') nh = h + (S.nivel - h) * Math.min(1, k * w * 6);
      else if (modo === 'pintar') {
        if (w > 0.12 && terPunto(T, gu, gv, 'mat') !== P.mat) terPuntoPoner(T, gu, gv, 'mat', P.mat, ok);
        continue;
      } else if (modo === 'agua') {
        if (w < 0.08) continue;
        // (llena hasta su nivel lo que queda por debajo, sin pasar de 2,5 m de hondo: así no cuelga en las cuestas)
        const L = terCuantizar(S.nivel + P.prof);
        if (!S.quitar && (h >= L || L - h > 2.5)) continue;
        const v = S.quitar ? NaN : L,
          a = terPunto(T, gu, gv, 'agua');
        if (a === v || (a !== a && v !== v)) continue;
        terPuntoPoner(T, gu, gv, 'agua', v, ok);
        continue;
      }
      nh = clamp(nh, GY - 80, GY + 200);
      S.h.set(gu + ',' + gv, nh);
      const nq = terCuantizar(nh);
      if (nq !== terPunto(T, gu, gv, 'alt')) terPuntoPoner(T, gu, gv, 'alt', nq, ok);
    }
  if (!ok.size) return;
  for (const c of ok) S.tocadas.add(c);
  terrenoEditado(T, ok, terEdRehacer(T, gu0, gu1, gv0, gv1));
}
// el ratón con la herramienta de terreno: devuelve true si lo ha usado
function terEdRaton(tipo, ev) {
  const P = ED.ter;
  if (tipo === 'mover') {
    P.pos = terEdRayo(ev.clientX, ev.clientY);
    return !!P.trazo;
  }
  if (tipo === 'bajar') {
    if (ev.button !== 0) return false;
    P.pos = terEdRayo(ev.clientX, ev.clientY);
    if (!P.pos) return (edAviso('Aquí no hay terreno: la herramienta de terreno es para el banco y los mundos.'), true);
    const T = P.pos.T;
    let modo = P.modo;
    if (ev.shiftKey && modo === 'subir') modo = 'bajar';
    else if (ev.shiftKey && modo === 'bajar') modo = 'subir';
    P.trazo = {
      T,
      modo,
      quitar: modo === 'agua' && ev.shiftKey,
      nivel: P.pos.p[1],
      h: new Map(), // la altura sin redondear de cada punto tocado (las pinceladas son pequeñas)
      antes: new Map(),
      tocadas: new Set()
    };
    terEdPincelada(1 / 60);
    return true;
  }
  // soltar: el trazo entero, un paso de deshacer
  const S = P.trazo;
  P.trazo = null;
  if (!S) return false;
  terEdAcabar(S);
  return true;
}
function terEdAcabar(S) {
  const celdas = [];
  for (const [c, antes] of S.antes) {
    const despues = terEdFotoDe(c),
      igual = (a, b) => (!a && !b) || (a && b && a.every((v, k) => v === b[k] || (v !== v && b[k] !== b[k])));
    if (igual(antes.alt, despues.alt) && igual(antes.mat, despues.mat) && igual(antes.agua, despues.agua)) continue;
    celdas.push({ cx: c.cx, cz: c.cz, antes, despues });
  }
  if (!celdas.length) return;
  terCosasAlSuelo(S.T, S.tocadas);
  edApuntar({ tipo: 'terreno', id: S.modo, T: S.T.nombre, celdas });
  terEdInfo(true);
}
// deshacer o rehacer un trazo
function terEdAplicar(paso, alReves) {
  const T = TERRENOS.find(t => t.nombre === paso.T);
  if (!T) return edAviso('Ese terreno ya no está abierto.');
  const ok = new Set();
  for (const s of paso.celdas) {
    const c = T.celdas.get(terClave(s.cx, s.cz)),
      f = alReves ? s.antes : s.despues;
    if (!c || !c.alt) continue;
    c.alt.set(f.alt);
    c.mat.set(f.mat);
    c.agua = f.agua ? f.agua.slice() : null;
    c.formas = null;
    c.editada = true;
    ok.add(c);
  }
  terrenoEditado(T, ok);
  terCosasAlSuelo(T, ok);
  terEdInfo(true);
}

/* ---------------- cada fotograma ---------------- */
function terEdPaso(dt) {
  const P = ED.ter;
  if (ED.modo !== 'terreno') return;
  if (P.trazo && !ED.orb) terEdPincelada(dt);
  terEdInfo(false);
}
// el anillo: TER_ED_ANILLO vóxeles en el suelo, a la distancia del radio (pon: el de edDibujarPiezas)
function terEdDibujar(P, pon) {
  const q = ED.modo === 'terreno' && !ED.orb && ED.ter.pos,
    r = ED.ter.r,
    capa = ED.ter.trazo ? 2 : 0;
  for (let i = 0; i < TER_ED_ANILLO; i++) {
    const e = P['t' + i];
    if (!q) {
      pon(e, false);
      continue;
    }
    const a = (i / TER_ED_ANILLO) * TAU,
      x = q.p[0] + Math.cos(a) * r,
      z = q.p[2] + Math.sin(a) * r,
      y = terEdAltura(q.T, x, z) ?? q.p[1];
    pon(e, true, [x, y + 0.06, z], 0, null, 1, capa);
  }
}

/* ---------------- el panel (en el sitio del de propiedades) ---------------- */
function terPanelHtml() {
  const P = ED.ter,
    op = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`;
  return (
    '<div class="ed-props-t">terreno</div>' +
    '<div class="ed-props-s">clic y arrastra · Shift: al revés · 1–6: modo · [ ]: radio</div>' +
    `<label><span>modo</span><select data-t="modo">${TER_ED_MODOS.map((m, k) => op(m, `${k + 1} ${m}`, m === P.modo)).join('')}</select></label>` +
    `<label><span>radio</span><input type="number" step="0.5" min="0.5" max="16" data-t="r" value="${P.r}"></label>` +
    `<label><span>fuerza</span><input type="number" step="0.25" min="0.1" max="4" data-t="fuerza" value="${P.fuerza}"></label>` +
    `<label><span>material</span><select data-t="mat">${TER_MATS.map((m, k) => op(k, m.nombre, k === P.mat)).join('')}</select></label>` +
    `<label><span>agua</span><input type="number" step="0.1" min="0.05" max="3" data-t="prof" value="${P.prof}"><span class="ed-de">m</span></label>` +
    '<div class="ed-props-s" id="terInfo"></div>' +
    '<div class="ed-props-b"><button data-ta="guardar">guardar mundo</button></div>'
  );
}
// el mundo de lo que se mira: cuántas celdas editadas y si hay algo sin guardar (cada medio segundo)
function terEdInfo(ya) {
  const P = ED.ter,
    t = performance.now();
  if (!ya && t - P.infoT < 500) return;
  P.infoT = t;
  const el = document.getElementById('terInfo');
  if (!el) return;
  const W = mundoEn(ED.foco[0], ED.foco[2]),
    T = TERRENOS.find(T => terCeldaEnSi(T, ED.foco[0], ED.foco[2]));
  let txt;
  if (W) {
    const i = mundoInfo(W);
    txt = `mundo ${W.meta.nombre} · ${i.editadas} celdas editadas · ${i.sinGuardar ? `${i.sinGuardar} sin guardar` : 'guardado'}`;
  } else if (T) txt = `${T.nombre}: lo editado no se guarda (solo los mundos)`;
  else txt = 'aquí no hay terreno (/mundo para ver los mundos)';
  if (el.textContent !== txt) el.textContent = txt;
}
const terCeldaEnSi = (T, x, z) =>
  T.celdas.has(terClave(Math.floor((x - T.x) / TER_CELDA), Math.floor((z - T.z) / TER_CELDA)));
// guardar el mundo de lo que se mira (desde el panel y desde /mundo guardar)
async function terEdGuardar() {
  const W = mundoEn(ED.on ? ED.foco[0] : hero.x, ED.on ? ED.foco[2] : hero.z);
  if (!W) throw new Error('Aquí no hay ningún mundo que guardar.');
  const r = await mundoGuardar(W);
  terEdInfo(true);
  return `Mundo «${W.meta.nombre}» guardado (${r.regiones} regiones${r.como === 'carpeta' ? ', en la carpeta elegida' : ''}).`;
}
function terEdTecla(code) {
  const P = ED.ter;
  const n = /^Digit([1-6])$/.exec(code);
  if (n) P.modo = TER_ED_MODOS[n[1] - 1];
  else if (code === 'BracketLeft') P.r = Math.max(0.5, P.r - (P.r > 4 ? 1 : 0.5));
  else if (code === 'BracketRight') P.r = Math.min(16, P.r + (P.r >= 4 ? 1 : 0.5));
  else return false;
  edPropsRehacer();
  edAviso(`terreno: ${P.modo} · radio ${P.r}`);
  return true;
}
addEventListener('change', ev => {
  const k = ED.on && ev.target.dataset && ev.target.dataset.t;
  if (!k) return;
  const P = ED.ter,
    v = ev.target.value;
  if (k === 'modo') P.modo = v;
  else if (k === 'mat') P.mat = +v;
  else if (k === 'r') P.r = clamp(+v || 3, 0.5, 16);
  else if (k === 'fuerza') P.fuerza = clamp(+v || 1, 0.1, 4);
  else if (k === 'prof') P.prof = clamp(+v || 0.3, 0.05, 3);
});
addEventListener('click', ev => {
  const b = ED.on && ev.target.closest && ev.target.closest('[data-ta]');
  if (!b) return;
  b.blur();
  if (b.dataset.ta === 'guardar') {
    edAviso('Guardando…');
    terEdGuardar().then(edAviso, err => edAviso(err.message));
  }
});
