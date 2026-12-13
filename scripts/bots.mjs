// Bots del online: clientes de Colyseus en Node, sin navegador. Uso:
//   node scripts/bots.mjs [cuántos=3] [--mapa prueba] [--url ws://localhost:2567] [--segundos 0 (= sin fin)]
//                         [--centro x,y,z (=0,0,0)] [--radio 6] [--quietos] [--hablar] [--habilidades]
//                         [--pegar]
// Cada bot entra en la sala de su mapa con su nombre, pone en hora su reloj común y anda en corro alrededor del centro
// (uno de cada tres salta, uno de cada cinco planea en el aire), mandando su estado 20 veces por segundo. Con --hablar,
// cada uno dice algo en el chat de vez en cuando; con --habilidades, lanza alguna cada pocos segundos; con --pegar, golpea a quien tenga a menos de 4 m (PvP).
import { Client } from '@colyseus/sdk';
import { PROTO, TXT, BYTES, HZ, codificarEstado, decodificarFoto } from '../compartido/protocolo.js';
import { cuantGiro, cuantFase, cuantEstado } from '../compartido/cuantizar.js';
import { crearReloj } from '../compartido/reloj.js';

const args = process.argv.slice(2),
  opcion = (n, d) => {
    const i = args.indexOf('--' + n);
    return i >= 0 ? args[i + 1] : d;
  };

// (sala: el id de una sala concreta, como la de una instancia; si no, la del mapa)
export async function botEntrar(
  k,
  { url = 'ws://localhost:2567', mapa = 'prueba', nombre = `Bot_${k}`, sala: id = null } = {}
) {
  const cliente = new Client(url),
    opc = { mapa, nombre, proto: PROTO, pj: k % 8 },
    sala = await (id ? cliente.joinById(id, opc) : cliente.joinOrCreate('mundo', opc)),
    reloj = crearReloj(),
    bot = { k, sala, reloj, fotos: 0, bytes: 0, vistos: 0, sec: 0, oido: [], intervalos: [] };
  sala.onMessage(TXT.chat, m => bot.oido.push(m));
  sala.onMessage(TXT.aviso, m => bot.oido.push({ aviso: m.txt }));
  sala.onMessage(TXT.puerta, m => (bot.puerta = m));
  sala.onMessage(TXT.hab, () => {}); // (lo que lanzan los demás y los cambios de hora: los bots no lo usan)
  sala.onMessage(TXT.cielo, () => {});
  sala.onMessage(TXT.mob, () => {});
  sala.onMessage(TXT.gesto, m => (bot.gesto = m));
  sala.onMessage(TXT.jug, m => bot.oido.push({ jug: m }));
  sala.onMessage(BYTES.mobs, b => (bot.mobsBytes = (bot.mobsBytes ?? 0) + b.byteLength));
  sala.onMessage(TXT.hora, m => reloj.muestra(m.t, m.s, Date.now()));
  sala.onMessage(BYTES.foto, b => {
    const f = decodificarFoto(b);
    if (!f) return;
    bot.fotos++;
    bot.bytes += b.byteLength;
    bot.vistos = f.lista.length;
    bot.cerca = f.lista;
  });
  const pedirHora = () => sala.send(TXT.hora, { t: Date.now() });
  pedirHora();
  bot.intervalos.push(setInterval(pedirHora, 10000));
  bot.salir = async () => {
    for (const i of bot.intervalos) clearInterval(i); // (en Node vale también para los setTimeout)
    await sala.leave();
  };
  sala.onLeave(() => bot.intervalos.forEach(i => clearInterval(i)));
  return bot;
}

export const botDecir = (bot, txt) => bot.sala.send(TXT.chat, { txt });
// de vez en cuando (cada 2–5 s), una habilidad desde donde está (como las del juego: TXT.hab)
const HABS = ['bolt', 'stars', 'arcane', 'meteor', 'fireball', 'frostnova', 'geyser', 'blink', 'slash', 'storm'];
export function botHabilidades(bot) {
  const otra = () => {
    const id = setTimeout(
      () => {
        if (bot.pos) {
          const [x, y, z, a] = bot.pos;
          bot.sala.send(TXT.hab, {
            h: HABS[Math.floor(Math.random() * HABS.length)],
            x,
            y,
            z,
            a,
            t: bot.reloj.ahora()
          });
        }
        otra();
      },
      2000 + Math.random() * 3000
    );
    bot.intervalos.push(id);
  };
  otra();
}
// cada 1,5 s, un golpe de 2 al más cercano de los que tenga a menos de 4 m (como si lo hubiera alcanzado: TXT.jug)
export function botPegar(bot) {
  bot.intervalos.push(
    setInterval(() => {
      if (!bot.pos || !bot.cerca?.length) return;
      const [x, , z] = bot.pos,
        o = bot.cerca
          .map(p => ({ p, d: Math.hypot(p.x - x, p.z - z) }))
          .filter(o => o.d < 4)
          .sort((a, b) => a.d - b.d)[0];
      if (!o) return;
      const k = o.d || 1;
      bot.sala.send(TXT.jug, {
        golpes: [[o.p.id, 2, +((o.p.x - x) / k).toFixed(2), +((o.p.z - z) / k).toFixed(2), 3]]
      });
    }, 1500)
  );
}
const FRASES = [
  '¡Hola!',
  '¿Alguien ha visto una llave?',
  'Qué bonito está hoy el cielo.',
  'Voy a la puerta de las flores.',
  'jeje',
  '¿Bajamos juntos?'
];
// de vez en cuando, una frase (cada 8–20 s)
export function botHablar(bot) {
  const otra = () => {
    const id = setTimeout(
      () => {
        botDecir(bot, FRASES[Math.floor(Math.random() * FRASES.length)]);
        otra();
      },
      8000 + Math.random() * 12000
    );
    bot.intervalos.push(id);
  };
  otra();
}

