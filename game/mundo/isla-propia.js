/* ---- tu isla propia: la plantilla, sus trozos y lo que tienes desbloqueado ----
   Tu isla es la zona «isla» (mundo/zonas.js): la plantilla de siempre (construida al arrancar) partida en trozos, más
   tus entidades encima (isla-ents1-isla, ver mundo/entidades.js). Los trozos son la isla principal (siempre abierta) y
   cada islita (ISLETS, por su tema: molino, hueso…). Un trozo bloqueado no se ve (el shader lo esconde como a una
   islita que no ha subido: ISL_U con −2, ver mundo/carga-de-islas.js), no se pisa, no choca, su hoguera no sube y no
   sale en el mapa. Más adelante (la guarida) se desbloquearán jugando; de momento todos empiezan abiertos y se cambian
   con /isla. Lo que tienes se guarda en el navegador (isla-propia1). */
const ISLA_PROPIA_VERSION = 1,
  ISLA_PROPIA_CLAVE = 'propia1';
const TROZOS = [
  { id: 'principal', nombre: 'Isla principal', islita: -1 },
  ...ISLETS.map(([, , , , th], k) => ({ id: th, nombre: ISLE_NAME[th], islita: k }))
];
const ISLA_PROPIA = { bloqueados: new Set() };
try {
  const d = JSON.parse(guardadoLeer(ISLA_PROPIA_CLAVE) || 'null');
  if (d && d.version === ISLA_PROPIA_VERSION && Array.isArray(d.bloqueados))
    for (const id of d.bloqueados) if (TROZOS.some(t => t.id === id && t.islita >= 0)) ISLA_PROPIA.bloqueados.add(id);
} catch (e) {}
// ¿está abierta la islita k (su índice en ISLETS)?
const islitaAbierta = k => !ISLA_PROPIA.bloqueados.size || !ISLA_PROPIA.bloqueados.has(ISLETS[k][4]);
function islaPropiaGuardar() {
  if (islaVisitando()) return; // (de visita en la isla de otro: esos trozos no son tuyos)
  try {
    guardadoPoner(
      ISLA_PROPIA_CLAVE,
      JSON.stringify({ version: ISLA_PROPIA_VERSION, bloqueados: [...ISLA_PROPIA.bloqueados] })
    );
  } catch (e) {}
}
// bloquear o desbloquear trozos (la principal no). Si estás sobre uno que se bloquea, vuelves a la plaza
function trozosCambiar(ids, abrir) {
  for (const id of ids) {
    const t = TROZOS.find(t => t.id === id);
    if (!t || t.islita < 0) continue;
    if (abrir) ISLA_PROPIA.bloqueados.delete(id);
    else ISLA_PROPIA.bloqueados.add(id);
  }
  islaPropiaGuardar();
  G.marks = null; // (los nombres del mapa)
  const k = ISLETS.findIndex(([x, z, r]) => Math.hypot(hero.x - x, hero.z - z) < r * 1.2);
  if (k >= 0 && !islitaAbierta(k)) irA(SPAWN[0], GY, SPAWN[1]);
}
// ¿es el nombre de un sitio de una islita bloqueada? (los teletransportes de admin y /tp no te llevan al vacío)
const sitioBloqueado = nombre => ISLETS.some(([, , , , th], k) => ISLE_NAME[th] === nombre && !islitaAbierta(k));
