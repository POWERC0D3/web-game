// @ts-check
/* La sala de un mapa del mundo compartido (principal, prueba…): hasta 50 jugadores. Si está llena, Colyseus crea otra
   con el mismo mapa (se filtra por «mapa»).
   - Entrar: { nombre, proto, pj }. Con otra versión del protocolo se rechaza («recarga la página»); el nombre se
     comprueba y, si ya hay otro igual en la sala, se le añade #1234.
   - Estado (lo lento, por diferencias): los jugadores { id corto, nombre, personaje }.
   - Chat: { txt } → a los demás { id, txt } (vigilarChat: una línea por segundo, sin caracteres de control).
   - Dónde: { id } → { id, x, y, z } (la última posición de ese jugador; para /tp).
   - Hora: el cliente manda { t } y recibe { t, s } (su hora y la del servidor), para su reloj común.
   - Posiciones (lo rápido, en binario: compartido/protocolo.js): cada cliente manda su ESTADO ~20 veces por segundo
     con su hora común (se vigila: vigilarPose; la hora, que no se vaya más de TC_MARGEN) y recibe 20 veces por
     segundo una FOTO con los jugadores cercanos, cada uno con su hora (a ≤ radioCeldas celdas
     de 16 m, los LIMITES.cercanos más cercanos), sin él mismo.
   - Puertas: { id } → el servidor sortea tipo y semilla (compartido/instancias.js), crea la sala de la instancia y
     la pone en puertas (todos la ven abierta); responde { id, nueva } a quien la abrió. Se cierra al vaciarse.
   - Cielo: { dia?, parada?, clima? } → cambia la hora o el clima de toda la sala (en el estado) y se avisa a los
     demás { id, … } (vigilarCielo: dos por segundo).
   - Gesto: { g } (GESTO_CAMPOS) → a los demás con su id. Personaje: { pj } → en el estado.
   - Habilidad: { h, f?, x, y, z, a, d?, t } → a los demás con el id de quien la lanzó (vigilarHab).
   - Entidades: { id, datos } o { id, borrar } → en ents (los demás las ponen igual; vigilarEnt).
   - Mobs: los mueve el servidor (servidor/mobs.js): focos y golpes por TXT.mob, fotos de mobs a HZ_MOBS.
   - Vida y PvP (TXT.jug; COMBATE): la vida de cada jugador va en el estado. { dano } es lo que le quita un mob (lo
     calcula su juego); { golpes } lo que ha dado a otros (lo detecta quien golpea, como con los mobs; vigilarJug), que
     solo vale donde hay PvP (pvp: no en las islas) y si el otro está a menos de COMBATE.golpeLejos. Al golpeado,
     { golpe: id de quien, dano, d, emp }; si llega a 0, a todos { muere: id, por: id o 0 }. Se cura sola tras
     COMBATE.curaEspera s sin daño, y quien se queda a 0 en la sala vuelve con la vida llena a los COMBATE.revivir s.
   - Si alguien se cae, se le guarda el sitio 20 s (allowReconnection). */
import { Room, ServerError, matchMaker } from '@colyseus/core';
import { schema, t, MapSchema } from '@colyseus/schema';
import {
  PROTO,
  TXT,
  CLIMAS,
  LIMITES,
  HZ,
  HZ_MOBS,
  BYTES,
  COMBATE,
  nombreValido,
  decodificarEstado,
  codificarFoto,
  hora32
} from '../../compartido/protocolo.js';
import { BIT } from '../../compartido/cuantizar.js';
import { sorteoPuerta } from '../../compartido/instancias.js';
import {
  vigilarHora,
  vigilarPose,
  vigilarChat,
  vigilarPuerta,
  vigilarDonde,
  vigilarCielo,
  vigilarHab,
  vigilarMob,
  vigilarEnt,
  vigilarGesto,
  vigilarJug
} from '../vigilar.js';
import { diaEn } from '../../compartido/reloj.js';
import { instanciaAlCerrar } from '../instancias.js';
import { ESTADISTICAS } from '../estadisticas.js';
import { Mob, MobsSala } from '../mobs.js';

