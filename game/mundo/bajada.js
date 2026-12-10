/* ---- la bajada y la subida: entre tu isla y el mundo principal, por las nubes ----
   Bajar: te tiras de la isla y, al caer bajo ella (BAJ.nubes0), entras en las nubes; el planeador se abre solo. Con
   las nubes ya cerradas (no se ve nada más que a ti) se cambia de zona: fuera la isla de la vista, dentro el mundo
   principal (MUNDO_PRINCIPAL), y apareces BAJ.alto m sobre su zona de aterrizaje (meta.aterrizaje), más hacia el lado
   por el que te tiraste. Sigues en las nubes, flotando, hasta que lo de alrededor está cargado; entonces se abren y
   bajas planeando hasta el suelo.
   Subir: en el mundo hay corrientes de viento (prototipo «corriente», en meta.corrientes). Metido en una, el planeador
   se abre solo y te sube; arriba vuelven las nubes y, cerradas, el cambio al revés: sales de ellas por debajo de tu
   isla, por el lado que toca, el viento te sube por encima de su borde y planeas hasta ella.
   Mientras el planeador va abierto a la fuerza (hero.planeoAuto, ver jugador/jugador.js) solo puedes moverte con él:
   nada de habilidades, ataques ni volver a base (planeoForzado). Se cierra al tocar suelo.
   El cambio de zona (bajadaTraspaso) es el único momento en que no se ve nada: ahí va todo lo que tarde (cargar el
   terreno y, con el online, el paso de un servidor o una sala a otra). */
const MUNDO_PRINCIPAL = 'principal';
const BAJ = {
  nubes0: -8.5, // y bajo la isla donde empiezan las nubes
  nubes1: -14, // y donde ya son cerradas (ahí se cambia)
  alto: 18, // m sobre el suelo del mundo a los que se aparece (lo bastante para no ver el suelo entre las nubes)
  espera: 1.2, // s como mucho poco en las nubes, aunque ya esté todo
  max: 20, // s como mucho esperando a que esté listo
  abre: 1.4, // s en abrirse las nubes
  cae: -3.2, // m/s de caída en las nubes
  sale: -4.2, // y al salir de ellas, hasta cerca del suelo
  sube: 7, // m/s de subida en una corriente
  subeNubes: [16, 24], // m sobre la corriente donde empiezan las nubes y donde ya son cerradas
  radio: 1.5 // m (por la escala de la corriente) para meterse en ella
};
const BAJADA = {
  fase: null, // null | baja: 'entra' → 'llega' → 'sale' | sube: 'corriente' → 'nubes' → 'arriba' → 'planea'
  k: 0, // lo cerradas que están las nubes (0–1)
  t: 0,
  suelo: 0,
  base: 0, // (altura de la corriente)
  corriente: null,
  listos: 0,
  huecos: 0,
  msCarga: 0, // lo que tardó la última llegada en estar lista (en las nubes)
  traspaso: null, // { desde, hacia, t }: el último cambio de zona
  corrientes: [],
  tCorr: 0,
  tFx: 0
};
const bajadaActiva = () => BAJADA.fase !== null;
const planeoForzado = () => !!hero.planeoAuto;

// la zona de aterrizaje de un mundo (si no dice nada: su centro, 60 m como mucho)
function bajadaAterrizaje(W) {
  const m = W.meta;
  return m.aterrizaje || { x: m.x, z: m.z, r: Math.min(60, m.lado * 0.1) };
}
// el planeador abierto a la fuerza, cayendo o subiendo a vy (null: como siempre)
function bajadaPlaneo(vy) {
  if (!hero.gliding) Snd.glide();
  hero.gliding = true;
  hero.planeoAuto = true;
  hero.planeoVy = vy;
}
function bajadaFin() {
  BAJADA.fase = null;
  BAJADA.corriente = null;
  hero.planeoVy = null;
}
function bajadaFase(fase) {
  BAJADA.fase = fase;
  BAJADA.t = 0;
}
// el cambio de zona, con las nubes cerradas (aquí irá el paso de servidor o de sala con el online)
function bajadaTraspaso(desde, hacia) {
  ZONA.actual = hacia;
  zonaQuitar(desde);
  BAJADA.traspaso = { desde, hacia, t: performance.now() };
}
function bajadaIrA(x, y, z) {
  Object.assign(hero, { x, y, z });
  cam.tx = x;
  cam.tz = z;
  cam.ty = y + 0.35;
}

