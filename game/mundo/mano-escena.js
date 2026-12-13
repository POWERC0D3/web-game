// Encuadre de duelo: resolver el mínimo alejamiento para cada extremo en los ejes de la cámara.
let manoEncuadre = 0;
function manoCamara(c, dt) {
  const m = ARTE.mapas.huerto?.jefe;
  if (!m || ZONA.actual !== 'huerto' || ED.on || ADM.cam || MAP.e > 0.01) {
    manoEncuadre = 0;
    return;
  }
  const [x, y, z] = m.pos,
    d = Math.hypot(hero.x - x, hero.z - z);
  const activo = m.est !== 'quieto' && d < 25 && (!m.muerto || m.t < 6.4);
  manoEncuadre = lerp(manoEncuadre, +activo, 1 - Math.exp(-dt * (activo ? 5 : 3)));
  const k = manoEncuadre;
  if (k < 0.002) return;
  const pitch = clamp(0.24 + d * 0.011, 0.28, 0.46),
    sn = Math.sin(c.yaw),
    cs = Math.cos(c.yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const tx = lerp(x, hero.x, 0.42),
    tz = lerp(z, hero.z, 0.42),
    ty = lerp(y + 4.65, hero.y + 0.7, 0.35);
  let dist = Math.min(cam.dist, 14);
  function incluir(X, Y, Z, r) {
    const a = X - tx,
      b = Y - ty,
      f = Z - tz,
      l = a * sn + f * cs;
    const u = Math.abs(a * cs - f * sn) + r,
      v = Math.abs(b * cp - l * sp) + r;
    dist = Math.max(dist, l * cp + b * sp + r + Math.max((u * AH) / AW / 0.91, v / 0.91) / Math.tan(0.31));
  }
  incluir(x, y + 6.95, z, 1.05);
  if (m.orbe) incluir(...m.orbe, 1.36);
  if (m.muerto) incluir(x, y + 0.4, z - 5, 1.2);
  incluir(x, y + 4.2, z, 2.45);
  incluir(x, y, z, 1.1);
  incluir(hero.x, hero.y + 0.65, hero.z, 0.97);
  c.tx = lerp(c.tx, tx, k);
  c.ty = lerp(c.ty, ty, k);
  c.tz = lerp(c.tz, tz, k);
  c.pitch = lerp(c.pitch, pitch, k);
  // Responder rápido al abrirse el plano y cerrar despacio tras cada acento.
  const previa = m.distanciaPlano ?? dist;
  m.distanciaPlano = lerp(previa, dist, 1 - Math.exp(-dt * (dist > previa ? 10 : 2.8)));
  c.dist = lerp(c.dist, m.distanciaPlano, k);
}
// La luz carmesí usa un haz continuo de elipsoides, con eje local Y de longitud unitaria.
const manoCrudo = { crudo: true, choque: false };
proto(
  'huer_haz',
  'decoración',
  () => {
    const L = [];
    for (let j = 0; j <= 96; j++) {
      const u = j / 96;
      L.push([0, u, 0, 0.115, 0.013, 0.115, 0x998aff, 3, 32]);
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        L.push([0.192 * Math.cos(a), u, 0.192 * Math.sin(a), 0.101, 0.012, 0.101, 0x1009ff, 2.4, 32]);
        if (i % 2 === 0) L.push([0.299 * Math.cos(a), u, 0.299 * Math.sin(a), 0.039, 0.014, 0.039, 0x939aff, 2.1, 32]);
        if (!(j % 2)) L.push([0.29 * Math.cos(a), u, 0.29 * Math.sin(a), 0.14, 0.022, 0.14, 0x1404ff, 0.24, 32]);
      }
    }
    return L;
  },
  manoCrudo
);
proto(
  'huer_corona',
  'decoración',
  () => {
    const L = [];
    for (let i = 0; i < 360; i++) {
      const a = (i * TAU) / 360,
        x = Math.cos(a),
        z = Math.sin(a);
      L.push([x, 0, z, 0.012, 0.046, 0.012, 0x55ceff, 2.8, 32]);
      if (i % 15 === 0)
        for (let j = 0; j < 10; j++) {
          const r = 1 - 0.009 * j;
          L.push([x * r, j * 0.017, z * r, 0.009, 0.038, 0.009, 0x99edff, 3, 32]);
        }
    }
    return L;
  },
  manoCrudo
);
function manoHaz(m, origen, posar) {
  const e = m?.est,
    t = m?.t || 0;
  if (e !== 'laser' || t > 2.91) {
    posar('haz', origen, 0, 0, 0, null, 0);
    return;
  }
  const f = MOBC.MANO_TIEMPOS.laser[0],
    disparo = t >= f;
  if (!m.blanco || t < f - 0.46) {
    const [x, y, z] = m.pos,
      objetivo = jugadorCerca(x, z, m.mapa),
      j = objetivo?.j,
      d = clamp(objetivo?.d || 8, 2, 21);
    const a = x + d * Math.sin(m.giro),
      b = z + d * Math.cos(m.giro);
    m.blanco = j ? [j.x, j.y + 0.45, j.z] : [a, (sueloSitio(a, b, y) ?? y) + 0.35, b];
  }
  const [dx, dy, dz] = m.blanco.map((v, i) => v - origen[i]);
  const r = disparo ? 1.55 * (1 - manoRampa(t, f + 0.16, f + 0.36)) : (0.08 + (0.085 * t) / f) * manoRampa(t, 0, 0.38);
  if (r < 0.005) {
    posar('haz', origen, 0, 0, 0, null, 0);
    return;
  }
  posar('haz', origen, Math.atan2(dx, dz), Math.atan2(Math.hypot(dx, dz), dy), 0, [
    r,
    Math.hypot(dx, dy, dz) * (disparo ? 1.22 : 1),
    r
  ]);
}
// Anillos de reloj. Los bordes fijos delimitan la zona dañina, la tercera aguja la barre hasta el impacto.
const MANO_ECLIPSES = [
  [5, 1.65],
  [10, 2.49]
];
function manoEclipse(m, base, posar) {
  MANO_ECLIPSES.forEach(([radio, instante], j) => {
    const t = m?.est === 'eclipse' ? m.t - instante : -3;
    const k = manoRampa(t, -1.34, -1.04) * (1 - manoRampa(t, 0.05, 0.38));
    const u = manoRampa(t, -1.3, 0);
    const p = [base[0], base[1] + 0.27, base[2]];
    for (let i = 0; i < 3; i++) {
      const r = radio + (i === 0 ? -1.7 : i === 1 ? 1.7 : 1.7 - 3.4 * u);
      posar(
        'eclipse-' + (j * 3 + i),
        p,
        (i === 1 ? -1 : 1) * (0.18 * t + u * 0.36),
        0,
        0,
        [r, Math.max(0.03, k) * (0.75 + u * u * 2.7), r],
        k > 0.005 ? 1 : 0
      );
    }
  });
}

