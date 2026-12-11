// @ts-check
/* La hora común: todos los clientes de una zona ven la misma hora del día y el mismo clima sin mandarse nada, porque
   las dos cosas son funciones del tiempo. El cliente calcula su desfase con el servidor (crearReloj + muestra); sin
   servidor, el desfase es 0 y vale la hora del propio equipo. */
import { azar, azarPesos } from './azar.js';

export const EPOCA = Date.UTC(2026, 0, 1); // el instante en que empezó el primer día
export const DIA_MS = 600000; // un día entero: 10 minutos
export const CLIMA_MS = 100000; // cada tramo de clima dura esto
export const CLIMA_PESOS = { despejado: 40, nublado: 22, claros: 14, niebla: 10, lluvia: 10, tormenta: 4 };
const MOJADO = new Set(['lluvia', 'tormenta']);
const MOJADO_DURA = 0.55; // la lluvia y la tormenta duran esta parte de su tramo; luego, claros

/**
 * Un reloj que sabe su desfase con el servidor. muestra(): cuando llega una respuesta de hora (cuándo se pidió, la hora
 * del servidor y cuándo llegó); de las últimas 8 se fía de la de ida y vuelta más corta (la menos retrasada).
 * @param {() => number} [ahoraLocal]
 */
export function crearReloj(ahoraLocal = () => Date.now()) {
  /** @type {{ ida: number, desfase: number }[]} */
  const muestras = [];
  const r = {
    desfase: 0,
    ida: 0, // la ida y vuelta de la mejor muestra (ms)
    sincronizado: false,
    ahora: () => ahoraLocal() + r.desfase,
    /** @param {number} enviado @param {number} servidor @param {number} recibido */
    muestra(enviado, servidor, recibido) {
      const ida = Math.max(0, recibido - enviado);
      muestras.push({ ida, desfase: servidor + ida / 2 - recibido });
      if (muestras.length > 8) muestras.shift();
      const mejor = muestras.reduce((a, b) => (b.ida < a.ida ? b : a));
      // la primera se toma tal cual; luego se acerca poco a poco (sin saltos de hora)
      r.desfase = r.sincronizado ? r.desfase + (mejor.desfase - r.desfase) * 0.5 : mejor.desfase;
      r.ida = mejor.ida;
      r.sincronizado = true;
      return r.desfase;
    }
  };
  return r;
}

/**
 * La hora del día en el instante t (ms): de 0 a 1 (0,3 es más o menos media mañana; ver SKY en el juego).
 * @param {number} t
 * @param {number} [diaMs]
 */
export const diaEn = (t, diaMs = DIA_MS) => ((((t - EPOCA) / diaMs) % 1) + 1) % 1;

/** @param {number} semilla @param {number} k */
const climaTramo = (semilla, k) => azarPesos(azar(semilla, 'clima', k), CLIMA_PESOS);

/**
 * El clima en el instante t (ms) para una semilla (la del mundo o la zona): { estado, desde, hasta } (ms).
 * Casi siempre despejado o nublado; la lluvia y la tormenta no van dos tramos seguidos y duran solo parte del suyo.
 * @param {number} semilla
 * @param {number} t
 */
export function climaEn(semilla, t) {
  const k = Math.floor((t - EPOCA) / CLIMA_MS),
    desde = EPOCA + k * CLIMA_MS;
  let estado = climaTramo(semilla, k);
  if (MOJADO.has(estado) && MOJADO.has(climaTramo(semilla, k - 1))) estado = 'claros';
  if (MOJADO.has(estado)) {
    const fin = desde + CLIMA_MS * MOJADO_DURA;
    return t < fin ? { estado, desde, hasta: fin } : { estado: 'claros', desde: fin, hasta: desde + CLIMA_MS };
  }
  return { estado, desde, hasta: desde + CLIMA_MS };
}