/* ---------------- bajar ---------------- */
function bajadaCambiar() {
  const m = MAPAS[MUNDO_PRINCIPAL],
    W = m.mundo,
    a = bajadaAterrizaje(W),
    dx = hero.x - MAIN_REGION[0],
    dz = hero.z - MAIN_REGION[1],
    d = Math.hypot(dx, dz) || 1,
    f = clamp(d / 30, 0, 1) * a.r,
    x = a.x + (dx / d) * f,
    z = a.z + (dz / d) * f;
  bajadaTraspaso(ZONA.actual, MUNDO_PRINCIPAL);
  if (!m.cargado()) m.generar();
  BAJADA.suelo = (W.T && terrenoAltura(W.T, x, z)) ?? genAltura(W.gen, x, z);
  bajadaIrA(x, BAJADA.suelo + BAJ.alto, z);
  hero.vy = 0;
  Object.assign(BAJADA, { listos: 0, huecos: 0 });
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
// por dónde sales bajo tu isla: en la dirección d (desde su centro), un poco más allá de su borde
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
    [x, z] = bajadaBordeIsla(ux, uz);
  bajadaTraspaso(ZONA.actual, 'isla');
  bajadaIrA(x, BAJ.nubes1 - 1, z);
  Object.assign(hero, { vx: 0, vz: 0, vy: 0, face: Math.atan2(-ux, -uz) });
  bajadaFase('nubes');
}
// partículas de viento subiendo en espiral por una corriente
function bajadaViento(e, n, alto) {
  for (let k = 0; k < n; k++)
    fx(
      [e.pos[0], e.pos[1] + 0.1 + Math.random() * alto, e.pos[2]],
      [(0.4 + Math.random() * 0.7) * e.escala, 2.2 + Math.random() * 2, Math.random() * TAU],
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

/* ---------------- cada fotograma ---------------- */
function bajadaPaso(dt) {
  const B = BAJADA;
  B.t += dt;
  if (ZONA.viaje || ED.on || ADM.fly) {
    if (B.fase) {
      bajadaFin();
      hero.planeoAuto = false;
    }
    B.k = Math.max(0, B.k - dt / BAJ.abre);
    return nubesDibujar(dt);
  }
  // el viento de las corrientes cercanas (de vez en cuando)
  B.tFx -= dt;
  if (B.tFx <= 0) {
    B.tFx = 0.1;
    for (const e of bajadaCorrientes())
      if (Math.hypot(e.pos[0] - hero.x, e.pos[2] - hero.z) < 45) bajadaViento(e, 1, 5 * e.escala);
  }
  if (!B.fase) {
    B.k = Math.max(0, B.k - dt / BAJ.abre);
    if (!hero.ground && !VB.fase && ZONA.actual === 'isla' && MAPAS[MUNDO_PRINCIPAL] && hero.y < BAJ.nubes0) {
      vbCancelar(true);
      bajadaFase('entra');
    } else if (!VB.fase)
      for (const e of bajadaCorrientes())
        if (
          Math.hypot(e.pos[0] - hero.x, e.pos[2] - hero.z) < BAJ.radio * e.escala &&
          hero.y < e.pos[1] + 6 &&
          hero.y > e.pos[1] - 1
        ) {
          vbCancelar(true);
          Object.assign(B, { corriente: e, base: e.pos[1] });
          hero.ground = false;
          hero.y += 0.3;
          hero.vy = Math.max(hero.vy, 3);
          Snd.tone(200, 700, 0.5, 0.03, 'sine');
          bajadaFase('corriente');
          break;
        }
    if (!B.fase) return nubesDibujar(dt);
  }
  if (hero.ground) {
    // (ya en el suelo: se acabó)
    bajadaFin();
    return nubesDibujar(dt);
  }
  switch (B.fase) {
    case 'entra': {
      bajadaPlaneo(BAJ.cae);
      if (hero.y > BAJ.nubes0 + 0.5) {
        // (ha vuelto a subir: una hoguera, por ejemplo)
        bajadaFin();
        hero.planeoAuto = false;
        break;
      }
      B.k = smooth01((BAJ.nubes0 - hero.y) / (BAJ.nubes0 - BAJ.nubes1));
      if (B.k >= 1) bajadaCambiar();
      break;
    }
    case 'llega': {
      // flotando entre las nubes mientras se carga lo de abajo
      bajadaPlaneo(0);
      B.k = 1;
      hero.y = Math.max(hero.y, B.suelo + BAJ.alto - 1);
      B.listos = bajadaListo() ? B.listos + 1 : 0;
      if ((B.listos >= 4 && B.t >= BAJ.espera) || B.t > BAJ.max) {
        B.msCarga = Math.round(B.t * 1000);
        Snd.chime();
        bajadaFase('sale');
      }
      break;
    }
    case 'sale': {
      // se abren las nubes y bajas (deprisa hasta cerca del suelo; luego planeas como siempre)
      const g = groundAt(hero.x, hero.z, hero.y);
      bajadaPlaneo(g !== null && hero.y - g < 2.5 ? null : BAJ.sale);
      B.k = 1 - smooth01(B.t / BAJ.abre);
      break;
    }
    case 'corriente': {
      const e = B.corriente;
      bajadaPlaneo(BAJ.sube);
      // la corriente te lleva a su centro
      const kc = 1 - Math.exp(-3 * dt);
      hero.vx = lerp(hero.vx, (e.pos[0] - hero.x) * 2.5, kc);
      hero.vz = lerp(hero.vz, (e.pos[2] - hero.z) * 2.5, kc);
      if ((B.tFx2 = (B.tFx2 || 0) - dt) <= 0) {
        B.tFx2 = 0.05;
        bajadaViento(e, 2, Math.min(12, hero.y - e.pos[1] + 2));
      }
      const [n0, n1] = BAJ.subeNubes;
      B.k = smooth01((hero.y - B.base - n0) / (n1 - n0));
      if (B.k >= 1) bajadaSubirCambiar();
      break;
    }
    case 'nubes': {
      // bajo tu isla, en las nubes: un momento (con el online, lo que tarde el paso)
      bajadaPlaneo(0);
      B.k = 1;
      if (B.t >= BAJ.espera) bajadaFase('arriba');
      break;
    }
    case 'arriba': {
      // el viento te sube por fuera del borde de la isla
      bajadaPlaneo(BAJ.sube);
      B.k = 1 - smooth01((hero.y - BAJ.nubes1) / (BAJ.nubes0 - BAJ.nubes1));
      if (hero.y > GY + 4.5 || B.t > 8) {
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
      B.k = 0;
      // (si no llegas a la isla y vuelves a caer bajo ella, empieza otra vez la bajada)
      if (hero.y < BAJ.nubes0) bajadaFase('entra');
      break;
    }
  }
  nubesDibujar(dt);
}

/* ---------------- las nubes por delante ----------------
   Una capa de nubes de píxeles por encima de todo (menos la interfaz) que suben al caer y bajan al subir, con un hueco
   alrededor del personaje para que se le vea. Lo que hay más allá lo tapa la bruma (visual/bruma.js: bajadaBruma), que
   se cierra hasta casi tocarle. */
const NUBES = { cv: null, ctx: null, motas: [], a: -1 };
function nubesDibujar(dt) {
  const k = BAJADA.k;
  if (!NUBES.cv) {
    if (k <= 0) return;
    const cv = document.createElement('canvas');
    cv.id = 'nubesv';
    document.body.appendChild(cv);
    NUBES.cv = cv;
    NUBES.ctx = cv.getContext('2d');
    for (let i = 0; i < 46; i++)
      NUBES.motas.push({
        x: Math.random(),
        y: Math.random() * 1.4 - 0.2,
        r: 0.05 + Math.random() * 0.12,
        l: Math.random()
      });
  }
  const cv = NUBES.cv,
    a = Math.round(smooth01(k) * 100) / 100;
  if (a !== NUBES.a) {
    NUBES.a = a;
    cv.style.display = a > 0 ? 'block' : 'none';
    cv.style.opacity = a;
  }
  if (a <= 0) return;
  const W = Math.ceil(innerWidth / 6),
    H = Math.ceil(innerHeight / 6);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const c = NUBES.ctx,
    sky = G.sky || [0.6, 0.7, 0.9],
    col = m => `rgb(${sky.map(v => Math.round((v + (1 - v) * m) * 255)).join(',')})`,
    // (al caer, las nubes suben; al subir, bajan)
    vel = clamp(-(hero.vy || 0), -9, 9) * 0.035;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.fillStyle = col(0.5);
  c.globalAlpha = 0.8;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 1;
  for (const m of NUBES.motas) {
    m.y -= (vel * (0.6 + m.r * 4) + 0.004) * dt;
    m.x += 0.006 * dt * (m.l - 0.5);
    if (m.y < -0.3) m.y += 1.6;
    if (m.y > 1.3) m.y -= 1.6;
    const R = m.r * H,
      x = Math.round(m.x * W),
      y = Math.round(m.y * H);
    // (una nube = tres bultos: la sombra debajo y la luz encima)
    for (const [cl, dy, kr] of [
      [0.3 + m.l * 0.25, 0.18, 1],
      [0.6 + m.l * 0.3, 0, 0.86]
    ]) {
      c.fillStyle = col(cl);
      for (const [ox, oy, rr] of [
        [-0.7, 0.15, 0.62],
        [0, -0.05, 0.85],
        [0.75, 0.12, 0.6]
      ]) {
        c.beginPath();
        c.arc(Math.round(x + ox * R), Math.round(y + (oy + dy) * R), Math.max(1, Math.round(rr * R * kr)), 0, TAU);
        c.fill();
      }
    }
  }
  // el hueco donde está el personaje
  const [px, py, vis] = project([hero.x, hero.y + 0.45, hero.z]);
  if (vis) {
    const g = c.createRadialGradient(px * W, py * H, 0, px * W, py * H, H * 0.2);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
}
// la bruma de las nubes: [fuerza, desde, hasta] (m), o null
function bajadaBruma() {
  const k = BAJADA.k;
  return k > 0.001 ? [smooth01(k), 2.5, 9] : null;
}
