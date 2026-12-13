// @ts-check
/* El cerebro de los mobs: qué deciden y cómo se mueven, sin dibujo (eso es del juego: game/mundo/mob-*.js).
   Lo usan los dos lados con la misma cuenta:
   - el juego sin online, cada fotograma, con su suelo (groundAt) y los jugadores de su lista;
   - el servidor (servidor/mobs.js), que mueve los mobs de cada sala con el suelo que le mandan los clientes (una
     rejilla de alturas alrededor de su foco: ver sueloDeRejilla) y las posiciones de los jugadores de la sala.
   El mundo de cada paso llega en ctx: { suelo(x, z, y) → altura o null (borde, agua), cerca(x, z) → el jugador más
   cercano { x, z, d } o null, azar() → [0, 1) }.
   Estado de un mob: { tipo, pos, vel, giro, giroObj?, casa, est, t, vida, vidaMax, destino?, inmune, … y sus opciones
   (color y tam del slime, especie del animal) }. mobPaso devuelve lo que ha pasado ('' | 'salta' | 'cae' | 'fuera'),
   para que el juego ponga sonidos y aplastones. */

import { CUSTODIO, CUS_ATAQUE_N, CUS_ESTADOS, pasoCustodio } from './custodio.js';
export * from './custodio.js';
import { MANO, MANO_ESTADOS, pasoMano } from './mano.js';
export * from './mano.js';

export const MOB_TIPOS_RED = ['slime', 'animal', 'custodio', 'mano'];
// los estados, en el orden en que viajan (un byte); los del custodio, con el ataque dentro ('ataque:tajo'…)
export const MOB_ESTADOS = [
  'quieto',
  'carga',
  'aire',
  'anda',
  'huye',
  ...CUS_ESTADOS.filter(e => e !== 'ataque'),
  ...CUS_ATAQUE_N.map(a => 'ataque:' + a),
  ...MANO_ESTADOS
];
/** El estado de un mob como viaja (con el ataque, si lo hay). @param {any} m */
export const mobEstCodigo = m => (m.est === 'ataque' ? 'ataque:' + m.ataque : m.est);
/** Y al revés: { est, ataque }. @param {string} c */
export const mobEstDe = c => {
  const [est, ataque] = c.split(':');
  return { est, ataque };
};

export const SLIME_TAM = {
  g: { r: 0.42, vida: 6, salto: 3.6, hijo: 'm', espera: [0.7, 1.6] },
  m: { r: 0.27, vida: 3, salto: 3.2, hijo: 'p', espera: [0.5, 1.2] },
  p: { r: 0.16, vida: 1, salto: 2.8, hijo: null, espera: [0.35, 0.9] }
};
export const SLIME_COLORES = ['verde', 'azul', 'rosa', 'ambar'];
export const SLIME_G = 12; // gravedad de sus saltos
export const SLIME_VE = 7; // a esta distancia te ve y salta hacia ti
// cada especie: velocidad andando (m/s), vida, si va a saltos y su radio (para separarlos)
export const ANIMAL = {
  gallina: { v: 0.45, vida: 2, saltos: false, r: 0.14 },
  cuervo: { v: 0.6, vida: 2, saltos: true, r: 0.12 },
  rana: { v: 0.6, vida: 1, saltos: true, r: 0.1 },
  conejo: { v: 0.9, vida: 2, saltos: true, r: 0.12 },
  cerdo: { v: 0.45, vida: 4, saltos: false, r: 0.3 },
  cerdito: { v: 0.6, vida: 2, saltos: false, r: 0.18 },
  jabali: { v: 0.5, vida: 6, saltos: false, r: 0.34 },
  jabato: { v: 0.65, vida: 2, saltos: false, r: 0.2 },
  pato: { v: 0.3, vida: 2, saltos: false, r: 0.14 },
  anade: { v: 0.3, vida: 2, saltos: false, r: 0.14 },
  tortuga: { v: 0.15, vida: 5, saltos: false, r: 0.2 }
};
export const ANIMAL_HUYE = 1.8; // a esta distancia de un jugador sale corriendo

/**
 * @typedef {{ suelo: (x: number, z: number, y: number) => number | null,
 *   cerca: (x: number, z: number) => { x: number, z: number, d: number } | null, azar: () => number }} MobCtx
 */
const TAU = Math.PI * 2,
  entre = (/** @type {() => number} */ azar, /** @type {number} */ a, /** @type {number} */ b) => a + azar() * (b - a);

/**
 * Las opciones de un mob, completas y válidas (lo que falta se sortea con azar). Lanza un error si no valen.
 * @param {string} tipo @param {any} opc @param {() => number} azar
 */
