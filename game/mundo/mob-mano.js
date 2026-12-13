// La Mano del Meridiano. La muñeca es el pivote común de la palma, los dedos y el reloj.
const manoSuave = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const manoRampa = (t, a, b) => manoSuave((t - a) / (b - a));
const manoLerp = (p, q, t) => p.map((x, i) => x + (q[i] - x) * t);
const manoSol = [PA.laton4, PA.perg1, PA.florAmarillaLuz],
  manoAlerta = [PA.peraRosa, PA.pera3, PA.perg1];
function manoPose(m, reloj) {
  const e = m?.est,
    t = m?.t || 0;
  const muere = e === 'derrumbe',
    cae = muere ? manoRampa(t, 2.15, 3.35) : 0;
  const peso = (tipo, a, b, c) => (e === tipo ? manoRampa(t, 0, a) * (1 - manoRampa(t, b, c)) : 0);
  const pinza = peso('laser', 1, 2.64, 3.48),
    apunta = peso('salva', 0.77, 2.46, 3.4);
  const golpe = peso('palmazo', 1.22, 1.52, 2.7);
  const agarra = peso('presa', 0.78, 1.55, 2.38);
  const abierto = peso('eclipse', 1.28, 2.48, 3.29);
  const giroBase = 0.16 * Math.sin(0.51 * reloj);
  const k = !m || e === 'quieto' ? 0 : e === 'despertar' ? manoRampa(t, 0, 1.7) : 1;
  const giro = giroBase + k * Math.atan2(Math.sin((m?.giro || 0) - giroBase), Math.cos((m?.giro || 0) - giroBase));
  // El puño intenta retener el núcleo, cede y se abre al tocar tierra.
  const soltar = muere ? manoRampa(t, 1.52, 2.52) : 0;
  const retuerce = muere ? Math.sin(t * 7.4) * Math.exp(-t * 1.35) + 0.58 * Math.sin(Math.PI * soltar) : 0;
  const hunde = muere && t > 3.35 ? Math.sin((t - 3.35) * 15) * Math.exp(-8 * (t - 3.35)) : 0;
  const alza = e === 'palmazo' ? manoRampa(t, 0, 0.8) * (1 - manoRampa(t, 0.86, 1.22)) : 0;
  const impacto = e === 'palmazo' ? manoRampa(t, 0.86, 1.22) * (1 - manoRampa(t, 1.52, 2.7)) : 0;
  const rebote = e === 'palmazo' && t > 1.22 ? Math.sin((t - 1.22) * 16) * Math.exp(-(t - 1.22) * 5) : 0;
  const inclina =
    -0.18 * rebote +
    -0.094 * Math.sin(reloj * 0.76) * (1 - cae) +
    pinza * (0.14 - 0.13 * manoRampa(t, 2.55, 2.66) * (1 - manoRampa(t, 2.66, 3.15))) +
    2.21 * apunta +
    2.31 * impacto -
    0.48 * alza +
    1.66 * agarra +
    0.46 * abierto +
    0.32 * retuerce -
    0.97 * cae +
    0.06 * hunde;
  const balanceo =
    0.052 * Math.sin(0.76 * reloj + 0.7) * (1 - cae) +
    0.31 * retuerce -
    0.24 * abierto * Math.sin(t * 3.74) +
    0.08 * golpe;
  const baja = 1.25 * impacto + 1.12 * agarra + 1.91 * cae - 0.14 * hunde;
  return {
    e,
    t,
    giro: giro * (1 - soltar),
    inclina,
    balanceo,
    baja,
    muere,
    cae,
    pinza,
    apunta,
    agarra,
    abierto,
    impacto
  };
}
function manoDedos(P, punto, posar, reloj) {
  let indice;
  for (let i = 0; i < 5; i++) {
    const pulgar = i === 4,
      x = [-1.12, -0.38, 0.38, 1.12, -1.18][i],
      l = [1, 1.12, 1.06, 0.84, 1][i];
    let orig = pulgar ? [x, 0.74, 0.34] : [x, 2.37, 0.04];
    let a = punto(hueEnMano(orig));
    for (let j = 0; j < 3; j++) {
      // La flexión viaja desde el meñique hasta el índice y desde los nudillos hasta las puntas.
      const retraso = (pulgar ? 0.055 : (3 - i) * 0.024) + j * 0.034;
      const gesto = P.muere ? P : manoPose({ est: P.e, t: Math.max(0, P.t - retraso) }, reloj);
      const cierre = P.muere
        ? 0.67 * manoRampa(P.t, retraso, 0.78 + retraso) * (1 - manoRampa(P.t, 1.32 + retraso, 2.48 + retraso))
        : gesto.agarra * 0.9 + (i === 0 || pulgar ? 0 : gesto.apunta);
      let delta = pulgar
        ? [
            [-0.78, 0.53, 0.45],
            [-0.29, 0.71, 0.71],
            [0.32, 0.42, 0.55]
          ][j]
        : [
            [x * 0.28 * l, 1.22 * l, 0.25],
            [x * 0.15 * l, 0.7 * l, 0.65],
            [x * 0.05 * l, 0.28 * l, 0.67]
          ][j];
      const largo = Math.hypot(...delta);
      const mezclar = (v, k) => {
        if (!k) return;
        const d = manoLerp(delta, v, k),
          norm = Math.hypot(...d) || 1;
        delta = d.map(q => (q * largo) / norm);
      };
      mezclar(pulgar ? [-0.1, 0.62, 0.9] : [-x * 0.52, 0.24, 0.98], gesto.pinza);
      mezclar(
        pulgar ? [-0.93, 0.15, 0.07] : [0.04, 0.98, 0],
        Math.max(gesto.apunta, gesto.abierto, gesto.impacto, P.cae)
      );
      mezclar(
        pulgar
          ? [0.65, 0.53, 0.43]
          : [
              [0, 0.03, 1],
              [0, -1, 0.12],
              [0, -0.36, -0.87]
            ][j],
        cierre
      );
      if (P.cae) mezclar(pulgar ? [-0.82, 0.46, 0.03] : [x * 0.13, 1, j === 2 ? -0.12 : 0.035], P.cae);
      const flexion =
        (0.055 + 0.036 * j) *
        Math.sin(reloj * 1.52 + i * 0.66 - j * 0.29) *
        (1 - P.cae) *
        (1 - 0.88 * Math.max(cierre, gesto.apunta, gesto.pinza, P.impacto));
      const co = Math.cos(flexion),
        si = Math.sin(flexion);
      [delta[1], delta[2]] = [delta[1] * co - delta[2] * si, delta[1] * si + delta[2] * co];
      orig = orig.map((v, k) => v + delta[k]);
      const b = punto(hueEnMano(orig)),
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        dz = b[2] - a[2],
        r = pulgar ? 1.27 : 1;
      posar('f-' + (i * 3 + j), a, Math.atan2(dx, dz), Math.atan2(Math.hypot(dx, dz), dy), 0, [
        r,
        Math.hypot(dx, dy, dz) / 0.8,
        r
      ]);
      a = b;
    }
    if (!i) indice = a;
  }
  return indice;
}
// La trayectoria parte siempre del hueco de la palma y vuelve a él al terminar el gesto.
function manoDueto(P, p, punto, base, indice, alto, premio, descenso) {
  const { e, t } = P;
  const local = (x, y, z) => [
    base[0] + x * Math.cos(P.giro) + z * Math.sin(P.giro),
    base[1] + y,
    base[2] + z * Math.cos(P.giro) - x * Math.sin(P.giro)
  ];
  if (P.muere) {
    const vuelo = manoLerp(p, alto, manoRampa(t, 1.28, 2.52));
    const a = descenso * TAU;
    const q = manoLerp(vuelo, premio, descenso);
    q[0] += Math.sin(a) * 1.22;
    q[2] += (1 - Math.cos(a)) * 0.53;
    return q;
  }
  if (e === 'laser') {
    const golpe = manoRampa(t, 2.55, 2.63) * (1 - manoRampa(t, 2.63, 3.04));
    return manoLerp(p, punto(hueEnMano([0, 2.9, 2.74 - 0.48 * golpe])), P.pinza);
  }
  if (e === 'palmazo') {
    // La palma impulsa el orbe; éste raspa la cresta de la onda antes de volver.
    const lanzar = manoRampa(t, 0.72, 1.25),
      rebote = manoRampa(t, 1.22, 2.68);
    const q = local(
      -1.5 * Math.sin(Math.PI * rebote),
      6.6 - 5.22 * lanzar + 4.8 * Math.sin(Math.PI * rebote),
      1 + 3.35 * lanzar + 2.6 * Math.sin(rebote * TAU)
    );
    return manoLerp(p, q, manoRampa(t, 0.12, 0.76) * (1 - manoRampa(t, 2, 2.85)));
  }
  if (e === 'salva') {
    const a = ((t - 1.15) * TAU) / 0.58;
    const q = local(1.7 * Math.cos(a), 4.6 + 0.77 * Math.sin(a), 2.2);
    return manoLerp(p, manoLerp(q, indice, 0.36), P.apunta);
  }
  if (e === 'presa') {
    const a = t * 3.2;
    return manoLerp(p, local(2 * Math.cos(a), 3.35 + 0.64 * Math.cos(2 * a), 2.8 + 1.6 * Math.sin(a)), P.agarra);
  }
  if (e === 'eclipse') {
    const a = t * 3.74;
    return manoLerp(p, local(2.42 * Math.sin(a), 5.4 + 1.73 * Math.cos(a), 2.8), P.abierto);
  }
  return p;
}
// Muestrear una vez la piel ya transformada. Celdas de 12,5 cm con margen para el pie.
function manoRelieve(base) {
  const h = new Float32Array(128 * 128).fill(-Infinity),
    D = G.D;
  for (const id of ['mano', 'palma', ...Array.from({ length: 15 }, (_, i) => 'f-' + i)]) {
    const e = ENTS.get('huer-' + id);
    if (!e) continue;
    for (let i = e.i * 16; i < (e.i + e.n) * 16; i += 16) {
      const x = Math.floor((D[i] - base[0]) * 8) + 64,
        z = Math.floor((D[i + 2] - base[2]) * 8) + 64;
      if (x < 1 || z < 1 || x >= 127 || z >= 127) continue;
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const celda = x + j + (z + k) * 128;
          h[celda] = Math.max(h[celda], D[i + 1] + 0.045 - 0.07 * (j * j + k * k));
        }
    }
  }
  return { base, h };
}
function manoPiso(apoyo, x, z) {
  if (!apoyo) return null;
  const i = Math.floor((x - apoyo.base[0]) * 8) + 64,
    j = Math.floor((z - apoyo.base[2]) * 8) + 64;
  if (i < 0 || j < 0 || i >= 128 || j >= 128) return null;
  const y = apoyo.h[i + j * 128];
  return Number.isFinite(y) ? y : null;
}
function hueAnimarMano(M, dt) {
  const brazo = ENTS.get('huer-mano');
  if (!brazo) return;
  const base = brazo.pos,
    m = M.jefe || M.caida;
  const reloj = M.t,
    P = manoPose(m, reloj);
  // Suavizar sólo el gesto entre paquetes. La dirección del daño sigue siendo la de la simulación.
  if (m?.red) {
    const anterior = P.cae === 1 ? 0 : (m.giroVisual ?? P.giro);
    const dif = P.giro - anterior;
    P.giro = m.giroVisual = anterior + Math.atan2(Math.sin(dif), Math.cos(dif)) * (1 - Math.exp(-dt * 22));
  }
  const posar = (id, pos, giro, giroX = 0, giroZ = 0, eje = null, escala = 1) => {
    const e = ENTS.get('huer-' + id);
    if (!e) return;
    if (M.apoyo && (id === 'palma' || id.startsWith('f-') || id.startsWith('vid-'))) return;
    if (escala <= 0.005 && e.ocultoMano) return;
    e.ocultoMano = escala <= 0.005;
    entEstampar({
      ...e,
      pos: pos || e.pos,
      giro,
      giroX,
      giroZ,
      eje: eje || e.eje,
      escala: e.escala * escala,
      visible: e.visible && escala > 0.005
    });
    if (escala > 0.005 && id.startsWith('eclipse-')) {
      const D = G.D;
      for (let q = e.i * 16; q < (e.i + e.n) * 16; q += 16)
        D[q + 1] += (arteAltura(M, D[q] - M.x, D[q + 2] - M.z) ?? base[1]) + 0.13 - pos[1];
    }
  };
  const { baja, t } = P;
  let { giro, inclina, balanceo } = P;
  // Girar el antebrazo sobre la línea de tiro para que el pulgar quede arriba.
  if (P.apunta > 0) {
    const a = -1.42 * P.apunta,
      s = Math.sin(inclina),
      c = Math.cos(inclina);
    giro += Math.atan2(Math.sin(a) * s, c);
    balanceo += Math.atan2(Math.sin(a), Math.cos(a) * c);
    inclina = Math.asin(Math.cos(a) * s);
  }
  // Orientar el dorso con la pendiente real del huerto.
  if (P.cae) inclina += P.cae * Math.atan2((arteAltura(M, HUE.mano.x, HUE.mano.z - 5) ?? base[1]) - base[1], 5);
  const empuje = 0.42 * (P.impacto + P.agarra) + 0.16 * P.pinza - 0.24 * P.cae;
  const arrastre = [empuje * Math.sin(P.giro) + 0.18 * balanceo, 0, empuje * Math.cos(P.giro)];
  const R = entRot({ giro, giroX: inclina, giroZ: balanceo });
  const punto = ([x, y, z]) =>
    HUE_MUNECA.map(
      (v, i) =>
        base[i] +
        arrastre[i] +
        v -
        (i === 1 ? baja : 0) +
        R[i * 3] * (x - HUE_MUNECA[0]) +
        R[i * 3 + 1] * (y - HUE_MUNECA[1]) +
        R[i * 3 + 2] * (z - HUE_MUNECA[2])
    );
  // La base enraíza en el suelo. El extremo acompaña la palma sin separar las dos superficies.
  if (!M.apoyo) {
    posar('mano', [base[0], base[1] - baja, base[2]], 0);
    const D = G.D;
    for (let i = brazo.i * 16; i < (brazo.i + brazo.n) * 16; i += 16) {
      const u = manoRampa(D[i + 1] - base[1] + baja, 0.12, 2.3);
      D[i] += arrastre[0] * u;
      D[i + 2] += arrastre[2] * u;
    }
  }
  const choca = P.cae < 0.6;
  if (brazo.choca !== choca) {
    brazo.choca = choca;
    entFormar(brazo);
  }
  posar('palma', punto([0, 0, 0]), giro, inclina, balanceo);
  const indice = manoDedos(P, punto, posar, reloj);
  if (P.muere && t >= 3.95 && !M.apoyo) M.apoyo = manoRelieve(base);
  const viento = GFX.wind ? 1 - P.cae : 0;
  HUE_VIDES.forEach(([x, y], i) =>
    posar(
      'vid-' + i,
      punto(hueEnMano([x, y, -0.5])),
      giro,
      0.07 * viento * Math.sin(1.3 * reloj + i),
      0.13 * viento * Math.sin(1.8 * reloj + i)
    )
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      brisa = viento * (0.22 * Math.sin(2 * reloj + Math.cos(a) * 2) + 0.08 * Math.sin(4 * reloj + i));
    posar('brote-' + i, null, a, brisa * Math.sin(a), -brisa * Math.cos(a));
  }
  const p = punto(HUE_ASTRO);
  p[1] += 0.105 * Math.sin(reloj * 1.52);
  const bajaOrbe = P.muere ? manoRampa(t, 3.75, 7.65) : 0;

  const apoyo = M.apoyo;
  const dedo = punto(hueEnMano([-0.34, 4.2, 0.04]));
  const premio = [
    dedo[0],
    (manoPiso(apoyo, dedo[0], dedo[2]) ?? dedo[1] + 0.39) + 0.84 + 0.045 * Math.sin(reloj * 2),
    dedo[2]
  ];
  const alto = [base[0], base[1] + 7.35, base[2] - 1.2];
  let centro = manoDueto(P, p, punto, base, indice, alto, premio, bajaOrbe);
  if (P.muere && t < 0.62 && m.orbe) {
    m.ultimoOrbe ??= m.orbe.slice();
    centro = manoLerp(m.ultimoOrbe, centro, manoRampa(t, 0, 0.62));
  }
  const extraido = M.extraido === m && !!m;
  const sale = extraido ? manoRampa(reloj, M.extraccion, M.extraccion + 1.62) : 0;
  const escala = 1 - 0.48 * bajaOrbe;
  const vueloGema = manoRampa(sale, 0.32, 0.94);
  const cristal = manoLerp(centro, [hero.x, hero.y + 0.78, hero.z], vueloGema);
  cristal[1] += Math.sin(Math.PI * sale) * 1.32;
  M.relojAros = (M.relojAros || 0) + dt * (1 + P.pinza * 3 + P.abierto * 4 - 0.8 * bajaOrbe);
  const q = M.relojAros,
    fase = 0.3 + q * 0.29;
  const abrir = P.muere ? manoRampa(t, 6.1, 7.7) : 0;
  const nucleo = escala * (1 - abrir);
  manoHaz(m, centro, posar);
  manoEclipse(m, base, posar);
  posar('ecuador', centro, -q * 1.14, 0, 0, null, nucleo);
  posar('astrolabio', centro, fase, 0, 0, null, nucleo);
  posar(
    'rueda',
    [centro[0] + 0.62 * Math.sin(fase) * nucleo, centro[1] + 0.25 * nucleo, centro[2] + 0.62 * Math.cos(fase) * nucleo],
    fase,
    0,
    -1.34 * q,
    null,
    nucleo
  );
  HUE_AROS.forEach(([, ang, vel], i) =>
    posar(
      'aro-' + i,
      [centro[0], centro[1] + sale * (0.52 + i * 0.24), centro[2]],
      i * 1.31 + vel * q + (i % 2 ? -1 : 1) * TAU * 2 * sale,
      (ang + 0.19 * Math.sin(0.43 * q + i)) * (1 - abrir) + abrir * (i - 1.5) * 0.24,
      0.31 * Math.sin(q * vel + i),
      null,
      escala * (1 - manoRampa(sale, 0.68 + i * 0.055, 1))
    )
  );
  posar('gema', cristal, reloj * 1.4 + sale * TAU * 2, 0, 0, null, abrir * escala * (1 - manoRampa(sale, 0.89, 1)));
  if (sale > 0 && sale < 1 && Math.random() < dt * 46)
    fx(cristal.slice(), [rr(0.38), 0.55, rr(0.38)], 0.18, manoSol, 1);
  if (sale > 0.92 && M.recibido !== m) {
    M.recibido = m;
    burst(cristal, 34, 1.1, manoSol, 1, 0.48, 1);
  }
  M.premio = bajaOrbe >= 1 && !extraido ? centro : null;
  if (m) {
    m.orbe = centro;
    m.puntaIndice = indice;
    m.presa = punto(hueEnMano([0, 2.24, 1.14]));
    if (m.luz) {
      m.luz.p = cristal;
      m.luz.color = P.e === 'laser' ? [1, 0.035, 0.01] : [1, 0.64, 0.21];
      m.luz.k = escala * (1 - sale) * (0.35 + P.pinza * 2.2 + P.abierto + abrir * 2 + (m.destello || 0) * 6);
    }
    if (!extraido && bajaOrbe > 0 && Math.random() < dt * 9)
      fx([centro[0] + rr(0.4), centro[1], centro[2] + rr(0.4)], [0, 0.6, 0], 0.19, manoSol, 1);
  }
}

