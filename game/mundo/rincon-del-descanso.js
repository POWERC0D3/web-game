/* ======================= rincón del descanso: la cajita de música y la cama con dosel =======================
   Abajo a la derecha de la isla grande (CAMA y CAJA en geografia.js; se construyen en 05b y 08b).
   - La cajita: la tapa abierta se mece, la luna gira (más deprisa con el menú de música abierto), la manivela da
     vueltas y salen notas. F junto a ella abre el menú de música; F otra vez lo cierra.
   - La cama: las cortinas y las guirnaldas se mecen con el viento, los farolillos titilan y la vela tiembla.
     F junto a ella: el personaje salta a la cama, se deja caer, se tapa y duerme. El tiempo corre ×30 hasta el
     amanecer (de noche o al atardecer) o hasta el atardecer (de día), y la cámara se aleja y mira al cielo.
     Al llegar, o al moverse o pulsar una tecla, se despierta: se destapa, se levanta, se estira y baja de un salto. */
const RIN = { listo: false, giro: 0, manivela: 0, nota: 0, manta: -1, rollo: -1 };
const DORM = {
  on: false,
  fase: '', // 'sube' (salta a la cama), 'cae' (se deja caer), 'tapa', 'duerme', 'despierta'
  t: 0,
  p0: [0, 0, 0], // desde dónde saltó
  f0: 0,
  manta: 0, // 0 = enrollada a los pies, 1 = tapándole
  ini: { pitch: 0, manta: 0 }, // cómo estaba al empezar a despertarse
  meta: 0, // hora del día a la que se despierta
  hacia: '',
  llego: 0,
  prisa: 1, // cuánto corre el tiempo (dia-y-clima.js)
  alto: 0, // cuánto sube la cámara (bucle.js)
  altoT: 0,
  cam: null, // la cámara de antes (y la que se puso), para devolverla al despertar
  zeta: 0,
  pedido: false // se pidió despertar antes de quedarse dormido del todo
};
const DORM_PRISA = 30,
  DORM_CARA = -Math.PI / 2, // tumbado mirando a los pies (la cabeza hacia el cabecero, en +x)
  DORM_ACOSTADO = -1.5, // inclinación hacia atrás al estar tumbado
  DORM_ALTO = 0.09; // cuánto se sube el cuerpo tumbado (gira desde los pies: sin esto se hundiría en el colchón)
const suenyoEl = document.getElementById('suenyo');

// dónde están las cosas
const rinDormir = () => [CAMA[0] - 0.24, GY + 0.375, CAMA[1]]; // los pies, tumbado
const rinBajar = () => [CAMA[0] - 0.05, GY, CAMA[1] + 0.74]; // al bajar de la cama, sobre la alfombra
const rinHora = () => (WX.day > 0.45 || WX.day < 0.08 ? 'amanecer' : 'atardecer');

/* ---------- la zona de F ---------- */
function rinZona() {
  if (DORM.on) return null;
  if (Math.hypot(hero.x - CAJA[0], hero.z - CAJA[1]) < 0.7 && hero.y < GY + 1) return 'musica';
  if (Math.hypot(hero.x - CAMA[0], hero.z - CAMA[1]) < 1.15 && hero.y < GY + 1.2) return 'cama';
  return null;
}
function rinTexto(z) {
  return z === 'musica' ? '<kbd>F</kbd> Escuchar la cajita de música' : '<kbd>F</kbd> Dormir hasta el ' + rinHora();
}
// unas notas de cajita de música al acercarse
function rinCampanita() {
  [1046.5, 1318.5, 1568, 2093].forEach((f, k) =>
    setTimeout(() => Snd.tone(f, f * 1.001, 0.7, 0.018, 'triangle'), k * 110)
  );
}
function rinUsar(z) {
  if (z === 'musica') {
    openPanel(musicEl);
    rinCampanita();
  } else if (z === 'cama') dormEmpezar();
}