export function mobOpciones(tipo, opc = {}, azar = Math.random) {
  if (tipo === 'slime') {
    const color = SLIME_COLORES.includes(opc.color) ? opc.color : SLIME_COLORES[Math.floor(azar() * 4)],
      tam = opc.tam ?? 'g';
    if (!(tam in SLIME_TAM)) throw new Error('Tamaño: g, m o p.');
    return { color, tam };
  }
  if (tipo === 'animal') {
    const especie = opc.especie ?? 'gallina';
    if (!(especie in ANIMAL)) throw new Error(`Especie: ${Object.keys(ANIMAL).join(', ')}.`);
    return { especie };
  }
  if (tipo === 'custodio' || tipo === 'mano') return {};
  throw new Error(`No hay ningún mob «${tipo}».`);
}

/**
 * El estado de partida de un mob (sin piezas: eso es del juego).
 * @param {string} tipo @param {number[]} pos @param {any} opc (ya completas: mobOpciones) @param {() => number} azar
 */
export function mobNuevo(tipo, pos, opc, azar = Math.random) {
  const vida =
    tipo === 'mano'
      ? MANO.vida
      : tipo === 'slime'
        ? SLIME_TAM[opc.tam].vida
        : tipo === 'custodio'
          ? CUSTODIO.vida
          : ANIMAL[opc.especie].vida;
  return {
    tipo,
    ...opc,
    pos: [pos[0], pos[1], pos[2]],
    vel: [0, 0, 0],
    giro: tipo === 'mano' ? 0 : (opc.giro ?? azar() * TAU),
    casa: [pos[0], pos[1], pos[2]],
    est: tipo === 'custodio' ? 'duerme' : 'quieto',
    t: tipo === 'custodio' ? 0 : entre(azar, 0.2, tipo === 'slime' ? 1 : 2),
    vida,
    vidaMax: vida,
    inmune: 0
  };
}

/** @param {any} m */
export const mobRadio = m =>
  m.tipo === 'mano'
    ? MANO.radio
    : m.tipo === 'slime'
      ? SLIME_TAM[m.tam].r
      : m.tipo === 'custodio'
        ? CUSTODIO.r
        : ANIMAL[m.especie].r;
/** @param {any} m */
export const mobAlto = m =>
  m.tipo === 'mano'
    ? MANO.alto
    : m.tipo === 'slime'
      ? SLIME_TAM[m.tam].r * 1.25
      : m.tipo === 'custodio'
        ? CUSTODIO.alto
        : ANIMAL[m.especie].r * 1.5;

/**
 * Un paso del cerebro y de la física. Devuelve '' | 'salta' | 'cae' | 'fuera' (se cayó del mundo: hay que quitarlo).
 * @param {any} m @param {number} dt @param {MobCtx} ctx
 */
export function mobPaso(m, dt, ctx) {
  m.inmune = Math.max(0, (m.inmune || 0) - dt);
  if (m.tipo === 'mano') return pasoMano(m, dt, ctx);
  if (m.tipo === 'custodio') return pasoCustodio(m, dt, ctx);
  return m.tipo === 'slime' ? pasoSlime(m, dt, ctx) : pasoAnimal(m, dt, ctx);
}