// Tres voces con envolvente propia. La carga corta un instante antes del golpe.
function manoSonido(m, evento) {
  if (!Snd.on) return;
  const c = Snd.ctx,
    ahora = c.currentTime,
    vol = clamp(1 - cusLejos(m) / 36, 0, 1);
  if (!vol) return;
  const voz = (tipo, hz, fin, dur, nivel, ataque = 0.012, retardo = 0) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = ahora + retardo;
    o.type = tipo;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(fin, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(nivel * vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(Snd.out());
    g.connect(Snd.outRev());
    o.start(t);
    o.stop(t + dur + 0.02);
    if (evento === 'laser') (m.cargaAudio ??= []).push(o);
  };
  if (evento === 'gema') {
    for (const [i, hz] of [392, 493.88, 587.33, 783.99, 987.77, 1174.66].entries()) {
      const t = [0, 0.17, 0.34, 0.64, 0.91, 1.32][i];
      voz('sine', hz, hz, 1.45, 0.089, 0.018, t);
      voz('sine', hz * 2.002, hz * 2, 0.54, 0.018, 0.012, t);
    }
  } else if (evento === 'laser') {
    voz('sine', 52, 166, 2.48, 0.21, 2.34);
    voz('triangle', 109, 666, 2.47, 0.085, 2.32);
    voz('sine', 218, 1338, 2.46, 0.052, 2.3);
  } else if (evento === 'disparo') {
    voz('sawtooth', 1190, 62, 0.51, 0.099);
    voz('sine', 192, 34, 1.35, 0.38, 0.023);
    voz('triangle', 2430, 146, 0.37, 0.11);
    voz('sine', 115, 38, 0.96, 0.16, 0.03, 0.13);
    Snd.burst(2100, 0.32, 0.27 * vol, 'bandpass');
  } else if (evento === 'eclipse') {
    for (const f of [73, 110, 147, 221]) voz('sine', f * 1.04, f, 2.9, 0.068, 1.15);
    for (let i = 0; i < 2; i++) voz('triangle', 990, 971, 1.23, 0.077, 0.01, 0.84 * i);
  } else if (evento === 'palmazo' || evento === 'derrumbe') {
    voz('sine', 58, 114, 1.22, 0.19, 0.88);
    voz('triangle', 166, 41, 1.6, 0.083, 0.32);
    Snd.burst(380, 0.64, 0.18 * vol, 'bandpass');
  } else if (evento === 'impacto') {
    voz('sine', 119, 29, 1.45, 0.32);
    voz('triangle', 233, 40, 0.51, 0.13, 0.01, 0.07);
  } else if (evento === 'salva' || evento === 'presa') {
    for (let j = 0; j < 3; j++) voz('triangle', 330 + j * 110, 112, 0.25, 0.082, 0.01, j * 0.12);
  }
}
function manoCortarCarga(m) {
  for (const o of m.cargaAudio || []) o.stop();
  m.cargaAudio = null;
}
