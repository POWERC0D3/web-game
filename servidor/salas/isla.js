// @ts-check
/* La sala de la isla de un jugador: una por dueño (se filtra por «dueno»). La crea el dueño al estar en su isla (trae su
   secreto: duenoDe(secreto) tiene que ser el dueño de la sala) y vive mientras él esté: si se va, los visitantes salen
   (código 4100) y la sala se cierra.
   - Es como una sala del mundo (posiciones, chat, gestos, habilidades, mobs y entidades puestos a mano), pero solo el
     dueño cambia cosas (puedeEditar): entidades, mobs a mano, hora y clima.
   - Ficha: el dueño manda la suya al entrar (TXT.isla { ficha }: sus entidades y los trozos bloqueados, en JSON); los
     visitantes montan con ella la isla (sin guardarla). Lo que el dueño cambie después va por las entidades de la sala.
   - Cerrada (TXT.isla { privada }): no entra nadie más. Lo que se ve desde fuera (GET /islas): dueño, nombre, cuántos
     hay y si está cerrada (metadatos). */
import { ServerError } from '@colyseus/core';
import { schema, t } from '@colyseus/schema';
import { TXT, LIMITES, duenoDe } from '../../compartido/protocolo.js';
import { SalaMundo, Jugador, EntRed } from './mundo.js';
import { Mob } from '../mobs.js';

export const EstadoIsla = schema(
  {
    mapa: t.string(), // («isla»)
    jugadores: t.map(Jugador),
    dueno: t.string(),
    duenoNombre: t.string(),
    privada: t.boolean(),
    ficha: t.string(),
    horaDesfase: t.float64(),
    horaParada: t.boolean(),
    horaDia: t.float64(),
    clima: t.string(),
    cieloVez: t.uint16(),
    ents: t.map(EntRed),
    mobs: t.map(Mob)
  },
  'EstadoIsla'
);
const esDueno = (/** @type {unknown} */ d) => typeof d === 'string' && /^[0-9a-f]{16}$/.test(d);

export class SalaIsla extends SalaMundo {
  maxClients = LIMITES.jugadoresIsla;
  /** @type {any} */
  state = new EstadoIsla();
  /** @type {string | null} */
  duenoSid = null;
  pvp = false; // (en una isla nadie se hace daño entre sí)

  /** @param {{ dueno?: string, nombre?: string }} opc */
  onCreate(opc) {
    super.onCreate({ mapa: 'isla' });
    this.state.dueno = esDueno(opc.dueno) ? opc.dueno : '';
    this.state.privada = false;
    this.state.ficha = '';
    this.metadatos();
    this.onMessage(TXT.isla, (client, m) => {
      if (client.sessionId !== this.duenoSid || !m) return;
      if (typeof m.ficha === 'string' && m.ficha.length <= LIMITES.fichaMax) this.state.ficha = m.ficha;
      if (typeof m.privada === 'boolean') this.state.privada = m.privada;
      this.metadatos();
    });
  }
  metadatos() {
    this.setMetadata({
      dueno: this.state.dueno,
      nombre: this.state.duenoNombre,
      privada: this.state.privada
    });
  }

  /** @param {any} client */
  puedeEditar(client) {
    return client.sessionId === this.duenoSid;
  }

  /** @param {any} client @param {any} opc */
  onJoin(client, opc = {}) {
    if (!this.state.dueno) throw new ServerError(4004, 'Esa isla no existe.');
    const esEl = typeof opc.secreto === 'string' && duenoDe(opc.secreto) === this.state.dueno;
    if (!esEl && !this.duenoSid) throw new ServerError(4004, 'Su dueño no está en su isla.');
    if (esEl && this.duenoSid) throw new ServerError(4005, 'Ya estás en tu isla (en otra pestaña).');
    if (!esEl && this.state.privada) throw new ServerError(4003, 'Esa isla está cerrada.');
    super.onJoin(client, opc);
    if (esEl) {
      this.duenoSid = client.sessionId;
      this.state.duenoNombre = this.state.jugadores.get(client.sessionId)?.nombre ?? '';
      this.metadatos();
    }
  }

  /** @param {any} client */
  onLeave(client) {
    super.onLeave(client);
    if (client.sessionId !== this.duenoSid) return;
    // se va el dueño: fuera todos (vuelven a su isla) y la sala se cierra
    this.duenoSid = null;
    this.disconnect(4100);
  }
}
