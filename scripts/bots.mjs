// Bots del online: clientes de Colyseus en Node, sin navegador. Uso:
//   node scripts/bots.mjs [cuántos=3] [--mapa prueba] [--url ws://localhost:2567] [--segundos 0 (= sin fin)]
// Cada bot entra en la sala de su mapa con su nombre, pone en hora su reloj común y se queda.
import { Client } from '@colyseus/sdk';
import { PROTO, TXT } from '../compartido/protocolo.js';
import { crearReloj } from '../compartido/reloj.js';

const args = process.argv.slice(2),
  opcion = (n, d) => {
    const i = args.indexOf('--' + n);
    return i >= 0 ? args[i + 1] : d;
  };
const N = Number(args.find(a => /^\d+$/.test(a)) ?? 3),
  URL = opcion('url', 'ws://localhost:2567'),
  MAPA = opcion('mapa', 'prueba'),
  SEGUNDOS = Number(opcion('segundos', 0));

export async function botEntrar(k, { url = URL, mapa = MAPA } = {}) {
  const cliente = new Client(url),
    sala = await cliente.joinOrCreate('mundo', { mapa, nombre: `Bot_${k}`, proto: PROTO, pj: k % 8 }),
    reloj = crearReloj();
  sala.onMessage(TXT.hora, m => reloj.muestra(m.t, m.s, Date.now()));
  const pedirHora = () => sala.send(TXT.hora, { t: Date.now() });
  pedirHora();
  const latido = setInterval(pedirHora, 10000);
  sala.onLeave(() => clearInterval(latido));
  return { k, sala, reloj, salir: () => (clearInterval(latido), sala.leave()) };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('bots.mjs')) {
  const bots = [];
  for (let k = 1; k <= N; k++) {
    try {
      bots.push(await botEntrar(k));
    } catch (e) {
      console.error(`Bot_${k} no ha podido entrar: ${e.message}`);
    }
  }
  await new Promise(r => setTimeout(r, 1500));
  for (const b of bots) {
    const yo = b.sala.state.jugadores?.get(b.sala.sessionId);
    console.log(
      `${yo?.nombre ?? '?'} en ${b.sala.state.mapa} (sala ${b.sala.roomId}): ${b.sala.state.jugadores?.size} jugadores; ` +
        `reloj ${b.reloj.sincronizado ? `desfase ${Math.round(b.reloj.desfase)} ms, ida y vuelta ${b.reloj.ida} ms` : 'sin hora'}`
    );
  }
  if (SEGUNDOS > 0) {
    await new Promise(r => setTimeout(r, SEGUNDOS * 1000));
    for (const b of bots) await b.salir();
    process.exit(0);
  }
}
