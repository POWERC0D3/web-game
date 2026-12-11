// @ts-check
/* La sala de un mapa del mundo compartido (principal, prueba…): hasta 50 jugadores. Si está llena, Colyseus crea otra
   con el mismo mapa (se filtra por «mapa»).
   - Entrar: { nombre, proto, pj }. Con otra versión del protocolo se rechaza («recarga la página»); el nombre se
     comprueba y, si ya hay otro igual en la sala, se le añade #1234.
   - Estado (lo lento, por diferencias): los jugadores { id corto, nombre, personaje }.
   - Chat: { txt } → a los demás { id, txt } (vigilarChat: una línea por segundo, sin caracteres de control).
   - Hora: el cliente manda { t } y recibe { t, s } (su hora y la del servidor), para su reloj común.
   - Posiciones (lo rápido, en binario: compartido/protocolo.js): cada cliente manda su ESTADO ~20 veces por segundo
     (se vigila: vigilarPose) y recibe 20 veces por segundo una FOTO con los jugadores cercanos (a ≤ radioCeldas celdas
     de 16 m, los LIMITES.cercanos más cercanos), sin él mismo.
   - Si alguien se cae, se le guarda el sitio 20 s (allowReconnection). */
import { Room, ServerError } from '@colyseus/core';
import { schema, t, MapSchema } from '@colyseus/schema';
import {
  PROTO,
  TXT,
  LIMITES,
  HZ,
  BYTES,
  nombreValido,
  decodificarEstado,
  codificarFoto
} from '../../compartido/protocolo.js';
import { BIT } from '../../compartido/cuantizar.js';
import { vigilarHora, vigilarPose, vigilarChat } from '../vigilar.js';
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
  /** @type {Map<string, { x: number, y: number, z: number, giro: number, estado: number, fase: number, t: number, tpT?: number, malas: number, avisoT: number }>} */
  poses = new Map(); // por sessionId (no va en el estado de Colyseus: es lo rápido)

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
    // chat: vigilado, a todos los demás de la sala con el id corto de quien habla
    this.onMessage(TXT.chat, (client, m) => {
      const j = this.state.jugadores.get(client.sessionId),
        r = j && vigilarChat(client, m?.txt);
      if (!r) return;
      if (r.aviso) return client.send(TXT.aviso, { txt: r.aviso });
      this.broadcast(TXT.chat, { id: j.id, txt: r.txt }, { except: client });
    });
    this.onMessageBytes(BYTES.estado, (client, b) => this.recibirEstado(client, b));
    this.clock.setInterval(() => this.mandarFotos(), 1000 / HZ);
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

  /** @param {any} client @param {Uint8Array} b */
  recibirEstado(client, b) {
    const e = decodificarEstado(new Uint8Array(b.buffer, b.byteOffset, b.byteLength)),
      antes = this.poses.get(client.sessionId),
      ahora = Date.now();
    if (!e) return;
    const mal = vigilarPose(antes, e, ahora);
    if (mal) {
      // no se acepta (los demás lo ven donde estaba); se avisa en el registro como mucho una vez por segundo
      if (antes && ahora - antes.avisoT > 1000) {
        antes.avisoT = ahora;
        console.warn(`[${this.state.mapa}] ${this.state.jugadores.get(client.sessionId)?.nombre}: ${mal}`);
      }
      if (antes) antes.malas++;
      return;
    }
    this.poses.set(client.sessionId, {
      ...e,
      t: ahora,
      tpT: e.estado & BIT.tp ? ahora : antes?.tpT,
      malas: antes?.malas ?? 0,
      avisoT: antes?.avisoT ?? 0
    });
  }

  // a cada uno, los cercanos (sin él), los más cercanos primero
  mandarFotos() {
    if (!this.poses.size) return;
    const R = LIMITES.radioCeldas * 16,
      t = Date.now(),
      todos = [];
    for (const [sid, p] of this.poses) {
      const j = this.state.jugadores.get(sid);
      if (j) todos.push({ sid, p, id: j.id });
    }
    for (const client of this.clients) {
      const yo = this.poses.get(client.sessionId);
      if (!yo) continue;
      const cerca = [];
      for (const o of todos) {
        if (o.sid === client.sessionId) continue;
        const dx = Math.abs(o.p.x - yo.x),
          dz = Math.abs(o.p.z - yo.z);
        if (dx <= R && dz <= R) cerca.push({ d: dx * dx + dz * dz, o });
      }
      cerca.sort((a, b) => a.d - b.d);
      const lista = cerca.slice(0, LIMITES.cercanos).map(({ o }) => ({ id: o.id, ...o.p }));
      client.sendBytes(BYTES.foto, codificarFoto(t, lista));
    }
  }

  /** @param {any} client */
  onLeave(client) {
    this.poses.delete(client.sessionId);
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
