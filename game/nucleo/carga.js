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
const cargaAviso = (f, frase) => globalThis.CARGA && globalThis.CARGA.paso(f, frase);
// cada paso devuelve el control a la página un momento (para el ratón y la pantalla de carga)
function cargaPaso(n) {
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
   splats, y entonces se saca una foto del lienzo (en este mismo momento aún tiene el dibujo) para que el mosaico se
   resuelva en ella. */
function cargaTrasDibujar(lienzo) {
  if (cargaFotos < 0) return;
  cargaFotos++;
  cargaAviso(0.95 + cargaFotos * 0.012, 'Abriendo los ojos…');
  if (cargaFotos < 4) return;
  cargaFotos = -1;
  const C = globalThis.CARGA;
  if (!C) return document.getElementById('load')?.remove();
  if (!globalThis.createImageBitmap) return C.final(null);
  globalThis.createImageBitmap(lienzo).then(
    b => C.final(b),
    () => C.final(null)
  );
}
