// @ts-check
/* Lo que el juego y el servidor saben igual de las instancias: los tipos que puede abrir una puerta y el sorteo del
   tipo y la semilla. Con el online lo hace el servidor (salas/mundo.js); sin él, el juego (mundo/puertas.js), con la
   misma cuenta. */
import { azar, azarElegir } from './azar.js';

export const TIPOS_PUERTA = ['canones', 'flores', 'orbes'];
export const TRAMO_PUERTA = 600000; // ms: dentro de un mismo tramo, la misma puerta abierta las mismas veces da lo mismo

/**
 * El tipo de instancia y la semilla de una puerta: azar propio de la puerta (su id), del tramo del reloj común y de
 * cuántas veces se ha abierto.
 * @param {number} semillaMundo
 * @param {string} idPuerta
 * @param {number} t (hora común, ms)
 * @param {number} veces
 */
export function sorteoPuerta(semillaMundo, idPuerta, t, veces) {
  const r = azar(semillaMundo, 'puerta', idPuerta, Math.floor(t / TRAMO_PUERTA), veces);
  return { tipo: azarElegir(r, TIPOS_PUERTA), semilla: Math.floor(r() * 2147483647) };
}
