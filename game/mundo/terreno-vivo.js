/* ---- terreno: lo vivo de cada celda (cosas, agua, mobs) ----
   Lo que no es suelo ni pieza fija va en c.cosas, una lista de datos con id fijo que se pone en el mundo cuando la celda
   recibe sus splats (terVivosPoner, desde terrenoPaso) y se quita cuando los suelta (terVivosQuitar):
   - { tipo: 'ent', id, proto, x, z, dy, giro, escala }: una entidad (se puede mover, borrar, choca; si su prototipo
     trae luz o sonido, también). La altura sale del suelo más dy, como en las piezas.
   - { tipo: 'luz', id, x, z, dy, r, color, k, haz, parpadeo }: una luz suelta (ver vivoLuz en mundo/vivos.js).
   - { tipo: 'sonido', id, x, z, dy, clase, r, vol }: un sonido suelto (vivoSonido).
   - { tipo: 'mobs', id, mob, x, z, r, max, cada, opc }: un foco de mobs: mantiene hasta max mobs de ese tipo a menos
     de r, y repone cada uno cada «cada» segundos después de que muera, si el personaje no está mirando (lejos del
     foco). Los mobs de una celda que se va, se van con ella (y los que se meten en una celda sin cargar, también).
   El agua de las celdas (c.agua: su altura en cada punto) la generan los hilos con el suelo; aquí se anima su color
   cerca del personaje (terAguaPaso, como el de los charcos) y se mira si el personaje está dentro (terrenoMojado). */
// (c.vivos: lo puesto de cada cosa, { d: sus datos, e: su entidad (la de una cosa 'ent', o en el editor la marca de
// las demás), v: la luz, el sonido o el foco })
function terVivosPoner(T, c) {
  let n = 0;
  c.vivos = [];
  c.fallos = 0;
  for (const d of c.cosas || [])
    try {
      n += terCosaPoner(T, c, d);
    } catch (err) {
      c.fallos++;
    }
  return n;
}
// poner una cosa de una celda con splats; devuelve los splats que ocupa
const terCosaY = (T, d) => (terrenoAltura(T, d.x, d.z) ?? 0) + (d.dy || 0);
function terCosaPoner(T, c, d) {
  const p = [d.x, terCosaY(T, d), d.z],
    it = { d, e: null, v: null };
  if (d.tipo === 'ent')
    it.e = entCrear({
      proto: d.proto,
      pos: p,
      giro: d.giro || 0,
      giroX: d.giroX || 0,
      giroZ: d.giroZ || 0,
      escala: d.escala || 1,
      eje: d.eje || null,
      capa: d.capa || 0,
      visible: d.visible ?? true,
      id: `${T.nombre}/${d.id}`,
      guardar: false
    });
  else it.v = terVivoDe(T, c, d, p);
  c.vivos.push(it);
  if (it.e) it.e.cosa = { T, c, it };
  else if (ED.on) terMarca(T, c, it);
  return it.e ? it.e.n : 0;
}
// la luz, el sonido o el foco de una cosa
function terVivoDe(T, c, d, p) {
  if (d.tipo === 'luz') return vivoLuz(p, d);
  if (d.tipo === 'sonido') return vivoSonido(p, d);
  if (d.tipo === 'mobs') {
    if (!MOB_TIPOS[d.mob]) throw new Error(`No hay ningún mob «${d.mob}».`);
    const f = { T, c, d, p, mobs: new Set(), espera: 0, lleno: false, de: 'focos' };
    VIVOS.focos.add(f);
    return f;
  }
  throw new Error(`Cosa de tipo desconocido «${d.tipo}».`);
}
function terVivoQuitar(v) {
  if (!v) return;
  vivoQuitar(v);
  if (v.mobs)
    for (const id of v.mobs) {
      const m = MOBS.get(id);
      if (m) mobBorrar(m);
    }
}
function terVivosQuitar(T, c) {
  for (const it of c.vivos || []) {
    if (it.e) entBorrar(it.e.id, false);
    terVivoQuitar(it.v);
  }
  c.vivos = null;
}