/** @param {any} m @param {number} dt @param {MobCtx} ctx */
function pasoSlime(m, dt, { suelo, cerca, azar }) {
  const T = SLIME_TAM[m.tam],
    p = m.pos,
    s = suelo(p[0], p[2], p[1] + 0.3) ?? p[1];
  let ev = '';
  // quieto → coge impulso → salta → cae
  if (m.est === 'quieto') {
    if (p[1] > s + 0.02) m.est = 'aire';
    else if ((m.t -= dt) <= 0) {
      m.est = 'carga';
      m.t = 0.22;
      const J = cerca(p[0], p[2]), // (va a por el jugador más cercano)
        d = J ? J.d : Infinity;
      let ox, oz;
      if (J && d < SLIME_VE) {
        // hacia él (si ya está encima, un saltito en el sitio)
        const paso = Math.min(Math.max(0, d - T.r - 0.35), 1.6);
        ox = p[0] + ((J.x - p[0]) / (d || 1)) * paso;
        oz = p[2] + ((J.z - p[2]) / (d || 1)) * paso;
      } else {
        // por su zona
        const a = azar() * TAU,
          r = azar() * 3.5;
        ox = m.casa[0] + Math.cos(a) * r;
        oz = m.casa[2] + Math.sin(a) * r;
        const ex = ox - p[0],
          ez = oz - p[2],
          l = Math.hypot(ex, ez),
          max = 0.6 + T.r * 2;
        if (l > max) [ox, oz] = [p[0] + (ex / l) * max, p[2] + (ez / l) * max];
      }
      m.destino = [ox, oz];
    }
  } else if (m.est === 'carga') {
    if ((m.t -= dt) <= 0) {
      const [ox, oz] = m.destino,
        dx = ox - p[0],
        dz = oz - p[2],
        d = Math.hypot(dx, dz),
        vy = T.salto * entre(azar, 0.85, 1.1),
        vuelo = (2 * vy) / SLIME_G;
      m.vel = [dx / vuelo, vy, dz / vuelo];
      if (d > 0.05) m.giroObj = Math.atan2(dx, dz);
      m.est = 'aire';
      ev = 'salta';
    }
  }
  if (m.est === 'aire') {
    m.vel[1] -= SLIME_G * dt;
    const nx = p[0] + m.vel[0] * dt,
      nz = p[2] + m.vel[2] * dt,
      delante = suelo(nx, nz, p[1] + 0.3);
    // una pared o un borde sin suelo: no avanza
    if (delante === null || delante > p[1] + 0.15) m.vel[0] = m.vel[2] = 0;
    else {
      p[0] = nx;
      p[2] = nz;
    }
    p[1] += m.vel[1] * dt;
    const s2 = suelo(p[0], p[2], p[1] + 0.3);
    if (s2 !== null && p[1] <= s2 && m.vel[1] <= 0) {
      p[1] = s2;
      m.caida = m.vel[1]; // (lo fuerte que cae: para el aplastón)
      m.vel = [0, 0, 0];
      m.est = 'quieto';
      m.t = entre(azar, T.espera[0], T.espera[1]);
      ev = 'cae';
    }
    if (p[1] < -200) return 'fuera';
  }
  return ev;
}

/** @param {any} m @param {number} dt @param {MobCtx} ctx */
function pasoAnimal(m, dt, { suelo, cerca, azar }) {
  const A = ANIMAL[m.especie],
    p = m.pos,
    s = suelo(p[0], p[2], p[1] + 0.3) ?? p[1],
    J = cerca(p[0], p[2]); // (huye del jugador más cercano)
  if (J && J.d < ANIMAL_HUYE && m.est !== 'huye') {
    const a = Math.atan2(p[0] - J.x, p[2] - J.z) + entre(azar, -0.5, 0.5);
    m.destino = [p[0] + Math.sin(a) * 2, p[2] + Math.cos(a) * 2];
    m.est = 'huye';
    m.t = 1.6;
  } else if (m.est === 'quieto' && (m.t -= dt) <= 0) {
    const a = azar() * TAU,
      r = azar() * 2.5;
    m.destino = [m.casa[0] + Math.cos(a) * r, m.casa[2] + Math.sin(a) * r];
    m.est = 'anda';
    m.t = 6;
  }
  m.v = 0;
  if (m.est === 'anda' || m.est === 'huye') {
    const [ox, oz] = m.destino,
      dx = ox - p[0],
      dz = oz - p[2],
      d = Math.hypot(dx, dz),
      v = A.v * (m.est === 'huye' ? 2.6 : 1);
    if (d < 0.05 || (m.t -= dt) <= 0) {
      m.est = 'quieto';
      m.t = entre(azar, 1, 4);
    } else {
      m.giroObj = Math.atan2(dx, dz);
      const st = Math.min(d, v * dt),
        nx = p[0] + (dx / d) * st,
        nz = p[2] + (dz / d) * st,
        delante = suelo(nx, nz, p[1] + 0.3);
      if (delante === null || delante > p[1] + 0.12) {
        m.est = 'quieto';
        m.t = entre(azar, 0.3, 1);
      } else {
        p[0] = nx;
        p[2] = nz;
        m.v = v;
      }
    }
  }
  if (p[1] > s + 0.01) {
    m.vel[1] -= 12 * dt;
    p[1] = Math.max(s, p[1] + m.vel[1] * dt);
  } else {
    p[1] = s;
    m.vel[1] = 0;
  }
  return p[1] < -200 ? 'fuera' : '';
}

/**
 * Un golpe: el empujón (lo físico; el destello y las chispas son del juego). dir: [x, z] unitario, de quien golpea
 * hacia el mob.
 * @param {any} m @param {number[]} dir @param {number} empuje
 */
