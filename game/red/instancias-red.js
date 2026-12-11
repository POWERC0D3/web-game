/* ---- las instancias del online ----
   - Abrir una puerta con llave, en una sala del mundo: se le pide al servidor (TXT.puerta); él sortea tipo y semilla
     (la misma cuenta que sin online: compartido/instancias.js), crea la sala de la instancia y pone la puerta en el
     estado de la sala. Si otro se adelantó, contesta «nueva: false» y recuperas la llave.
   - Cada fotograma (puertasRed, desde puertasPaso) el estado manda: una puerta abierta en el estado se abre aquí
     (sin llave, si la abrió otro) con su instancia montada de esa semilla y con su sala (I.sala); una que ya no está
     (se vació su instancia) se cierra.
   - Dentro, la sala es la de la instancia (redSalaDe: «inst:<id>»). Las posiciones van respecto a su centro
     (redOrigen), porque cada uno la monta donde le cabe. Los cofres abiertos van en su estado: el que lo abre se
     lleva el premio; los demás lo ven abrirse.
   - Sin servidor (o si no contesta en PUERTA_ESPERA ms), la puerta abre su instancia aquí, como siempre. */
const PUERTA_ESPERA = 5000;
const redPuertas = () =>
  RED.estado === 'conectado' && !RED.mapa?.startsWith('inst:') ? RED.sala?.state?.puertas : null;
// (desde puertaAbrir) true si se le ha pedido al servidor
function redPuertaAbrir(P) {
  if (!redPuertas() || !redEnviar(PROTOCOLO.TXT.puerta, { id: P.id })) return false;
  P.espera = performance.now();
  return true;
}
redAlRecibir(PROTOCOLO.TXT.puerta, m => {
  if (m?.nueva !== false) return;
  llavesCambiar(1);
  toast('Alguien la ha abierto antes que tú: recuperas la llave.');
});
function puertasRed() {
  const E = redPuertas();
  for (const P of PUERTAS.values()) {
    if (!P.e) continue;
    const I = P.inst && INST.lista.get(P.inst),
      d = E?.get(P.id);
    if (d) {
      // abierta en el servidor: con su instancia (la de esa sala), y abierta aquí (aunque al volver a cargarse la
      // puerta pensara que tenía que cerrarse)
      if (!(I && I.sala === d.sala) && (!I || instAqui() !== I)) {
        if (I) instOlvidar(I.id);
        P.espera = 0;
        puertaInstancia(P, d.tipo, d.semilla, d.sala);
      }
      P.cerrar = false;
      if (P.estado === 'cerrada' || P.estado === 'cerrando') puertaAbrirOtro(P);
    } else if (E && I?.sala && instAqui() !== I)
      instOlvidar(I.id); // (su instancia se vació: la puerta se cierra sola)
    else if (P.espera && performance.now() - P.espera > PUERTA_ESPERA) {
      // el servidor no contesta: la instancia, aquí
      P.espera = 0;
      if (!P.inst) {
        const { tipo, semilla } = puertaSorteo(P);
        puertaInstancia(P, tipo, semilla);
      }
    }
  }
  redCofres();
}

// dónde está el centro de la sala para las posiciones: el de la instancia, dentro de una
function redOrigen() {
  if (!RED.mapa?.startsWith('inst:')) return [0, 0];
  const I = instAqui();
  return I ? [I.x, I.z] : [0, 0];
}

/* ---------------- cofres ---------------- */
function redCofre(I, k) {
  if (I.sala && RED.mapa === 'inst:' + I.sala) redEnviar(PROTOCOLO.TXT.cofre, { k });
}
// los que ha abierto otro: se abren aquí sin premio
function redCofres() {
  const I = instAqui();
  if (!I?.sala || RED.estado !== 'conectado' || RED.mapa !== 'inst:' + I.sala || !I.plan?.cofres) return;
  for (const k of RED.sala.state?.abiertos ?? [])
    if (I.plan.cofres[k] && !I.abiertos.has(k)) instCofreAbrir(I, k, false);
}
