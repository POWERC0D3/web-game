/* ---- la bajada y la subida: entre tu isla y el mundo principal, por una capa de nubes ----
   Entre tu isla y el mundo hay una capa de nubes de verdad (BAJ.grosor m de alto): bultos de nube en 3D alrededor de
   ti (prototipos nube_clara_* y nube_tormenta_*, puestos y movidos por nubesPaso), el cielo y la bruma del color de la
   nube, cerrándose cuanto más dentro estás (bajadaCielo, bajadaBruma). En el centro de la capa, donde no se ve nada más
   allá de unos metros, se cambia de zona (bajadaTraspaso): ahí va lo que tarde (cargar el terreno y, con el online, el
   paso de un servidor o una sala a otra). Las nubes que te rodean pasan contigo, así que no se nota el salto.
   Bajar (tranquilo): te tiras de la isla, caes un rato viéndola alejarse y entras en las nubes claras; el planeador se
   abre solo. Cruzas la capa planeando; si lo de abajo aún no está, te quedas en lo más espeso hasta que lo esté. Sales
   por debajo sobre la zona de aterrizaje del mundo (meta.aterrizaje, más hacia el lado por el que saltaste) y bajas.
   Subir (el vendaval): en el mundo hay corrientes de viento (prototipo «corriente», en meta.corrientes, con una columna
   que se ve desde lejos). Metido en una, el planeador se abre solo y la tormenta te sube: sacudidas, rachas, hojas,
   nubes oscuras que giran y rayos. Sales de ella bajo tu isla, por el lado que toca; el viento te sube por fuera de su
   borde y planeas hasta ella.
   Mientras el planeador va abierto a la fuerza (hero.planeoAuto, ver jugador/jugador.js) solo puedes moverte con él:
   nada de habilidades, ataques ni volver a base (planeoForzado). Se cierra al tocar suelo. */
const MUNDO_PRINCIPAL = 'principal';
const BAJ = {
  empieza: -10, // y bajo la isla donde empieza la bajada (aún sin nubes: caes viendo la isla alejarse)
  capaIsla: -22, // techo de la capa de nubes bajo la isla (el motor no dibuja nada por debajo de y = −30: SUELO_VISTO)
  grosor: 15, // m de capa
  cambio: 6, // m dentro de la capa (desde arriba) donde se cambia de zona, al bajar y al subir: ya en lo espeso
  alto: 18, // m sobre el suelo del mundo donde acaba la capa por abajo
  vNubes: -3.2, // m/s de caída en las nubes
  vSale: -4.2, // y al salir de ellas, hasta cerca del suelo
  sube: 7.5, // m/s de subida en una corriente
  subeCapa: 14, // m sobre la corriente donde empieza la capa de tormenta
  espera: 1.2, // s como poco en las nubes después del cambio
  max: 20, // s como mucho esperando a que esté listo
  radio: 1.5, // m (por la escala de la corriente) para meterse en ella
  nubes: 40 // bultos de nube a tu alrededor
};
const BAJADA = {
  fase: null, // null | baja: 'cae' → 'nubes' → 'llega' → 'sale' | sube: 'corriente' → 'arriba' → 'planea'
  k: 0, // lo espesa que es la nube donde estás (0–1)
  s: 0, // la fuerza de la tormenta (0–1): sacudidas, rachas, viento
  t: 0,
  capa: null, // { y0, y1 (abajo, arriba), modo: 'clara' | 'tormenta', eje: [x, z] o null }
  corriente: null,
  listo: false,
  listos: 0,
  huecos: 0,
  msCarga: 0, // lo que tardó la última llegada en estar lista (desde el cambio)
  traspaso: null, // { desde, hacia, t }: el último cambio de zona
  corrientes: [],
  tCorr: 0,
  tFx: 0,
  tFx2: 0,
  racha: 0,
  rayo: 0, // (0–1: el destello de un rayo, en el color de la nube)
  tRayo: 0,
  viento: 0 // (para el sonido del viento: audio/sonido.js)
};
const SUELO_VISTO = -29.4; // (por debajo, nada se dibuja: ver «put away» en engine/src/webgl/shaders.mjs)
const bajadaActiva = () => BAJADA.fase !== null;
const planeoForzado = () => !!hero.planeoAuto;
// lo espesa que es la capa a d m de su techo: se cierra en 4,5 m y se abre en los últimos 4,5
const bajadaEspesor = d => smooth01(d / 4.5) * smooth01((BAJ.grosor - d) / 4.5);
const capaIsla = modo => ({ y0: BAJ.capaIsla - BAJ.grosor, y1: BAJ.capaIsla, modo, eje: null });

