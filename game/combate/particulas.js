/* ================= técnicas extra (prueba): partículas propias, dos campos de fuerza más (u_f4, u_f5) y 13 habilidades ================= */
const ABX = {
  hold: null,
  holdT: 0,
  comet: 0,
  cdir: [0, 1],
  shadow: 0,
  phoenix: 0,
  storm: 0,
  stormT: 0,
  cd: {},
  proj: [],
  geys: [],
  meteors: [],
  f4: [0, 0, 0, 0],
  f4d: [0, 0, 0, 0],
  f5: [0, 0, 0, 0],
  f5d: [0, 0, 0, 0],
  p4: null,
  p5: null
};
const FXP = {
  n: 640,
  life: null,
  st: null,
  free: [[], [], []],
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
    dens: 2.6
  }));
}
// spawn: p posición, v velocidad, life segundos, cols colores de la paleta a lo largo de la vida, tier 0/1/2 (tamaño), g gravedad, drag
