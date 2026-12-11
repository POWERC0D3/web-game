// @ts-check
/* La sala de una instancia (la crea la sala del mundo al abrir una puerta). Es como una sala del mundo (jugadores,
   posiciones, chat), más lo de la instancia: tipo, semilla, la puerta de la que sale, el mapa al que vuelve y los
   cofres abiertos. Se entra por su id (el que la puerta tiene en el estado del mundo). Las posiciones van respecto al
   centro de la instancia (cada cliente la monta donde le cabe).
   Se borra al quedarse vacía (INST_VACIA ms después de que salga el último) o si nadie entra en INST_NADIE ms. */
import { schema, t, ArraySchema } from '@colyseus/schema';
import { TXT, LIMITES } from '../../compartido/protocolo.js';
import { SalaMundo, Jugador } from './mundo.js';
import { instanciaCerrada } from '../instancias.js';

const INST_VACIA = 2000,
  INST_NADIE = 120000;

export const EstadoInstancia = schema(
  {
    mapa: t.string(), // (el del mundo del que sale)
    jugadores: t.map(Jugador),
    tipo: t.string(),
    semilla: t.uint32(),
    puerta: t.string(),
    abiertos: t.array('uint8'), // los cofres abiertos (su número en el plan)
    // la hora y el clima de la sala (los cambia cualquiera con /time, /weather o el menú de admin; ver cambiarCielo)
    horaDesfase: t.float64(), // lo que la hora de la sala va por delante de la común (fracción del día)
    horaParada: t.boolean(),
    horaDia: t.float64(), // (con la hora parada, la hora en que se paró)
    clima: t.string(), // '' = el de siempre (el del reloj común); si no, uno fijo
    cieloVez: t.uint16() // (sube con cada cambio)
  },
  'EstadoInstancia'
);

export class SalaInstancia extends SalaMundo {
  maxClients = LIMITES.jugadoresInstancia;
  autoDispose = false;
  /** @type {any} */
  state = new EstadoInstancia();
  /** @type {any} */
  reloj = null;

  /** @param {{ mapa?: string, tipo?: string, semilla?: number, puerta?: string }} opc */
  onCreate(opc) {
    super.onCreate(opc);
    this.state.tipo = String(opc.tipo ?? '');
    this.state.semilla = Number(opc.semilla) >>> 0;
    this.state.puerta = String(opc.puerta ?? '');
    this.state.abiertos = new ArraySchema();
    this.setMetadata({ mapa: this.state.mapa, tipo: this.state.tipo });
    this.setPrivate(true); // (no sale en las listas: se entra por su id)
    this.onMessage(TXT.cofre, (client, m) => {
      const k = Number(m?.k);
      if (!this.state.jugadores.get(client.sessionId) || !Number.isInteger(k) || k < 0 || k > 255) return;
      if (!this.state.abiertos.includes(k)) this.state.abiertos.push(k);
    });
    this.vaciar(INST_NADIE);
  }
  /** @param {number} ms */
  vaciar(ms) {
    this.reloj?.clear();
    this.reloj = this.clock.setTimeout(() => {
      if (!this.clients.length) this.disconnect();
    }, ms);
  }
  /** @param {any} client */
  onLeave(client) {
    super.onLeave(client);
    if (!this.clients.length) this.vaciar(INST_VACIA);
  }
  onDispose() {
    super.onDispose();
    instanciaCerrada(this.roomId);
    console.log(`[instancia ${this.roomId}] cerrada (${this.state.tipo} ${this.state.semilla})`);
  }
}
