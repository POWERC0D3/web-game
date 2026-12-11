// @ts-check
/* Vigilar lo que mandan los clientes (aunque cada uno diga dónde está, el servidor pone límites).
   Colyseus ya echa a quien mande más de LIMITES.mensajesPorSeg mensajes por segundo (maxMessagesPerSecond). */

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