export const Jugador = schema(
  {
    id: t.uint16(), // el número corto con el que va en las fotos (protocolo binario)
    nombre: t.string(),
    pj: t.uint8(), // el personaje (índice de CHARS en el cliente)
    conectado: t.boolean(),
    isla: t.string(), // (el dueño de su isla: para visitarla)
    vida: t.float32()
  },
  'Jugador'
);
// una puerta de instancia abierta: lo que el servidor sorteó y la sala de su instancia
export const Puerta = schema(
  {
    tipo: t.string(),
    semilla: t.uint32(),
    sala: t.string() // (el roomId de su sala «instancia»)
  },
  'Puerta'
);
// una entidad puesta, cambiada o borrada a mano en esta sala (lo que se ve: los demás la ponen igual; no se guarda)
export const EntRed = schema(
  {
    datos: t.string(), // (JSON: proto, pos, giro, giroX, giroZ, escala, eje, capa, visible)
    borrada: t.boolean()
  },
  'EntRed'
);
export const EstadoMundo = schema(
  {
    mapa: t.string(),
    jugadores: t.map(Jugador), // por sessionId
    puertas: t.map(Puerta), // las abiertas, por id de la puerta (el id de su marco en el mapa)
    // la hora y el clima de la sala (los cambia cualquiera con /time, /weather o el menú de admin; ver cambiarCielo)
    horaDesfase: t.float64(), // lo que la hora de la sala va por delante de la común (fracción del día)
    horaParada: t.boolean(),
    horaDia: t.float64(), // (con la hora parada, la hora en que se paró)
    clima: t.string(), // '' = el de siempre (el del reloj común); si no, uno fijo
    cieloVez: t.uint16(), // (sube con cada cambio)
    ents: t.map(EntRed), // las entidades cambiadas a mano en esta sala, por id
    mobs: t.map(Mob) // los mobs de la sala, por id (servidor/mobs.js; sus posiciones van en las fotos de mobs)
  },
  'EstadoMundo'
);
export const SEMILLA_MUNDO = 1; // (la misma que MUNDO_SEMILLA en el juego)
const TC_MARGEN = [5000, 500]; // ms que la hora de una posición puede ir por detrás o por delante de la del servidor

