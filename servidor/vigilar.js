// @ts-check
/* Vigilar lo que mandan los clientes (aunque cada uno diga dónde está, el servidor pone límites).
   Colyseus ya echa a quien mande más de LIMITES.mensajesPorSeg mensajes por segundo (maxMessagesPerSecond). */
import { LIMITES, COMBATE } from '../compartido/protocolo.js';
import { BIT } from '../compartido/cuantizar.js';

/** @type {WeakMap<object, number>} */
const ultimaHora = new WeakMap();
/** Pedir la hora: como mucho una vez por segundo. @param {object} client */
export function vigilarHora(client) {
  const ahora = Date.now(),
    antes = ultimaHora.get(client) ?? 0;
  if (ahora - antes < 1000) return false;
  ultimaHora.set(client, ahora);
  return true;
}

/** @type {WeakMap<object, number>} */
const ultimoChat = new WeakMap();
/**
 * Una línea de chat: texto sin caracteres de control, recortado a LIMITES.chatMax, y como mucho una cada
 * LIMITES.chatCada ms. Devuelve { txt } si vale, { aviso } si va demasiado deprisa, o null si no hay nada que decir.
 * @param {object} client
 * @param {unknown} txt
 */
export function vigilarChat(client, txt) {
  if (typeof txt !== 'string') return null;
  const limpio = txt
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, LIMITES.chatMax);
  if (!limpio) return null;
  const ahora = Date.now();
  if (ahora - (ultimoChat.get(client) ?? -Infinity) < LIMITES.chatCada)
    return { aviso: 'Más despacio: una línea por segundo.' };
  ultimoChat.set(client, ahora);
  return { txt: limpio };
}

/** @type {WeakMap<object, number>} */
const ultimaPuerta = new WeakMap();
/**
 * Abrir una puerta: un id corto de texto y como mucho una vez por segundo. Devuelve el id o null.
 * @param {object} client
 * @param {unknown} id
 */
export function vigilarPuerta(client, id) {
  if (typeof id !== 'string' || !id || id.length > 80) return null;
  const ahora = Date.now();
  if (ahora - (ultimaPuerta.get(client) ?? -Infinity) < 1000) return null;
  ultimaPuerta.set(client, ahora);
  return id;
}

/** @type {WeakMap<object, number>} */
const ultimoDonde = new WeakMap();
/** Preguntar dónde está alguien (para /tp): como mucho dos veces por segundo. @param {object} client */
export function vigilarDonde(client) {
  const ahora = Date.now();
  if (ahora - (ultimoDonde.get(client) ?? -Infinity) < 500) return false;
  ultimoDonde.set(client, ahora);
  return true;
}

const ultimoCielo = new WeakMap();
/**
 * Un cambio de hora o clima: como mucho dos por segundo; dia entre 0 y 1, parada sí o no, clima uno de los del juego
 * o '' (el de siempre). Devuelve solo lo que vale, o null.
 * @param {object} client @param {any} m @param {string[]} climas
 */
export function vigilarCielo(client, m, climas) {
  const ahora = Date.now();
  if (!m || typeof m !== 'object' || ahora - (ultimoCielo.get(client) ?? -Infinity) < 500) return null;
  /** @type {{ dia?: number, parada?: boolean, clima?: string }} */
  const c = {};
  if (typeof m.dia === 'number' && m.dia >= 0 && m.dia <= 1) c.dia = m.dia % 1;
  if (typeof m.parada === 'boolean') c.parada = m.parada;
  if (typeof m.clima === 'string' && (m.clima === '' || climas.includes(m.clima))) c.clima = m.clima;
  if (!Object.keys(c).length) return null;
  ultimoCielo.set(client, ahora);
  return c;
}

const golpesJug = new WeakMap();
/**
 * Combate entre jugadores: { golpes: [[id, daño, dx, dz, empuje], …] } (los que ha dado; COMBATE.golpesPorSeg como
 * mucho) o { dano } (lo que le ha quitado un mob). Cada daño entre 0 y su máximo. Devuelve solo lo que vale, o null.
 * @param {object} client @param {any} m
 * @returns {{ golpes?: { id: number, dano: number, d: number[], emp: number }[], dano?: number } | null}
 */