// El frente sólo desplaza las muestras de tierra y hierba de la cuña. La copia de reposo pertenece a esa versión de la celda.
function manoRestaurar(M) {
  for (const r of M.onda || []) {
    if (r.c.cuenta !== r.version || r.c.estado !== 'lista' || M.T?.celdas.get(terClave(r.c.cx, r.c.cz)) !== r.c)
      continue;
    for (let i = 0; i < r.ids.length; i++) G.D[r.ids[i]] = r.y[i];
    espacioMarcar(r.c.i0, r.c.n);
  }
  M.onda = null;
}
const manoAncho = d => 0.27 + 0.54 * Math.max(0, d - 2);
function manoOnda(M, m, r, dx, dz) {
  if (!M.onda) {
    M.onda = [];
    for (const c of M.T.celdas.values()) {
      if (c.estado !== 'lista' || c.i0 < 0) continue;
      const cx = M.T.x + (c.cx + 0.5) * TER_CELDA - m.pos[0],
        cz = M.T.z + (c.cz + 0.5) * TER_CELDA - m.pos[2];
      if (Math.hypot(cx, cz) > 36) continue;
      const ids = [],
        y = [],
        avance = [];
      const n = c.cuenta.suelo + c.cuenta.agua + c.cuenta.hierba;
      for (let j = 0; j < n; j++) {
        if (j >= c.cuenta.suelo && j < c.cuenta.suelo + c.cuenta.agua) continue;
        const k = (c.i0 + j) * 16,
          x = G.D[k] - m.pos[0],
          z = G.D[k + 2] - m.pos[2],
          d = x * dx + z * dz;
        if (d < 2 || d > 21 || Math.abs(x * dz - z * dx) > manoAncho(d)) continue;
        ids.push(k + 1);
        y.push(G.D[k + 1]);
        avance.push(d);
      }
      if (ids.length) M.onda.push({ c, version: c.cuenta, ids, y, avance });
    }
  }
  for (const s of M.onda) {
    if (s.c.cuenta !== s.version || M.T.celdas.get(terClave(s.c.cx, s.c.cz)) !== s.c || s.c.estado !== 'lista')
      continue;
    let min = Infinity,
      max = 0;
    for (let j = 0; j < s.ids.length; j++) {
      const u = r - s.avance[j],
        i = s.ids[j];
      const h =
        u < -1.2 || u > 5
          ? 0
          : Math.cos(u * 2.7) * 0.78 * Math.exp(-Math.abs(u) * 0.53) * manoSuave((u + 1.2) / 0.8) * manoSuave(5 - u);
      if (h || G.D[i] !== s.y[j]) {
        G.D[i] = s.y[j] + h;
        min = Math.min(i, min);
        max = Math.max(i, max);
      }
    }
    if (max) espacioMarcar(min >> 4, 1 + ((max - min) >> 4));
  }
}
function manoCirculo(m, r, col, n = 36) {
  for (let j = 0; j < n; j++) {
    const a = (j * TAU) / n,
      x = m.pos[0] + Math.sin(a) * r,
      z = m.pos[2] + Math.cos(a) * r;
    fx([x, (sueloSitio(x, z, hero.y) ?? m.pos[1]) + 0.11, z], [0, 0.25, 0], 0.17, col, 1);
  }
}
function manoGolpe(m, dano, empuje = 0, vy = 0) {
  if (VIDA.muerto || hero.roll > 0 || hero.dashFx > 0 || VB.fase) return false;
  vidaQuitar(dano, { de: 'la Mano del Meridiano', empuje, dir: [Math.sin(m.giro), Math.cos(m.giro)] });
  if (vy) {
    hero.vy = vy;
    hero.ground = false;
  }
  HOL.shake = Math.max(HOL.shake, 0.7);
  return true;
}
function manoMisiles(m, dt) {
  for (const b of m.misiles) {
    b.t += dt;
    const p = b.p,
      J = jugadorCerca(p[0], p[2], m.mapa)?.j;
    if (J && b.t < 1.6) {
      const dx = J.x - p[0],
        dy = J.y + 0.55 - p[1],
        dz = J.z - p[2],
        l = Math.hypot(dx, dy, dz) || 1;
      b.v = manoLerp(b.v, [dx / l, dy / l, dz / l], Math.min(1, dt * 4.2));
    }
    const paso = (dt * 10) / (Math.hypot(...b.v) || 1);
    const q = p.map((v, i) => v + b.v[i] * paso);
    b.p = q;
    fx(q, [0, 0, 0], 0.11, manoSol, 2, 0, 0, 3, 0, 1.35);
    fx(p, [0, 0.25, 0], 0.33, manoAlerta, 1, 0, 0, 2.4, FXM.HUMO);
    const d = Math.hypot(q[0] - hero.x, q[1] - hero.y - 0.5, q[2] - hero.z);
    if (d < 0.75 || q[1] < (sueloSitio(q[0], q[2], q[1]) ?? -1e4) || b.t > 2.65) {
      if (d < 1.35) manoGolpe(m, 3, 2);
      burst(q, 22, 2.4, manoAlerta, 1, 0.34);
      b.t = 99;
    }
  }
  m.misiles = m.misiles.filter(b => b.t < 99);
}
function manoCombate(M, m, dt) {
  const e = m.est,
    t = m.t,
    antes = e === m.anterior ? m.prev : -0.001;
  const inicio = e !== m.anterior,
    cruza = u => antes < u && t >= u;
  if (inicio) {
    m.dio = false;
    m.agarrado = false;
    m.anterior = e;
    manoCortarCarga(m);
    manoSonido(m, e);
    m.blanco = null;
  }
  m.prev = t;
  if (e !== 'palmazo' && M.onda) manoRestaurar(M);
  if (m.aterriza && hero.ground) {
    hero.aturdido = Math.max(hero.aturdido || 0, 0.72);
    m.aterriza = false;
  }
  if (e === 'quieto') return;
  const [x, y, z] = m.pos,
    dx = Math.sin(m.giro),
    dz = Math.cos(m.giro);
  const hx = hero.x - x,
    hz = hero.z - z,
    d = Math.hypot(hx, hz),
    avance = hx * dx + hz * dz,
    lado = Math.abs(hx * dz - hz * dx);
  const p = m.orbe || [x, y + 5, z],
    fase = MOBC.manoFase(m);
  const medio = (s, l = 0) => {
    const a = x + s * dx + l * dz,
      b = z + s * dz - l * dx;
    return [a, (sueloSitio(a, b, y) ?? y) + 0.15, b];
  };
  const tono = (a, b, len = 0.13) => {
    if (d < 32) Snd.tone(a, b, len, 0.07, 'triangle');
  };
  const golpe = () => {
    manoSonido(m, 'impacto');
    if (d < 28) {
      HOL.shake = Math.max(HOL.shake, 1.1 * (1 - d / 30));
      Snd.burst(110, 0.52, 0.45, 'lowpass');
      tono(110, 32, 0.65);
    }
  };
  if (e === 'derrumbe') {
    if (t < 1.65 && Math.floor(t * 9) !== Math.floor(antes * 9)) {
      burst([x + rr(1.3), y + 3 + rr(1), z], 36, 3, manoSol, 1, 0.55, 4);
      tono(540 - t * 200, 72);
    }
    if (cruza(2.48)) {
      burst(p, 85, 4, manoSol, 1, 0.9, 3);
      flash(0.18, 60);
    }
    if (cruza(3.35)) {
      golpe();
      burst([x, y + 0.4, z], 96, 4, [PA.marmol1, PA.marmol2, PA.marmol3], 2, 1, 4, 1);
    }
    if (cruza(7.65)) {
      tono(660, 1320, 0.86);
      toast('Sube a los dedos para recoger la gema.');
    }
    return;
  }
  manoMisiles(m, dt);
  // Cada nuevo círculo añade una nota al acorde del astrolabio.
  if (m.circulo !== fase) {
    m.circulo = fase;
    if (fase > 1) {
      if (d < 30) toast(fase === 2 ? 'Segundo círculo · Las agujas' : 'Tercer círculo · Eclipse');
      tono(330, 330, 0.7);
      tono(495, 495, 0.6);
      if (fase === 3) tono(660, 660, 0.48);
      burst(p, 50, 2.4, manoSol, 1, 0.65, 1, 1);
    }
  }
  if (e === 'despertar' && inicio) {
    tono(72, 512, 1.6);
    toast('La Mano del Meridiano despierta');
  }
  if (e === 'laser') {
    const f = MOBC.MANO_TIEMPOS.laser[0];
    if (t < f) {
      for (const u of [0.45, 1.1, 1.6, 1.93, 2.16, 2.31, 2.43]) if (cruza(u)) tono(540 + u * 270, 640 + u * 290, 0.085);
      const blanco = m.blanco || medio(8);
      for (let j = 0; j < 20; j++) {
        const u = j / 20,
          ang = u * TAU + 2 * t,
          radio = 0.52 + 1.4 * (1 - t / f);
        fx(
          [blanco[0] + radio * Math.cos(ang), blanco[1], blanco[2] + radio * Math.sin(ang)],
          [0, 0.1, 0],
          0.09,
          t < f - 0.46 ? manoSol : manoAlerta,
          0
        );
      }
      const a = 18 * t,
        r = 1.6 * (1 - t / f);
      fx([p[0] + r * Math.sin(a), p[1] + r * Math.cos(a), p[2]], [0, 0, 0], 0.24, manoSol, 1);
    }
    if (cruza(f)) {
      golpe();
      tono(2100, 120, 0.41);
      flash(0.12, 45);
    }
    if (cruza(f) || (t >= f && t < f + 0.21)) {
      const q = m.blanco || medio(8);
      if (cruza(f)) {
        manoSonido(m, 'disparo');
        burst(q, 70, 4, [PA.florRojo, PA.perg1], 1, 0.42, 5, 2);
      }
      const vx = q[0] - p[0],
        vy = q[1] - p[1],
        vz = q[2] - p[2];
      const u = clamp(
        ((hero.x - p[0]) * vx + (hero.y + 0.5 - p[1]) * vy + (hero.z - p[2]) * vz) / (vx * vx + vy * vy + vz * vz || 1),
        0,
        1.22
      );
      if (!m.dio && Math.hypot(hero.x - p[0] - vx * u, hero.y + 0.5 - p[1] - vy * u, hero.z - p[2] - vz * u) < 0.87) {
        manoGolpe(m, 10, 7, 3);
        m.dio = true;
      }
    }
  }
  if (e === 'palmazo') {
    const r = 2 + (t - 1.22) * 11;
    if (t < 1.22) {
      for (let j = 2; j < 19; j++)
        for (const s of [-1, 1]) fx(medio(j, s * manoAncho(j)), [0, 0.18, 0], 0.14, manoAlerta, 0);
    } else {
      if (cruza(1.22)) {
        golpe();
        burst(medio(4), 100, 4, manoSol, 1, 0.65, 6, 2);
      }
      const ancho = manoAncho(r);
      manoOnda(M, m, r, dx, dz);
      for (let j = 0; j < 18; j++) fx(medio(r, rr(ancho)), [0, 2, 0], 0.35, manoSol, 1, 3);
      if (
        !m.dio &&
        avance > r - 1 - dt * 11 &&
        avance < r + 0.7 &&
        avance > 2 &&
        avance < 21 &&
        lado < manoAncho(avance) &&
        hero.ground
      ) {
        m.aterriza = manoGolpe(m, 6, 5, 9);
        m.dio = true;
      }
    }
  }
  if (e === 'salva') {
    const tip = m.puntaIndice || p;
    // Tres marcas del reloj se cierran sobre la punta antes de la primera descarga.
    if (t < 1.15) {
      const radio = 0.22 + 0.78 * (1 - t / 1.15);
      for (let j = 0; j < 3; j++) {
        if (t < 0.3 + 0.23 * j) continue;
        for (let k = 0; k < 8; k++) {
          const a = t * 3 + (TAU * (j + k / 10)) / 3,
            u = radio * Math.cos(a);
          fx([tip[0] + u * dz, tip[1] + radio * Math.sin(a), tip[2] - u * dx], [0, 0, 0], 0.09, manoSol, 0);
        }
      }
    }
    for (let j = 0; j < 3; j++)
      if (cruza(0.3 + 0.23 * j)) {
        tono(850 + 180 * j, 980 + 180 * j);
        burst(tip, 14, 1.7, manoSol, 0, 0.24);
      }
    for (let j = 0; j < (fase === 3 ? 5 : 3); j++)
      if (cruza(1.15 + j * 0.29)) {
        tono(1280, 270, 0.22);
        if (m.orbe) for (let k = 0; k < 16; k++) fx(manoLerp(m.orbe, tip, k / 16), [0, 0.13, 0], 0.16, manoSol, 1);
        burst(tip, 16, 2, manoSol, 1, 0.22);
        const a = m.giro + 0.31 * (j % 2 ? 1 : -1);
        m.misiles.push({ p: [...tip], v: [Math.sin(a), -0.19, Math.cos(a)], t: 0 });
      }
  }
  if (e === 'presa') {
    if (t < 0.88) manoCirculo(m, 4.2, manoAlerta);
    if (
      cruza(0.88) &&
      d < 4.2 &&
      avance > 0 &&
      lado < 2 &&
      !VIDA.muerto &&
      !(hero.roll > 0) &&
      !(hero.dashFx > 0) &&
      !VB.fase
    ) {
      m.agarrado = true;
      hero.aturdido = 0.76;
      tono(185, 68, 0.65);
    }
    if (m.agarrado) {
      const centro = m.presa || [x + dx * 3.1, y + 1.5, z + dz * 3.1];
      hero.x = centro[0];
      hero.z = centro[2];
      hero.y = Math.max(y + 0.24, centro[1] - 0.4) + 0.14 * Math.sin((t - 0.88) * 4);
      hero.vx = hero.vy = hero.vz = 0;
      hero.ground = false;
      if (t >= 1.55) {
        m.agarrado = false;
        manoGolpe(m, 7, 8, 4);
        golpe();
      }
    }
  }
  if (e === 'eclipse') {
    // Dos eclipses concéntricos: salir del anillo encendido, entrar en el que acaba de apagarse.
    for (const [radio, instante] of MANO_ECLIPSES) {
      if (t < instante - 1.3 || t > instante + 0.3) continue;
      const u = manoRampa(t, instante - 1.3, instante);
      for (let j = 0; j < 12; j++) {
        const a = (j * TAU) / 12 + u * 0.36;
        const base = medio(radio * Math.cos(a), radio * Math.sin(a));
        fx(base, [0, 1 + 3 * u, 0], 0.28, manoAlerta, 1);
      }
      if (cruza(instante)) {
        golpe();
        if (Math.abs(d - radio) < 1.7 && hero.ground) manoGolpe(m, 8, 3, 4);
        for (let j = 0; j < 70; j++) {
          const a = (j * TAU) / 70;
          burst([x + radio * Math.cos(a), y, z + radio * Math.sin(a)], 4, 1.3, manoSol, 1, 0.6, 3, 4);
        }
      }
    }
  }
}
// El jefe usa las piezas del monumento ya cargadas por el mapa. Su vida y su estado viajan como los demás mobs.
mobTipo('mano', {
  props: [],
  fijo: true,
  radio: () => MOBC.MANO.radio,
  alto: () => MOBC.MANO.alto,
  muerteLarga: true,
  crear(m) {
    const lugar = ARTE.mapas.huerto;
    if (lugar.jefe || Math.hypot(m.pos[0] - lugar.x - HUE.mano.x, m.pos[2] - lugar.z - HUE.mano.z) > 0.1)
      throw new Error('La Mano del Meridiano sólo aparece en su pedestal del Huerto.');
    Object.assign(m, MOBC.mobNuevo('mano', m.pos, {}), {
      misiles: [],
      prev: 0,
      destello: 0,
      turno: 'local-' + Date.now()
    });
    m.luz = vivoLuz(m.pos, { r: 4.7, color: [1, 0.64, 0.21], k: 0 });
    const M = ARTE.mapas.huerto;
    M.jefe = m;
    M.recibido = M.apoyo = M.caida = M.extraido = M.premio = null;
  },
  paso(m, dt) {
    const M = ARTE.mapas.huerto;
    if (!M.abierta || M.jefe !== m) return;
    m.destello = Math.max(0, m.destello - dt);
    if (m.red) {
      const estado = MOBR.sala?.state?.mobs?.get(String(m.rid));
      if (estado?.turno) {
        m.turno = estado.turno;
        if (m.muerto && M.extraido !== m && guardadoJSON('meridiano', null)?.turno === m.turno) {
          M.extraido = m;
          M.extraccion = M.t - 2;
          M.recibido = m;
        }
      }
      const prev = m.est;
      if (!m.muerto) mobRedMover(m, dt);
      if (m.giroObj !== undefined) m.giro = m.giroObj;
      if (m.est === 'derrumbe' || m.vida <= 0) {
        m.muerto = true;
        m.est = 'derrumbe';
      }
      m.t = prev === m.est ? m.t + dt : 0;
      if (estado?.compas && estado.compas === m.est && estado.inicio) {
        const reloj = (ahoraComun() - estado.inicio - MOBR_RETRASO) / 1000;
        if (reloj > m.t + 0.18) m.t = reloj;
      }
    } else MOBC.mobPaso(m, dt, mobCtx(m));
    manoCombate(M, m, dt);
    if (m.est === 'derrumbe' && m.t >= MOBC.MANO_TIEMPOS.derrumbe[1]) mobBorrar(m);
  },
  golpe(m) {
    m.destello = 0.16;
    Snd.tone(332, 166, 0.18, 0.04, 'triangle');
  },
  morir(m) {
    MOBC.manoEstado(m, 'derrumbe');
    m.misiles.length = 0;
    manoRestaurar(ARTE.mapas.huerto);
  },
  quitar(m) {
    manoCortarCarga(m);
    vivoQuitar(m.luz);
    const M = ARTE.mapas.huerto;
    if (M.jefe === m) {
      manoRestaurar(M);
      M.jefe = null;
      if (m.muerto) M.caida = m;
    }
  }
});
// La gema aparece al abrirse el núcleo. El contador y la última victoria se guardan juntos.
proto(
  'huer_gema',
  'decoración',
  ({ B, P }) => {
    for (let j = -12; j <= 12; j++) {
      const y = j * 0.044,
        r = 0.35 * (1 - Math.abs(j) / 13);
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6,
          b = a + TAU / 6;
        for (let k = 0; k < 8; k++) {
          const u = k / 8,
            col = [PA.verdin3, PA.salvia6, PA.laton4, PA.perg1, PA.salvia5, PA.verdin3][i];
          B.iso(
            r * ((1 - u) * Math.sin(a) + u * Math.sin(b)),
            y,
            r * ((1 - u) * Math.cos(a) + u * Math.cos(b)),
            0.039,
            P(k === 0 ? PA.perg1 : col),
            2.6,
            {}
          );
        }
      }
    }
  },
  { choque: false }
);
function manoZona() {
  const M = ARTE.mapas.huerto,
    p = M.premio;
  if (ZONA.actual !== 'huerto' || !p || VIDA.muerto || !(M.jefe || M.caida)?.muerto) return null;
  const altura = manoPiso(M.apoyo, hero.x, hero.z);
  if (altura === null || !hero.ground || Math.abs(hero.y - altura) > 0.23) return null;
  return Math.hypot(hero.x - p[0], hero.z - p[2], hero.y + 0.7 - p[1]) < 1.19 ? 'meridiano' : null;
}
function manoExtraer() {
  if (!manoZona()) return;
  const M = ARTE.mapas.huerto,
    m = M.jefe || M.caida,
    anterior = guardadoJSON('meridiano', {});
  if (M.extraido === m || anterior?.turno === m.turno) return;
  const n = (Number(anterior?.n) || 0) + 1;
  try {
    guardadoPoner('meridiano', { turno: m.turno, n });
  } catch {
    toast('No se pudo guardar la gema. Vuelve a intentarlo.');
    return;
  }
  M.extraido = m;
  M.extraccion = M.t;
  burst(M.premio, 60, 2, manoSol, 1, 0.8, 2, 1);
  M.premio = null;
  if (Snd.on) manoSonido(m, 'gema');
  toast('Gema del Meridiano × ' + n);
  llavesHud(true);
}
