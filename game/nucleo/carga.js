/* ======================= avisos a la pantalla de carga =======================
   La pantalla vive en carga/carga.js (fuera del juego, para que salga antes que nada). Aquí solo se le dice por qué
   paso va buildWorld() y cuánto le queda. Cada paso pesa lo que tardó medido en un PC normal (ms aprox.); el del
   horneado de la luz (con los pinos) avanza por dentro con S.progreso. */
const CARGA_PASOS = [
  ['Levantando el terreno', 20],
  ['Empedrando la plaza', 5],
  ['Trazando los caminos', 20],
  ['Construyendo la capilla', 5],
  ['Tallando el santuario', 5],
  ['Plantando pinos y horneando la luz', 13400],
  ['Encendiendo farolillos', 5],
  ['Despertando a los animales', 280],
  ['Puliendo las rocas', 180],
  ['Dando forma a las islas', 850],
  ['Coloreando la vidriera', 10],
  ['Llenando el río', 60],
  ['Sembrando la hierba', 80],
  ['Preparando a tu personaje', 5],
  ['Plegando el parapente', 60],
  ['Llamando a los demás', 390],
  ['Colgando la luna', 20],
  ['Preparando la lluvia', 15],
  ['Soplando nubes', 5],
  ['Afinando las técnicas', 1620]
];
const CARGA_TOTAL = CARGA_PASOS.reduce((a, p) => a + p[1], 0),
  CARGA_INI = 0.03, // lo que ya va hecho al empezar a construir (bajar y arrancar el motor)
  CARGA_FIN = 0.92; // y al acabar; el resto, los últimos preparativos y los primeros fotogramas
let cargaN = -1,
  cargaDesde = 0,
  cargaUltimo = 0,
  cargaFotos = 0;
// lo que tardó de verdad cada paso (ms), para /stream load: pasos[n], el total de buildWorld, y en qué momento desde
// que se abrió la página acabó la construcción (construido) y se vio el mundo (listo)
const CARGA_MED = { pasos: [], t: 0, t0: 0, total: 0, construido: 0, listo: 0 };
const cargaAviso = (f, frase) => globalThis.CARGA && globalThis.CARGA.paso(f, frase);
// cada paso devuelve el control a la página un momento (para el ratón y la pantalla de carga)
function cargaPaso(n) {
  const ahora = performance.now();
  if (n === 0) CARGA_MED.t0 = ahora;
  else CARGA_MED.pasos[n - 1] = ahora - CARGA_MED.t;
  CARGA_MED.t = ahora;
  if (n >= CARGA_PASOS.length) ((CARGA_MED.total = ahora - CARGA_MED.t0), (CARGA_MED.construido = ahora));
  cargaN = n;
  cargaDesde = 0;
  for (let i = 0; i < n && i < CARGA_PASOS.length; i++) cargaDesde += CARGA_PASOS[i][1];
  if (n >= CARGA_PASOS.length) cargaAviso(CARGA_FIN, 'Últimos retoques');
  else cargaAviso(CARGA_INI + ((CARGA_FIN - CARGA_INI) * cargaDesde) / CARGA_TOTAL, CARGA_PASOS[n][0] + '…');
  return new Promise(r => setTimeout(r, 0));
}
// el horneado avisa muchas veces: basta con una cada ~50 ms
function cargaSub(f) {
  const ahora = performance.now();
  if (ahora - cargaUltimo < 50 || cargaN < 0 || cargaN >= CARGA_PASOS.length) return;
  cargaUltimo = ahora;
  const hecho = cargaDesde + CARGA_PASOS[cargaN][1] * Math.min(1, f);
  cargaAviso(CARGA_INI + ((CARGA_FIN - CARGA_INI) * hecho) / CARGA_TOTAL);
}
/* Tras cada fotograma de los primeros: unos pocos para que se compilen los shaders y se asiente el orden de los
   splats; entonces la pantalla de carga se llena de agua y se funde, y empieza la entrada al mundo. */
function cargaTrasDibujar() {
  if (cargaFotos < 0) return;
  cargaFotos++;
  cargaAviso(0.95 + cargaFotos * 0.012, 'Abriendo los ojos…');
  if (cargaFotos < 4) return;
  cargaFotos = -1;
  CARGA_MED.listo = performance.now();
  const C = globalThis.CARGA;
  if (!C) return (document.getElementById('load')?.remove(), entradaEmpezar());
  C.final().then(entradaEmpezar);
}
/* La entrada al mundo: bajo la pantalla de carga el mundo solo se ve en un radio de 1 alrededor de donde apareces.
   Al fundirse, caes del cielo (la bajada de volver a base) y, al posarte, el mundo se genera desde ahí hasta tu radio
   normal (radioCarga, el de /renderdistance), deprisa al principio y frenando. Con /renderdistance off sale entero, pero caes igual. */
const ENTRADA = { fase: 'espera', t: 0, r: 1, dur: 3 };
function entradaEmpezar() {
  if (ENTRADA.fase !== 'espera') return;
  ENTRADA.fase = 'cae';
  vbCaerDelCielo();
}
function entradaPaso(dt) {
  if (ENTRADA.fase === 'cae' && !VB.fase) Object.assign(ENTRADA, { fase: 'crece', t: 0 });
  if (ENTRADA.fase !== 'crece') return;
  ENTRADA.t += dt;
  const u = Math.min(1, ENTRADA.t / ENTRADA.dur);
  ENTRADA.r = 1 + (Math.max(1, GFX.radius) - 1) * (1 - (1 - u) ** 3);
  if (u >= 1) ENTRADA.fase = '';
}
