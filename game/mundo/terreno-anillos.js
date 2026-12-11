/* ---- gestor de anillos: qué celdas del terreno tienen splats en cada momento ----
   Cada fotograma (desde terrenoPaso), para cada terreno con fuente:
   - el centro es donde estás (o el foco del editor), un poco adelantado según vas (TER_ANILLO.prevision s);
   - quieren splats las celdas a menos de lo que se ve (radioCarga) más TER_ANILLO.margen; las más cercanas primero;
   - se quitan las que pasan de eso más TER_ANILLO.histeresis (para no cargar y quitar la misma al ir y venir);
   - una celda solo se manda generar si ella y sus 8 vecinas tienen datos (sin ellas, su borde no encajaría); los datos
     se piden a la fuente, como mucho TER_ANILLO.datos por fotograma, y se olvidan los muy lejanos (TER_ANILLO.olvido);
   - huecos: celdas dentro de lo que se ve que aún no tienen splats. Tras un salto (teletransporte, llegar al mapa) se
     mide lo que tarda en no quedar ninguno (T.msListo).
   El espacio del búfer no crece: si se llena, terrenoPaso echa la celda con splats más lejana. */
const TER_ANILLO = {
  margen: 8, // m más allá de lo que se ve
  histeresis: 8, // y cuánto más antes de quitarla
  prevision: 0.5, // s que se adelanta el centro según la velocidad
  datos: 2, // celdas de datos que se piden a la fuente por fotograma (las que hacen falta para el suelo, siempre)
  olvido: 40, // m más allá de lo que se quita a los que se les olvidan los datos
  celdas: 24, // las que caben a la vez (para reservar espacio: ~45.000 splats cada una; con el radio normal se usan ~18)
  salto: 24 // m: un salto mayor del centro cuenta como llegar de nuevo
};
// lo que se ve: el radio de carga (con el mapa alejado o sin radio, hasta 40)
const terRadioVisto = () => (ED.on || radioCarga(true) >= 99 ? 40 : lerp(radioCarga(true), 40, MAP.e));
function terAnillo(T) {
  const A = TER_ANILLO,
    // (T.foco: cargar alrededor de otro sitio, como donde vas a aterrizar mientras aún caes de tu isla: mundo/bajada.js)
    px = ED.on ? ED.foco[0] : T.foco ? T.foco[0] : hero.x,
    pz = ED.on ? ED.foco[2] : T.foco ? T.foco[1] : hero.z,
    vx = ED.on || T.foco ? 0 : hero.vx || 0,
    vz = ED.on || T.foco ? 0 : hero.vz || 0,
    x = px + vx * A.prevision,
    z = pz + vz * A.prevision;
  if (Math.hypot(x - T.centro[0], z - T.centro[1]) > A.salto || !T.anillado) {
    T.tLlegada = performance.now();
    T.anillado = true;
  }
  T.centro = [x, z];
  // el radio de quitar no pasa de lo que cabe en el espacio (las celdas que toca un círculo de radio r son unas
  // (πr² + 4·16·r + 16²) / 16²): con radios de vista grandes, lo más lejano se queda sin splats, sin cargar y quitar sin fin
  const rv = T.radio ?? terRadioVisto(), // (T.radio: uno más corto, al preparar una zona antes de llegar: instancias)
    rmax = (Math.sqrt(4096 + 4 * Math.PI * 256 * (A.celdas - 1)) - 64) / (2 * Math.PI),
    // (un terreno pequeño que cabe entero en el espacio, como una isla de arte: todas sus celdas, siempre)
    entero = T.limites && (T.limites[2] - T.limites[0]) * (T.limites[3] - T.limites[1]) <= A.celdas,
    rc = entero ? 1e5 : Math.min(rv + A.margen, rmax - A.histeresis),
    rd = rc + A.histeresis;
  T.rc = rc;
  T.rd = rd;
  // las celdas del cuadrado que rodea el círculo de quitar
  const L = T.limites || [-1e9, -1e9, 1e9, 1e9],
    cx0 = Math.max(L[0], Math.floor((x - rd - T.x) / TER_CELDA)),
    cx1 = Math.min(L[2] - 1, Math.floor((x + rd - T.x) / TER_CELDA)),
    cz0 = Math.max(L[1], Math.floor((z - rd - T.z) / TER_CELDA)),
    cz1 = Math.min(L[3] - 1, Math.floor((z + rd - T.z) / TER_CELDA)),
    quiere = [];
  let huecos = 0;
  for (let cz = cz0; cz <= cz1; cz++)
    for (let cx = cx0; cx <= cx1; cx++) {
      if (!terDentro(T, cx, cz)) continue;
      const c = T.celdas.get(terClave(cx, cz)),
        d = terDistancia(T, c || { cx, cz });
      if (d <= rc) quiere.push({ cx, cz, c, d });
      // (el hueco se mide desde donde estás, no desde el centro adelantado)
      if (
        Math.hypot(
          Math.max(T.x + cx * TER_CELDA - px, 0, px - T.x - (cx + 1) * TER_CELDA),
          Math.max(T.z + cz * TER_CELDA - pz, 0, pz - T.z - (cz + 1) * TER_CELDA)
        ) <= rv &&
        (!c || c.estado !== 'lista')
      )
        huecos++;
    }
  T.huecos = huecos;
  if (T.tLlegada && !huecos) {
    T.msListo = performance.now() - T.tLlegada;
    T.tLlegada = 0;
  }
  // quitar las que se han quedado lejos; olvidar los datos de las muy lejanas
  for (const c of T.celdas.values()) {
    const d = terDistancia(T, c);
    if (d > rd && (c.estado === 'lista' || c.estado === 'generando')) terrenoDescargar(T, c);
    else if (d > rd + A.olvido && c.estado !== 'generando' && !c.editada) T.celdas.delete(terClave(c.cx, c.cz));
  }
  // pedir, de la más cercana a la más lejana: primero los datos (suyos y de sus vecinas), luego sus splats
  quiere.sort((a, b) => a.d - b.d);
  let datos = A.datos;
  const hayDatos = (cx, cz) => {
    if (T.celdas.has(terClave(cx, cz)) || !terDentro(T, cx, cz)) return true;
    if (datos <= 0) return false;
    datos--;
    return !!terrenoDatos(T, cx, cz); // (si la fuente aún lee sus archivos, todavía no)
  };
  for (const q of quiere) {
    let listas = true;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (!hayDatos(q.cx + dx, q.cz + dz)) listas = false;
    if (!listas) continue;
    const c = T.celdas.get(terClave(q.cx, q.cz));
    if (c.estado === 'datos' || (c.estado === 'sin sitio' && espacioLibre() > 45000)) terrenoCargar(T, c);
  }
}
