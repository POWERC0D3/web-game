// @ts-check
/* El protocolo del online: lo que se mandan el cliente y el servidor.
   - Lo rápido (posiciones, ~20 veces por segundo) va en binario: ESTADO (cliente → servidor) y FOTO (servidor →
     cliente, los jugadores cercanos). Primer byte: el tipo; números en little endian.
   - Lo lento (entrar, chat, hora, puertas) va como mensajes de Colyseus con nombre (TXT) o en el estado de la sala.
   Si cambia algo de aquí, se sube PROTO: el servidor echa a los clientes con otra versión («recarga la página»). */
import { cuantPos, descuantPos } from './cuantizar.js';
import { CLIMA_PESOS } from './reloj.js';
import { azarHash } from './azar.js';

export const PROTO = 13;
export const MSG = { ESTADO: 1, FOTO: 2, MOBS: 3 };
export const TXT = {
  hora: 'hora',
  chat: 'chat',
  aviso: 'aviso',
  puerta: 'puerta',
  cofre: 'cofre',
  donde: 'donde',
  cielo: 'cielo',
  hab: 'hab',
  mob: 'mob',
  ent: 'ent',
  gesto: 'gesto',
  pj: 'pj',
  isla: 'isla',
  jug: 'jug' // el combate entre jugadores y la vida (servidor/salas/mundo.js: combate)
};
export const BYTES = { estado: 'e', foto: 'f', mobs: 'm' }; // (los tipos con los que viajan los mensajes binarios)
export const CLIMAS = Object.keys(CLIMA_PESOS); // los climas que se pueden fijar en una sala
export const HZ = 20; // posiciones por segundo, en los dos sentidos
export const HZ_MOBS = 10; // fotos de los mobs por segundo
// la pose de los gestos (saludar, aburrirse, sentarse, dormir…), lo que se suma a la animación: viaja como lista
export const GESTO_CAMPOS = ['dy', 'ox', 'oz', 'pitch', 'roll', 'yaw', 'sx', 'sy', 'legL', 'legR', 'hood', 'cape'];

export const LIMITES = {
  nombre: /^[\p{L}\p{N}_]{3,16}$/u,
  chatMax: 200, // letras por línea
  chatCada: 1000, // ms mínimos entre dos líneas de chat
  mensajesPorSeg: 50, // (20 de posiciones, más habilidades, golpes a mobs, chat…)
  velMax: 18, // m/s en horizontal (lo más rápido del juego, el cometa, va a 13), con margen
  saltoMax: 5, // m de una posición a la siguiente sin traspaso ni portal
  jugadoresSala: 50,
  jugadoresInstancia: 20,
  cercanos: 15, // títeres dibujados como mucho
  radioCeldas: 3, // celdas de 16 m alrededor de las que llegan los demás
  mobsFoto: 80, // mobs en cada foto de mobs, como mucho (los más cercanos)
  mobsSala: 300, // mobs vivos en una sala, como mucho
  focosSala: 200,
  entsSala: 500, // entidades cambiadas a mano en una sala, como mucho
  jugadoresIsla: 20,
  fichaMax: 200000 // letras de la ficha de una isla (sus entidades y trozos, en JSON)
};

// el combate entre jugadores y la vida (la lleva el servidor con online: servidor/salas/mundo.js)
export const COMBATE = {
  vida: 30, // la de cada jugador (en las mismas unidades que el daño a los mobs: un rayo quita 2)
  curaEspera: 6, // s sin recibir daño antes de empezar a curarse
  curaPorSeg: 3,
  golpeLejos: 15, // m: un golpe a un jugador más lejos que esto de quien golpea no vale
  danoMax: 8, // lo más que quita un golpe
  golpesPorSeg: 30, // golpes a jugadores que puede mandar uno por segundo, como mucho
  danoPropioMax: 12, // lo más que se puede quitar uno mismo de una vez (los mobs)
  revivir: 10 // s: si alguien sigue en la sala con la vida a 0 (no se fue a su isla), vuelve con la vida llena
};

/**
 * El dueño de una isla: lo que ven los demás (16 letras hexadecimales), sacado de su secreto (que solo tiene él, en su
 * navegador). Quien entra en la sala de una isla como dueño tiene que traer el secreto.
 * @param {string} secreto
 */
export const duenoDe = secreto =>
  [azarHash('isla', secreto), azarHash('dueño', secreto)].map(h => h.toString(16).padStart(8, '0')).join('');

/** @param {string} n */
export const nombreValido = n => typeof n === 'string' && LIMITES.nombre.test(n);

/**
 * @typedef {{ x: number, y: number, z: number, giro: number, estado: number, fase: number }} Pose
 *   (x, y, z en metros; giro, estado y fase ya cuantizados: un byte cada uno)
 */
const POSE_B = 15; // x, y, z (int32) + giro, estado, fase (uint8)
/** @param {DataView} v @param {number} o @param {Pose} p */
function escribirPose(v, o, p) {
  v.setInt32(o, cuantPos(p.x), true);
  v.setInt32(o + 4, cuantPos(p.y), true);
  v.setInt32(o + 8, cuantPos(p.z), true);
  v.setUint8(o + 12, p.giro & 255);
  v.setUint8(o + 13, p.estado & 255);
  v.setUint8(o + 14, p.fase & 255);
}
/** @param {DataView} v @param {number} o @returns {Pose} */
const leerPose = (v, o) => ({
  x: descuantPos(v.getInt32(o, true)),
  y: descuantPos(v.getInt32(o + 4, true)),
  z: descuantPos(v.getInt32(o + 8, true)),
  giro: v.getUint8(o + 12),
  estado: v.getUint8(o + 13),
  fase: v.getUint8(o + 14)
});
/** @param {Uint8Array} b */
const vista = b => new DataView(b.buffer, b.byteOffset, b.byteLength);