/* ---------- la cajita y la cama, animadas ---------- */
function rinManta(k) {
  const rig = G.rig,
    [bx, bz] = CAMA,
    r = 1 - k;
  if (Math.abs(k - RIN.manta) > 1e-4) {
    RIN.manta = k;
    const s = Math.max(0.002, k);
    rig.set(
      'camaManta',
      [s, 0, 0, 0, 0.25 + 0.75 * s, 0, 0, 0, 1],
      [bx - 0.48, GY + 0.41, bz],
      [bx - 0.48, GY + 0.41, bz]
    );
  }
  if (Math.abs(r - RIN.rollo) > 1e-4) {
    RIN.rollo = r;
    const s = Math.max(0.002, Math.min(1, r * 1.4));
    rig.set('camaRollo', [s, 0, 0, 0, s, 0, 0, 0, 1], [bx - 0.39, GY + 0.42, bz], [bx - 0.39, GY + 0.42, bz]);
  }
}
// una nota musical (♪ o ♫) de partículas que sube meciéndose, de cara a la cámara
function rinNota(p) {
  const [rx, , rz] = pDerecha(),
    c = [[50], [63], [62], [57], [49]][(Math.random() * 5) | 0],
    doble = Math.random() < 0.4,
    pts = [
      [-0.012, 0],
      [0.01, 0.004],
      [0, 0.012],
      [0.022, 0.01],
      [0.022, 0.035],
      [0.022, 0.06],
      [0.022, 0.085]
    ];
  if (doble)
    pts.push(
      [0.052, 0.002],
      [0.07, 0.01],
      [0.064, 0.016],
      [0.074, 0.035],
      [0.074, 0.06],
      [0.04, 0.088],
      [0.058, 0.084],
      [0.074, 0.08]
    );
  else pts.push([0.036, 0.076], [0.046, 0.06]);
  const v = [rx * 0.02, 0.16 + Math.random() * 0.06, rz * 0.02];
  FXP.fase = Math.random() * TAU;
  for (const [u, y] of pts)
    fx([p[0] + rx * u, p[1] + y, p[2] + rz * u], v, 2.6, c, 0, 0, 0, 2.6, FXM.HOJA, 0.42, 2.1, 0.07);
  FXP.fase = -1;
}
function rinconPaso(t, dt) {
  const rig = G && G.rig;
  if (!rig || !G.rincon || !rig.has('cajaTapa')) return;
  if (!RIN.listo) {
    RIN.listo = true;
    rinManta(0);
  }
  const [bx, bz] = CAMA,
    [cx, cz] = CAJA,
    lejos = Math.hypot(hero.x - bx, hero.z - bz) > radioCarga() + 4 && MAP.e < 0.01;
  if (lejos) return;
  const ym = GY + 0.437,
    w = 0.025 + WX.wind * 0.06,
    suena = panelEl === musicEl;
  // la cajita: tapa que se mece, figura que gira, manivela que da vueltas y notas que salen
  const vel = suena ? 2.4 : 0.8;
  RIN.giro += vel * dt;
  RIN.manivela += vel * 1.3 * dt;
  const F = [cx, ym, cz + 0.01],
    Mv = [cx + 0.19, ym, cz],
    Hg = [cx, ym + 0.09, cz - 0.115];
  rig.set('cajaFigura', rotM([0, 1, 0], RIN.giro), F, F);
  rig.set('cajaManivela', rotM([1, 0, 0], -RIN.manivela), Mv, Mv);
  rig.set(
    'cajaTapa',
    rotM([1, 0, 0], 0.035 * Math.sin(t * 1.6) + (suena ? 0.03 * Math.abs(Math.sin(t * 4.2)) : 0)),
    Hg,
    Hg
  );
  if (Math.hypot(hero.x - cx, hero.z - cz) < 8) {
    RIN.nota -= dt;
    if (RIN.nota <= 0) {
      RIN.nota = (suena ? 0.3 : 1.1) + Math.random() * 0.5;
      const a = Math.random() * TAU;
      rinNota([cx + Math.cos(a) * 0.08, ym + 0.27, cz + 0.02 + Math.sin(a) * 0.05]);
    }
  }
  // la cama: cortinas y guirnaldas al viento, farolillos que titilan, la vela que tiembla
  for (let k = 0; k < 4; k++) {
    const su = k >= 2 ? 1 : -1,
      sv = k % 2 ? 1 : -1,
      o = [bx + su * 0.4, GY + 1.22, bz + sv * 0.39];
    rig.set(
      'cortina' + k,
      mul(rotM([0, 0, 1], Math.sin(t * 1.1 + k * 1.9) * w), rotM([1, 0, 0], Math.sin(t * 0.8 + k) * w * 0.6)),
      o,
      o
    );
  }
  for (const sv of [1, -1]) {
    const o = [bx, GY + 1.21, bz + sv * 0.395];
    rig.set(sv > 0 ? 'guirnaldaF' : 'guirnaldaB', rotM([1, 0, 0], Math.sin(t * 1.3 + sv) * w * 1.6), o, o);
  }
  if ((G.fr & 1) === 0) {
    const D = G.D,
      rows = G.stage.rows;
    for (const [i0, i1, cB, cD, ph] of G.rincon.faroles) {
      const c = Math.sin(t * 1.7 + ph) + 0.6 * Math.sin(t * 4.3 + ph * 2) > -0.95 ? cB : cD;
      if (D[i0 * 16 + 7] === c) continue;
      for (let i = i0; i < i1; i++) D[i * 16 + 7] = c;
      rows[i0 >> 9] = rows[(i1 - 1) >> 9] = 1;
    }
    const [l0, l1] = G.rincon.llama,
      cl = Math.random() < 0.15 ? PACK[47] : PACK[31];
    if (l1 > l0 && D[l0 * 16 + 7] !== cl) {
      D[l0 * 16 + 7] = cl;
      rows[l0 >> 9] = 1;
    }
  }
  {
    const o = [bx + 0.82, GY + 0.456, bz - 0.1],
      sy = 1 + 0.16 * Math.sin(t * 9.3) + 0.08 * Math.sin(t * 23.1),
      sx = 1 - 0.07 * Math.sin(t * 9.3);
    rig.set('vela', [sx, 0, 0.04 * Math.sin(t * 5.1), 0, sy, 0, 0, 0, sx], o, o);
  }
  if (!DORM.on) rinManta(0);
}