export function vigilarJug(client, m) {
  if (!m || typeof m !== 'object') return null;
  const num = (/** @type {unknown} */ v, a, b) =>
    Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : null;
  if (m.dano !== undefined) {
    const dano = num(m.dano, 0, COMBATE.danoPropioMax);
    return dano ? { dano } : null;
  }
  if (!Array.isArray(m.golpes) || !m.golpes.length || m.golpes.length > 16) return null;
  const ahora = Date.now(),
    L = (golpesJug.get(client) ?? []).filter(t => ahora - t < 1000),
    golpes = [];
  for (const g of m.golpes) {
    if (L.length >= COMBATE.golpesPorSeg) break;
    if (!Array.isArray(g) || g.length !== 5) continue;
    const id = Number(g[0]),
      dano = num(g[1], 0, COMBATE.danoMax),
      dx = num(g[2], -1, 1),
      dz = num(g[3], -1, 1),
      emp = num(g[4], -8, 8);
    if (!Number.isInteger(id) || !dano || dx === null || dz === null || emp === null) continue;
    L.push(ahora);
    golpes.push({ id, dano, d: [dx, dz], emp });
  }
  golpesJug.set(client, L);
  return golpes.length ? { golpes } : null;
}

const habilidades = new WeakMap();
/**
 * Una habilidad: como mucho 12 por segundo, un id corto, una fase conocida y lanzada cerca de donde está (≤ 8 m de su
 * última posición). Devuelve solo lo que vale, o null.
 * @param {object} client @param {any} m @param {{ x: number, y: number, z: number } | undefined} pose
 */
export function vigilarHab(client, m, pose) {
  const ahora = Date.now(),
    L = (habilidades.get(client) ?? []).filter(t => ahora - t < 1000);
  if (L.length >= 12 || !m || typeof m.h !== 'string' || !/^[a-z]{1,20}$/i.test(m.h)) return null;
  if (m.f !== undefined && !['mantener', 'soltar', 'fuerte', 'cargar'].includes(m.f)) return null;
  const n = ['x', 'y', 'z', 'a', 't'].map(k => Number(m[k]));
  if (!n.every(Number.isFinite)) return null;
  if (pose && Math.hypot(n[0] - pose.x, n[2] - pose.z) > 8) return null;
  L.push(ahora);
  habilidades.set(client, L);
  /** @type {{ h: string, x: number, y: number, z: number, a: number, t: number, f?: string, d?: number[], o?: string, p?: number[] }} */
  const h = { h: m.h, x: n[0], y: n[1], z: n[2], a: n[3], t: n[4] };
  if (m.f) h.f = m.f;
  if (Array.isArray(m.d) && m.d.length === 2 && m.d.every(Number.isFinite)) h.d = [Number(m.d[0]), Number(m.d[1])];
  // su objetivo (Tab): quién ('m' + id de mob, 'j' + id de jugador) y dónde estaba
  if (typeof m.o === 'string' && /^[mj]\d{1,9}$/.test(m.o)) h.o = m.o;
  if (Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite)) h.p = m.p.map(Number);
  return h;
}

export const TP_CADA = 2000; // ms mínimos entre dos saltos de sitio (portal, traspaso)

/**
 * ¿Vale esta posición nueva? Mira la distancia en horizontal desde la anterior frente al tiempo que ha pasado (con
 * margen por los mensajes que llegan juntos) y los saltos de sitio (con la bandera tp, y no más de uno cada TP_CADA).
 * Devuelve null si vale, o el motivo si no.
 * @param {{ x: number, z: number, t: number, tpT?: number } | undefined} antes
 * @param {{ x: number, y: number, z: number, estado: number }} nueva
 * @param {number} ahora
 */
export function vigilarPose(antes, nueva, ahora) {
  if (![nueva.x, nueva.y, nueva.z].every(Number.isFinite)) return 'posición rota';
  if (!antes) return null;
  const d = Math.hypot(nueva.x - antes.x, nueva.z - antes.z),
    dt = Math.max(0, ahora - antes.t) / 1000;
  if (nueva.estado & BIT.tp) {
    if (ahora - (antes.tpT ?? -Infinity) < TP_CADA && d > LIMITES.saltoMax) return 'demasiados saltos de sitio';
    return null;
  }
  if (d > LIMITES.saltoMax && d > LIMITES.velMax * (dt + 0.25)) return `salto de ${d.toFixed(1)} m sin aviso`;
  if (d > LIMITES.velMax * (dt + 0.25)) return `demasiado rápido (${(d / Math.max(dt, 0.05)).toFixed(1)} m/s)`;
  return null;
}

