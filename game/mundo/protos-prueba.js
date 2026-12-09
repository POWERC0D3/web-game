/* ---- prototipos del mapa de prueba: farolas, bombillas, esferas y cubos de referencia ----
   Se hacen con las mismas piezas que el resto del mapa (mpCaja, mpEsfera: caras con el tono del sol), pero en vez de
   escribirse en MAPA_POOL van a una lista (mpLista) y salen como prototipos crudos: así se ponen como entidades y se
   pueden elegir, mover y copiar en el editor. El origen es el centro del pie, en el suelo. */
function mpProto(nombre, cat, hacer, opc = {}) {
  proto(
    nombre,
    cat,
    () => {
      mpLista = [];
      try {
        hacer();
        return mpLista;
      } finally {
        mpLista = null;
      }
    },
    { crudo: true, ...opc }
  );
}
const PRUEBA_LUZ = [59, 31, 60, 49];
// la farola del centro y el farol pequeño de la zona de objetos: un poste de madera con una bola que brilla
mpProto('farola', 'decoración', () => {
  mpCaja(-0.08, 0.08, 0, 1.1, -0.08, 0.08, MP.madera, { paso: 0.08 });
  mpEsfera(0, 1.22, 0, 0.1, PRUEBA_LUZ, { em: true, paso: 0.04 });
});
mpProto('farol', 'decoración', () => {
  mpCaja(-0.05, 0.05, 0, 0.9, -0.05, 0.05, MP.madera, { paso: 0.06 });
  mpEsfera(0, 0.98, 0, 0.08, PRUEBA_LUZ, { em: true, paso: 0.03 });
});
// bombillas de color sobre un palo de piedra
for (const [n, r] of [
  ['roja', [26, 27, 30]],
  ['verde', [11, 13, 33]],
  ['azul', [42, 56, 34]]
])
  mpProto(`bombilla_${n}`, 'decoración', () => {
    mpCaja(-0.05, 0.05, 0, 0.6, -0.05, 0.05, MP.piedra, { paso: 0.06 });
    mpEsfera(0, 0.72, 0, 0.12, r, { em: true, paso: 0.04 });
  });
// esferas de 0,4 de radio de tres materiales (piedra, azul y una que brilla)
for (const [n, r, em] of [
  ['piedra', MP.piedra, false],
  ['azul', [3, 56, 57, 39], false],
  ['luz', PRUEBA_LUZ, true]
])
  mpProto(`esfera_${n}`, 'forma', () => mpEsfera(0, 0.4, 0, 0.4, r, { em }), { choque: { r: 0.4 } });
// cubos de referencia de 0,25, 0,5, 1 y 2
for (const [n, s, r] of [
  ['025', 0.25, [31, 32]],
  ['05', 0.5, [12, 13, 33]],
  ['1', 1, [42, 56, 34]],
  ['2', 2, [35, 61, 36, 62]]
])
  mpProto(`cubo_${n}`, 'forma', () => mpCaja(-s / 2, s / 2, 0, s, -s / 2, s / 2, r));
PROTO_CATS.push('forma');