// lo que el mundo de abajo prepara solo la primera vez (hornear sus prototipos, arrancar los hilos que generan el
// terreno y pasarles los suyos): se hace al arrancar, bajo la pantalla de carga, para que la primera bajada no dé un
// tirón. Medido: ~0,25 s de prototipos, que si no caían de golpe en el fotograma del cambio
const BAJADA_PROTOS = [
  ...GEN_PIEZAS.flatMap(p => p.protos),
  'farol',
  'hoguera',
  'portal',
  'corriente',
  ...[1, 2, 3].flatMap(v => [`nube_clara_${v}`, `nube_tormenta_${v}`])
];
function bajadaPrecalentar() {
  const t0 = performance.now();
  for (const n of BAJADA_PROTOS) if (PROTOS[n]) protoDatos(n);
  const H = terHilos();
  if (H) for (const h of H) for (const n of GEN_PIEZAS.flatMap(p => p.protos)) terHiloProto(h, n);
  BAJADA.msPrecalentar = Math.round(performance.now() - t0);
}
// la zona de aterrizaje de un mundo (si no dice nada: su centro, 30 m como mucho)
function bajadaAterrizaje(W) {
  const m = W.meta;
  return m.aterrizaje || { x: m.x, z: m.z, r: Math.min(30, m.lado * 0.1) };
}
// el planeador abierto a la fuerza, cayendo o subiendo a vy (null: como siempre)
function bajadaPlaneo(vy) {
  if (!hero.gliding) Snd.glide();
  hero.gliding = true;
  hero.planeoAuto = true;
  hero.planeoVy = vy;
}
function bajadaFin() {
  // (si aún caías de tu isla, fuera el mundo de abajo que ya se empezaba a generar)
  if ((BAJADA.fase === 'cae' || BAJADA.fase === 'nubes') && !ZONA.viaje) bajadaSinDestino(ZONA.actual === 'isla');
  Object.assign(BAJADA, { fase: null, corriente: null, capa: null });
  hero.planeoVy = null;
}
function bajadaFase(fase) {
  BAJADA.fase = fase;
  BAJADA.t = 0;
}
// el cambio de zona, en lo más espeso (aquí irá el paso de servidor o de sala con el online). Las nubes que te rodean
// y tú os movéis juntos al sitio nuevo: no se nota el salto
function bajadaTraspaso(desde, hacia, x, y, z) {
  const dx = x - hero.x,
    dy = y - hero.y,
    dz = z - hero.z;
  for (const n of NUBES3D.lista) {
    n.e.mapa = hacia;
    n.p[0] += dx;
    n.p[1] += dy;
    n.p[2] += dz;
  }
  if (BAJADA.capa && BAJADA.capa.eje) {
    BAJADA.capa.eje[0] += dx;
    BAJADA.capa.eje[1] += dz;
  }
  ZONA.actual = hacia;
  zonaQuitar(desde);
  Object.assign(hero, { x, y, z });
  cam.tx += dx;
  cam.tz += dz;
  cam.ty += dy;
  BAJADA.traspaso = { desde, hacia, t: performance.now() };
}

