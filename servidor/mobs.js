// @ts-check
/* Los mobs de una sala del mundo: el servidor los mueve (el cerebro de compartido/mobs.js) y manda a cada cliente
   los cercanos ~10 veces por segundo (FOTO de mobs, en binario). Cada cliente los dibuja donde dice el servidor.
   - De dónde salen: los clientes avisan de los focos que conocen (TXT.mob { foco }: los del mapa y los del terreno),
     cada uno con una rejilla de alturas de alrededor (el servidor no tiene el terreno). El primero que avisa lo pone;
     los demás avisos del mismo foco (misma clave) no cambian nada. Cada foco repone sus mobs como en el juego: al
     principio de uno en uno hasta llenarse; después, solo sin nadie a menos de r + 8 m.
   - Solo se mueven los que tienen a alguien a menos de MOB_LEJOS (como en el juego). Separados con rejilla.
   - A mano (/mob, el editor: TXT.mob { crear | mover | borrar }): mobs sueltos, sin foco, con el suelo que mandan.
   - Golpes: los detecta quien golpea y los manda (TXT.mob { golpes }); aquí se quita vida y se empuja. Al morir: a todos
     { muere: id } (y el slime se parte aquí, en hijos con su propio id). A los demás, { golpe: id } (el destello).
   - En el estado de la sala (lo lento): cada mob con su tipo, opciones y vida (mobs, por id). */
import { schema, t } from '@colyseus/schema';
import {
  mobNuevo,
  mobOpciones,
  mobPaso,
  mobEmpujon,
  mobHijos,
  mobsSeparar,
  sueloDeRejilla,
  MOB_TIPOS_RED,
  MOB_ESTADOS,
  mobEstCodigo,
  golpeCustodio,
  manoEstado,
  muereCustodio
} from '../compartido/mobs.js';
import { azar } from '../compartido/azar.js';
import { codificarMobs, BYTES, LIMITES, TXT } from '../compartido/protocolo.js';
import { cuantGiro } from '../compartido/cuantizar.js';
import { ESTADISTICAS } from './estadisticas.js';

export const Mob = schema(
  {
    tipo: t.string(),
    opc: t.string(), // (sus opciones, en JSON: color y tamaño del slime, especie del animal)
    vida: t.float32(),
    vidaMax: t.float32(),
    turno: t.string(),
    compas: t.string(),
    inicio: t.float64()
  },
  'Mob'
);
export const MOB_LEJOS = 40; // sin nadie más cerca, quietos
const MOB_VISTA = 48, // a cada cliente, los de este cuadrado alrededor
  MOB_REPITE = 1000, // un mob quieto se vuelve a mandar cada tanto (si no, solo al cambiar)
  GOLPE_LEJOS = 15; // un golpe a un mob más lejos que esto de quien golpea no vale

export class MobsSala {
  /** @param {any} sala */
  constructor(sala) {
    this.sala = sala;
    /** @type {Map<number, any>} */
    this.mobs = new Map();
    /** @type {Map<string, any>} */
    this.focos = new Map();
    this.sig = 1;
    this.t = 0;
    this.azar = azar(1, 'mobs', sala.roomId);
  }

  get estado() {
    return this.sala.state.mobs;
  }

  /** Un foco nuevo (si no lo había ya). @param {any} f */
  foco(f) {
    if (
      f.mob === 'mano' &&
      (f.clave !== 'huer-jefe' || f.r !== 0 || f.max !== 1 || f.p[0] !== -2800 || f.p[2] !== -2605)
    )
      return;
    if (this.focos.has(f.clave) || this.focos.size >= LIMITES.focosSala || !MOB_TIPOS_RED.includes(f.mob)) return;
    try {
      mobOpciones(f.mob, f.opc, this.azar); // (que valgan)
    } catch {
      return;
    }
    this.focos.set(f.clave, { ...f, suelo: sueloDeRejilla(f.rej), mobs: new Set(), espera: 0, lleno: false });
  }