/* ---------------- editar las cosas (desde el editor) ----------------
   Las entidades de las cosas llevan e.cosa = { T, c, it }: al cambiarlas (entCambiar) sus datos se ponen al día
   (terCosaSync) y al borrarlas se quitan de su celda (terCosaQuitar). Las luces, los sonidos y los focos no se ven:
   con el editor abierto cada uno tiene una marca (una entidad del editor, ed_marca_<tipo>) que se elige y se mueve
   como una entidad más. Cada cambio avisa al terreno (T.alEditar: el mundo lo apunta para guardarlo). */
function terMarca(T, c, it) {
  try {
    it.e = entCrear({
      proto: 'ed_marca_' + it.d.tipo,
      pos: [it.d.x, terCosaY(T, it.d), it.d.z],
      guardar: false,
      choca: false,
      id: `${T.nombre}/${it.d.id}`
    });
    it.e.cosa = { T, c, it };
    it.e.marca = true;
  } catch (err) {}
}
// poner o quitar las marcas de todas las cosas cargadas (al abrir y cerrar el editor)
function terMarcas(on) {
  for (const T of TERRENOS)
    for (const c of T.celdas.values())
      for (const it of c.vivos || []) {
        if (it.d.tipo === 'ent') continue;
        if (on && !it.e) terMarca(T, c, it);
        else if (!on && it.e) {
          const e = it.e;
          it.e = null;
          entBorrar(e.id, false);
        }
      }
}
// una cosa nueva desde el editor (la entidad o la marca), en la celda de pos (que tiene que tener splats). cosa: sus
// datos sin sitio (con id, si es para volver a ponerla al deshacer)
function terCosaCrear(cosa, pos) {
  const T = terrenoEn(pos[0], pos[2]),
    c = T && terCeldaEn(T, pos[0], pos[2]);
  if (!c || c.estado !== 'lista') throw new Error('Ahí no hay terreno cargado.');
  const d = JSON.parse(JSON.stringify(cosa));
  d.x = r3(pos[0]);
  d.z = r3(pos[2]);
  d.dy = r3(pos[1] - (terrenoAltura(T, pos[0], pos[2]) ?? pos[1]));
  if (!d.id || terCosaId(T, d.id)) d.id = terCosaIdNuevo(T, d);
  c.cosas.push(d);
  terCosaPoner(T, c, d);
  terCosaEditada(T, c);
  return c.vivos.at(-1).e;
}
// ¿hay ya una cosa con ese id en las celdas cargadas?
const terCosaId = (T, id) => ENTS.has(`${T.nombre}/${id}`);
function terCosaIdNuevo(T, d) {
  const base = d.tipo === 'ent' ? d.proto : d.tipo;
  let id;
  do id = `${base}-${Math.random().toString(36).slice(2, 8)}`;
  while (terCosaId(T, id));
  return id;
}
// los datos de una cosa al día con su entidad (tras moverla, girarla…); si pasa a otra celda, se va a ella
function terCosaSync(e) {
  const { T, it } = e.cosa,
    d = it.d;
  let c = e.cosa.c;
  d.x = r3(e.pos[0]);
  d.z = r3(e.pos[2]);
  d.dy = r3(e.pos[1] - (terrenoAltura(T, e.pos[0], e.pos[2]) ?? e.pos[1]));
  if (d.tipo === 'ent') {
    d.proto = e.proto;
    d.giro = r3(e.giro);
    for (const k of ['giroX', 'giroZ', 'capa']) {
      if (e[k]) d[k] = k === 'capa' ? e[k] : r3(e[k]);
      else delete d[k];
    }
    d.escala = r3(e.escala);
    if (e.eje) d.eje = e.eje.map(r3);
    else delete d.eje;
    if (e.visible === false) d.visible = false;
    else delete d.visible;
  } else if (it.v) {
    it.v.p[0] = e.pos[0];
    it.v.p[1] = e.pos[1];
    it.v.p[2] = e.pos[2];
  }
  const c2 = terCeldaEn(T, d.x, d.z);
  if (c2 && c2 !== c && c2.vivos) {
    c.cosas.splice(c.cosas.indexOf(d), 1);
    c.vivos.splice(c.vivos.indexOf(it), 1);
    terCosaEditada(T, c);
    c2.cosas.push(d);
    c2.vivos.push(it);
    if (it.v && it.v.c) it.v.c = c2;
    e.cosa.c = c = c2;
  }
  terCosaEditada(T, c);
}
// cambiar los datos de una cosa que no es entidad (luz, sonido, foco): se vuelve a poner con los nuevos
function terCosaCambiar(e, nuevos) {
  const { T, c, it } = e.cosa,
    d = it.d;
  for (const k of Object.keys(d)) if (!['tipo', 'id', 'x', 'z', 'dy'].includes(k)) delete d[k];
  for (const k in nuevos) if (!['tipo', 'id', 'x', 'z', 'dy'].includes(k)) d[k] = nuevos[k];
  terVivoQuitar(it.v);
  it.v = terVivoDe(T, c, d, [d.x, terCosaY(T, d), d.z]);
  terCosaEditada(T, c);
}
// borrada desde el editor: fuera de su celda
function terCosaQuitar(e) {
  const { T, c, it } = e.cosa;
  const k = c.cosas.indexOf(it.d);
  if (k >= 0) c.cosas.splice(k, 1);
  if (c.vivos) {
    const j = c.vivos.indexOf(it);
    if (j >= 0) c.vivos.splice(j, 1);
  }
  terVivoQuitar(it.v);
  terCosaEditada(T, c);
}
const terCosaEditada = (T, c) => {
  c.editada = true;
  terAvisar(T, c);
};
// tras esculpir: las cosas de unas celdas vuelven a quedar a su altura sobre el suelo nuevo
function terCosasAlSuelo(T, celdas) {
  for (const c of celdas)
    for (const it of c.vivos || []) {
      if (!it.e) continue;
      const y = terCosaY(T, it.d);
      if (Math.abs(y - it.e.pos[1]) < 1e-3) continue;
      it.e.sinSync = true;
      entCambiar(it.e.id, { pos: [it.e.pos[0], y, it.e.pos[2]] });
      it.e.sinSync = false;
      if (it.v) it.v.p[1] = y;
    }
}

