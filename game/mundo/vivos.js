/* ---- lo vivo del mundo: luces, sonidos y focos de mobs que se ponen y se quitan al jugar ----
   La isla tiene sus luces y sonidos fijos; esto es lo que traen las celdas del terreno al cargarse (mundo/terreno-vivo.js)
   y las entidades cuyo prototipo da luz o suena (opc.luz, opc.sonido: ver entVivos en entidades.js). Cada cosa se apunta
   aquí y se quita cuando su celda o su entidad se va, así que lo que hay depende de lo cercano, no del tamaño del mundo.
   - Luces: el shader solo tiene sitio para 12 (u_styL); estiloLuces (visual/estilo.js) junta las de la isla con las
     de aquí que estén cerca (vivosLuces) y se queda con las 12 más cercanas a lo que se mira.
   - Sonidos: cada clase (VIVO_CLASES) suena con la fuerza de la fuente más cercana; ver Snd.update (audio/sonido.js).
   - Focos de mobs: hacen aparecer hasta max mobs de un tipo a su alrededor y reponen los que mueren (terFocosPaso). */
const VIVOS = { luces: new Set(), sonidos: new Set(), focos: new Set() };
const VIVO_CLASES = ['agua', 'fuego'];
// una luz en p: r (alcance), color [r, g, b] (0–1), k (fuerza), haz (cuelga: con rayo de luz en la niebla), parpadeo
function vivoLuz(p, { r = 2, color = [1, 0.78, 0.5], k = 1, haz = false, parpadeo = 0 } = {}) {
  const l = { p: [...p], r, color, k, haz, parpadeo, fase: Math.random() * 9, de: 'luces' };
  VIVOS.luces.add(l);
  return l;
}
// un sonido en p de una clase de VIVO_CLASES; suena del todo a menos de r·0,2 y nada a más de r
function vivoSonido(p, { clase = 'agua', r = 6, vol = 1 } = {}) {
  if (!VIVO_CLASES.includes(clase)) throw new Error(`No hay sonidos «${clase}». Hay: ${VIVO_CLASES.join(', ')}.`);
  const s = { p: [...p], clase, r, vol, de: 'sonidos' };
  VIVOS.sonidos.add(s);
  return s;
}
function vivoQuitar(v) {
  if (v) VIVOS[v.de].delete(v);
}
// las luces a menos de R de (x, z), como las de estiloLuces: [x, y, z, r, color, k, haz] (t: el reloj, para el parpadeo:
// lento, como el de los farolillos; rápido haría saltar de color la imagen con paleta y tramado)
function vivosLuces(x, z, t, R = 30) {
  const L = [];
  for (const l of VIVOS.luces) {
    const dx = l.p[0] - x,
      dz = l.p[2] - z;
    if (dx * dx + dz * dz > R * R) continue;
    const fl =
      l.parpadeo && !ESTILO.calma.on
        ? 1 - l.parpadeo * (0.5 + 0.5 * Math.sin(t * 1.9 + l.fase) * Math.sin(t * 0.83 + l.fase))
        : 1;
    L.push([l.p[0], l.p[1], l.p[2], l.r, l.color, l.k * fl, l.haz]);
  }
  return L;
}
// cuánto suena cada clase en (x, y, z): la fuente más fuerte de cada una (0–1 por su volumen)
function vivosSonidos(x, y, z) {
  const v = {};
  for (const c of VIVO_CLASES) v[c] = 0;
  for (const s of VIVOS.sonidos) {
    const d = Math.hypot(s.p[0] - x, (s.p[1] - y) * 0.5, s.p[2] - z);
    if (d >= s.r) continue;
    const f = s.vol * smooth(s.r, s.r * 0.2, d);
    if (f > v[s.clase]) v[s.clase] = f;
  }
  return v;
}