  /**
   * Un mob nuevo en pos (con el suelo de su foco), en el estado y en la lista. Devuelve el mob o null (sala llena).
   * @param {string} tipo @param {number[]} pos @param {any} opc @param {any} suelo @param {any} [extra]
   */
  crear(tipo, pos, opc, suelo, extra = {}) {
    if (this.mobs.size >= LIMITES.mobsSala) return null;
    const o = mobOpciones(tipo, opc, this.azar),
      m = mobNuevo(tipo, pos, { ...o, ...(extra.giro !== undefined ? { giro: extra.giro } : {}) }, this.azar);
    let id = this.sig;
    while (this.mobs.has(id) || !id) id = (id + 1) & 0xffff;
    this.sig = (id + 1) & 0xffff;
    Object.assign(m, { id, suelo, foco: extra.foco ?? null }, extra.vel ? { vel: [...extra.vel], est: 'aire' } : {});
    if (extra.casa) m.casa = [...extra.casa];
    if (extra.inmune) m.inmune = extra.inmune;
    this.mobs.set(id, m);
    ESTADISTICAS.mobs++;
    const M = new Mob();
    Object.assign(M, { tipo, opc: JSON.stringify(o), vida: m.vida, vidaMax: m.vidaMax });
    if (tipo === 'mano') M.turno = Date.now() + '-' + id;
    this.estado.set(String(id), M);
    return m;
  }

  /** @param {any} m */
  quitar(m) {
    if (this.mobs.delete(m.id)) ESTADISTICAS.mobs--;
    this.estado.delete(String(m.id));
    if (m.foco) {
      m.foco.mobs.delete(m.id);
      m.foco.espera = Math.max(m.foco.espera, this.t + m.foco.cada);
    }
  }

  /**
   * Lo que se hace a mano (/mob, el editor): crear uno suelto (sin foco, con el suelo de alrededor), moverlo (ese pasa
   * a ser su sitio, con el suelo de allí) o borrarlo.
   * @param {{ crear?: any, mover?: any, borrar?: number }} op
   */
  aMano(op) {
    if (op.crear) {
      const { tipo, opc, pos, rej } = op.crear;
      if (tipo === 'mano' || !MOB_TIPOS_RED.includes(tipo)) return;
      try {
        this.crear(tipo, pos, opc, sueloDeRejilla(rej));
      } catch {
        /* (opciones que no valen) */
      }
    } else if (op.mover) {
      const m = this.mobs.get(op.mover.id);
      if (!m || m.tipo === 'mano') return;
      m.pos = [...op.mover.pos];
      m.casa = [...op.mover.pos];
      m.vel = [0, 0, 0];
      m.est = m.tipo === 'custodio' ? 'duerme' : 'quieto';
      if (m.tipo === 'custodio') m.giroCasa = m.giro;
      m.suelo = sueloDeRejilla(op.mover.rej);
    } else if (op.borrar !== undefined) {
      const m = this.mobs.get(op.borrar);
      if (m && m.tipo !== 'mano') this.quitar(m);
    }
  }

  /** Las posiciones de los jugadores de la sala (las que han llegado). */
  jugadores() {
    return [...this.sala.poses.values()];
  }

