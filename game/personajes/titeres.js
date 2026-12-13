/* ---- títeres: personajes que se mueven sin ser tú (los otros jugadores del online; para probar, /clones) ----
   Cada personaje de CHARS se copia una vez del rig (G.base) a prototipos, uno por pieza, con el origen en su
   articulación: cuerpo (con la cara), falda, capucha, piernas y los dos trozos de capa; el parapente es uno para todos.
   Un títere es una entidad por pieza (no choca, no se guarda, no se elige en el editor) que se vuelve a estampar cada
   fotograma con su matriz, con la misma cuenta que la animación de tu personaje (actualizar/16-personaje.part.js),
   más sencilla: andar, saltar, caer y planear, sin muelles de verdad; los gestos llegan hechos (t.gestoObj: la pose
   que se suma a la animación, ver red/gestos-red.js).
   Quien lo mueve solo pone t.pos, t.face (o nada: mira hacia donde va), t.suelo y t.planea; la velocidad sale sola
   de cómo cambia la posición, o de t.velObj si la sabe (los remotos: la de su tramo entre dos posiciones, sin el
   temblor de los fotogramas). titereCrear, titereBorrar, titeresPaso (cada fotograma, desde bucle.js). */
const TIT_PIEZAS = [
  // pieza, partes del rig, articulación (en el personaje, en reposo)
  ['cuerpo', ['hero', 'face'], [0, 0, 0]],
  ['falda', ['skirt'], [0, 0.245, 0]],
  ['capucha', ['hood'], [0, 0.51, -0.04]],
  ['piernaI', ['legL'], [-0.05, 0.12, 0]],
  ['piernaD', ['legR'], [0.05, 0.12, 0]],
  ['capa1', ['cape1'], [0, 0.385, -0.125]],
  ['capa2', ['cape2'], [0, 0.235, -0.14]]
];
const TIT_ART = Object.fromEntries(TIT_PIEZAS.map(([k, , o]) => [k, o])),
  TIT_PLANEO = [0, 0.42, 0], // (la articulación del parapente)
  TIT_LEJOS = 45; // más lejos de la cámara no se vuelven a dibujar
CHARS.forEach((c, i) => {
  for (const [k, partes, o] of TIT_PIEZAS)
    proto(
      `tit_${c.id}_${k}`,
      'títere',
      () => catCopiar({ partes: partes.map(p => p + sfxOf(i)), origen: o, vecinos: false }),
      {
        copia: true,
        choque: false
      }
    );
});
proto(
  'tit_parapente',
  'títere',
  () =>
    catCopiar({
      partes: ['glider', ...Array.from({ length: GLIDE_GEO.N }, (_, c) => ['gc' + c, 'gt' + c]).flat()],
      origen: TIT_PLANEO,
      vecinos: false
    }),
  { copia: true, choque: false }
);

const TITERES = new Map();
let titSig = 1;
const titNombresEl = document.createElement('div');
titNombresEl.id = 'titNombres';
document.body.appendChild(titNombresEl);

function titereCrear({ pj = 0, pos, face = 0, nombre = '' }) {
  const c = CHARS[((pj % CHARS.length) + CHARS.length) % CHARS.length],
    mapa = mapaEn(pos[0], pos[2]),
    t = {
      id: 'tit-' + titSig++,
      pj: c.id,
      pjN: pj,
      an: c.anim,
      nombre,
      pos: [...pos],
      prev: [...pos],
      face,
      faceObj: null,
      vel: [0, 0, 0],
      sp: 0,
      suelo: true,
      planea: false,
      fase: Math.random() * TAU,
      flut: Math.random() * TAU,
      k: { lean: 0, sk: 0, sr: 0, hp: 0, hr: 0, p1: 0.26, r1: 0, p2: 0.2, planeo: 0 },
      gesto: PROTOCOLO.GESTO_CAMPOS.map(() => 0), // la pose de los gestos (la de ahora, hacia t.gestoObj)
      gestoObj: null,
      piezas: {},
      mapa
    };
  // (seguidas: así sus splats caen en las mismas filas y se suben menos a la GPU)
  for (const [k] of TIT_PIEZAS) t.piezas[k] = titPiezaCrear(`tit_${c.id}_${k}`, pos, mapa);
  t.planeo = titPiezaCrear('tit_parapente', pos, mapa);
  t.planeo.visible = false;
  entEstampar(t.planeo);
  t.el = document.createElement('div');
  t.el.className = 'titNombre';
  t.el.textContent = nombre; // (siempre como texto: el nombre puede venir de otro jugador)
  titNombresEl.appendChild(t.el);
  TITERES.set(t.id, t);
  titPosar(t, 0, 0);
  return t;
}
function titPiezaCrear(proto, pos, mapa) {
  const e = entCrear({ proto, pos, guardar: false, choca: false, mapa });
  e.noElegir = true;
  e.titere = true;
  return e;
}
function titereBorrar(t) {
  for (const e of Object.values(t.piezas)) entBorrar(e.id, false);
  entBorrar(t.planeo.id, false);
  t.el.remove();
  TITERES.delete(t.id);
}
function titeresBorrarTodos() {
  for (const t of [...TITERES.values()]) titereBorrar(t);
}

