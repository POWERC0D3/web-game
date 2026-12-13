/* ---- mobs: bichos hechos de entidades ----
   Un mob es su tipo (MOB_TIPOS) más su estado (posición, velocidad, vida…). Se dibuja con una o varias entidades, sus
   piezas (el cuerpo, la sombra…), que no chocan ni se guardan. Cada fotograma su tipo lo mueve y las vuelve a dibujar
   deformadas (entPose: aplastar, estirar, inclinar).
   Añadir un tipo: mobTipo('nombre', { crear(m, opc), paso(m, dt, t), radio(m), alto(m), golpe(m, dir, empuje, daño),
   morir(m), props }) (el cerebro, en compartido/mobs.js; con online, los mueve el servidor: red/mobs-red.js), con props = lo que se elige en el editor: [{ k, nombre, opciones: [[valor, texto], …] }]
   (cada k es una opción de crear y queda guardada en m[k]) en su propio archivo (ver mob-slime.js), con sus piezas hechas como prototipos.
   Daño: mobGolpe(punto, radio, daño, { empuje, fuente, cada }) desde las habilidades; las que duran (torbellino,
   aliento…) se miran aquí cada fotograma (mobFuentes) y con «cada» no golpean más de una vez por ese tiempo. */
const MOB_TIPOS = {};
const MOBS = new Map();
let mobSig = 1;
function mobTipo(nombre, def) {
  MOB_TIPOS[nombre] = def;
}
function mobCrear(tipo, pos, opc = {}) {
  const T = MOB_TIPOS[tipo];
  if (!T) throw new Error(`No hay ningún mob «${tipo}». Hay: ${Object.keys(MOB_TIPOS).join(', ')}.`);
  const m = {
    id: `${tipo}-${mobSig++}`,
    tipo,
    pos: [...pos],
    vel: [0, 0, 0],
    giro: opc.giro ?? Math.random() * TAU,
    casa: [...pos], // por dónde se mueve cuando no te ve
    vida: 1,
    vidaMax: 1,
    piezas: [],
    ult: {}, // fuente de daño → cuándo golpeó por última vez
    inmune: 0,
    mapa: mapaEn(pos[0], pos[2])
  };
  T.crear(m, opc);
  MOBS.set(m.id, m);
  return m;
}
// una pieza más del mob: una entidad que no choca ni se guarda
function mobPieza(m, proto, opc = {}) {
  const e = entCrear({ proto, pos: m.pos, giro: m.giro, guardar: false, choca: false, mapa: m.mapa, ...opc });
  e.mob = m; // (el editor elige el mob por cualquiera de sus piezas)
  m.piezas.push(e);
  return e;
}
function mobBorrar(m) {
  if (m.fijo && m.muerto && MOB_FIJOS.has(m.fijo)) MOB_FIJOS.get(m.fijo).muerto = G.now; // (vuelve al rato)
  MOB_TIPOS[m.tipo].quitar?.(m); // (lo que no es una pieza: su luz…)
  for (const e of m.piezas) entBorrar(e.id, false);
  MOBS.delete(m.id);
}
// ponerlo en otro sitio (el editor): ahí se queda y esa pasa a ser su zona
function mobMover(m, pos) {
  if (m.red) mobsRedMovido(m, pos); // (uno del servidor: se le manda al soltarlo)
  m.pos = [...pos];
  m.casa = [...pos];
  m.vel = [0, 0, 0];
  if (m.est !== undefined) m.est = m.tipo === 'custodio' ? 'duerme' : 'quieto';
  if (m.tipo === 'custodio') m.giroCasa = m.giro;
}
// lo que el cerebro (compartido/mobs.js) sabe del mundo: el suelo, el jugador más cercano y el azar
function mobCtx(m) {
  return (m.ctx ??= {
    suelo: groundAt,
    cerca: (x, z) => {
      const J = jugadorCerca(x, z, m.mapa);
      return J ? { x: J.j.x, z: J.j.z, d: J.d } : null;
    },
    azar: Math.random
  });
}
// los que salen siempre en un sitio del mapa (los slimes del mapa de prueba): con online los pone el servidor (como
// un foco de uno; ver mobs-red.js)
const MOB_FIJOS = new Map(); // clave → { tipo, pos, opc, mapa }
function mobFijo(clave, tipo, pos, opc = {}) {
  MOB_FIJOS.set(clave, { ...MOB_FIJOS.get(clave), tipo, pos: [...pos], opc, mapa: mapaEn(pos[0], pos[2]) });
  if (!mobsRedOn()) mobCrear(tipo, pos, opc).fijo = clave;
}
// sin online, los fijos que faltan vuelven a su sitio: cuando su celda de terreno ya está (si salen antes, se van), si
// hay alguien a menos de MOB_LEJOS pero no encima (a más de 12 m) y, si murieron, al rato (MOB_FIJO_VUELVE s)
const MOB_FIJO_VUELVE = 90;
let mobFijosT = 0;
function mobFijosReponer(dt) {
  if ((mobFijosT -= dt) > 0 || !MOB_FIJOS.size || mobsRedOn()) return;
  mobFijosT = 1;
  const hay = new Set();
  for (const m of MOBS.values()) if (m.fijo) hay.add(m.fijo);
  for (const [clave, F] of MOB_FIJOS) {
    if (hay.has(clave) || G.now - (F.muerto ?? -1e9) < MOB_FIJO_VUELVE) continue;
    if (!(MAPAS[F.mapa]?.cargado?.() ?? true) || (TERRENOS.length && terMobFuera({ pos: F.pos }))) continue;
    const d = jugadorCerca(F.pos[0], F.pos[2])?.d ?? Infinity;
    if (d > MOB_LEJOS || d < 12) continue;
    try {
      mobCrear(F.tipo, F.pos, F.opc).fijo = clave;
    } catch (e) {
      /* sin sitio en el búfer */
    }
  }
}
function mobBorrarTodos(mapa) {
  for (const m of [...MOBS.values()]) if (!mapa || m.mapa === mapa) mobBorrar(m);
}