export function mobEmpujon(m, dir, empuje) {
  if (m.tipo === 'custodio' || m.tipo === 'mano') return; // (no se le mueve a golpes: se tambalea, ver golpeCustodio)
  if (m.tipo === 'slime') {
    const k = 0.6 / Math.sqrt(SLIME_TAM[m.tam].r); // los pequeños salen más lejos
    m.vel = [dir[0] * empuje * k * 0.5, 2 + Math.abs(empuje) * 0.15, dir[1] * empuje * k * 0.5];
    m.est = 'aire';
    m.t = 0;
  } else {
    m.destino = [m.pos[0] + dir[0] * 2.5, m.pos[2] + dir[1] * 2.5];
    m.est = 'huye';
    m.t = 2;
    m.vel[1] = 2.2;
    m.pos[1] += 0.02;
  }
}

/**
 * Al morir: los que salen de él (el slime se parte en 2 o 3 más pequeños, en abanico). Cada uno: { tipo, opc, giro,
 * vel } (el juego o el servidor los crea en m.pos, en el aire, con la misma casa).
 * @param {any} m @param {() => number} azar
 */
export function mobHijos(m, azar = Math.random) {
  if (m.tipo !== 'slime' || !SLIME_TAM[m.tam].hijo) return [];
  const n = azar() < 0.5 ? 2 : 3,
    a0 = azar() * TAU,
    L = [];
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * TAU;
    L.push({
      tipo: 'slime',
      opc: { color: m.color, tam: SLIME_TAM[m.tam].hijo },
      giro: a,
      vel: [Math.sin(a) * 2.2, 3.4, Math.cos(a) * 2.2]
    });
  }
  return L;
}

/**
 * Que no se metan unos dentro de otros (en horizontal, si están a la misma altura). Con una rejilla de 1 m: cada uno
 * solo se compara con los de su casilla y las vecinas.
 * @param {any[]} lista @param {(m: any) => number} radio
 */
export function mobsSeparar(lista, radio = mobRadio) {
  if (lista.length < 2) return;
  /** @type {Map<number, any[]>} */
  const rej = new Map(),
    clave = (/** @type {number} */ i, /** @type {number} */ j) => (i + 32768) * 65536 + (j + 32768);
  lista.forEach((m, i) => {
    m._r = radio(m);
    m._i = i;
    const k = clave(Math.floor(m.pos[0]), Math.floor(m.pos[2]));
    if (!rej.has(k)) rej.set(k, []);
    /** @type {any[]} */ (rej.get(k)).push(m);
  });
  for (const A of lista) {
    const i0 = Math.floor(A.pos[0]),
      j0 = Math.floor(A.pos[2]);
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++)
        for (const B of rej.get(clave(i, j)) || []) {
          if (B._i <= A._i || A.tipo === 'mano' || B.tipo === 'mano') continue; // (cada pareja, una vez)
          const dx = B.pos[0] - A.pos[0],
            dz = B.pos[2] - A.pos[2],
            d = Math.hypot(dx, dz),
            min = (A._r + B._r) * 0.85;
          if (d >= min || Math.abs(A.pos[1] - B.pos[1]) > 0.5) continue;
          const k = (min - d) / 2,
            ux = d > 1e-4 ? dx / d : 1,
            uz = d > 1e-4 ? dz / d : 0;
          A.pos[0] -= ux * k;
          A.pos[2] -= uz * k;
          B.pos[0] += ux * k;
          B.pos[2] += uz * k;
        }
  }
}

/**
 * El suelo de una rejilla de alturas (la que mandan los clientes: { x0, z0, paso, n, h }, con h en centímetros, n×n
 * por filas de z, y null donde no hay suelo). Entre puntos, mezclando sus cuatro esquinas; fuera, o junto a un hueco,
 * null (como un borde: el mob no va ahí).
 * @param {{ x0: number, z0: number, paso: number, n: number, h: (number|null)[] }} R
 */
export function sueloDeRejilla(R) {
  return (/** @type {number} */ x, /** @type {number} */ z) => {
    const gx = (x - R.x0) / R.paso,
      gz = (z - R.z0) / R.paso,
      i = Math.floor(gx),
      j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= R.n - 1 || j >= R.n - 1) return null;
    const a = R.h[j * R.n + i],
      b = R.h[j * R.n + i + 1],
      c = R.h[(j + 1) * R.n + i],
      d = R.h[(j + 1) * R.n + i + 1];
    if (a == null || b == null || c == null || d == null) return null;
    const fx = gx - i,
      fz = gz - j;
    return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 100;
  };
}
/** Lo que mide de lado (en metros) la rejilla que se manda alrededor de un foco de radio r. */
export const rejillaRadio = (/** @type {number} */ r) => Math.min(20, r + 8);
export const REJILLA_PASO = 0.5;