/* ---------------- cada fotograma ---------------- */
function titeresPaso(time, dt) {
  if (!TITERES.size) return;
  clonesPaso(time, dt);
  const ojo = camaraOjo();
  for (const t of [...TITERES.values()]) {
    // si alguien quitó sus piezas (al quitar la zona), el títere se va con ellas
    if (!ENTS.has(t.piezas.cuerpo.id) || !ENTS.has(t.planeo.id)) {
      titereBorrar(t);
      continue;
    }
    // la velocidad, la que digan o de cómo ha cambiado la posición (suavizada: quien lo mueve puede ir a saltos)
    const kv = 1 - Math.exp(-(t.velObj ? 8 : 12) * dt);
    for (let a = 0; a < 3; a++) {
      t.vel[a] = lerp(t.vel[a], t.velObj ? t.velObj[a] : dt > 0 ? (t.pos[a] - t.prev[a]) / dt : 0, kv);
      t.prev[a] = t.pos[a];
    }
    t.sp = Math.hypot(t.vel[0], t.vel[2]);
    const lejos = Math.hypot(t.pos[0] - ojo[0], t.pos[1] - ojo[1], t.pos[2] - ojo[2]) > TIT_LEJOS;
    if (!lejos) titPosar(t, time, dt);
    titNombre(t, lejos);
  }
}
const camaraOjo = () => {
  const cp = Math.cos(RC.pitch);
  return [
    RC.tx + Math.sin(RC.yaw) * cp * RC.dist,
    RC.ty + Math.sin(RC.pitch) * RC.dist,
    RC.tz + Math.cos(RC.yaw) * cp * RC.dist
  ];
};
function titNombre(t, lejos) {
  const p = project([t.pos[0], t.pos[1] + 0.78, t.pos[2]]),
    ver = !lejos && p[2] && !MAP.on && !ED.on && p[0] > -0.1 && p[0] < 1.1 && p[1] > -0.1 && p[1] < 1.1;
  if (ver !== t.elVer) {
    t.elVer = ver;
    t.el.style.display = ver ? 'block' : 'none';
  }
  if (!ver) return;
  t.el.style.left = (p[0] * 100).toFixed(2) + '%';
  t.el.style.top = (p[1] * 100).toFixed(2) + '%';
}
// una pieza en su sitio: copia sus splats con la matriz A, con la articulación en p
function titPieza(e, A, p) {
  e.pos[0] = p[0];
  e.pos[1] = p[1];
  e.pos[2] = p[2];
  splatsEstampar(protoDatos(e.proto), e.i, A, p, e.visible ? (e.alfa ?? 1) : 0, (e.capaVer ?? e.capa) * 65536);
  espacioMarcar(e.i, e.n);
}
const titRx = a => rotM([1, 0, 0], a),
  titRz = a => rotM([0, 0, 1], a);