/* ---------------- bajar ---------------- */
// dónde caerás en el mundo de abajo: en su zona de aterrizaje, más hacia el lado por el que saltaste
function bajadaDestino() {
  const a = bajadaAterrizaje(MAPAS[MUNDO_PRINCIPAL].mundo),
    dx = hero.x - MAIN_REGION[0],
    dz = hero.z - MAIN_REGION[1],
    d = Math.hypot(dx, dz) || 1,
    f = clamp(d / 30, 0, 1) * a.r;
  return [a.x + (dx / d) * f, a.z + (dz / d) * f];
}
// mientras caes, el mundo de abajo ya se va generando alrededor de donde caerás (T.foco: mundo/terreno-anillos.js):
// al cambiar de zona casi todo está hecho
function bajadaPreparar() {
  redPreparar(MUNDO_PRINCIPAL); // (y su sala del online, en segundo plano)
  const m = MAPAS[MUNDO_PRINCIPAL];
  if (!m.cargado()) m.generar();
  if (m.mundo.T) m.mundo.T.foco = bajadaDestino();
}
function bajadaSinDestino(quitar) {
  const m = MAPAS[MUNDO_PRINCIPAL];
  if (m.mundo.T) delete m.mundo.T.foco;
  if (quitar && m.cargado()) zonaQuitar(MUNDO_PRINCIPAL);
}
function bajadaCambiar() {
  const m = MAPAS[MUNDO_PRINCIPAL],
    W = m.mundo,
    [x, z] = bajadaDestino(),
    hondo = BAJADA.capa.y1 - hero.y; // (lo dentro que estás de la capa: igual en la otra)
  if (!m.cargado()) m.generar();
  bajadaSinDestino(false);
  const suelo = (W.T && terrenoAltura(W.T, x, z)) ?? genAltura(W.gen, x, z),
    y0 = suelo + BAJ.alto;
  BAJADA.capa = { y0, y1: y0 + BAJ.grosor, modo: 'clara', eje: null };
  bajadaTraspaso(ZONA.actual, MUNDO_PRINCIPAL, x, y0 + BAJ.grosor - hondo, z);
  Object.assign(BAJADA, { listo: false, listos: 0, huecos: 0 });
  bajadaFase('llega');
}
// ¿está listo lo de alrededor? (como al llegar por un portal: mundo/zonas.js)
function bajadaListo() {
  const T = TERRENOS.find(
      T => T.limites && terDentro(T, Math.floor((hero.x - T.x) / TER_CELDA), Math.floor((hero.z - T.z) / TER_CELDA))
    ),
    huecos = T ? T.huecos : 0;
  BAJADA.huecos = Math.max(BAJADA.huecos, huecos);
  return !T || (T.anillado && huecos === 0 && !terrenoEsperando(hero.x, hero.z));
}

/* ---------------- subir ---------------- */
// las corrientes de la zona en la que estás (se miran cada medio segundo)
function bajadaCorrientes() {
  const ahora = performance.now();
  if (ahora - BAJADA.tCorr > 500) {
    BAJADA.tCorr = ahora;
    BAJADA.corrientes = [...ENTS.values()].filter(e => e.proto === 'corriente' && e.visible !== false);
  }
  return BAJADA.corrientes;
}
// por dónde sales bajo tu isla: en la dirección (ux, uz) desde su centro, un poco más allá de su borde
function bajadaBordeIsla(ux, uz) {
  const [cx, cz] = MAIN_REGION,
    libre = r => groundAt(cx + ux * r, cz + uz * r, 40) === null;
  let r = 14;
  while (r < 90 && !(libre(r) && libre(r + 1) && libre(r + 2) && libre(r + 3))) r++;
  return [cx + ux * (r + 2.5), cz + uz * (r + 2.5)];
}
function bajadaSubirCambiar() {
  const W = MAPAS[ZONA.actual].mundo,
    a = W ? bajadaAterrizaje(W) : { x: hero.x, z: hero.z },
    dx = hero.x - a.x,
    dz = hero.z - a.z,
    d = Math.hypot(dx, dz),
    [ux, uz] = d > 1 ? [dx / d, dz / d] : [Math.sin(hero.face), Math.cos(hero.face)],
    [x, z] = bajadaBordeIsla(ux, uz),
    hondo = BAJADA.capa.y1 - hero.y;
  // (la tormenta sigue girando alrededor de ti: el eje se mueve contigo en bajadaTraspaso)
  BAJADA.capa = { ...capaIsla('tormenta'), eje: [hero.x, hero.z] };
  bajadaTraspaso(ZONA.actual, 'isla', x, BAJ.capaIsla - hondo, z);
  hero.face = Math.atan2(-ux, -uz);
  bajadaFase('arriba');
}

