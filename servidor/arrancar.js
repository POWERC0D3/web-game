// @ts-check
/* Monta el servidor del online (Colyseus sobre WebSocket) en un puerto. Lo usan servidor/index.js y las pruebas.
   - Salas: «mundo» (un mapa del mundo compartido, hasta 50; se filtra por mapa), «instancia» (una por puerta
     abierta: la crea la sala del mundo y se entra por su id) e «isla» (la de cada jugador, por dueño).
   - GET /islas: las islas con su dueño dentro (para /visit).
   - GET /salud: { ok, proto, salas, jugadores, segundos, y para medir: cpuMs, memMB, fotos… } (para comprobar que está
     vivo). */
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { PROTO } from '../compartido/protocolo.js';
import { SalaMundo } from './salas/mundo.js';
import { SalaInstancia } from './salas/instancia.js';
import { SalaIsla } from './salas/isla.js';
import { ESTADISTICAS } from './estadisticas.js';

/** @param {number} puerto */
export async function arrancarServidor(puerto) {
  const servidor = new Server({
    // (latido cada 10 s: los túneles y proxys cortan los WebSocket callados)
    // (mensajes de hasta 256 KB: la ficha de una isla, las rejillas de alturas de los focos de mobs)
    transport: new WebSocketTransport({ pingInterval: 10000, pingMaxRetries: 3, maxPayload: 256 * 1024 }),
    express: app => {
      // las islas con su dueño dentro (para /visit): dueño, nombre, cuántos hay y si está cerrada
      app.get('/islas', async (_req, res) => {
        res.set('Access-Control-Allow-Origin', '*');
        const salas = await matchMaker.query({ name: 'isla' });
        res.json(
          salas
            .filter(s => s.metadata?.nombre)
            .map(s => ({
              dueno: s.metadata.dueno,
              nombre: s.metadata.nombre,
              privada: !!s.metadata.privada,
              jugadores: s.clients
            }))
        );
      });
      app.get('/salud', (_req, res) => {
        res.set('Access-Control-Allow-Origin', '*');
        res.json({
          ok: true,
          proto: PROTO,
          salas: ESTADISTICAS.salas,
          jugadores: ESTADISTICAS.jugadores,
          segundos: Math.round((Date.now() - ESTADISTICAS.arrancado) / 1000),
          // (para medir: CPU del proceso en ms, memoria en MB y lo de las fotos)
          cpuMs: Math.round((process.cpuUsage().user + process.cpuUsage().system) / 1000),
          memMB: Math.round(process.memoryUsage().rss / 1048576),
          fotosBytes: ESTADISTICAS.fotosBytes,
          fotosMs: Math.round(ESTADISTICAS.fotosMs * 10) / 10,
          fotosRondas: ESTADISTICAS.fotosRondas,
          mobs: ESTADISTICAS.mobs,
          mobsBytes: ESTADISTICAS.mobsBytes,
          mobsMs: Math.round(ESTADISTICAS.mobsMs * 10) / 10
        });
      });
    }
  });
  servidor.define('mundo', SalaMundo).filterBy(['mapa']);
  servidor.define('instancia', SalaInstancia);
  servidor.define('isla', SalaIsla).filterBy(['dueno']);
  await servidor.listen(puerto);
  return servidor;
}
