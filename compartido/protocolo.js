// @ts-check
/* El protocolo del online: lo que se mandan el cliente y el servidor.
   - Lo rápido (posiciones, ~20 veces por segundo) va en binario: ESTADO (cliente → servidor) y FOTO (servidor →
     cliente, los jugadores cercanos). Primer byte: el tipo; números en little endian.
   - Lo lento (entrar, chat, hora, puertas) va como mensajes de Colyseus con nombre (TXT) o en el estado de la sala.
   Si cambia algo de aquí, se sube PROTO: el servidor echa a los clientes con otra versión («recarga la página»). */
import { cuantPos, descuantPos } from './cuantizar.js';

export const PROTO = 3;
export const MSG = { ESTADO: 1, FOTO: 2 };
export const TXT = { hora: 'hora', chat: 'chat', aviso: 'aviso', puerta: 'puerta', cofre: 'cofre', donde: 'donde' };
export const BYTES = { estado: 'e', foto: 'f' }; // (los tipos con los que viajan los mensajes binarios)
export const HZ = 20; // posiciones por segundo, en los dos sentidos

export const LIMITES = {
  nombre: /^[\p{L}\p{N}_]{3,16}$/u,
  chatMax: 200, // letras por línea
  chatCada: 1000, // ms mínimos entre dos líneas de chat
  mensajesPorSeg: 30,
  velMax: 18, // m/s en horizontal (lo más rápido del juego, el cometa, va a 13), con margen
  saltoMax: 5, // m de una posición a la siguiente sin traspaso ni portal
  jugadoresSala: 50,
  jugadoresInstancia: 20,
  cercanos: 15, // títeres dibujados como mucho
  radioCeldas: 3 // celdas de 16 m alrededor de las que llegan los demás
};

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
 * Cliente → servidor: tu estado (18 bytes). sec: número de secuencia (uint16, da la vuelta).
 * @param {number} sec
 * @param {Pose} p
 */
export function codificarEstado(sec, p) {
  const b = new Uint8Array(3 + POSE_B),
    v = vista(b);
  v.setUint8(0, MSG.ESTADO);
  v.setUint16(1, sec & 0xffff, true);
  escribirPose(v, 3, p);
  return b;
}
/** @param {Uint8Array} b @returns {null | (Pose & { sec: number })} */
export function decodificarEstado(b) {
  if (b.byteLength !== 3 + POSE_B || b[0] !== MSG.ESTADO) return null;
  const v = vista(b);
  return { sec: v.getUint16(1, true), ...leerPose(v, 3) };
}

/**
 * Servidor → cliente: una instantánea con los jugadores cercanos (7 bytes + 17 por jugador).
 * t: la hora del servidor en ms (se manda módulo 2³²; ver horaFoto).
 * @param {number} t
 * @param {(Pose & { id: number })[]} lista (id: el número corto de cada jugador en la sala, uint16)
 */
export function codificarFoto(t, lista) {
  const n = Math.min(255, lista.length),
    b = new Uint8Array(6 + n * (2 + POSE_B)),
    v = vista(b);
  v.setUint8(0, MSG.FOTO);
  v.setUint32(1, (t % 4294967296) >>> 0, true);
  v.setUint8(5, n);
  for (let k = 0; k < n; k++) {
    const o = 6 + k * (2 + POSE_B);
    v.setUint16(o, lista[k].id & 0xffff, true);
    escribirPose(v, o + 2, lista[k]);
  }
  return b;
}
/** @param {Uint8Array} b @returns {null | { t32: number, lista: (Pose & { id: number })[] }} */
export function decodificarFoto(b) {
  if (b.byteLength < 6 || b[0] !== MSG.FOTO) return null;
  const v = vista(b),
    n = v.getUint8(5);
  if (b.byteLength !== 6 + n * (2 + POSE_B)) return null;
  const lista = [];
  for (let k = 0; k < n; k++) {
    const o = 6 + k * (2 + POSE_B);
    lista.push({ id: v.getUint16(o, true), ...leerPose(v, o + 2) });
  }
  return { t32: v.getUint32(1, true), lista };
}
/**
 * La hora completa de una foto (t32 son los 32 bits bajos) a partir de una hora cercana conocida (la común).
 * @param {number} t32
 * @param {number} cerca
 */
export function horaFoto(t32, cerca) {
  const M = 4294967296,
    base = cerca - (((cerca % M) + M) % M);
  let t = base + t32;
  if (t - cerca > M / 2) t -= M;
  else if (cerca - t > M / 2) t += M;
  return t;
}
