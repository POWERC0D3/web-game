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
function terVivosPoner(T, c) {
  let n = 0;
  c.vivos = [];
  c.fallos = 0;
  for (const d of c.cosas || []) {
    const p = [d.x, (terrenoAltura(T, d.x, d.z) ?? 0) + (d.dy || 0), d.z];
    try {
      if (d.tipo === 'ent') {
        const e = entCrear({
          proto: d.proto,
          pos: p,
          giro: d.giro || 0,
          escala: d.escala || 1,
          id: d.id ? `${T.nombre}/${d.id}` : undefined,
          guardar: false
        });
        c.vivos.push(e);
        n += e.n;
      } else if (d.tipo === 'luz') c.vivos.push(vivoLuz(p, d));
      else if (d.tipo === 'sonido') c.vivos.push(vivoSonido(p, d));
      else if (d.tipo === 'mobs') {
        if (!MOB_TIPOS[d.mob]) throw new Error(`No hay ningún mob «${d.mob}».`);
        const f = { T, c, d, p, mobs: new Set(), espera: 0, lleno: false, de: 'focos' };
        VIVOS.focos.add(f);
        c.vivos.push(f);
      } else throw new Error(`Cosa de tipo desconocido «${d.tipo}».`);
    } catch (err) {
      c.fallos++;
    }
  }
  return n;
}
function terVivosQuitar(T, c) {
  for (const v of c.vivos || []) {
    if (v.proto) entBorrar(v.id, false);
    else {
      vivoQuitar(v);
      if (v.mobs)
        for (const id of v.mobs) {
          const m = MOBS.get(id);
          if (m) mobBorrar(m);
        }
    }
  }
  c.vivos = null;
}

/* ---------------- focos de mobs ---------------- */
// cada fotograma: reponer los que faltan (al cargar la celda, de uno en uno hasta llenarlo; después, solo con el
// personaje a más de r + 8 del foco)
function terFocosPaso(t) {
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