/* ---------- dormir ---------- */
function dormEmpezar() {
  if (DORM.on || MAP.on || !G) return;
  if (VB.on) vbCancelar(true);
  persParar();
  PERS.pend = -1;
  const h = rinHora();
  Object.assign(DORM, {
    on: true,
    fase: 'sube',
    t: 0,
    p0: [hero.x, hero.y, hero.z],
    f0: hero.face,
    manta: 0,
    hacia: h,
    meta: h === 'amanecer' ? 0.115 : 0.5,
    llego: 0,
    prisa: 1,
    zeta: 1.4,
    pedido: false
  });
  hero.vx = hero.vy = hero.vz = 0;
  hero.gliding = false;
  keys.clear();
  jumpHeld = false;
  jumpQ = false;
  ATK.lDown = ATK.rDown = false;
  G.zone = undefined;
}
// moverse, pulsar una tecla o hacer clic
function dormDespertar() {
  if (!DORM.on || DORM.fase === 'despierta') return;
  if (DORM.fase !== 'duerme') {
    DORM.pedido = true;
    return;
  }
  dormFase('despierta');
}
function dormFase(f) {
  DORM.fase = f;
  DORM.t = 0;
  if (f === 'duerme') {
    // la cámara se aleja y sube a mirar el cielo; el tiempo empieza a correr
    const zoom = Math.max(cam.zoom, 1.35),
      pitch = 0.16;
    DORM.cam = { zoom0: cam.zoom, pitch0: cam.pitchT, zoom, pitch };
    cam.zoom = zoom;
    cam.pitchT = pitch;
    DORM.altoT = 0.9;
    suenyoEl.querySelector('b').textContent = 'Durmiendo hasta el ' + DORM.hacia + '…';
    suenyoEl.classList.add('on');
  } else if (f === 'despierta') {
    DORM.ini = { pitch: POSE.pitch, manta: DORM.manta };
    DORM.prisa = 1;
    DORM.altoT = 0;
    // la cámara vuelve a como estaba (si el jugador no la ha tocado mientras dormía)
    const c = DORM.cam;
    if (c) {
      if (Math.abs(cam.zoom - c.zoom) < 1e-6) cam.zoom = c.zoom0;
      if (Math.abs(cam.pitchT - c.pitch) < 1e-6) cam.pitchT = c.pitch0;
      DORM.cam = null;
    }
    suenyoEl.classList.remove('on');
  }
}
// arco de un salto de a a b (u de 0 a 1), h de alto
function dormSalto(a, b, u, h) {
  const e = u * u * (3 - 2 * u) * 0.4 + u * 0.6;
  hero.x = lerp(a[0], b[0], e);
  hero.z = lerp(a[2], b[2], e);
  hero.y = lerp(a[1], b[1], u) + 4 * h * u * (1 - u);
}
// sustituye a stepHero mientras dura: mueve al personaje y devuelve su velocidad (0)
function dormPaso(dt) {
  const prisa = DORM.fase === 'despierta' && (keys.size > 0 || jx || jy) ? 2 : 1;
  DORM.t += dt * prisa;
  if ((jx || jy) && DORM.fase === 'duerme') dormDespertar();
  const t = DORM.t,
    L = rinDormir();
  hero.vx = hero.vy = hero.vz = 0;
  DORM.alto += (DORM.altoT - DORM.alto) * (1 - Math.exp(-1.2 * dt));
  if (DORM.fase === 'sube') {
    // se agacha mirando a la cama y salta; en el aire se vuelve para quedar de espaldas al cabecero
    const u = clamp((t - 0.2) / 0.55, 0, 1),
      haciaCama = Math.atan2(L[0] - DORM.p0[0], L[2] - DORM.p0[2]);
    if (u <= 0) hero.face = DORM.f0 + pGira(haciaCama - DORM.f0) * pSuave(t / 0.2);
    else hero.face = haciaCama + pGira(DORM_CARA - haciaCama) * pSuave(u);
    dormSalto(DORM.p0, L, u, 0.42);
    if (u > 0 && hero.ground) Snd.jump();
    hero.ground = u <= 0 || u >= 1;
    if (u >= 1) {
      Snd.tone(150, 90, 0.18, 0.05, 'sine');
      dormFase(DORM.pedido ? 'despierta' : 'cae');
    }
  } else if (DORM.fase === 'cae') {
    Object.assign(hero, { x: L[0], y: L[1], z: L[2], face: DORM_CARA, ground: true });
    if (t >= 0.33 && t - dt < 0.33) {
      // cae sobre la almohada: un «fump» y unas plumas
      Snd.tone(120, 70, 0.3, 0.06, 'sine');
      const pc = [CAMA[0] + 0.36, GY + 0.47, CAMA[1]];
      for (let k = 0; k < 7; k++) {
        const a = Math.random() * TAU;
        fx(
          pc,
          [Math.cos(a) * 0.35, 0.5 + Math.random() * 0.4, Math.sin(a) * 0.35],
          1.6,
          [39, 58],
          0,
          0.5,
          2.2,
          2.4,
          FXM.HOJA,
          0.4,
          3,
          0.1
        );
      }
    }
    if (t >= 0.6) dormFase(DORM.pedido ? 'despierta' : 'tapa');
  } else if (DORM.fase === 'tapa') {
    Object.assign(hero, { x: L[0], y: L[1], z: L[2], face: DORM_CARA, ground: true });
    if (t < dt * 1.5) Snd.tone(700, 260, 0.45, 0.012, 'triangle');
    DORM.manta = pSuave(t / 0.7);
    if (t >= 0.75) dormFase(DORM.pedido ? 'despierta' : 'duerme');
  } else if (DORM.fase === 'duerme') {
    Object.assign(hero, { x: L[0], y: L[1], z: L[2], face: DORM_CARA, ground: true });
    DORM.manta = 1;
    // el tiempo corre ×30 y frena al acercarse a la hora (sin pasarse)
    const falta = (((DORM.meta - WX.day) % 1) + 1) % 1;
    if (DORM.llego > 0 || falta < 0.002) {
      DORM.prisa = 1;
      if (!DORM.llego) {
        suenyoEl.querySelector('b').textContent = DORM.hacia === 'amanecer' ? '¡Ya amanece!' : 'Ya atardece';
        rinCampanita();
      }
      DORM.llego += dt;
      if (DORM.llego > 1.6) dormFase('despierta');
    } else DORM.prisa = 1 + (DORM_PRISA - 1) * pSuave(t / 1.5) * clamp(falta / 0.03, 0.05, 1);
    // zetas que suben desde la cabeza, y un ronquido muy bajito
    DORM.zeta -= dt;
    if (DORM.zeta <= 0) {
      DORM.zeta = 2.2;
      const n = (PERS.zetas = (PERS.zetas || 0) + 1) % 3,
        c = pCuerpo(0.05, 0.5, 0);
      pZeta([c[0], c[1] + 0.06 + n * 0.04, c[2]], 0.05 + n * 0.02, [39, 58, 62, 61], 3.2, 0.45);
      Snd.tone(150, 120, 0.7, 0.008, 'sine');
    }
  } else if (DORM.fase === 'despierta') {
    // se destapa (0-0,4), se levanta (0,25-0,75), se estira y bosteza (0,75-1,35) y baja de un salto (1,35-1,9)
    DORM.manta = DORM.ini.manta * (1 - pSuave(t / 0.4));
    const E = rinBajar(),
      fuera = Math.atan2(E[0] - L[0], E[2] - L[2]);
    if (t >= 0.8 && t - dt * prisa < 0.8) {
      Snd.tone(330, 520, 0.35, 0.03, 'triangle');
      setTimeout(() => Snd.tone(520, 260, 0.6, 0.025, 'triangle'), 330);
    }
    if (t < 1.35) {
      Object.assign(hero, { x: L[0], y: L[1], z: L[2], ground: true });
      hero.face = DORM_CARA + pGira(fuera - DORM_CARA) * pSuave((t - 0.9) / 0.45);
    } else {
      const u = clamp((t - 1.45) / 0.45, 0, 1);
      hero.face = fuera;
      dormSalto(L, E, u, 0.32);
      if (u > 0 && hero.ground) Snd.jump();
      hero.ground = u <= 0 || u >= 1;
      if (u >= 1) {
        Snd.land();
        DORM.on = false;
        DORM.fase = '';
        DORM.manta = 0;
        hero.vy = 0;
        persActividad();
      }
    }
  }
  rinManta(DORM.manta);
  WX.prisa = DORM.on ? DORM.prisa : 1;
  return 0;
}
// la pose mientras dura (la llama personalidad.js en lugar de los gestos)
function dormPose(P) {
  const t = DORM.t,
    lado = DORM.fase;
  P.flot = 0;
  if (lado === 'sube') {
    const ag = pTramo(t, 0, 0.16, 0.18, 0.26),
      u = clamp((t - 0.2) / 0.55, 0, 1);
    P.dy -= 0.06 * ag;
    P.sy *= 1 - 0.12 * ag + 0.08 * Math.sin(Math.PI * u);
    P.sx *= 1 + 0.08 * ag;
    P.legL = P.legR = -0.6 * Math.sin(Math.PI * u);
    P.cape += 0.5 * Math.sin(Math.PI * u);
  } else if (lado === 'cae') {
    // se deja caer de espaldas y rebota un poco
    const u = t / 0.6,
      k = u < 0.55 ? (u / 0.55) ** 2 : 1 + 0.07 * Math.sin(((u - 0.55) / 0.45) * Math.PI) * (1 - (u - 0.55) / 0.45);
    P.pitch += DORM_ACOSTADO * k;
    P.dy += DORM_ALTO * Math.min(1, k);
    PERS.ojo = u > 0.6 ? 1 : 0;
    P.flame = 1 - 0.6 * Math.min(1, k);
  } else if (lado === 'tapa' || lado === 'duerme') {
    P.pitch += DORM_ACOSTADO;
    P.dy += DORM_ALTO;
    P.sx *= 1 + 0.03 * Math.sin(G.now * 2.1); // respira
    P.hood -= 0.2;
    P.flame = 0.4;
    PERS.ojo = 1;
  } else if (lado === 'despierta') {
    const up = pSuave((t - 0.25) / 0.5),
      st = pArco(t, 0.75, 1.35),
      u = clamp((t - 1.45) / 0.45, 0, 1);
    P.pitch += DORM.ini.pitch * (1 - up) - 0.14 * st;
    P.dy += DORM_ALTO * (1 - up);
    P.sy *= 1 + 0.12 * st + 0.06 * Math.sin(Math.PI * u);
    P.sx *= 1 - 0.06 * st;
    P.hood -= 0.35 * st;
    P.cape += 0.3 * st;
    P.legL = P.legR = -0.5 * Math.sin(Math.PI * u);
    P.flame = 0.4 + 0.6 * up;
    PERS.ojo = t < 0.55 || (t > 0.8 && t < 1.25) ? 1 : 0;
  }
}