/**
 * Cliente → servidor: tu estado (22 bytes). sec: número de secuencia (uint16, da la vuelta); t: la hora común en que
 * estabas ahí (ms, se manda módulo 2³²; ver hora32). Con esa hora los demás te mueven al ritmo con que te moviste, no
 * al de la red.
 * @param {number} sec
 * @param {Pose} p
 * @param {number} t
 */
export function codificarEstado(sec, p, t) {
  const b = new Uint8Array(7 + POSE_B),
    v = vista(b);
  v.setUint8(0, MSG.ESTADO);
  v.setUint16(1, sec & 0xffff, true);
  v.setUint32(3, (t % 4294967296) >>> 0, true);
  escribirPose(v, 7, p);
  return b;
}
/** @param {Uint8Array} b @returns {null | (Pose & { sec: number, t32: number })} */
export function decodificarEstado(b) {
  if (b.byteLength !== 7 + POSE_B || b[0] !== MSG.ESTADO) return null;
  const v = vista(b);
  return { sec: v.getUint16(1, true), t32: v.getUint32(3, true), ...leerPose(v, 7) };
}

const JUG_B = 4 + POSE_B; // id (uint16) + antes (int16) + pose
/**
 * Servidor → cliente: una instantánea con los jugadores cercanos (6 bytes + 19 por jugador).
 * t: la hora del servidor en ms (se manda módulo 2³²; ver hora32). De cada jugador, su pose y su hora (tc: la que puso
 * él al mandarla), como «antes»: cuántos ms antes de t (int16).
 * @param {number} t
 * @param {(Pose & { id: number, tc: number })[]} lista (id: el número corto de cada jugador en la sala, uint16)
 */
export function codificarFoto(t, lista) {
  const n = Math.min(255, lista.length),
    b = new Uint8Array(6 + n * JUG_B),
    v = vista(b);
  v.setUint8(0, MSG.FOTO);
  v.setUint32(1, (t % 4294967296) >>> 0, true);
  v.setUint8(5, n);
  for (let k = 0; k < n; k++) {
    const o = 6 + k * JUG_B;
    v.setUint16(o, lista[k].id & 0xffff, true);
    v.setInt16(o + 2, Math.max(-32768, Math.min(32767, Math.round(t - lista[k].tc))), true);
    escribirPose(v, o + 4, lista[k]);
  }
  return b;
}
/** @param {Uint8Array} b @returns {null | { t32: number, lista: (Pose & { id: number, antes: number })[] }} */
export function decodificarFoto(b) {
  if (b.byteLength < 6 || b[0] !== MSG.FOTO) return null;
  const v = vista(b),
    n = v.getUint8(5);
  if (b.byteLength !== 6 + n * JUG_B) return null;
  const lista = [];
  for (let k = 0; k < n; k++) {
    const o = 6 + k * JUG_B;
    lista.push({ id: v.getUint16(o, true), antes: v.getInt16(o + 2, true), ...leerPose(v, o + 4) });
  }
  return { t32: v.getUint32(1, true), lista };
}
/**
 * La hora completa (t32 son los 32 bits bajos) a partir de una hora cercana conocida (la común).
 * @param {number} t32
 * @param {number} cerca
 */
export function hora32(t32, cerca) {
  const M = 4294967296,
    base = cerca - (((cerca % M) + M) % M);
  let t = base + t32;
  if (t - cerca > M / 2) t -= M;
  else if (cerca - t > M / 2) t += M;
  return t;
}

const MOB_B = 16; // id (uint16) + x, y, z (int32) + giro (uint8) + estado (uint8)
/**
 * Servidor → cliente: los mobs cercanos (7 bytes + 16 por mob), ~10 veces por segundo. t: la hora del servidor (ms,
 * módulo 2³²). De cada uno: su id en la sala, posición, giro (256 pasos) y estado (índice de MOB_ESTADOS).
 * @param {number} t
 * @param {{ id: number, x: number, y: number, z: number, giro: number, est: number }[]} lista
 */
export function codificarMobs(t, lista) {
  const n = Math.min(65535, lista.length),
    b = new Uint8Array(7 + n * MOB_B),
    v = vista(b);
  v.setUint8(0, MSG.MOBS);
  v.setUint32(1, (t % 4294967296) >>> 0, true);
  v.setUint16(5, n, true);
  for (let k = 0; k < n; k++) {
    const o = 7 + k * MOB_B,
      m = lista[k];
    v.setUint16(o, m.id & 0xffff, true);
    v.setInt32(o + 2, cuantPos(m.x), true);
    v.setInt32(o + 6, cuantPos(m.y), true);
    v.setInt32(o + 10, cuantPos(m.z), true);
    v.setUint8(o + 14, m.giro & 255);
    v.setUint8(o + 15, m.est & 255);
  }
  return b;
}
/** @param {Uint8Array} b @returns {null | { t32: number, lista: { id: number, x: number, y: number, z: number, giro: number, est: number }[] }} */
export function decodificarMobs(b) {
  if (b.byteLength < 7 || b[0] !== MSG.MOBS) return null;
  const v = vista(b),
    n = v.getUint16(5, true);
  if (b.byteLength !== 7 + n * MOB_B) return null;
  const lista = [];
  for (let k = 0; k < n; k++) {
    const o = 7 + k * MOB_B;
    lista.push({
      id: v.getUint16(o, true),
      x: descuantPos(v.getInt32(o + 2, true)),
      y: descuantPos(v.getInt32(o + 6, true)),
      z: descuantPos(v.getInt32(o + 10, true)),
      giro: v.getUint8(o + 14),
      est: v.getUint8(o + 15)
    });
  }
  return { t32: v.getUint32(1, true), lista };
}
