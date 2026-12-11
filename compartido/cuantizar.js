// @ts-check
/* Posición, giro y estado del personaje ↔ enteros pequeños, para mandarlos por la red. */
const TAU = Math.PI * 2;

/** Centímetros en un int32: el mundo cabe de sobra (±21 000 km). @param {number} m */
export const cuantPos = m => Math.round(m * 100) | 0;
/** @param {number} cm */
export const descuantPos = cm => cm / 100;

/** Un ángulo en 256 pasos (1,4°). @param {number} a */
export const cuantGiro = a => ((Math.round((a / TAU) * 256) % 256) + 256) % 256;
/** De −π a π. @param {number} n */
export const descuantGiro = n => ((n < 128 ? n : n - 256) / 256) * TAU;

/** La fase de andar (un ángulo que crece sin parar) en 256 pasos. @param {number} f */
export const cuantFase = f => ((Math.floor(((f % TAU) / TAU) * 256) % 256) + 256) % 256;
/** @param {number} n */
export const descuantFase = n => (n / 256) * TAU;

/** Lo que hace el personaje, en los 4 bits bajos del byte de estado. */
export const ANIM = { quieto: 0, anda: 1, salta: 2, cae: 3, planea: 4, sentado: 5, duerme: 6 };
/** Banderas, en los 4 bits altos. tp: ha saltado de sitio (portal, traspaso, /tp): no interpolar. */
export const BIT = { suelo: 16, agua: 32, golpe: 64, tp: 128 };
const ANIM_NOMBRE = Object.fromEntries(Object.entries(ANIM).map(([k, v]) => [v, k]));

/**
 * @param {keyof typeof ANIM} anim
 * @param {{ suelo?: boolean, agua?: boolean, golpe?: boolean, tp?: boolean }} [banderas]
 */
export function cuantEstado(anim, banderas = {}) {
  let n = ANIM[anim] ?? 0;
  for (const [k, b] of Object.entries(BIT)) if (banderas[/** @type {keyof typeof BIT} */ (k)]) n |= b;
  return n;
}
/** @param {number} n */
export function descuantEstado(n) {
  return {
    anim: ANIM_NOMBRE[n & 15] ?? 'quieto',
    suelo: !!(n & BIT.suelo),
    agua: !!(n & BIT.agua),
    golpe: !!(n & BIT.golpe),
    tp: !!(n & BIT.tp)
  };
}