/* ---------------- cada fotograma ---------------- */
const MOB_LEJOS = 40; // más lejos de todos los jugadores no se mueven ni se vuelven a dibujar
function mobActualizar(t, dt) {
  mobFijosReponer(dt);
  if (!MOBS.size) return;
  mobFuentes();
  for (const m of [...MOBS.values()]) {
    // si alguien quitó sus piezas (al quitar el mapa), el mob se va con ellas
    if (m.piezas.some(e => !ENTS.has(e.id))) {
      mobBorrar(m);
      continue;
    }
    // y si se mete en una celda de terreno sin cargar (o se descargó la suya), también se va (los del servidor, no)
    if (!m.red && TERRENOS.length && terMobFuera(m)) {
      mobBorrar(m);
      continue;
    }
    if ((jugadorCerca(m.pos[0], m.pos[2])?.d ?? Infinity) > MOB_LEJOS) continue;
    MOB_TIPOS[m.tipo].paso(m, m.congelado ? 0 : dt, t); // congelado: seleccionado en el editor (se dibuja, no se mueve)
  }
  mobSeparar();
  mobTocarte();
}
// los que hacen daño al tocarte (su tipo tiene contacto(m) → daño), como mucho una vez por MOB_TOQUE s cada uno
const MOB_TOQUE = 1;
function mobTocarte() {
  if (VIDA.muerto || VB.fase) return;
  for (const m of MOBS.values()) {
    const T = MOB_TIPOS[m.tipo];
    if (!T.contacto || m.muerto || m.congelado || G.now - (m.toqueT ?? -9) < MOB_TOQUE) continue;
    const dx = hero.x - m.pos[0],
      dz = hero.z - m.pos[2],
      d = Math.hypot(dx, dz);
    if (d > T.radio(m) + 0.25 || hero.y > m.pos[1] + T.alto(m) || hero.y + 0.8 < m.pos[1]) continue;
    m.toqueT = G.now;
    vidaQuitar(T.contacto(m), { dir: d > 1e-3 ? [dx / d, dz / d] : [0, 1], empuje: 3, de: 'un slime' });
  }
}
// que no se metan unos dentro de otros (solo en el suelo, en horizontal; con rejilla: compartido/mobs.js). Los del
// servidor ya vienen separados
function mobSeparar() {
  const L = [];
  for (const m of MOBS.values()) if (!m.red) L.push(m);
  MOBC.mobsSeparar(L, m => MOB_TIPOS[m.tipo].radio(m));
}