// en corro alrededor de centro (radio r, velocidad v en m/s); modo: anda, salta o planea
export function botMover(bot, { centro = [0, 0, 0], r = 3, v = 1.6, modo = 'anda', quieto = false } = {}) {
  let ang = Math.random() * Math.PI * 2,
    fase = 0,
    salto = 0,
    vy = 0;
  const w = (v / r) * (Math.random() < 0.5 ? -1 : 1),
    dt = 1 / HZ;
  bot.intervalos.push(
    setInterval(() => {
      if (!quieto) ang += w * dt;
      fase += quieto ? 0 : Math.min(v, 4) * dt * 5.2;
      if (modo === 'salta') {
        if (salto <= 0 && Math.random() < dt * 0.7) vy = 3.3;
        vy -= 9.5 * dt;
        salto = Math.max(0, salto + vy * dt);
        if (salto === 0) vy = 0;
      }
      const alto = modo === 'planea' ? 2.5 + Math.sin(ang * 2) * 0.3 : salto,
        x = centro[0] + Math.cos(ang) * r,
        z = centro[2] + Math.sin(ang) * r,
        giro = Math.atan2(-Math.sin(ang) * Math.sign(w), Math.cos(ang) * Math.sign(w)),
        anim = quieto ? 'quieto' : modo === 'planea' ? 'planea' : salto > 0 ? (vy > 0 ? 'salta' : 'cae') : 'anda',
        estado = cuantEstado(anim, { suelo: modo !== 'planea' && salto === 0 });
      bot.pos = [x, centro[1] + alto, z, giro];
      bot.sala.sendBytes(
        BYTES.estado,
        codificarEstado(
          bot.sec++,
          {
            x,
            y: centro[1] + alto,
            z,
            giro: cuantGiro(giro),
            estado,
            fase: cuantFase(fase)
          },
          bot.reloj.ahora()
        )
      );
    }, 1000 * dt)
  );
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/bots.mjs')) {
  const N = Number(args.find(a => /^\d+$/.test(a)) ?? 3),
    url = opcion('url', 'ws://localhost:2567'),
    mapa = opcion('mapa', 'prueba'),
    segundos = Number(opcion('segundos', 0)),
    centro = opcion('centro', '0,0,0').split(',').map(Number),
    radio = Number(opcion('radio', 6)),
    bots = [];
  for (let k = 1; k <= N; k++) {
    try {
      const b = await botEntrar(k, { url, mapa }),
        a = (k / N) * Math.PI * 2,
        d = radio * (0.3 + 0.7 * ((k * 0.618) % 1));
      botMover(b, {
        centro: [centro[0] + Math.cos(a) * d, centro[1], centro[2] + Math.sin(a) * d],
        r: 0.8 + ((k * 0.37) % 1) * 2,
        v: 0.9 + ((k * 0.53) % 1) * 1.7,
        modo: k % 5 === 4 ? 'planea' : k % 3 === 1 ? 'salta' : 'anda',
        quieto: args.includes('--quietos')
      });
      if (args.includes('--hablar')) botHablar(b);
      if (args.includes('--habilidades')) botHabilidades(b);
      if (args.includes('--pegar')) botPegar(b);
      bots.push(b);
    } catch (e) {
      console.error(`Bot_${k} no ha podido entrar: ${e.message}`);
    }
  }
  await new Promise(r => setTimeout(r, 2000));
  for (const b of bots) {
    const yo = b.sala.state.jugadores?.get(b.sala.sessionId);
    console.log(
      `${yo?.nombre ?? '?'} en ${b.sala.state.mapa} (sala ${b.sala.roomId}): ${b.sala.state.jugadores?.size} jugadores, ` +
        `ve ${b.vistos} (${b.fotos} fotos); reloj ${b.reloj.sincronizado ? `desfase ${Math.round(b.reloj.desfase)} ms` : 'sin hora'}`
    );
  }
  if (segundos > 0) {
    await new Promise(r => setTimeout(r, segundos * 1000));
    for (const b of bots) await b.salir();
    process.exit(0);
  }
}
