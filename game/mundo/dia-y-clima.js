/* ciclo de día y clima que va rotando. Los dos salen del reloj común (compartido/reloj.js): son funciones del tiempo,
   así que todos los jugadores de una zona ven la misma hora y el mismo tiempo sin mandarse nada. Sin servidor, el
   reloj es el del equipo. WX.desfase es lo que esta partida se ha separado de la hora común (dormir, /time, el menú de
   admin, la hora parada); el clima fijado a mano (WX.lock) también es solo tuyo. En una sala del online, en cambio,
   la hora y el clima son los de la sala (red/cielo-red.js: cieloRed). */
const RELOJ = crearReloj(() => performance.timeOrigin + performance.now()),
  ahoraComun = () => RELOJ.ahora(),
  MUNDO_SEMILLA = 1; // (con el online, cada mundo o zona la suya)
const ADM = { fly: false, fast: false, ts: 1, nopix: false, hit: false, cam: false };
let started = false;
const phintEl = document.getElementById('phint');
const DAY_LEN = DIA_MS / 1000; // un día completo dura 10 minutos
const WX = {
  day: diaEn(ahoraComun()),
  desfase: 0,
  len: DAY_LEN,
  state: 'despejado',
  rain: 0,
  fog: 0,
  wind: 0.3,
  next: 50,
  tgt: { rain: 0, fog: 0, wind: 0.3 }
};
const WEATHERS = [
  ['despejado', 0, 0, 0.3],
  ['nublado', 0, 0.2, 0.5],
  ['lluvia', 1, 0.15, 0.8],
  ['niebla', 0, 0.9, 0.2],
  ['tormenta', 1, 0.3, 1.0],
  ['claros', 0.25, 0.05, 0.4]
];
function stepWeather(dt) {
  const ahora = ahoraComun(),
    base = diaEn(ahora);
  if (WX.ultBase === undefined) {
    WX.ultBase = base;
    WX.ultDia = WX.day;
  }
  // en una sala del online, la hora y el clima son los de la sala (red/cielo-red.js)
  if (cieloRed(base)) {
    WX.ultDia = WX.day;
    WX.ultBase = base;
  } else stepDia(dt, base);
  // el clima: el del reloj común (casi siempre despejado o nublado; la lluvia y la tormenta, raras y nunca seguidas),
  // salvo que esté fijado a mano
  if (!WX.lock) {
    const c = climaEn(MUNDO_SEMILLA, ahora);
    if (c.estado !== WX.state) {
      const w = WEATHERS.find(q => q[0] === c.estado);
      WX.state = w[0];
      WX.tgt = { rain: w[1], fog: w[2], wind: w[3] };
    }
  }
  for (const k of ['rain', 'fog', 'wind']) WX[k] += (WX.tgt[k] - WX[k]) * (1 - Math.exp(-dt / 6));
}
// la hora sin sala: la común más el desfase de esta partida
function stepDia(dt, base) {
  // alguien puso la hora a mano (/time, el menú, la prueba de rendimiento): eso pasa a ser el desfase
  if (WX.day !== WX.ultDia) WX.desfase = WX.day - WX.ultBase;
  // lo que corre la hora común y lo que tendría que correr aquí: si no es lo mismo (dormir, con WX.prisa; la hora
  // parada; otra duración del día), la diferencia se suma al desfase
  const corre = (((base - WX.ultBase) % 1) + 1) % 1,
    quiere = WX.stopDay ? 0 : (dt * (WX.prisa || 1)) / WX.len;
  if (WX.stopDay || (WX.prisa || 1) !== 1 || WX.len !== DAY_LEN) WX.desfase += quiere - corre;
  WX.desfase = ((WX.desfase % 1) + 1) % 1;
  WX.day = (base + WX.desfase) % 1;
  WX.ultDia = WX.day;
  WX.ultBase = base;
}
const SKY_BASE = [
  // [fase, multiplicar(tinte), fondo(cielo), brillo]
  [0.0, [150, 160, 210], [6, 6, 18], 0.82],
  [0.08, [255, 196, 120], [120, 60, 30], 0.95],
  [0.13, [255, 226, 180], [150, 130, 150], 1.02],
  [0.18, [255, 248, 232], [128, 178, 226], 1.08],
  [0.42, [255, 252, 238], [132, 184, 232], 1.1],
  [0.48, [255, 230, 190], [130, 140, 180], 1.04],
  [0.52, [255, 176, 96], [130, 60, 40], 0.95],
  [0.6, [190, 150, 200], [40, 20, 60], 0.85],
  [0.68, [150, 160, 210], [6, 6, 18], 0.82],
  [1.0, [150, 160, 210], [6, 6, 18], 0.82]
];
// (un mapa de arte puede traer su propio cielo, con las mismas columnas: SKY_ZONA, de mundo/mapas-arte.js)
let SKY_ZONA = null;
function skyAt(d) {
  const SKY = SKY_ZONA || SKY_BASE;
  for (let k = 0; k < SKY.length - 1; k++) {
    const [a, m0, b0, l0] = SKY[k],
      [b, m1, b1, l1] = SKY[k + 1];
    if (d <= b) {
      const u = (d - a) / (b - a);
      return {
        mul: m0.map((v, i) => lerp(v, m1[i], u)),
        bg: b0.map((v, i) => lerp(v, b1[i], u)),
        lum: lerp(l0, l1, u)
      };
    }
  }
  return { mul: SKY[0][1], bg: SKY[0][2], lum: SKY[0][3] };
}
const PHASE = d => (d < 0.08 ? 'Noche' : d < 0.16 ? 'Amanecer' : d < 0.45 ? 'Día' : d < 0.58 ? 'Atardecer' : 'Noche');