/* ---------------- cada fotograma ---------------- */
function bajadaPaso(dt) {
  const B = BAJADA;
  B.t += dt;
  if (ZONA.viaje || ED.on || ADM.fly) {
    if (B.fase) {
      bajadaFin();
      hero.planeoAuto = false;
    }
    return bajadaAmbiente(dt);
  }
  // el viento de las corrientes cercanas (de vez en cuando)
  B.tFx -= dt;
  if (B.tFx <= 0) {
    B.tFx = 0.1;
    for (const e of bajadaCorrientes())
      if (Math.hypot(e.pos[0] - hero.x, e.pos[2] - hero.z) < 30) corrienteViento(e, 1, 6 * e.escala);
  }
  if (!B.fase) {
    if (!hero.ground && !VB.fase && ZONA.actual === 'isla' && MAPAS[MUNDO_PRINCIPAL] && hero.y < BAJ.empieza) {
      vbCancelar(true);
      B.capa = capaIsla('clara');
      bajadaFase('cae');
    } else if (!VB.fase)
      for (const e of bajadaCorrientes())
        if (
          Math.hypot(e.pos[0] - hero.x, e.pos[2] - hero.z) < BAJ.radio * e.escala &&
          hero.y < e.pos[1] + 6 &&
          hero.y > e.pos[1] - 1
        ) {
          vbCancelar(true);
          const y0 = e.pos[1] + BAJ.subeCapa;
          Object.assign(B, {
            corriente: e,
            capa: { y0, y1: y0 + BAJ.grosor, modo: 'tormenta', eje: [e.pos[0], e.pos[2]] }
          });
          hero.ground = false;
          hero.y += 0.3;
          hero.vy = Math.max(hero.vy, 3);
          Snd.burst(500, 0.9, 0.08, 'bandpass', true);
          bajadaFase('corriente');
          break;
        }
    if (!B.fase) return bajadaAmbiente(dt);
  }
  if (hero.ground) {
    bajadaFin();
    return bajadaAmbiente(dt);
  }
  const C = B.capa,
    hondo = C ? C.y1 - hero.y : -1;
  switch (B.fase) {
    case 'cae': {
      // aún sin planeador: cayendo, la isla se aleja por encima
      bajadaPreparar();
      if (hero.y > BAJ.empieza + 1)
        bajadaFin(); // (ha vuelto a subir: una hoguera, por ejemplo)
      else if (hondo >= 0) bajadaFase('nubes');
      break;
    }
    case 'nubes': {
      // en las nubes de debajo de la isla: el planeador se abre solo
      bajadaPlaneo(BAJ.vNubes);
      bajadaPreparar();
      if (hondo >= BAJ.cambio) bajadaCambiar();
      break;
    }
    case 'llega': {
      // en las nubes del mundo: si lo de abajo aún no está, te quedas en lo más espeso hasta que lo esté
      if (!B.listo) {
        B.listos = bajadaListo() ? B.listos + 1 : 0;
        if ((B.listos >= 4 && B.t >= BAJ.espera) || B.t > BAJ.max) {
          B.listo = true;
          B.msCarga = Math.round(B.t * 1000);
        }
      }
      const tope = BAJ.grosor - 5; // (hasta aquí, lo espeso)
      bajadaPlaneo(B.listo ? BAJ.vNubes : BAJ.vNubes * clamp((tope - hondo) / 1.5, 0, 1));
      if (!B.listo) hero.y = Math.max(hero.y, C.y1 - tope - 0.2);
      if (hero.y < C.y0) {
        Snd.chime();
        bajadaFase('sale');
      }
      break;
    }
    case 'sale': {
      // por debajo de las nubes: deprisa hasta cerca del suelo; luego planeas como siempre
      const g = groundAt(hero.x, hero.z, hero.y);
      bajadaPlaneo(g !== null && hero.y - g < 2.5 ? null : BAJ.vSale);
      break;
    }
    case 'corriente': {
      const e = B.corriente;
      bajadaPlaneo(BAJ.sube);
      // la corriente te lleva a su centro (y las rachas te sacan de él)
      const kc = 1 - Math.exp(-2.5 * dt);
      hero.vx = lerp(hero.vx, (e.pos[0] - hero.x) * 2, kc);
      hero.vz = lerp(hero.vz, (e.pos[2] - hero.z) * 2, kc);
      if (hondo <= BAJ.cambio) bajadaSubirCambiar();
      break;
    }
    case 'arriba': {
      // bajo tu isla: el viento te sube por fuera de su borde (sin dejar que las rachas te alejen)
      bajadaPlaneo(BAJ.sube);
      {
        const dx = MAIN_REGION[0] - hero.x,
          dz = MAIN_REGION[1] - hero.z,
          d = Math.hypot(dx, dz) || 1,
          kc = 1 - Math.exp(-2 * dt);
        hero.vx = lerp(hero.vx, (dx / d) * 0.6, kc);
        hero.vz = lerp(hero.vz, (dz / d) * 0.6, kc);
      }
      if (hero.y > GY + 4.5 || B.t > 10) {
        // arriba: a planear hacia el centro
        const dx = MAIN_REGION[0] - hero.x,
          dz = MAIN_REGION[1] - hero.z,
          d = Math.hypot(dx, dz) || 1;
        hero.face = Math.atan2(dx, dz);
        hero.vx = (dx / d) * 3.2;
        hero.vz = (dz / d) * 3.2;
        hero.vy = 0;
        bajadaFase('planea');
      }
      break;
    }
    case 'planea': {
      // la caída justa para posarte hacia el centro de la isla (si no la cambias tú)
      const d = Math.hypot(MAIN_REGION[0] - hero.x, MAIN_REGION[1] - hero.z),
        v = Math.max(2, Math.hypot(hero.vx, hero.vz));
      bajadaPlaneo(-clamp(((hero.y - GY) * v) / Math.max(1, d), 0.7, 3));
      // (si no llegas y vuelves a caer bajo la isla, empieza otra vez la bajada)
      if (hero.y < BAJ.empieza) {
        B.capa = capaIsla('clara');
        bajadaFase('cae');
      }
      break;
    }
  }
  bajadaAmbiente(dt);
}