/* ---------------- focos de mobs ---------------- */
// cada fotograma: reponer los que faltan (al cargar la celda, de uno en uno hasta llenarlo; después, solo con el
// personaje a más de r + 8 del foco)
function terFocosPaso(t) {
  if (mobsRedOn()) return; // (con online los pone el servidor: mobs-red.js)
  for (const f of VIVOS.focos) {
    const { d, p } = f,
      max = d.max ?? 3,
      r = d.r ?? 3;
    for (const id of f.mobs)
      if (!MOBS.has(id)) {
        f.mobs.delete(id);
        f.espera = Math.max(f.espera, t + (d.cada ?? 30));
      }
    if (f.mobs.size >= max || t < f.espera) continue;
    if (f.lleno && Math.hypot(hero.x - p[0], hero.z - p[2]) < r + 8) continue;
    const a = Math.random() * TAU,
      q = r * Math.sqrt(Math.random()),
      x = p[0] + Math.cos(a) * q,
      z = p[2] + Math.sin(a) * q,
      y = terrenoAltura(f.T, x, z);
    if (y === null || terrenoMojado(x, z)) continue;
    try {
      const m = mobCrear(d.mob, [x, y + 0.05, z], { ...(d.opc || {}) });
      m.foco = f;
      f.mobs.add(m.id);
    } catch (err) {
      f.espera = t + 5; // (sin sitio en el búfer: luego otra vez)
    }
    if (f.mobs.size >= max) f.lleno = true;
  }
}
// ¿está este mob en una celda de terreno sin splats? (entonces se quita: ver mobActualizar)
function terMobFuera(m) {
  const T = terrenoEn(m.pos[0], m.pos[2]);
  if (!T) return false;
  const c = terCeldaEn(T, m.pos[0], m.pos[2]);
  return !c || c.estado !== 'lista';
}

