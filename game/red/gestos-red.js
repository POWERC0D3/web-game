/* ---- los gestos y el personaje en el online ----
   - Los gestos de tu personaje (saludar, aburrirse, sentarse, dormir…: la pose que se suma a la animación, POSE de
     personalidad.js) van a la sala como lista de números (GESTO_CAMPOS), como mucho cada GESTO_CADA ms y solo
     mientras hay gesto (y una vez más al acabar). Los demás se la ponen a tu títere (t.gestoObj, ver titPosar).
   - Si cambias de personaje, se le dice al servidor (TXT.pj, queda en el estado de la sala) y los demás rehacen tu
     títere con el nuevo (remotosPaso). */
const GESTO_CADA = 150;
const GESTO = { ult: null, t: 0, pj: null, sala: null };
// la pose de ahora como lista (lo que se separa de la de reposo), redondeada
const gestoMio = () => PROTOCOLO.GESTO_CAMPOS.map(k => Math.round(((POSE[k] ?? POSE0[k]) - POSE0[k]) * 100) / 100);
function gestosRedPaso() {
  if (RED.estado !== 'conectado') return;
  if (GESTO.sala !== RED.sala) {
    GESTO.sala = RED.sala;
    GESTO.ult = null;
    GESTO.pj = null;
  }
  if (GESTO.pj !== CHI) {
    if (GESTO.pj !== null) redEnviar(PROTOCOLO.TXT.pj, { pj: CHI });
    GESTO.pj = CHI;
  }
  const ahora = performance.now();
  if (ahora - GESTO.t < GESTO_CADA) return;
  const g = gestoMio(),
    hay = g.some(x => x !== 0);
  if (!hay && !GESTO.ult) return;
  if (GESTO.ult && g.every((x, k) => Math.abs(x - GESTO.ult[k]) < 0.02)) return;
  GESTO.t = ahora;
  GESTO.ult = hay ? g : null;
  redEnviar(PROTOCOLO.TXT.gesto, { g });
}
redAlRecibir(PROTOCOLO.TXT.gesto, m => {
  const t = REMOTOS.get(m?.id)?.tit;
  if (t && Array.isArray(m.g)) t.gestoObj = m.g.some(x => x !== 0) ? m.g : null;
});
