// @ts-check
/* Azar con semilla, igual en el navegador y en el servidor (sin DOM ni nada del juego).
   Cada uso tiene su flujo propio, sacado de una semilla y unas claves: azar(semillaMundo, 'puerta', idPuerta).
   Así una llamada nueva no desplaza a las demás (como pasa con el rnd() global del juego, que es de un solo flujo).
   Lo que afecta al juego (tipos, botín, aparición de bichos, clima) va con esto; lo solo visual puede seguir con
   Math.random. */

/**
 * Un número de 32 bits sin signo a partir de unas claves (números o textos).
 * @param {...(number|string)} claves
 * @returns {number}
 */
export function azarHash(...claves) {
  let h = 2166136261 >>> 0;
  const mezclar = (/** @type {number} */ c) => {
    h ^= c & 0xff;
    h = Math.imul(h, 16777619);
  };
  for (const k of claves) {
    const s = typeof k === 'number' ? (Number.isInteger(k) ? 'i' + k : 'f' + k) : 's' + k;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      mezclar(c);
      if (c > 0xff) mezclar(c >>> 8);
    }
    mezclar(0x1f); // (separador: ['ab', 'c'] no es lo mismo que ['a', 'bc'])
  }
  // remate (fmix32 de murmur3): que un cambio pequeño cambie todos los bits
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Un flujo de azar propio: cada llamada da un número en [0, 1). Mismas claves, misma serie.
 * @param {number} semilla
 * @param {...(number|string)} claves
 * @returns {() => number}
 */
export function azar(semilla, ...claves) {
  let s = azarHash(semilla, ...claves) | 0;
  return () => {
    // mulberry32
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Uno de la lista.
 * @template T
 * @param {() => number} r
 * @param {T[]} lista
 * @returns {T}
 */
export const azarElegir = (r, lista) => lista[Math.floor(r() * lista.length)];

/**
 * Una clave según sus pesos: { despejado: 40, lluvia: 10 } → 'despejado' cuatro veces más que 'lluvia'.
 * @param {() => number} r
 * @param {Record<string, number>} pesos
 * @returns {string}
 */
export function azarPesos(r, pesos) {
  const L = Object.entries(pesos);
  let x = r() * L.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of L) if ((x -= w) < 0) return k;
  return L[L.length - 1][0];
}