/* ---------------- lo que se siente: nubes, tormenta, viento ---------------- */
function bajadaAmbiente(dt) {
  const B = BAJADA,
    C = B.capa,
    hondo = C ? C.y1 - hero.y : -1,
    kq = C ? bajadaEspesor(hondo) : 0;
  B.k += (kq - B.k) * (1 - Math.exp(-6 * dt));
  if (B.k < 0.002) B.k = 0;
  const tormenta = !!(C && C.modo === 'tormenta'),
    // la tormenta te zarandea desde que te coge la corriente hasta que sales de las nubes; en las claras, un vaivén
    sq = tormenta
      ? B.fase === 'corriente'
        ? 0.35 + 0.65 * smooth01(B.t / 1.5)
        : B.fase === 'arriba'
          ? Math.max(B.k, 0.5 * smooth01(1 - B.t / 3))
          : 0
      : 0.12 * B.k;
  B.s += (sq - B.s) * (1 - Math.exp(-4 * dt));
  if (B.s < 0.002) B.s = 0;
  B.viento = clamp(B.s * 0.5 + B.k * 0.12, 0, 0.6);
  B.rayo = Math.max(0, B.rayo - dt * 4);
  nubesPaso(dt);
  if (!C || hero.ground) return;
  // rachas: empujones a los lados y bandazos del personaje
  if ((B.racha -= dt) <= 0 && B.s > 0.05) {
    B.racha = 0.25 + Math.random() * (tormenta ? 0.45 : 1.2);
    const f = B.s * (tormenta ? 2.6 : 0.8),
      a = Math.random() * TAU;
    hero.vx += Math.cos(a) * f;
    hero.vz += Math.sin(a) * f;
    hero.face += (Math.random() - 0.5) * 0.5 * B.s;
    if (tormenta && Math.random() < 0.5) Snd.burst(300 + Math.random() * 500, 0.5, 0.05 * B.s, 'bandpass', true);
  }
  // lo que pasa a tu lado: motas de nube (bajando) o hojas y rachas que suben más deprisa que tú (subiendo)
  if ((B.tFx2 -= dt) <= 0 && (B.k > 0.05 || B.s > 0.2)) {
    B.tFx2 = 0.04;
    const n = tormenta ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU,
        r = 1 + Math.random() * 5,
        p = [hero.x + Math.cos(a) * r, hero.y - 3 + Math.random() * 6, hero.z + Math.sin(a) * r];
      if (!tormenta) fx(p, [0.3, 0.4, 0.2], 1.4, [39, 58], 0, 0, 0, 1.3, FXM.ESTELA, 1.6);
      else if (Math.random() < 0.45 && C.eje)
        fx(
          [C.eje[0], hero.y - 4, C.eje[1]],
          [r, 11 + Math.random() * 5, a],
          1.4,
          [
            [13, 14, 21],
            [12, 13, 20],
            [17, 18, 19]
          ][(Math.random() * 3) | 0],
          0,
          0,
          0,
          3,
          FXM.ESPIRAL | FXM.HOJA,
          1.4,
          2.5,
          0.1
        );
      else fx(p, [0, 16 + Math.random() * 6, 0], 0.5, [39, 58, 55], 0, 0, 0, 1.6, FXM.ESTELA, 1.2);
    }
  }
  // rayos dentro de la tormenta
  if (tormenta && B.k > 0.3 && (B.tRayo -= dt) <= 0) {
    B.tRayo = 0.9 + Math.random() * 2.2;
    const a = Math.random() * TAU,
      r = 5 + Math.random() * 6,
      x = hero.x + Math.cos(a) * r,
      z = hero.z + Math.sin(a) * r,
      y = hero.y + 2 + Math.random() * 4;
    bolt(
      [x, y, z],
      [x + (Math.random() - 0.5) * 3, y - 7 - Math.random() * 3, z + (Math.random() - 0.5) * 3],
      [39, 58, 57],
      24,
      1.1
    );
    B.rayo = 1;
    Snd.burst(2400, 0.18, 0.09, 'bandpass', true);
    setTimeout(() => Snd.burst(90, 2.2, 0.22, 'lowpass', true), 120 + r * 40);
  }
}
// partículas de viento subiendo en espiral por una corriente
function corrienteViento(e, n, alto) {
  for (let k = 0; k < n; k++)
    fx(
      [e.pos[0], e.pos[1] + 0.1 + Math.random() * alto, e.pos[2]],
      [(0.4 + Math.random() * 0.8) * e.escala, 2.6 + Math.random() * 2.5, Math.random() * TAU],
      1.6 + Math.random(),
      [39, 57, 34],
      0,
      0,
      0,
      2.2,
      FXM.ESPIRAL | FXM.ESTELA,
      1,
      2.6,
      0.12
    );
}
// el cielo y la bruma toman el color de la nube cuanto más dentro estás (y el destello de los rayos): ver mundo/cielo.js
function bajadaCielo(sky) {
  const B = BAJADA;
  if (B.k <= 0.002 || !B.capa) return sky;
  const c = B.capa.modo === 'tormenta' ? [0.13, 0.12, 0.19].map(v => lerp(v, 0.8, B.rayo * 0.7)) : [0.9, 0.92, 0.97],
    k = B.k * (B.capa.modo === 'tormenta' ? 0.8 : 0.55);
  return sky.map((v, i) => lerp(v, c[i], k));
}
// lo oscura que se pone la tormenta (brillo del lienzo; ver mundo/cielo.js)
const bajadaLuz = () => (BAJADA.capa && BAJADA.capa.modo === 'tormenta' ? 1 - 0.3 * BAJADA.k + 0.5 * BAJADA.rayo : 1);
// la bruma de las nubes: [fuerza, desde, hasta] (m), o null
function bajadaBruma() {
  const k = BAJADA.k;
  return k > 0.002 ? [smooth01(k) * 0.75, 6, 18] : null;
}
// sacudidas de la cámara en la tormenta (y un vaivén suave en las nubes claras): ver nucleo/bucle.js
function bajadaSacudir(rc, t) {
  const s = BAJADA.s;
  if (s < 0.01) return;
  const a = s * s * 0.35,
    w = s * 0.25;
  rc.tx += (Math.random() - 0.5) * a + Math.sin(t * 1.7) * w;
  rc.ty += (Math.random() - 0.5) * a * 0.7 + Math.sin(t * 2.3 + 1) * w * 0.6;
  rc.tz += (Math.random() - 0.5) * a + Math.sin(t * 1.3 + 2) * w;
  rc.yaw += Math.sin(t * 0.9) * 0.04 * s;
}