/* ---------------- daño ---------------- */
// golpea a los mobs que toquen una esfera (punto p, radio R). Devuelve a cuántos
function mobGolpe(p, R, dano, { empuje = 2, fuente = '', cada = 0, direccion = null } = {}) {
  if (!lzYo()) return 0; // (lo que lanza otro jugador del online se ve igual, pero sus golpes los cuenta su juego)
  let n = 0;
  for (const m of [...MOBS.values()]) {
    if (m.muerto || m.inmune > 0) continue;
    const T = MOB_TIPOS[m.tipo],
      dx = m.pos[0] - p[0],
      dz = m.pos[2] - p[2],
      d = Math.hypot(dx, dz),
      dy = clamp(p[1], m.pos[1], m.pos[1] + T.alto(m)) - p[1];
    if (d > R + T.radio(m) || Math.abs(dy) > R + 0.1) continue;
    if (fuente) {
      if (cada && G.now - (m.ult[fuente] ?? -99) < cada) continue;
      m.ult[fuente] = G.now;
    }
    mobDano(m, dano, direccion ?? (d > 1e-4 ? [dx / d, dz / d] : [Math.sin(hero.face), Math.cos(hero.face)]), empuje);
    danoNumero([m.pos[0], m.pos[1] + T.alto(m), m.pos[2]], dano, 'mob');
    n++;
  }
  if (pvpAqui()) n += jugGolpe(p, R, dano, empuje, fuente, cada, direccion);
  return n;
}
// lo mismo con los demás jugadores, donde hay PvP (el servidor lleva su vida: red/pvp-red.js)
const JUG_RADIO = 0.3,
  JUG_ALTO = 0.95;
