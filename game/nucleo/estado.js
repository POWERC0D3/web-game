/* ======================= juego ======================= */
const canvas = document.getElementById('v');
let renderer;
try {
  renderer = createRenderer(canvas, {
    toolkit: { KIT: K, PixelLook: PL },
    contextAttributes: { powerPreference: 'high-performance' } // en portátiles con dos gráficas, la dedicada
  });
} catch (e) {
  const sinGl =
    'Este navegador no tiene WebGL2 activo, y el motor lo necesita. Prueba en Chrome, Edge o Safari actualizados con la aceleración por hardware encendida.';
  if (globalThis.CARGA) globalThis.CARGA.error(sinGl);
  else document.getElementById('load').textContent = sinGl;
  throw e;
}

let G;
const hero = {
  x: 0.4,
  y: GY,
  z: 2.2,
  vx: 0,
  vz: 0,
  vy: 0,
  face: Math.PI,
  ground: true,
  phase: 0,
  cape: 0,
  bob: 0,
  lastStep: 0
};
/* Los jugadores de la zona, por id: tú (yo, que es el mismo objeto que hero) y, con el online, los demás (con x, y, z,
   como hero). El código nuevo que tenga que ver con varios jugadores usa jugadores; el de siempre sigue con hero. */
const yo = 'yo',
  jugadores = new Map([[yo, hero]]);
// el jugador más cercano a (x, z) en horizontal, en el mismo mapa si se dice: { j, id, d } (o null si no hay ninguno)
function jugadorCerca(x, z, mapa = null) {
  let mejor = null;
  for (const [id, j] of jugadores) {
    if (mapa && mapaEn(j.x, j.z) !== mapa) continue;
    const d = Math.hypot(j.x - x, j.z - z);
    if (!mejor || d < mejor.d) mejor = { j, id, d };
  }
  return mejor;
}
const ZMIN = 0.3,
  ZMAX = 1.5,
  ZFOCUS = ZMAX * 0.8, // el zoom empieza un 20 % por debajo del máximo alejamiento
  // primer plano: por debajo de este zoom el fondo se desenfoca y, como con el mapa, la cámara se coloca sola (ZMIN)
  ZCERCA = 0.65;
const MAP = { on: false, k: 0, e: 0, t: 0, lastE: -1 }; // mapa: al alejar del todo, la cámara sube y ves todas las islas en miniatura
let RC = { yaw: 0, pitch: 0.66, dist: 9.6, tx: 0, ty: 0, tz: 0 };
const ZSTART = 1.32; // se empieza un poco más lejos (el rango sigue siendo el mismo)
const cam = {
  yaw: 0,
  yawT: 0,
  pitch: 0.66,
  pitchT: 0.66,
  dist: 9.6 * ZSTART,
  distT: 9.6,
  tx: 0.4,
  ty: 0.5,
  tz: 2.6,
  view: 0,
  zoom: ZSTART
};
const VIEWS = [{ pitch: 0.66, dist: 9.6 }];
const keys = new Set();
let joy = null,
  jx = 0,
  jy = 0,
  rotHeld = 0,
  jumpQ = false;