// la pose: la cuenta de tu personaje, sin gestos y con los muelles cambiados por un suavizado
function titPosar(t, time, dt) {
  const AN = t.an,
    k = t.k,
    vy = t.vel[1],
    sp = t.sp,
    mv01 = clamp(sp / 2, 0, 1),
    suave = (n, v, r = 10) => (k[n] = lerp(k[n], v, 1 - Math.exp(-r * dt)));
  // hacia dónde mira: la que le digan o, si no, hacia donde va
  const objetivo = t.faceObj ?? (sp > 0.15 ? Math.atan2(t.vel[0], t.vel[2]) : t.face);
  let dg = (((objetivo - t.face + Math.PI) % TAU) + TAU) % TAU;
  t.face += (dg - Math.PI) * Math.min(1, dt * 10);
  // (andando hacia atrás, mirando a su objetivo: las piernas también hacia atrás)
  const atras = t.vel[0] * Math.sin(t.face) + t.vel[2] * Math.cos(t.face) < -0.3 * sp ? -1 : 1;
  t.fase += atras * Math.min(sp, 4) * dt * 5.2;
  t.flut += dt;
  const flut = Math.sin(time * 7.3 + t.flut * 0.5) * 0.06 + Math.sin(time * 11.1 + t.flut) * 0.03,
    s = Math.abs(Math.sin(t.fase));
  suave('lean', clamp(sp * 0.045, -0.25, 0.4));
  // los gestos (saludar, sentarse, dormir…: lo que manda su dueño, GESTO_CAMPOS), suavizados
  const kg = 1 - Math.exp(-10 * dt),
    G_ = t.gesto;
  for (let j = 0; j < G_.length; j++) G_[j] = lerp(G_[j], t.gestoObj?.[j] ?? 0, kg);
  const [gdy, gox, goz, gpitch, groll, gyaw, gsx, gsy, glegL, glegR, ghood, gcape] = G_;
  // voltereta (t.roll) y mortal hacia atrás (t.flip): la vuelta entera, como la de tu personaje (los pone
  // red/habilidades-red.js)
  const fp = t.flip > 0 ? 1 - t.flip / 0.55 : 0,
    rp = t.roll > 0 ? 1 - t.roll / 0.45 : fp,
    ra = t.roll > 0 ? TAU * rp * rp * (3 - 2 * rp) : fp > 0 ? -TAU * fp * fp * (3 - 2 * fp) : 0,
    RR = titRx(ra),
    rrc = mv(RR, [0, 0.26, 0]),
    YR = rotM([0, 1, 0], t.face + gyaw),
    rof = mv(YR, [-rrc[0], 0.26 - rrc[1], -rrc[2]]),
    tuck = 1 - 0.18 * Math.sin(Math.PI * rp);
  const bob = t.suelo ? s * AN.bob * mv01 + s * s * AN.hop * mv01 : 0,
    stretch =
      1 +
      (t.suelo
        ? s * 0.04 * AN.squash * mv01 * (AN.hop > 0 ? 1 : 0.4)
        : Math.min(0.12, Math.abs(vy) * 0.02) * AN.squash * (t.planea ? 0 : 1)),
    sq = Math.max(0.6, stretch),
    sqx = tuck / Math.sqrt(sq),
    sway = AN.sway * Math.sin(t.fase) * mv01;
  const YB = mul(
      YR,
      mul(
        RR,
        mul(
          titRx(k.lean * AN.lean + gpitch),
          mul(titRz(sway + groll), [sqx * (1 + gsx), 0, 0, 0, sq * (1 + gsy), 0, 0, 0, sqx * (1 + gsx)])
        )
      )
    ),
    gof = [Math.cos(t.face) * gox + Math.sin(t.face) * goz, -Math.sin(t.face) * gox + Math.cos(t.face) * goz],
    HP = [t.pos[0] + gof[0] + rof[0], t.pos[1] + bob + gdy + rof[1], t.pos[2] + gof[1] + rof[2]],
    en = o => {
      const w = mv(YB, o);
      return [HP[0] + w[0], HP[1] + w[1], HP[2] + w[2]];
    },
    P = t.piezas;
  titPieza(P.cuerpo, YB, HP);
  // falda y capucha
  const stepW = t.suelo ? Math.sin(t.fase * 2) * clamp(sp / 2.5, 0, 1) : 0;
  suave('sk', clamp(sp * 0.06 - vy * 0.03, -0.3, 0.45) + stepW * 0.05, 14);
  suave('sr', Math.sin(t.fase) * 0.06 * mv01, 14);
  titPieza(P.falda, mul(YB, mul(titRx(k.sk), titRz(k.sr))), en(TIT_ART.falda));
  suave(
    'hp',
    clamp(-0.1 - sp * 0.12 - Math.max(0, -vy) * 0.1 + Math.max(0, vy) * 0.08, -1, 0.5) + stepW * 0.12 + flut * 0.5,
    8
  );
  titPieza(P.capucha, mul(YB, titRx(k.hp * (AN.stiff ? 0.4 : 1) + ghood)), en(TIT_ART.capucha));
  // piernas
  const swg = t.suelo ? Math.sin(t.fase) * 0.75 * mv01 : -0.5;
  for (const [n, sg] of [
    ['piernaI', 1],
    ['piernaD', -1]
  ])
    titPieza(
      P[n],
      mul(
        YB,
        titRx((t.suelo ? swg * sg : swg * (sg > 0 ? 1 : 0.4)) * (AN.stiff ? 0.55 : 1) + (sg > 0 ? glegL : glegR))
      ),
      en(TIT_ART[n])
    );
  // capa en dos trozos: el aire la levanta al avanzar y al caer
  suave(
    'p1',
    clamp(0.26 + sp * 0.32 + Math.max(0, -vy) * 0.12 - Math.max(0, vy) * 0.06, -0.45, 1.45) + flut * (0.4 + sp * 0.1),
    12
  );
  suave('p2', clamp(0.08 + k.p1 * 0.45 + sp * 0.12 + flut * 1.4, -0.4, 1), 8);
  const c1 = TIT_ART.capa1,
    c2 = TIT_ART.capa2,
    R1 = mul(YB, titRx(k.p1 + gcape)),
    P1 = en(c1),
    d12 = mv(R1, [c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]]);
  titPieza(P.capa1, R1, P1);
  titPieza(P.capa2, mul(R1, titRx(k.p2)), [P1[0] + d12[0], P1[1] + d12[1], P1[2] + d12[2]]);
  // parapente: se abre y se cierra (escala), y se esconde del todo al cerrarse
  suave('planeo', t.planea ? 1 : 0, t.planea ? 14 : 10);
  const g = t.planeo;
  if (k.planeo > 0.02) {
    const q = k.planeo,
      GA = mul(
        YB,
        mul(mul(titRz(Math.sin(time * 2.3 + t.flut) * 0.04), titRx(clamp(-vy * 0.06, -0.3, 0.3))), [
          q,
          0,
          0,
          0,
          0.3 + 0.7 * q,
          0,
          0,
          0,
          q
        ])
      );
    g.visible = true;
    titPieza(g, GA, en(TIT_PLANEO));
  } else if (g.visible) {
    g.visible = false;
    entApagar(g);
  }
}