/** @type {WeakMap<object, { t: number, n: number }>} */
const mobsCuenta = new WeakMap();
const fin = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v);
/**
 * Lo que manda un cliente sobre los mobs (TXT.mob):
 * - { foco: { clave, mob, opc, p: [x, y, z], r, max, cada, rej: { x0, z0, paso, n, h } } }: un sitio donde salen mobs
 *   (con la rejilla de alturas de alrededor: el servidor no tiene el terreno);
 * - { golpes: [[id, daño, dx, dz, empuje], …] }: golpes a mobs de la sala (los detecta quien golpea);
 * - { crear: { tipo, opc, pos, rej } }: un mob puesto a mano (/mob, el editor);
 * - { mover: { id, pos, rej } }: uno movido a mano (el editor), con el suelo de su nuevo sitio;
 * - { borrar: id }: uno borrado a mano.
 * Como mucho 30 por segundo (cada golpe cuenta uno). Lo que lleva sitio, a ≤ 80 m de donde está. Devuelve lo limpio
 * o null.
 * @param {object} client @param {any} m @param {{ x: number, z: number } | undefined} pose
 */
export function vigilarMob(client, m, pose) {
  if (!m || typeof m !== 'object') return null;
  const ahora = Date.now(),
    c = mobsCuenta.get(client) ?? { t: ahora, n: 0 };
  if (ahora - c.t > 1000) [c.t, c.n] = [ahora, 0];
  mobsCuenta.set(client, c);
  if (m.foco) {
    const f = m.foco,
      R = f.rej;
    if (++c.n > 30) return null;
    if (typeof f.clave !== 'string' || !f.clave.length || f.clave.length > 80 || typeof f.mob !== 'string') return null;
    if (!Array.isArray(f.p) || f.p.length !== 3 || !f.p.every(fin)) return null;
    if (!cerca(pose, f.p) || !rejValida(R)) return null;
    if (![f.r, f.max, f.cada].every(fin) || f.r < 0 || f.r > 12 || f.max < 1 || f.max > 8) return null;
    return {
      foco: {
        clave: f.clave,
        mob: f.mob,
        opc: f.opc && typeof f.opc === 'object' ? f.opc : {},
        p: f.p.map(Number),
        r: Number(f.r),
        max: Math.round(f.max),
        cada: Math.max(2, Math.min(600, Number(f.cada))),
        rej: rejLimpia(R)
      }
    };
  }
  if (m.crear || m.mover) {
    const d = m.crear || m.mover;
    if (++c.n > 30 || !d || typeof d !== 'object' || !Array.isArray(d.pos) || d.pos.length !== 3) return null;
    if (!d.pos.every(fin) || !cerca(pose, d.pos) || !rejValida(d.rej)) return null;
    const pos = d.pos.map(Number),
      rej = rejLimpia(d.rej);
    if (m.mover) return Number.isInteger(d.id) ? { mover: { id: d.id, pos, rej } } : null;
    if (typeof d.tipo !== 'string') return null;
    return { crear: { tipo: d.tipo, opc: d.opc && typeof d.opc === 'object' ? d.opc : {}, pos, rej } };
  }
  if (m.borrar !== undefined) return ++c.n <= 30 && Number.isInteger(m.borrar) ? { borrar: m.borrar } : null;
  if (Array.isArray(m.golpes)) {
    const golpes = [];
    for (const g of m.golpes.slice(0, 16)) {
      if (++c.n > 30) break;
      if (!Array.isArray(g) || g.length !== 5 || !g.every(fin)) continue;
      const [id, dano, dx, dz, empuje] = g.map(Number),
        l = Math.hypot(dx, dz);
      if (!Number.isInteger(id) || dano < 0 || dano > 20 || Math.abs(empuje) > 8) continue;
      golpes.push({ id, dano, dir: l > 1e-4 ? [dx / l, dz / l] : [0, 1], empuje });
    }
    return golpes.length ? { golpes } : null;
  }
  return null;
}

/** ¿Está p (x, y, z) a ≤ 80 m de donde está el jugador? (sin posición aún, sí) */
const cerca = (/** @type {{ x: number, z: number } | undefined} */ pose, /** @type {number[]} */ p) =>
  !pose || Math.hypot(p[0] - pose.x, p[2] - pose.z) <= 80;
