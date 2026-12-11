/* ---- capas: ajustes de aspecto para entidades concretas ----
   Cada entidad está en una capa (0–15). La 0 es la normal y no cambia nada. Las demás tiñen, dan brillo, vuelven
   transparente u ocultan, y pueden latir (el resaltado de «seleccionada» del editor, el golpe de un mob). Cambiar la
   capa de una entidad no la recoloca: solo reescribe el número de capa, que va en el dato de tipo de cada splat
   (bits 16–19); el shader lee aquí los ajustes (u_capas, 2 vec4 por capa). /appearance los enseña y los cambia; /entity layer n
   pone en una capa la entidad más cercana. Cambiar una: capaPoner(n, { tinte, cuanto, brillo, opacidad, pulso }). */
const CAPAS = [];
const CAPA_NORMAL = { nombre: '', tinte: [1, 1, 1], cuanto: 0, brillo: 1, opacidad: 1, pulso: 0 };
for (let n = 0; n < 16; n++) CAPAS.push({ ...CAPA_NORMAL, nombre: n ? 'libre ' + n : 'normal' });
// las que ya tienen uso
Object.assign(CAPAS[1], { nombre: 'seleccionada', tinte: [1, 0.85, 0.45], cuanto: 0, brillo: 1.45, pulso: 0.08 });
Object.assign(CAPAS[2], { nombre: 'golpe', tinte: [1, 1, 1], cuanto: 0.8, brillo: 1.3 });
Object.assign(CAPAS[3], { nombre: 'fantasma', opacidad: 0.2 });
Object.assign(CAPAS[4], { nombre: 'oculta', opacidad: 0 });
const CAPAS_U = new Float32Array(128);
function capasSubir() {
  CAPAS.forEach((c, n) => {
    CAPAS_U.set([...c.tinte, c.cuanto, c.brillo, c.opacidad, c.pulso, 0], n * 8);
  });
}
function capaPoner(n, cambio) {
  if (!(n >= 1 && n <= 15)) throw new Error('Las capas van de 1 a 15 (la 0 es la normal y no se cambia).');
  Object.assign(CAPAS[n], cambio);
  capasSubir();
  return CAPAS[n];
}
capasSubir();