/* ---------------- los bultos de nube ----------------
   Hasta BAJ.nubes bultos (entidades sin guardar) dentro de la capa, a menos de 14 m de ti. Las claras derivan con el
   viento; las de tormenta giran alrededor de su eje y suben. Las que se quedan atrás se vuelven a poner por delante
   (debajo al bajar, encima al subir); fuera de la capa no hay. */
const NUBES3D = { lista: [] };
// ¿tapa a la cámara? (lo que hay entre ella y el personaje se queda sin nubes: se ven pasar alrededor, no delante)
function nubeTapa(p) {
  const cp = Math.cos(RC.pitch),
    e = [
      RC.tx + Math.sin(RC.yaw) * cp * RC.dist,
      RC.ty + Math.sin(RC.pitch) * RC.dist,
      RC.tz + Math.cos(RC.yaw) * cp * RC.dist
    ],
    h = [hero.x, hero.y + 0.4, hero.z],
    d = [h[0] - e[0], h[1] - e[1], h[2] - e[2]],
    l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1,
    u = clamp(((p[0] - e[0]) * d[0] + (p[1] - e[1]) * d[1] + (p[2] - e[2]) * d[2]) / l2, 0, 1.15);
  return Math.hypot(p[0] - e[0] - d[0] * u, p[1] - e[1] - d[1] * u, p[2] - e[2] - d[2] * u) < 4.2;
}
function nubeSitio(C, delante) {
  const lo = Math.max(C.y0 + 0.5, hero.y - 12, SUELO_VISTO),
    hi = Math.min(C.y1 - 0.5, hero.y + 12);
  if (hi <= lo) return null;
  for (let k = 0; k < 8; k++) {
    const y =
        delante < 0
          ? lo + Math.random() * Math.min(hi - lo, 5)
          : delante > 0
            ? hi - Math.random() * Math.min(hi - lo, 5)
            : lo + Math.random() * (hi - lo),
      a = Math.random() * TAU,
      r = 3 + Math.sqrt(Math.random()) * 10,
      p = [hero.x + Math.cos(a) * r, y, hero.z + Math.sin(a) * r];
    if (!nubeTapa(p)) return p;
  }
  return null;
}
function nubesPaso(dt) {
  const L = NUBES3D.lista,
    C = BAJADA.capa;
  if (!C) {
    // (fuera de la capa: se quitan, unas pocas cada fotograma)
    for (let k = 0; k < 6 && L.length; k++) entBorrar(L.pop().e.id, false);
    return;
  }
  const tormenta = C.modo === 'tormenta',
    delante = hero.vy < -0.5 ? -1 : hero.vy > 0.5 ? 1 : 0;
  // que haya las que tocan (unas pocas cada fotograma)
  for (let k = 0; k < 4 && L.length < BAJ.nubes; k++) {
    const p = nubeSitio(C, L.length < BAJ.nubes / 2 ? 0 : delante);
    if (!p) break;
    try {
      const e = entCrear({
        proto: `nube_${C.modo}_${1 + ((Math.random() * 3) | 0)}`,
        pos: p,
        giro: Math.random() * TAU,
        escala: 0.7 + Math.random() * 0.6,
        mapa: ZONA.actual,
        guardar: false,
        choca: false
      });
      L.push({ e, p: [...p], modo: C.modo, w: 0.6 + Math.random() * 0.8 });
    } catch (er) {
      break; // (sin espacio: con las que hay)
    }
  }
  for (let k = L.length - 1; k >= 0; k--) {
    const n = L[k],
      p = n.p;
    if (n.modo !== C.modo) {
      // (otro tipo de nube: fuera; ya saldrán las nuevas)
      entBorrar(n.e.id, false);
      L.splice(k, 1);
      continue;
    }
    if (tormenta && C.eje) {
      // giran alrededor del eje de la tormenta (más deprisa cerca) y suben
      const dx = p[0] - C.eje[0],
        dz = p[2] - C.eje[1],
        r = Math.hypot(dx, dz) || 1,
        a = (n.w * 2.2 * dt) / Math.max(1, r * 0.25);
      p[0] = C.eje[0] + dx * Math.cos(a) - dz * Math.sin(a);
      p[2] = C.eje[1] + dx * Math.sin(a) + dz * Math.cos(a);
      p[1] += 2.5 * n.w * dt;
    } else {
      p[0] += 0.7 * n.w * dt;
      p[2] += 0.3 * n.w * dt;
    }
    const lejos = Math.hypot(p[0] - hero.x, p[2] - hero.z) > 14 || Math.abs(p[1] - hero.y) > 13 || nubeTapa(p),
      fuera = p[1] < C.y0 - 1 || p[1] > C.y1 + 1;
    if (lejos || fuera) {
      const q = nubeSitio(C, delante);
      if (!q) {
        entBorrar(n.e.id, false);
        L.splice(k, 1);
        continue;
      }
      p[0] = q[0];
      p[1] = q[1];
      p[2] = q[2];
    }
    entPose(n.e, p, n.e.giro + (tormenta ? dt * 0.6 : 0), n.e.eje);
  }
}
