// @ts-check
/* Avisos entre salas del mismo proceso: la sala del mundo que abrió una puerta quiere saber cuándo se cierra su
   instancia, para cerrar la puerta. (Con varios procesos, esto iría por la presencia de Colyseus, con Redis.) */
/** @type {Map<string, () => void>} */
const alCerrar = new Map();
/** @param {string} sala @param {() => void} fn */
export const instanciaAlCerrar = (sala, fn) => alCerrar.set(sala, fn);
/** @param {string} sala */
export function instanciaCerrada(sala) {
  const fn = alCerrar.get(sala);
  alCerrar.delete(sala);
  if (fn) fn();
}
