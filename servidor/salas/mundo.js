// @ts-check
/* La sala de un mapa del mundo compartido (principal, prueba…): hasta 50 jugadores. Si está llena, Colyseus crea otra
   con el mismo mapa (se filtra por «mapa»).
   - Entrar: { nombre, proto, pj }. Con otra versión del protocolo se rechaza («recarga la página»); el nombre se
     comprueba y, si ya hay otro igual en la sala, se le añade #1234.
   - Estado (lo lento, por diferencias): los jugadores { id corto, nombre, personaje }.
   - Hora: el cliente manda { t } y recibe { t, s } (su hora y la del servidor), para su reloj común.
   - Si alguien se cae, se le guarda el sitio 20 s (allowReconnection). */
import { Room, ServerError } from '@colyseus/core';
import { schema, t, MapSchema } from '@colyseus/schema';
import { PROTO, TXT, LIMITES, nombreValido } from '../../compartido/protocolo.js';
import { vigilarHora } from '../vigilar.js';
import { ESTADISTICAS } from '../estadisticas.js';

export const Jugador = schema(
  {
    id: t.uint16(), // el número corto con el que va en las fotos (protocolo binario)
    nombre: t.string(),
    pj: t.uint8(), // el personaje (índice de CHARS en el cliente)
    conectado: t.boolean()
  },
  'Jugador'
);
export const EstadoMundo = schema(
  {
    mapa: t.string(),
    jugadores: t.map(Jugador) // por sessionId
  },
  'EstadoMundo'
);

export class SalaMundo extends Room {
  maxClients = LIMITES.jugadoresSala;
  maxMessagesPerSecond = LIMITES.mensajesPorSeg;
  /** @type {any} */
  state = new EstadoMundo();
  sigId = 1;

  /** @param {{ mapa?: string }} opc */
  onCreate(opc) {
    this.state.mapa = String(opc.mapa || 'principal').slice(0, 40);
    this.state.jugadores = new MapSchema();
    this.setMetadata({ mapa: this.state.mapa });
    ESTADISTICAS.salas++;
    this.onMessage(TXT.hora, (client, m) => {
      if (!vigilarHora(client)) return;
      client.send(TXT.hora, { t: Number(m?.t) || 0, s: Date.now() });
    });
  }

  /** @param {any} client @param {{ nombre?: string, proto?: number, pj?: number }} opc */
  onJoin(client, opc = {}) {
    if (opc.proto !== PROTO) throw new ServerError(4001, 'Actualiza el juego (recarga la página).');
    let nombre = String(opc.nombre ?? '');
    if (!nombreValido(nombre)) throw new ServerError(4002, 'Nombre: de 3 a 16 letras, números o _.');
    const usados = new Set([...this.state.jugadores.values()].map(j => j.nombre));
    while (usados.has(nombre)) nombre = `${opc.nombre}#${1000 + Math.floor(Math.random() * 9000)}`;
    const j = new Jugador();
    j.id = this.sigId++ & 0xffff || this.sigId++;
    j.nombre = nombre;
    j.pj = Math.max(0, Math.min(255, Number(opc.pj) | 0));
    j.conectado = true;
    this.state.jugadores.set(client.sessionId, j);
    ESTADISTICAS.jugadores++;
    console.log(`[${this.state.mapa} ${this.roomId}] entra ${nombre} (${this.clients.length})`);
  }

  /** @param {any} client */
  async onDrop(client) {
    const j = this.state.jugadores.get(client.sessionId);
    if (j) j.conectado = false;
    try {
      await this.allowReconnection(client, 20);
    } catch {
      /* no volvió a tiempo: onLeave lo quita */
    }
  }

  /** @param {any} client */
  onReconnect(client) {
    const j = this.state.jugadores.get(client.sessionId);
    if (j) j.conectado = true;
  }

  /** @param {any} client */
  onLeave(client) {
    const j = this.state.jugadores.get(client.sessionId);
    if (!j) return;
    this.state.jugadores.delete(client.sessionId);
    ESTADISTICAS.jugadores--;
    console.log(`[${this.state.mapa} ${this.roomId}] sale ${j.nombre} (${this.clients.length})`);
  }

  onDispose() {
    ESTADISTICAS.salas--;
  }
}
