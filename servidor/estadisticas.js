// @ts-check
/* Lo que enseña /salud: cuántas salas y jugadores hay ahora, desde cuándo está encendido y, para medir (scripts/carga.mjs),
   lo que suman las fotos (bytes mandados, tiempo en hacerlas, cuántas rondas). */
export const ESTADISTICAS = {
  arrancado: Date.now(),
  salas: 0,
  jugadores: 0,
  fotosBytes: 0,
  fotosMs: 0,
  fotosRondas: 0,
  mobs: 0, // vivos ahora, en todas las salas
  mobsBytes: 0,
  mobsMs: 0
};
