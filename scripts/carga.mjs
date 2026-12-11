// Prueba de carga del online: N bots en una sala, andando en corro alrededor de un centro (todos a la vista de todos:
// el peor caso, cada uno recibe los 15 más cercanos), durante unos segundos. Mide con /salud del servidor y con lo
// que reciben los bots. Uso (con el servidor en marcha: npm run online):
//   node scripts/carga.mjs [cuántos=50] [--segundos 20] [--mapa prueba] [--centro x,y,z] [--radio 20] [--hablar]
//                          [--url ws://localhost:2567] [--mobs 0] [--habilidades]
// Con --mobs M, el primer bot pone focos de mobs (3 slimes cada uno) por el corro hasta sumar M (los mueve el servidor).
import { botEntrar, botMover, botHablar, botHabilidades } from './bots.mjs';
import { TXT } from '../compartido/protocolo.js';

const args = process.argv.slice(2),
  opcion = (n, d) => {
    const i = args.indexOf('--' + n);
    return i >= 0 ? args[i + 1] : d;
  },
  N = Number(args.find(a => /^\d+$/.test(a)) ?? 50),
  segundos = Number(opcion('segundos', 20)),
  mapa = opcion('mapa', 'prueba'),
  url = opcion('url', 'ws://localhost:2567'),
  centro = opcion('centro', '0,0,0').split(',').map(Number),
  radio = Number(opcion('radio', 20)),
  nMobs = Number(opcion('mobs', 0)),
  http = url.replace(/^ws/, 'http'),
  salud = async () => (await fetch(http + '/salud')).json();

const bots = [];
for (let k = 1; k <= N; k++) {
  const b = await botEntrar(k, { url, mapa }),
    a = (k / N) * Math.PI * 2,
    d = radio * Math.sqrt(((k * 0.618) % 1) * 0.9 + 0.1);
  botMover(b, {
    centro: [centro[0] + Math.cos(a) * d, centro[1], centro[2] + Math.sin(a) * d],
    r: 0.8 + ((k * 0.37) % 1) * 2,
    v: 0.9 + ((k * 0.53) % 1) * 1.7,
    modo: k % 5 === 4 ? 'planea' : k % 3 === 1 ? 'salta' : 'anda'
  });
  if (args.includes('--hablar')) botHablar(b);
  if (args.includes('--habilidades')) botHabilidades(b);
  bots.push(b);
}
// los focos: en suelo llano a la altura del centro (rejilla de alrededor, como la que mandan los juegos)
for (let k = 0; k < Math.ceil(nMobs / 3); k++) {
  const a = (k / Math.ceil(nMobs / 3)) * Math.PI * 2 + 0.3,
    d = radio * 0.6,
    p = [centro[0] + Math.cos(a) * d, centro[1], centro[2] + Math.sin(a) * d],
    n = 45;
  bots[0].sala.send(TXT.mob, {
    foco: {
      clave: 'carga-' + k,
      mob: 'slime',
      opc: {},
      p,
      r: 3,
      max: 3,
      cada: 10,
      rej: { x0: p[0] - 11, z0: p[2] - 11, paso: 0.5, n, h: new Array(n * n).fill(Math.round(centro[1] * 100)) }
    }
  });
}
await new Promise(r => setTimeout(r, 3000 + nMobs * 120)); // (que se asienten y se llenen los focos)
const s0 = await salud(),
  t0 = Date.now(),
  b0 = bots.map(b => b.bytes),
  m0 = bots.map(b => b.mobsBytes ?? 0),
  f0 = bots.map(b => b.fotos);
await new Promise(r => setTimeout(r, segundos * 1000));
const s1 = await salud(),
  dt = (Date.now() - t0) / 1000,
  bajada = bots.map((b, i) => (b.bytes - b0[i]) / dt / 1024),
  bajadaMobs = bots.map((b, i) => ((b.mobsBytes ?? 0) - m0[i]) / dt / 1024),
  fotos = bots.map((b, i) => (b.fotos - f0[i]) / dt),
  media = L => L.reduce((a, b) => a + b, 0) / L.length,
  rondas = s1.fotosRondas - s0.fotosRondas;
console.log(
  JSON.stringify(
    {
      bots: N,
      segundos: Math.round(dt),
      servidor: {
        cpu: `${(((s1.cpuMs - s0.cpuMs) / 1000 / dt) * 100).toFixed(1)} % de un núcleo`,
        memoria: `${s1.memMB} MB`,
        fotosPorRonda: `${(rondas ? (s1.fotosMs - s0.fotosMs) / rondas : 0).toFixed(3)} ms (${(rondas / dt).toFixed(1)} rondas/s)`,
        subidaFotos: `${((s1.fotosBytes - s0.fotosBytes) / dt / 1024).toFixed(1)} KB/s en total`,
        mobs: `${s1.mobs} vivos · ${((s1.mobsMs - s0.mobsMs) / dt).toFixed(2)} ms/s moviéndolos y mandándolos · ${((s1.mobsBytes - s0.mobsBytes) / dt / 1024).toFixed(1)} KB/s de fotos de mobs`
      },
      porBot: {
        bajada: `${media(bajada).toFixed(2)} KB/s (máx ${Math.max(...bajada).toFixed(2)})`,
        fotos: `${media(fotos).toFixed(1)}/s`,
        bajadaMobs: `${media(bajadaMobs).toFixed(2)} KB/s`,
        ve: `${media(bots.map(b => b.vistos)).toFixed(1)} jugadores`
      }
    },
    null,
    2
  )
);
for (const b of bots) await b.salir();
process.exit(0);