function jugGolpe(p, R, dano, empuje, fuente, cada, direccion) {
  let n = 0;
  for (const r of REMOTOS.values()) {
    if (!r.tit || !r.jug?.conectado || !(r.jug.vida > 0)) continue;
    const q = r.tit.pos,
      dx = q[0] - p[0],
      dz = q[2] - p[2],
      d = Math.hypot(dx, dz),
      dy = clamp(p[1], q[1], q[1] + JUG_ALTO) - p[1];
    if (d > R + JUG_RADIO || Math.abs(dy) > R + 0.1) continue;
    if (fuente) {
      r.ult ??= {};
      if (cada && G.now - (r.ult[fuente] ?? -99) < cada) continue;
      r.ult[fuente] = G.now;
    }
    const defensa = HAB_LZ.get(r.id)?.abx.hold === 'barrier' ? 0.6 : 1;
    pvpGolpe(
      r,
      dano * defensa,
      direccion ?? (d > 1e-4 ? [dx / d, dz / d] : [Math.sin(hero.face), Math.cos(hero.face)]),
      empuje * defensa
    );
    n++;
  }
  return n;
}
function mobDano(m, dano, dir, empuje) {
  const T = MOB_TIPOS[m.tipo];
  if (m.red) return mobsRedGolpe(m, dano, dir, empuje); // (con online, la vida la lleva el servidor)
  m.vida -= dano;
  T.golpe?.(m, dir, empuje, dano);
  if (m.vida > 0) return;
  m.muerto = true;
  if (T.muerteLarga) return T.morir?.(m); // (el custodio: se queda a morir despacio; su paso lo quita al final)
  mobBorrar(m); // primero deja su sitio libre: al morir puede crear otros (el slime se parte)
  T.morir?.(m);
}
// a lo largo de un segmento (rayos): cada mob, una vez como mucho
let mobLineas = 0;
function mobGolpeLinea(a, b, r, dano, opc = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    n = Math.max(1, Math.ceil(L / 0.25)),
    fuente = 'linea' + ++mobLineas;
  let total = 0;
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    total += mobGolpe([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], r, dano, {
      ...opc,
      fuente,
      cada: 99
    });
  }
  return total;
}
// ¿toca este punto algún mob, o un jugador donde hay PvP? (para que los proyectiles se paren en él)
function mobToca(p, r = 0.1) {
  return mobTocaMob(p, r) || (pvpAqui() && jugToca(p, r));
}
function mobTocaMob(p, r) {
  for (const m of MOBS.values()) {
    if (m.muerto) continue;
    const T = MOB_TIPOS[m.tipo];
    if (
      Math.hypot(m.pos[0] - p[0], m.pos[2] - p[2]) < T.radio(m) + r &&
      p[1] > m.pos[1] - r &&
      p[1] < m.pos[1] + T.alto(m) + r
    )
      return m;
  }
  return null;
}
// los jugadores: los demás y, si lo lanza otro (lzYo() no), también tú; nunca el que lo lanza
function jugToca(p, r) {
  const dentro = q =>
    Math.hypot(q[0] - p[0], q[2] - p[2]) < JUG_RADIO + r && p[1] > q[1] - r && p[1] < q[1] + JUG_ALTO + r;
  if (!lzYo() && !VIDA.muerto && dentro([hero.x, hero.y, hero.z])) return true;
  for (const rm of REMOTOS.values())
    if (rm.tit && rm.id !== LZ.rid && rm.jug?.conectado && rm.jug.vida > 0 && dentro(rm.tit.pos)) return true;
  return false;
}
// las habilidades que duran: se miran cada fotograma. Las de un solo golpe llaman a mobGolpe donde ocurren
// (rayo, meteoro, bola de fuego, raíces, tormenta, singularidad, proyectiles)
function mobFuentes() {
  const f = ABX.hold ? fwd() : [Math.sin(hero.face), Math.cos(hero.face)],
    alto = hero.y + 0.35,
    pe = objPend([hero.x, alto, hero.z]), // (con objetivo: los chorros, inclinados hacia él)
    o = hero.obj,
    // (cuerpo a cuerpo, a su altura si está a mano: más alto o más bajo que tú, hasta 0,6 m)
    altoC = o && Math.hypot(o[0] - hero.x, o[2] - hero.z) < 2.5 ? alto + clamp(o[1] - alto, -0.6, 0.6) : alto,
    ft = ATK.slashDir;
  // tajo (clic izquierdo): un arco delante, una vez por tajo
  if (G.now - ATK.slash < 0.2)
    mobGolpe([hero.x + ft[0] * 0.6, altoC, hero.z + ft[1] * 0.6], 0.65, 1, { empuje: 3, fuente: 'tajo', cada: 0.3 });
  if (ATK.lunge > 0) mobGolpe([hero.x, altoC, hero.z], 0.5, 2, { empuje: 4, fuente: 'estocada', cada: 0.5 });
  if (ATK.vortex > 0.3 && ATK.vc)
    mobGolpe(ATK.vc, 1.1 * ATK.vortex, 1, { empuje: 1.5, fuente: 'torbellino', cada: 0.35 });
  if (ABX.boom) mobGolpe(ABX.boom.p, 0.3, 1, { empuje: 2, fuente: 'bumeran', cada: 0.3 });
  if (ABX.leaf) mobGolpe(ABX.leaf.p, 0.8, 1, { empuje: 1.5, fuente: 'hojas', cada: 0.4 });
  if (ABX.nova) {
    const u = Math.min(1, ABX.nova.t / 0.55);
    mobGolpe(ABX.nova.p, 0.3 + u * 3.2, 2, { empuje: 3, fuente: 'nova', cada: 0.6 });
  }
  if (ABX.hold === 'dragon' || ABX.hold === 'frost') {
    const fuente = ABX.hold === 'dragon' ? 'dragon' : 'escarcha',
      L = ABX.hold === 'dragon' ? 3.4 : 5.5;
    for (let s = 0.6; s <= L; s += 0.6)
      mobGolpe([hero.x + f[0] * s, alto + pe * s, hero.z + f[1] * s], 0.3 + s * 0.08, 1, {
        empuje: 1,
        fuente,
        cada: 0.3
      });
  }
  if (ABX.sing) mobGolpe(ABX.sing.p, 2.5, 1, { empuje: -1.5, fuente: 'singularidad', cada: 0.5 });
  if (HOL.on && HOL.head) mobGolpe(HOL.head, HOL.R, 3, { empuje: 4, fuente: 'purpura', cada: 0.25 });
  if (HOL.red) mobGolpe(HOL.red.p, HOL.red.boom < 0 ? 0.3 : 1.2, 2, { empuje: 4, fuente: 'rojo', cada: 0.4 });
  if (HOL.blue) mobGolpe(HOL.blue.p, 1.3, 1, { empuje: -2, fuente: 'azul', cada: 0.5 });
}