/* ---------------- agua ---------------- */
// los 7 tonos del agua ahora (de hondo a espuma): de día los azules suaves, al atardecer uno más claro, de noche los
// oscuros (como el río: ver actualizar/03-agua.part.js)
function terAguaColores() {
  const ad = G.aguaDia ?? 2;
  return [0, 1, 2, 3, 4, 5, 6].map(lv => (ad === 2 ? AGUA_DIA[lv] : PACK[WATER[Math.min(6, lv + (ad === 1 ? 1 : 0))]]));
}
// la altura del agua en (x, z) de una celda: bilineal entre las esquinas con agua (NaN si no hay)
function terAguaEn(T, c, x, z) {
  if (!c.agua) return NaN;
  const N = TER_N,
    P = N + 1,
    u = (x - T.x) / TER_PASO - c.cx * N,
    v = (z - T.z) / TER_PASO - c.cz * N,
    iu = Math.min(N - 1, Math.max(0, Math.floor(u))),
    iv = Math.min(N - 1, Math.max(0, Math.floor(v))),
    fu = clamp(u - iu, 0, 1),
    fv = clamp(v - iv, 0, 1),
    k = iu + iv * P,
    A = c.agua;
  let s = 0,
    sw = 0;
  const sumar = (a, w) => {
    if (a === a) {
      s += a * w;
      sw += w;
    }
  };
  sumar(A[k], (1 - fu) * (1 - fv));
  sumar(A[k + 1], fu * (1 - fv));
  sumar(A[k + P], (1 - fu) * fv);
  sumar(A[k + P + 1], fu * fv);
  return sw > 1e-6 ? s / sw : NaN;
}
// ¿hay agua de un terreno en (x, z) (más de 3 cm sobre el suelo)?
function terrenoMojado(x, z) {
  if (!TERRENOS.length) return false;
  const T = terrenoEn(x, z),
    c = T && terCeldaEn(T, x, z);
  if (!c || !c.agua) return false;
  const L = terAguaEn(T, c, x, z);
  return L === L && L - terrenoAltura(T, x, z) > 0.03;
}
// cada 2 fotogramas (desde 03-agua.part.js): el color del agua de las celdas cercanas, como el de los charcos (destellos
// que se mueven, anillos y el farolillo). Lo lejano se colorea una vez al llegar y al cambiar la hora
const TER_AGUA = { R: 16, dia: -1 };
function terAguaPaso(tw, rings, t) {
  const D = G.D,
    rows = G.stage.rows,
    ad = G.aguaDia ?? 2,
    cambio = ad !== TER_AGUA.dia,
    hx = hero.x,
    hz = hero.z,
    R = TER_AGUA.R,
    Rq = R * R;
  TER_AGUA.dia = ad;
  for (const T of TERRENOS)
    for (const c of T.celdas.values()) {
      if (c.estado !== 'lista' || !c.aguaN) continue;
      const x0 = T.x + c.cx * TER_CELDA,
        z0 = T.z + c.cz * TER_CELDA,
        dc = Math.hypot(Math.max(x0 - hx, 0, hx - x0 - TER_CELDA), Math.max(z0 - hz, 0, hz - z0 - TER_CELDA)),
        todo = !c.aguaVista || cambio;
      if (dc > R && !todo) continue;
      for (let j = 0; j < c.aguaN; j++) {
        const i = c.aguaI + j,
          o = i * 16,
          x = D[o],
          z = D[o + 2],
          dx = x - hx,
          dz = z - hz;
        if (!todo && dx * dx + dz * dz > Rq) continue;
        const h = (j * 0.618) % 1;
        let lv = D[o + 15] + (ad === 1 ? 1 : 0);
        if (Math.sin(x * 5.3 + tw * 1.7 + h * 6) * Math.sin(z * 4.1 - tw * 1.3) > 0.9) lv++;
        if (Math.sin(x * 2.1 + z * 1.7 - tw * 1.1 + h * 3) > 0.97) lv++;
        for (const r of rings) {
          const age = t - r.t0,
            rad = age * r.sp,
            ax = x - r.x,
            az = z - r.z;
          if (ax > rad + 0.1 || ax < -rad - 0.1 || az > rad + 0.1 || az < -rad - 0.1) continue;
          if (Math.abs(Math.hypot(ax, az) - rad) < 0.05 + age * 0.015) lv += Math.ceil(r.amp * (1 - age / r.life) * 2);
        }
        const ld = Math.hypot(dx, dz);
        if (ld < 0.28) lv += 2;
        else if (ld < 0.55 && ((x * 31 + z * 17 + tw * 6) | 0) % 3 === 0) lv += 1;
        if (lv > 6) lv = 6;
        const col = ad === 2 ? AGUA_DIA[lv] : PACK[WATER[lv]];
        if (D[o + 7] !== Math.fround(col)) {
          D[o + 7] = col;
          rows[i >> 9] = 1;
        }
      }
      c.aguaVista = true;
    }
}
