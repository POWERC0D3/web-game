/* ---- banco de pruebas del terreno por celdas ----
   Un terreno grande hecho con el generador base (mundo/generador.js, receta «banco»: colinas, un valle, prado,
   charcas, pinos y rocas, con faroles junto a las charcas, hogueras y focos de slimes). El generador solo escribe los
   datos de una celda cuando se los piden (genCelda, la fuente del terreno: ver mundo/terreno.js); el gestor de anillos
   (mundo/terreno-anillos.js) decide cuáles tienen splats según te mueves. Así puede ser tan grande como se quiera: el
   coste depende de lo cercano. Sirve para medir y como generador de terreno base para pruebas.
   Solo existe si se pide, porque su espacio (BANCO.n splats: lo que cabe en los anillos) se suma al construir el mundo
   al que se reparte al jugar (ver mundo/espacio.js): /stream banco <lado> guarda el lado en el navegador (isla-banco) y
   recarga; /stream banco off lo quita. Se va con /tp mapa banco. */
const BANCO_LADOS = [64, 160, 640, 2000],
  BANCO_POR_CELDA = 45000; // splats que se reservan por celda (suelo 16 k, hierba ~17 k y piezas)
const BANCO = (() => {
  let c = {};
  try {
    c = JSON.parse(localStorage.getItem('isla-banco') || '{}');
  } catch (e) {}
  const lado = BANCO_LADOS.includes(c.lado) ? c.lado : 0;
  return {
    lado,
    x: Number.isFinite(c.x) ? c.x : -2000, // lejos de la isla y del mapa de prueba
    z: 0,
    y: GY,
    n: lado ? Math.min((lado / TER_CELDA) ** 2, TER_ANILLO.celdas) * BANCO_POR_CELDA : 0,
    T: null, // su terreno, mientras está generado
    hecho: false,
    celdas: lado / TER_CELDA // por lado
  };
})();

// su generador (mundo/generador.js, la receta «banco»)
BANCO.gen = genNuevo({ ...GEN_RECETAS.banco, x: BANCO.x, z: BANCO.z, y: BANCO.y, lado: BANCO.lado || 160 });
const bancoAltura = (x, z) => genAltura(BANCO.gen, x, z);
function generarBanco() {
  if (!BANCO.n) throw new Error('El banco no está reservado: /stream banco <lado> (recarga el juego).');
  const M = BANCO.lado / 2;
  BANCO.T = terrenoNuevo('banco', BANCO.x - M, BANCO.z - M, {
    fuente: (T, c) => genCelda(BANCO.gen, T, c),
    limites: [0, 0, BANCO.celdas, BANCO.celdas]
  });
  BANCO.hecho = true;
}
function quitarBanco() {
  if (BANCO.T) terrenoQuitar(BANCO.T);
  BANCO.T = null;
  BANCO.hecho = false;
}

// (solo existe si está reservado)
if (BANCO.n)
  MAPAS.banco = {
    nombre: 'Banco de terreno',
    dentro: (x, z) =>
      BANCO.n > 0 && Math.abs(x - BANCO.x) < BANCO.lado / 2 + 40 && Math.abs(z - BANCO.z) < BANCO.lado / 2 + 40,
    aparicion: () => [BANCO.x, bancoAltura(BANCO.x, BANCO.z + 1), BANCO.z + 1],
    sitios: () => {
      const q = BANCO.lado * 0.35,
        s = (dx, dz) => [BANCO.x + dx, bancoAltura(BANCO.x + dx, BANCO.z + dz) + 0.1, BANCO.z + dz];
      return { centro: s(0, 1), norte: s(0, -q), sur: s(0, q), este: s(q, 0), oeste: s(-q, 0) };
    },
    // el recorrido de /ruta: un cuadrado al 35 % del borde (como mucho, de 160 m de lado) y la diagonal de vuelta
    ruta: () => {
      const q = Math.min(BANCO.lado * 0.35, 80);
      return [
        [0, 0],
        [-q, -q],
        [q, -q],
        [q, q],
        [-q, q],
        [-q, -q],
        [0, 0]
      ].map(([dx, dz]) => [BANCO.x + dx, BANCO.z + dz]);
    },
    generar: () => generarBanco(),
    quitar: () => quitarBanco(),
    cargado: () => BANCO.hecho
  };