  /** Cada paso de la sala (dt en segundos). @param {number} dt */
  paso(dt) {
    this.t += dt;
    const J = this.jugadores();
    if (!J.length) return;
    const cerca = (/** @type {number} */ x, /** @type {number} */ z) => {
      let mejor = null;
      for (const p of J) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (!mejor || d < mejor.d) mejor = { x: p.x, z: p.z, d };
      }
      return mejor;
    };
    // reponer los focos
    for (const f of this.focos.values()) {
      if (f.mobs.size >= f.max || this.t < f.espera) continue;
      const c = cerca(f.p[0], f.p[2]);
      if (!c || c.d > MOB_LEJOS + f.r) continue; // (nadie cerca: ya saldrán)
      if (f.lleno && c.d < f.r + 8) continue;
      for (let k = 0; k < 6; k++) {
        const a = this.azar() * Math.PI * 2,
          q = f.r * Math.sqrt(this.azar()),
          x = f.p[0] + Math.cos(a) * q,
          z = f.p[2] + Math.sin(a) * q,
          y = f.suelo(x, z);
        if (y === null) continue;
        const m = this.crear(f.mob, [x, y + 0.05, z], f.opc, f.suelo, { foco: f });
        if (m) f.mobs.add(m.id);
        break;
      }
      f.espera = this.t + 0.3;
      if (f.mobs.size >= f.max) f.lleno = true;
    }
    // moverlos (solo los que tienen a alguien cerca)
    const vivos = [];
    for (const m of [...this.mobs.values()]) {
      const c = cerca(m.pos[0], m.pos[2]);
      if (!c || c.d > MOB_LEJOS) continue;
      if (mobPaso(m, dt, { suelo: m.suelo, cerca, azar: this.azar }) === 'fuera') this.quitar(m);
      else {
        vivos.push(m);
        if (m.tipo === 'mano') {
          const estado = this.estado.get(String(m.id));
          if (estado && estado.compas !== m.est) {
            estado.compas = m.est;
            estado.inicio = Date.now() - m.t * 1000;
          }
        }
      }
    }
    mobsSeparar(vivos);
  }

  /**
   * Un golpe a un mob (de un cliente: sid, para mirar que esté cerca). Al morir se quita, se avisa a todos y, si se
   * parte, salen sus hijos.
   * @param {any} client @param {{ id: number, dano: number, dir: number[], empuje: number }} g
   */
  golpe(client, g) {
    const m = this.mobs.get(g.id),
      p = this.sala.poses.get(client.sessionId);
    if (!m || m.inmune > 0 || m.muerto) return;
    if (p && Math.hypot(m.pos[0] - p.x, m.pos[2] - p.z) > GOLPE_LEJOS) return;
    m.vida -= g.dano;
    mobEmpujon(m, g.dir, g.empuje);
    const M = this.estado.get(String(m.id));
    if (M) M.vida = Math.max(0, m.vida);
    if (m.tipo === 'custodio' && m.vida > 0) golpeCustodio(m, g.dano);
    if (m.vida > 0) {
      this.sala.broadcast(TXT.mob, { golpe: m.id }, { except: client });
      return;
    }
    // el custodio muere despacio: sigue en la sala hasta que su cerebro diga 'fuera'
    if (m.tipo === 'custodio' || m.tipo === 'mano') {
      m.muerto = true;
      if (m.tipo === 'mano') manoEstado(m, 'derrumbe');
      else muereCustodio(m);
      this.sala.broadcast(TXT.mob, { muere: m.id, largo: true, x: m.pos[0], y: m.pos[1], z: m.pos[2] });
      return;
    }
    this.quitar(m);
    this.sala.broadcast(TXT.mob, { muere: m.id, x: m.pos[0], y: m.pos[1], z: m.pos[2] });
    for (const h of mobHijos(m, this.azar))
      this.crear(h.tipo, m.pos, h.opc, m.suelo, { giro: h.giro, vel: h.vel, casa: m.casa, inmune: 0.3 });
  }

  /**
   * A cada cliente, los mobs cercanos (los más cercanos primero) que han cambiado desde lo último que se le mandó, o
   * que hace MOB_REPITE ms que no se le mandan (los quietos casi no gastan). Sin nada que mandar, nada.
   */
  fotos() {
    if (!this.mobs.size) return;
    const t = Date.now(),
      L = [];
    for (const m of this.mobs.values()) {
      const giro = cuantGiro(m.giroObj ?? m.giro),
        est = Math.max(0, MOB_ESTADOS.indexOf(mobEstCodigo(m)));
      m._foto = { id: m.id, x: m.pos[0], y: m.pos[1], z: m.pos[2], giro, est };
      m._clave = `${Math.round(m.pos[0] * 100)},${Math.round(m.pos[1] * 100)},${Math.round(m.pos[2] * 100)},${giro},${est}`;
      L.push(m);
    }
    for (const client of this.sala.clients) {
      const yo = this.sala.poses.get(client.sessionId);
      if (!yo) continue;
      /** @type {Map<number, { k: string, t: number }>} */
      const env = ((client.userData ??= {}).mobsEnv ??= new Map()),
        cerca = [];
      for (const m of L) {
        const dx = Math.abs(m.pos[0] - yo.x),
          dz = Math.abs(m.pos[2] - yo.z);
        if (dx > MOB_VISTA || dz > MOB_VISTA) continue;
        const e = env.get(m.id);
        if (e && e.k === m._clave && t - e.t < MOB_REPITE) continue;
        cerca.push({ d: dx * dx + dz * dz, m });
      }
      if (env.size > this.mobs.size * 2 + 50) for (const id of env.keys()) if (!this.mobs.has(id)) env.delete(id);
      if (!cerca.length) continue;
      cerca.sort((a, b) => a.d - b.d);
      const lista = cerca.slice(0, LIMITES.mobsFoto).map(({ m }) => {
          env.set(m.id, { k: m._clave, t });
          return m._foto;
        }),
        b = codificarMobs(t, lista);
      client.sendBytes(BYTES.mobs, b);
      ESTADISTICAS.mobsBytes += b.byteLength;
    }
  }
}