export class SalaMundo extends Room {
  maxClients = LIMITES.jugadoresSala;
  maxMessagesPerSecond = LIMITES.mensajesPorSeg;
  /** @type {any} */
  state = new EstadoMundo();
  sigId = 1;
  /** @type {Map<string, { x: number, y: number, z: number, giro: number, estado: number, fase: number, t: number, tc: number, tpT?: number, malas: number, avisoT: number }>} */
  poses = new Map(); // por sessionId (no va en el estado de Colyseus: es lo rápido)
  /** @type {Map<string, number>} */
  veces = new Map(); // cuántas veces se ha abierto cada puerta (para el sorteo)
  /** @type {Set<string>} */
  abriendo = new Set(); // (puertas cuya sala se está creando)
  /** @type {MobsSala | null} */
  mobsSala = null;
  pvp = true; // (entre jugadores; las islas, no)
  /** @type {Map<string, number>} */
  golpeT = new Map(); // por sessionId: cuándo recibió daño por última vez (para curarse) o cayó (para volver)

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
    if ('mobs' in this.state) {
      // (las salas de instancia no tienen mobs)
      this.state.mobs = new MapSchema();
      this.mobsSala = new MobsSala(this);
      this.onMessage(TXT.mob, (client, m) => {
        if (!this.state.jugadores.get(client.sessionId)) return;
        const v = vigilarMob(client, m, this.poses.get(client.sessionId));
        if (v?.foco) this.mobsSala?.foco(v.foco);
        else if (v?.golpes) for (const g of v.golpes) this.mobsSala?.golpe(client, g);
        else if (v && this.puedeEditar(client)) this.mobsSala?.aMano(v);
      });
      this.state.ents = new MapSchema();
      this.onMessage(TXT.ent, (client, m) => {
        if (!this.state.jugadores.get(client.sessionId) || !this.puedeEditar(client)) return;
        const v = vigilarEnt(client, m, this.poses.get(client.sessionId));
        if (!v || (!this.state.ents.has(v.id) && this.state.ents.size >= LIMITES.entsSala)) return;
        const E = this.state.ents.get(v.id) ?? new EntRed();
        Object.assign(E, v.borrar ? { datos: '', borrada: true } : { datos: v.datos, borrada: false });
        this.state.ents.set(v.id, E);
      });
    }
    if ('puertas' in this.state) {
      // (las salas de instancia no tienen puertas)
      this.state.puertas = new MapSchema();
      this.onMessage(TXT.puerta, (client, m) => this.abrirPuerta(client, m));
    }
    // dónde está alguien de la sala (para /tp): { id } → { id, x, y, z } o { id, nada: true } si aún no se ha movido
    this.onMessage(TXT.donde, (client, m) => {
      if (!vigilarDonde(client)) return;
      const id = Number(m?.id),
        sid = [...this.state.jugadores.entries()].find(([, j]) => j.id === id)?.[0],
        p = sid && this.poses.get(sid);
      client.send(TXT.donde, p ? { id, x: p.x, y: p.y, z: p.z } : { id, nada: true });
    });
    Object.assign(this.state, { horaDesfase: 0, horaParada: false, horaDia: 0, clima: '', cieloVez: 0 });
    this.onMessage(TXT.cielo, (client, m) => this.cambiarCielo(client, m));
    // una habilidad: a los demás de la sala, con quién la lanzó (vigilada: ritmo y que sea donde está)
    this.onMessage(TXT.hab, (client, m) => {
      const j = this.state.jugadores.get(client.sessionId),
        h = j && vigilarHab(client, m, this.poses.get(client.sessionId));
      if (h) this.broadcast(TXT.hab, { id: j.id, ...h }, { except: client });
    });
    // gestos (a los demás) y cambio de personaje (en el estado)
    this.onMessage(TXT.gesto, (client, m) => {
      const j = this.state.jugadores.get(client.sessionId),
        g = j && vigilarGesto(client, m, 'gesto');
      if (g) this.broadcast(TXT.gesto, { id: j.id, ...g }, { except: client });
    });
    this.onMessage(TXT.pj, (client, m) => {
      const j = this.state.jugadores.get(client.sessionId),
        g = j && vigilarGesto(client, m, 'pj');
      if (g) j.pj = g.pj;
    });
    this.onMessage(TXT.jug, (client, m) => this.combate(client, m));
    this.onMessageBytes(BYTES.estado, (client, b) => this.recibirEstado(client, b));
    // 20 fotos por segundo de media: con un temporizador más fino y la hora de la siguiente (en Windows los
    // temporizadores van a saltos de 15,6 ms y uno de 50 ms da solo 16 por segundo)
    let sig = 0,
      vuelta = 0,
      antes = performance.now();
    this.setSimulationInterval(
      () => {
        const ahora = performance.now();
        if (ahora < sig) return;
        sig = Math.max(sig + 1000 / HZ, ahora - 1000 / HZ);
        this.mandarFotos();
        this.curar(Math.min(0.1, (ahora - antes) / 1000));
        if (this.mobsSala) {
          const t0 = performance.now();
          this.mobsSala.paso(Math.min(0.1, (ahora - antes) / 1000));
          if (++vuelta % (HZ / HZ_MOBS) === 0) this.mobsSala.fotos();
          ESTADISTICAS.mobsMs += performance.now() - t0;
        }
        antes = ahora;
      },
      1000 / HZ / 3
    );
  }

  /** ¿Puede este cambiar lo de la sala (entidades, mobs a mano, hora y clima)? En el mundo, todos. @param {any} client */
  puedeEditar(client) {
    return !!client;
  }

  /** @param {any} client @param {{ nombre?: string, proto?: number, pj?: number, isla?: string }} opc */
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
    // (la que traía de la sala anterior: solo vale si es menos que la llena)
    j.vida = Number.isFinite(Number(opc.vida)) ? Math.max(1, Math.min(COMBATE.vida, Number(opc.vida))) : COMBATE.vida;
    if (typeof opc.isla === 'string' && /^[0-9a-f]{16}$/.test(opc.isla)) j.isla = opc.isla;
    this.state.jugadores.set(client.sessionId, j);
    this.golpeT.set(client.sessionId, Date.now()); // (si entra herido, también espera para curarse)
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
    // su hora (la común, la que puso él): si se va demasiado de la del servidor (reloj aún sin poner, trampa), la de
    // llegada; una que no va hacia delante (repetida o desordenada) no vale
    let tc = hora32(e.t32, ahora);
    const buena = tc >= ahora - TC_MARGEN[0] && tc <= ahora + TC_MARGEN[1];
    if (!buena) tc = ahora;
    if (antes && tc <= antes.tc) {
      if (buena) return;
      tc = antes.tc + 1;
    }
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
      tc,
      tpT: e.estado & BIT.tp ? ahora : antes?.tpT,
      malas: antes?.malas ?? 0,
      avisoT: antes?.avisoT ?? 0
    });
  }

  /**
   * La hora o el clima de la sala: dia (0–1, la hora que se quiere ya), parada (parar o seguir) y clima ('' = el de
   * siempre, o uno fijo). La hora se guarda como desfase respecto a la común, así sigue corriendo sola.
   * @param {any} client @param {any} m
   */
  cambiarCielo(client, m) {
    const j = this.state.jugadores.get(client.sessionId),
      c = j && this.puedeEditar(client) && vigilarCielo(client, m, CLIMAS);
    if (!c) return;
    const s = this.state,
      base = diaEn(Date.now()),
      ahora = s.horaParada ? s.horaDia : (base + s.horaDesfase) % 1;
    if (c.parada !== undefined && c.parada !== s.horaParada) {
      if (c.parada) s.horaDia = ahora;
      else s.horaDesfase = (((s.horaDia - base) % 1) + 1) % 1;
      s.horaParada = c.parada;
    }
    if (c.dia !== undefined) {
      if (s.horaParada) s.horaDia = c.dia;
      else s.horaDesfase = (((c.dia - base) % 1) + 1) % 1;
    }
    if (c.clima !== undefined) s.clima = c.clima;
    s.cieloVez = (s.cieloVez + 1) & 0xffff;
    this.broadcast(TXT.cielo, { id: j.id, ...c }, { except: client });
  }

  // a cada uno, los cercanos (sin él), los más cercanos primero
  mandarFotos() {
    if (!this.poses.size) return;
    const t0 = performance.now();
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
      const b = codificarFoto(t, lista);
      client.sendBytes(BYTES.foto, b);
      ESTADISTICAS.fotosBytes += b.byteLength;
    }
    ESTADISTICAS.fotosMs += performance.now() - t0;
    ESTADISTICAS.fotosRondas++;
  }

  /**
   * Alguien abre una puerta con su llave: si ya está abierta, se le dice (y recupera la llave); si no, el servidor sortea
   * tipo y semilla, crea su sala de instancia y la pone en el estado (todos la ven abierta). Al vaciarse la instancia,
   * la puerta se cierra.
   * @param {any} client @param {{ id?: string }} m
   */
  async abrirPuerta(client, m) {
    const id = vigilarPuerta(client, m?.id);
    if (!id || !this.state.jugadores.get(client.sessionId)) return;
    if (this.state.puertas.has(id) || this.abriendo.has(id)) return client.send(TXT.puerta, { id, nueva: false });
    this.abriendo.add(id);
    try {
      const veces = (this.veces.get(id) ?? 0) + 1;
      this.veces.set(id, veces);
      const { tipo, semilla } = sorteoPuerta(SEMILLA_MUNDO, id, Date.now(), veces),
        sala = await matchMaker.createRoom('instancia', { tipo, semilla, puerta: id, mapa: this.state.mapa }),
        P = new Puerta();
      Object.assign(P, { tipo, semilla, sala: sala.roomId });
      this.state.puertas.set(id, P);
      instanciaAlCerrar(sala.roomId, () => {
        if (this.state.puertas.get(id)?.sala === sala.roomId) this.state.puertas.delete(id);
      });
      client.send(TXT.puerta, { id, nueva: true });
      console.log(`[${this.state.mapa}] puerta ${id} abierta: ${tipo} ${semilla} (sala ${sala.roomId})`);
    } catch (e) {
      console.error('no se pudo abrir la puerta', e);
    } finally {
      this.abriendo.delete(id);
    }
  }

  /**
   * Combate: el daño que le hace un mob a quien lo manda, o los golpes que ha dado a otros (ver la cabecera).
   * @param {any} client @param {any} m
   */
  combate(client, m) {
    const sid = client.sessionId,
      j = this.state.jugadores.get(sid),
      v = j && j.vida > 0 && vigilarJug(client, m);
    if (!v) return;
    if (v.dano) return this.danar(sid, j, v.dano, null);
    if (!this.pvp || !v.golpes) return;
    const pa = this.poses.get(sid);
    for (const g of v.golpes) {
      const e = [...this.state.jugadores.entries()].find(([, o]) => o.id === g.id);
      if (!e || e[0] === sid || e[1].vida <= 0) continue;
      const pb = this.poses.get(e[0]);
      if (!pa || !pb || Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z) > COMBATE.golpeLejos) continue;
      this.danar(e[0], e[1], g.dano, { j, d: g.d, emp: g.emp });
    }
  }

  /**
   * Quitar vida a un jugador (de: quien golpea, o null si fue un mob). A 0: a todos, que ha caído.
   * @param {string} sid @param {any} j @param {number} dano @param {{ j: any, d: number[], emp: number } | null} de
   */
  danar(sid, j, dano, de) {
    j.vida = Math.max(0, j.vida - dano);
    this.golpeT.set(sid, Date.now());
    if (de) this.clients.getById(sid)?.send(TXT.jug, { golpe: de.j.id, dano, d: de.d, emp: de.emp });
    if (j.vida <= 0) this.broadcast(TXT.jug, { muere: j.id, por: de ? de.j.id : 0 });
  }

  /** Curarse sin recibir daño, y volver con la vida llena quien sigue caído en la sala. @param {number} dt */
  curar(dt) {
    const ahora = Date.now();
    for (const [sid, j] of this.state.jugadores) {
      if (j.vida >= COMBATE.vida) continue;
      const t = this.golpeT.get(sid) ?? 0;
      if (j.vida <= 0) {
        if (ahora - t > COMBATE.revivir * 1000) j.vida = COMBATE.vida;
      } else if (ahora - t > COMBATE.curaEspera * 1000)
        j.vida = Math.min(COMBATE.vida, Math.round((j.vida + COMBATE.curaPorSeg * dt) * 100) / 100);
    }
  }

  /** @param {any} client */
  onLeave(client) {
    this.poses.delete(client.sessionId);
    this.golpeT.delete(client.sessionId);
    const j = this.state.jugadores.get(client.sessionId);
    if (!j) return;
    this.state.jugadores.delete(client.sessionId);
    ESTADISTICAS.jugadores--;
    console.log(`[${this.state.mapa} ${this.roomId}] sale ${j.nombre} (${this.clients.length})`);
  }

  onDispose() {
    ESTADISTICAS.salas--;
    if (this.mobsSala) ESTADISTICAS.mobs -= this.mobsSala.mobs.size;
  }
}
