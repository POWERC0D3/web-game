// La posición del monumento es fija. El servidor decide el patrón y congela la puntería antes del impacto.
export const MANO = { vida: 120, radio: 1.55, alto: 6.5 };
export const MANO_TIEMPOS = {
  despertar: [1.6, 1.9],
  laser: [2.55, 3.55],
  palmazo: [1.22, 3.45],
  salva: [1.15, 4.35],
  presa: [0.88, 2.55],
  eclipse: [1.65, 3.35],
  derrumbe: [3.5, 12]
};
export const MANO_ESTADOS = [...Object.keys(MANO_TIEMPOS), 'respiro'];
export const manoFase = m => (m.vida > m.vidaMax * 0.67 ? 1 : m.vida > m.vidaMax * 0.34 ? 2 : 3);
const patrones = [[], ['laser', 'palmazo'], ['salva', 'palmazo', 'laser'], ['eclipse', 'salva', 'laser', 'palmazo']];
export function manoEstado(m, est) {
  m.est = est;
  m.t = 0;
}
export function pasoMano(m, dt, ctx) {
  m.t += dt;
  if (m.vida <= 0) {
    if (m.est !== 'derrumbe') manoEstado(m, 'derrumbe');
    return m.t >= MANO_TIEMPOS.derrumbe[1] ? 'fuera' : '';
  }
  if (m.est === 'quieto') {
    if (m.vida >= m.vidaMax) return '';
    manoEstado(m, 'despertar');
  }
  const j = ctx.cerca(m.pos[0], m.pos[2]);
  const fase = manoFase(m);
  if (j && m.t < (MANO_TIEMPOS[m.est]?.[0] ?? Infinity) - 0.46) {
    const a = Math.atan2(j.x - m.pos[0], j.z - m.pos[2]);
    m.giro +=
      Math.atan2(Math.sin(a - m.giro), Math.cos(a - m.giro)) * (1 - Math.exp(-dt * (m.est === 'laser' ? 23 : 12)));
  }
  if (m.est === 'respiro') {
    if (!j || j.d > 21 || m.t < 1.6 - 0.32 * fase) return '';
    if (m.ultimaFase !== fase) {
      m.turnoAtaque = 0;
      m.ultimaFase = fase;
    }
    const atrapa = j.d < 3.6 && !m.presaAnterior;
    m.presaAnterior = atrapa;
    const p = patrones[fase];
    manoEstado(m, atrapa ? 'presa' : p[m.turnoAtaque++ % p.length]);
  } else if (m.t >= MANO_TIEMPOS[m.est][1]) manoEstado(m, 'respiro');
  return '';
}
