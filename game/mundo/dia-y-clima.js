/* Movimiento al estilo Source: fricción en suelo, aceleración en aire con tope (air-strafe),
   salto mantenido = bunny hop (sin fricción el fotograma en que tocas el suelo) y dash con Shift. */
/* ciclo de día (4 min) y clima que va rotando */
const ADM = { fly: false, fast: false, ts: 1 };
let started = false;
const phintEl = document.getElementById('phint');
const DAY_LEN = 600; // un día completo dura 10 minutos
const WX = {
  day: Math.random(),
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
  if (!WX.stopDay) WX.day = (WX.day + dt / WX.len) % 1;
  WX.next -= dt;
  if (WX.lock) WX.next = 999;
  if (WX.next <= 0) {
    // con pesos: casi siempre despejado o nublado; la lluvia y la tormenta son raras y no se repiten seguidas
    const W8 = { despejado: 40, nublado: 22, claros: 14, niebla: 10, lluvia: 10, tormenta: 4 },
      wet = WX.state === 'lluvia' || WX.state === 'tormenta';
    const pool = WEATHERS.filter(w => !(wet && w[1] >= 1)),
      tot = pool.reduce((a, w) => a + W8[w[0]], 0);
    let r = Math.random() * tot,
      w = pool[0];
    for (const q of pool) {
      r -= W8[q[0]];
      if (r <= 0) {
        w = q;
        break;
      }
    }
    WX.state = w[0];
    WX.tgt = { rain: w[1], fog: w[2], wind: w[3] };
    WX.next = (w[1] >= 1 ? 40 : 70) + Math.random() * 60;
  }
  for (const k of ['rain', 'fog', 'wind']) WX[k] += (WX.tgt[k] - WX[k]) * (1 - Math.exp(-dt / 6));
}
const SKY = [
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
function skyAt(d) {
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