let DBG = {};
try {
  DBG = JSON.parse(guardadoLeer('dbg') || '{}');
} catch (e) {}
const smooth01 = x => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const GFX = {
  dof: true,
  res: 0, // 0 = automática según el zoom (ver resAuto en bucle.js); 250 / 300 / 350 / 400 = fija
  radius: 35, // distancia de carga de la isla en la que estás (aparece a tu alrededor)
  pop: 18, // distancia a la que las demás islas suben enteras
  outline: 60, // hasta qué distancia de la cámara se dibuja el contorno (el fondo de profundidad del motor)
  rain: true,
  wind: true,
  clouds: true,
  lights: true,
  sort: 3,
  sol: true,
  prado: true,
  perales: true,
  capaMago: true,
  giroEstable: true,
  giroVertical: true,
  giroPreciso: true,
  rejillaLocal: true,
  destellos: true,
  nucleos: false,
  pares: false,
  colorEstable: false,
  prof: false
};
try {
  const g4 = guardadoLeer('gfx4');
  if (g4) Object.assign(GFX, JSON.parse(g4));
  else {
    Object.assign(GFX, JSON.parse(guardadoLeer('gfx3') || '{}'));
    GFX.res = 0;
  }
} catch (e) {}
if (+GFX.res === 200) GFX.res = 250;
if (![0, 250, 300, 350, 400].includes(+GFX.res)) GFX.res = 0;
try {
  // la resolución automática es la de por defecto: quien tenía una fija guardada pasa a automática una vez
  if (!guardadoLeer('resauto2')) {
    GFX.res = 0;
    guardadoPoner('resauto2', '1');
  }
} catch (e) {}
if (!(GFX.radius >= 4 && GFX.radius <= 60)) GFX.radius = 35;
if (!(GFX.pop >= 6 && GFX.pop <= 32)) GFX.pop = 18;
if (GFX.gradual === undefined) GFX.gradual = true;
// el reloj del juego: avanza con la velocidad (/timescale) y se para en pausa (/pause). La cámara y la interfaz
// siguen con el tiempo real, para responder aunque esté parado
const TIEMPO = { escala: 1, pausa: false, reloj: 0 };
// aparecer poco a poco: el mundo sale a tu alrededor hasta este radio (999 = apagado, todo entero). /renderdistance on|off
// (durante la entrada al mundo crece desde 1: ver ENTRADA en nucleo/carga.js)
// (entero: sin lo de la entrada; así el terreno por celdas tiene ya cargado lo que se irá viendo)
// (un mapa de arte puede pedir su propio radio mientras estás en él: ZONA_VISTA.radio, de mundo/mapas-arte.js)
const ZONA_VISTA = { radio: 0 };
const radioCarga = (entero = false) => {
  const r = ZONA_VISTA.radio || (GFX.gradual === false || GFX.radius >= 99 ? 999 : GFX.radius);
  return ENTRADA.fase && r < 999 && !entero ? Math.min(r, ENTRADA.r) : r;
};
if (!(GFX.outline >= 14 && GFX.outline <= 120)) GFX.outline = 60;
try {
  if (!guardadoLeer('rad35')) {
    GFX.radius = 35;
    guardadoPoner('rad35', '1');
  }
} catch (e) {}
const BAND = 2.2;
const COLL = [
  { box: [C[0] - 1.62, C[0] + 1.62, C[2] - 1.62, C[2] - 1.18], top: 2.9 },
  ...Array.from({ length: 8 }, (_, k) => {
    const z0 = -1.22 + k * 0.284,
      z1 = z0 + 0.284;
    return {
      box: [C[0] - 1.78, C[0] - 1.42, C[2] + z0, C[2] + z1],
      top: GY + Math.max(WALL_L(z0), WALL_L(z1), WALL_L((z0 + z1) / 2))
    };
  }),
  ...Array.from({ length: 5 }, (_, k) => {
    const z0 = -1.22 + k * 0.24,
      z1 = z0 + 0.24;
    return {
      box: [C[0] + 1.42, C[0] + 1.78, C[2] + z0, C[2] + z1],
      top: GY + Math.max(WALL_R(z0), WALL_R(z1), WALL_R((z0 + z1) / 2))
    };
  }).filter(c => c.top > GY + 0.05),
  ...COLS.map(([x, z, h]) => ({ c: [C[0] + x, C[2] + z, 0.2], top: GY + h + 0.05 })),
  { box: [C[0] - 0.5, C[0] + 0.5, C[2] - 1.18, C[2] - 0.68], top: GY + 0.56 },
  { c: [T[0], T[2], 0.5], top: GY + 0.62 },
  ...TREES.map(([x, z]) => ({ c: [x, z, 0.22], top: 9 }))
];
