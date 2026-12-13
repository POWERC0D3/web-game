/* ================= técnicas extra (prueba): partículas propias, dos campos de fuerza más (u_f4, u_f5) y 13 habilidades ================= */
// ABX: lo que tiene en marcha el que lanza (combate/lanzador.js): el tuyo (ABX_YO) o, un momento, el de otro del online
const abxNuevo = () => ({
  hold: null,
  holdT: 0,
  comet: 0,
  cdir: [0, 1],
  shadow: 0,
  phoenix: 0,
  storm: 0,
  stormT: 0,
  cd: {}, // (cuándo acaba la recarga de cada una)
  cdT: {}, // (cuánto dura: para la barra de habilidades)
  proj: [],
  geys: [],
  meteors: [],
  f4: [0, 0, 0, 0],
  f4d: [0, 0, 0, 0],
  f5: [0, 0, 0, 0],
  f5d: [0, 0, 0, 0],
  p4: null,
  p5: null
});
let ABX = abxNuevo();
const ABX_YO = ABX;
const FXP = {
  n: 640,
  fase: -1, // >= 0: todas las partículas que se creen comparten esta fase (grupos que se mueven juntos, como las notas)
  life: null,
  st: null,
  free: [[], [], []],
  rad: [0.028, 0.055, 0.1], // radio de cada tamaño (el de las bolitas que pone el mundo al construirse)
  gy: -99, // altura del suelo para las que rebotan o salpican (la pone el personaje cada fotograma)
  tag: 0, // etiqueta de las que se crean ahora (para poder apagarlas luego con fxApagar)
  tiers: [
    [0, 360],
    [360, 560],
    [560, 640]
  ]
};
function fxInit() {
  FXP.life = new Float32Array(FXP.n);
  FXP.st = Array.from({ length: FXP.n }, () => ({
    x: 0,
    y: -99,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    max: 1,
    cols: [39],
    g: 0,
    drag: 0,
    dens: 2.6,
    mo: 0,
    r: 0.028,
    a: 0,
    b: 0,
    age: 0,
    ph: 0,
    gy: -99,
    tag: 0,
    cx: 0,
    cz: 0,
    rad: 0,
    ang: 0
  }));
}
// spawn: p posición, v velocidad, life segundos, cols colores de la paleta a lo largo de la vida, tier 0/1/2 (tamaño), g gravedad, drag