/* ---------------- /clones: títeres que andan solos (para medir y ver cómo quedan) ---------------- */
const CLON_NOMBRES = [
  'Nube',
  'Brasa',
  'Musgo',
  'Trueno',
  'Lirio',
  'Escarcha',
  'Ámbar',
  'Ceniza',
  'Rocío',
  'Sauce',
  'Bruma',
  'Coral',
  'Fresno',
  'Ortiga',
  'Cobre',
  'Lince',
  'Grillo',
  'Avena',
  'Tizón',
  'Perla'
];
const CLONES = new Map(); // id del títere → su ruta
// cuántos: los que falten se crean alrededor de ti y los que sobren se quitan
function clonesPoner(n, pj = null) {
  for (const [id, r] of [...CLONES]) {
    if (CLONES.size <= n) break;
    titereBorrar(r.t);
    CLONES.delete(id);
  }
  let i = CLONES.size;
  while (CLONES.size < n) {
    const a = Math.random() * TAU,
      d = 2.5 + Math.random() * 5,
      c = [hero.x + Math.cos(a) * d, hero.z + Math.sin(a) * d],
      r = 0.8 + Math.random() * 2.2,
      v = 0.9 + Math.random() * 1.7,
      modo = i % 5 === 4 ? 'planea' : i % 3 === 1 ? 'salta' : 'anda',
      ang = Math.random() * TAU,
      x = c[0] + Math.cos(ang) * r,
      z = c[1] + Math.sin(ang) * r,
      y = groundAt(x, z, hero.y + 2) ?? hero.y;
    const t = titereCrear({
      pj: pj ?? i,
      pos: [x, modo === 'planea' ? y + 2.5 : y, z],
      nombre: CLON_NOMBRES[i % CLON_NOMBRES.length] + (i >= CLON_NOMBRES.length ? ' ' + (1 + Math.floor(i / 20)) : '')
    });
    CLONES.set(t.id, { t, c, r, w: (v / r) * (Math.random() < 0.5 ? -1 : 1), ang, modo, vy: 0, alto: 2.5 });
    i++;
  }
}
function clonesPaso(time, dt) {
  for (const [id, R] of CLONES) {
    const t = R.t;
    if (!TITERES.has(t.id)) {
      CLONES.delete(id);
      continue;
    }
    const a0 = R.ang;
    R.ang += R.w * dt;
    const x = R.c[0] + Math.cos(R.ang) * R.r,
      z = R.c[1] + Math.sin(R.ang) * R.r,
      suelo = groundAt(x, z, t.pos[1] + 0.4);
    // sin suelo delante (el borde de la isla): da la vuelta
    if (suelo === null && R.modo !== 'planea') {
      R.ang = a0;
      R.w = -R.w;
      continue;
    }
    t.pos[0] = x;
    t.pos[2] = z;
    if (R.modo === 'planea') {
      // en el aire, siempre a la misma altura sobre el suelo (o donde estaba, si debajo no hay nada)
      const base = (suelo ?? t.pos[1] - R.alto) + R.alto + Math.sin(time * 0.7 + R.r) * 0.3;
      t.pos[1] = lerp(t.pos[1], base, 1 - Math.exp(-2 * dt));
      t.suelo = false;
      t.planea = true;
      continue;
    }
    if (t.suelo && R.modo === 'salta' && Math.random() < dt * 0.7) {
      R.vy = MV.jump;
      t.suelo = false;
    }
    R.vy -= MV.grav * dt;
    t.pos[1] += R.vy * dt;
    if (t.pos[1] <= suelo) {
      t.pos[1] = suelo;
      R.vy = 0;
      t.suelo = true;
    } else if (t.pos[1] > suelo + 0.05) t.suelo = false;
  }
}