/** Una rejilla de alturas válida: { x0, z0, paso, n (≤ 81), h: n × n centímetros o null }. @param {any} R */
function rejValida(R) {
  if (!R || ![R.x0, R.z0, R.paso, R.n].every(fin) || R.n < 2 || R.n > 81 || R.paso < 0.25 || R.paso > 2) return false;
  if (!Array.isArray(R.h) || R.h.length !== R.n * R.n) return false;
  return R.h.every((/** @type {unknown} */ h) => h === null || (fin(h) && Math.abs(Number(h)) < 2e6));
}
const rejLimpia = (/** @type {any} */ R) => ({
  x0: Number(R.x0),
  z0: Number(R.z0),
  paso: Number(R.paso),
  n: Math.round(R.n),
  h: R.h
});

/** @type {WeakMap<object, { t: number, n: number }>} */
const entsCuenta = new WeakMap();
const ENT_CAMPOS = ['proto', 'pos', 'giro', 'giroX', 'giroZ', 'escala', 'eje', 'capa', 'visible'];
/**
 * Una entidad puesta, cambiada o borrada a mano (TXT.ent): { id, datos: { proto, pos, giro, giroX, giroZ, escala,
 * eje, capa, visible } } o { id, borrar: true }. Como mucho 20 por segundo; a ≤ 80 m de donde está. Devuelve
 * { id, datos } (datos en JSON, solo esos campos) o { id, borrar } o null.
 * @param {object} client @param {any} m @param {{ x: number, z: number } | undefined} pose
 */
export function vigilarEnt(client, m, pose) {
  const ahora = Date.now(),
    c = entsCuenta.get(client) ?? { t: ahora, n: 0 };
  if (ahora - c.t > 1000) [c.t, c.n] = [ahora, 0];
  entsCuenta.set(client, c);
  if (++c.n > 20 || !m || typeof m.id !== 'string' || !m.id.length || m.id.length > 80) return null;
  if (m.borrar === true) return { id: m.id, borrar: true };
  const d = m.datos;
  if (!d || typeof d.proto !== 'string' || !/^[\w-]{1,40}$/.test(d.proto)) return null;
  if (!Array.isArray(d.pos) || d.pos.length !== 3 || !d.pos.every(fin) || !cerca(pose, d.pos)) return null;
  if (![d.giro ?? 0, d.giroX ?? 0, d.giroZ ?? 0, d.escala ?? 1].every(fin)) return null;
  if ((d.escala ?? 1) < 0.05 || (d.escala ?? 1) > 10) return null;
  if (d.eje != null && !(Array.isArray(d.eje) && d.eje.length === 3 && d.eje.every(fin))) return null;
  if (d.capa !== undefined && !(Number.isInteger(d.capa) && d.capa >= 0 && d.capa <= 15)) return null;
  /** @type {Record<string, unknown>} */
  const limpio = {};
  for (const k of ENT_CAMPOS) if (d[k] !== undefined) limpio[k] = k === 'visible' ? !!d[k] : d[k];
  return { id: m.id, datos: JSON.stringify(limpio) };
}

/** @type {WeakMap<object, Record<string, { t: number, n: number }>>} */
const gestosCuenta = new WeakMap();
/**
 * Un gesto (la pose que se suma a la animación: GESTO_CAMPOS, en ese orden) o un cambio de personaje. Gestos: 8 por
 * segundo como mucho, números pequeños (±4). Personaje: 0–255, dos por segundo. Devuelve lo limpio o null.
 * @param {object} client @param {any} m @param {'gesto' | 'pj'} tipo
 */
export function vigilarGesto(client, m, tipo) {
  const ahora = Date.now(),
    cuentas = gestosCuenta.get(client) ?? {},
    c = (cuentas[tipo] ??= { t: ahora, n: 0 });
  if (ahora - c.t > 1000) [c.t, c.n] = [ahora, 0];
  gestosCuenta.set(client, cuentas);
  if (++c.n > (tipo === 'pj' ? 2 : 8)) return null;
  if (tipo === 'pj') return Number.isInteger(m?.pj) && m.pj >= 0 && m.pj <= 255 ? { pj: m.pj } : null;
  const g = m?.g;
  if (!Array.isArray(g) || g.length > 16 || !g.every(x => fin(x) && Math.abs(Number(x)) <= 4)) return null;
  return { g: g.map(Number) };
}
