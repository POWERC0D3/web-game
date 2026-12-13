// @ts-check
/* El cerebro del Custodio velado (mob de élite): qué hace y cuándo, sin dibujo (game/mundo/mob-custodio.js).
   Como el resto de compartido/mobs.js, lo usan el juego sin online y el servidor, con el mismo ctx { suelo, cerca, azar }.
   Estados (m.est, con m.t: el tiempo que lleva en él):
     duerme → despierta → acecha ⇄ ataque → recupera → acecha … → vuelve (a su sitio) → arrodilla → duerme;
     tambalea (cuando se le acaba el aguante a golpes) y muere (largo; al final 'fuera').
   Los ataques (m.ataque) duran CUS_ATAQUES[x].dur; sus momentos de golpe están en la misma tabla, y el juego los usa
   para la animación y para ver si te da (el golpe al jugador lo decide cada cliente con su personaje). */

export const CUSTODIO = {
  vida: 45,
  r: 0.55, // su radio (para separar y para chocar)
  alto: 2.7,
  despierta: 7, // a esta distancia se levanta
  olvida: 22, // más lejos de su sitio, vuelve
  v: 0.95, // andando (m/s)
  zancada: 0.85, // lo que avanza en cada paso
  giro: 1.5, // lo que gira como mucho (rad/s)
  aguante: 9, // daño seguido que aguanta antes de tambalearse
  para: 2.1 // a esta distancia deja de acercarse
};
// cada ataque: cuánto dura, cuándo deja de girar hacia ti (fija) y su golpe (un instante o una ventana)
export const CUS_ATAQUES = {
  tajo: { dur: 3.0, fija: 1.05, golpe: 1.62, alcance: 1.9, radio: 1.0, onda: 3.2 },
  barrido: { dur: 2.8, fija: 0.95, desde: 1.12, hasta: 1.46, alcance: 2.4, cerca: 0.4, arco: 1.25, alto: 0.95 },
  estocada: { dur: 2.7, fija: 0.85, desde: 0.92, hasta: 1.22, avance: 2.3, alcance: 2.4, ancho: 0.55 },
  onda: { dur: 2.5, fija: 0.5, golpe: 0.95, radio: 4.2, vel: 5.2, ancho: 0.5 }
};
export const CUS_ESTADOS = [
  'duerme',
  'despierta',
  'acecha',
  'ataque',
  'recupera',
  'vuelve',
  'arrodilla',
  'tambalea',
  'muere'
];
export const CUS_ATAQUE_N = Object.keys(CUS_ATAQUES);
export const CUS_DURA = { despierta: 3.4, arrodilla: 2.6, tambalea: 2.8, muere: 5.4 };

const TAU = Math.PI * 2,
  difAng = (/** @type {number} */ a, /** @type {number} */ b) => {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };

/** @param {any} m @param {string} est */
function cambia(m, est) {
  m.est = est;
  m.t = 0;
}
/**
 * Un paso del Custodio. Devuelve '' | 'despierta' | 'ataque' | 'fuera'.
 * @param {any} m @param {number} dt @param {import('./mobs.js').MobCtx} ctx
 */
export function pasoCustodio(m, dt, { suelo, cerca, azar }) {
  const p = m.pos,
    C = CUSTODIO;
  m.t = (m.t || 0) + dt;
  m.v = 0;
  const J = cerca(p[0], p[2]),
    aCasa = Math.hypot(p[0] - m.casa[0], p[2] - m.casa[2]);
  let ev = '';
  // girar hacia un ángulo, como mucho «max» rad/s
  const girar = (/** @type {number} */ obj, /** @type {number} */ max) => {
    const d = difAng(obj, m.giro);
    m.giro += Math.max(-max * dt, Math.min(max * dt, d));
    return Math.abs(d);
  };
  // andar hacia un punto (sin salirse del suelo ni subir paredes)
  const andar = (/** @type {number} */ ox, /** @type {number} */ oz, /** @type {number} */ v) => {
    const dx = ox - p[0],
      dz = oz - p[2],
      d = Math.hypot(dx, dz);
    if (d < 0.05) return d;
    // si algo le corta el paso (un poste, una roca), lo rodea: prueba a un lado y a otro, cada vez más abierto
    const libre = (/** @type {number} */ g) => {
      const s = suelo(p[0] + Math.sin(g) * 0.7, p[2] + Math.cos(g) * 0.7, p[1] + 0.5);
      return s !== null && s < p[1] + 0.35;
    };
    let obj = Math.atan2(dx, dz);
    if (!libre(obj)) {
      const lado = m.rodea || 1;
      for (const da of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8])
        if (libre(obj + da * lado)) {
          obj += da * lado;
          m.rodea = Math.sign(da * lado);
          break;
        }
    }
    const ang = girar(obj, C.giro);
    // de lado o de espaldas casi no avanza: primero se vuelve
    const k = Math.max(0, Math.cos(Math.min(ang, Math.PI / 2))) ** 2,
      st = Math.min(d, v * k * dt),
      nx = p[0] + Math.sin(m.giro) * st,
      nz = p[2] + Math.cos(m.giro) * st,
      s = suelo(nx, nz, p[1] + 0.5);
    if (s !== null && s < p[1] + 0.35) {
      p[0] = nx;
      p[2] = nz;
      m.v = st / (dt || 1);
      m.fase = (m.fase || 0) + st / C.zancada;
    }
    return d;
  };
  const dirJ = J ? Math.atan2(J.x - p[0], J.z - p[2]) : m.giro;
  switch (m.est) {
    case 'duerme':
      if (J && J.d < C.despierta) {
        cambia(m, 'despierta');
        ev = 'despierta';
      }
      break;
    case 'despierta':
      if (m.t > CUS_DURA.despierta * 0.6 && J) girar(dirJ, C.giro * 0.5);
      if (m.t >= CUS_DURA.despierta) cambia(m, 'acecha');
      break;
    case 'acecha': {
      if (!J || aCasa > C.olvida || J.d > C.olvida) {
        cambia(m, 'vuelve');
        break;
      }
      const ang = Math.abs(difAng(dirJ, m.giro)),
        A = elegirAtaque(m, J.d, ang, azar);
      if (A) {
        m.ataque = A;
        m.ataques = ((m.ataques || 0) + 1) % 256;
        cambia(m, 'ataque');
        ev = 'ataque';
      } else if (J.d > C.para) andar(J.x, J.z, C.v);
      else girar(dirJ, C.giro);
      break;
    }
    case 'ataque': {
      const A = CUS_ATAQUES[/** @type {keyof typeof CUS_ATAQUES} */ (m.ataque)];
      if (J && m.t < A.fija) girar(dirJ, C.giro * 0.7);
      // la estocada avanza de golpe; el tajo, un paso corto al bajar
      if (m.ataque === 'estocada' && 'avance' in A && m.t > A.desde - 0.05 && m.t < A.hasta) {
        const v = A.avance / (A.hasta - A.desde + 0.05),
          nx = p[0] + Math.sin(m.giro) * v * dt,
          nz = p[2] + Math.cos(m.giro) * v * dt,
          s = suelo(nx, nz, p[1] + 0.5);
        if (s !== null && s < p[1] + 0.35 && !(J && J.d < 1.1)) {
          p[0] = nx;
          p[2] = nz;
        }
      }
      if (m.t >= A.dur) {
        cambia(m, 'recupera');
        m.espera = 0.7 + azar() * 0.7;
      }
      break;
    }
    case 'recupera':
      if (J) girar(dirJ, C.giro * 0.6);
      if (m.t >= (m.espera || 1)) cambia(m, 'acecha');
      break;
    case 'tambalea':
      if (m.t >= CUS_DURA.tambalea) cambia(m, 'acecha');
      break;
    case 'vuelve':
      if (J && J.d < C.despierta && aCasa < C.olvida * 0.8) {
        cambia(m, 'acecha');
        break;
      }
      if (andar(m.casa[0], m.casa[2], C.v) < 0.3) {
        m.vida = m.vidaMax;
        m.aguante = C.aguante;
        cambia(m, 'arrodilla');
      }
      break;
    case 'arrodilla':
      girar(m.giroCasa ?? m.giro, C.giro * 0.5);
      if (J && J.d < C.despierta * 0.7) cambia(m, 'despierta');
      else if (m.t >= CUS_DURA.arrodilla) cambia(m, 'duerme');
      break;
    case 'muere':
      if (m.t >= CUS_DURA.muere) return 'fuera';
      break;
    default:
      cambia(m, 'duerme');
  }
  // el suelo
  const s = suelo(p[0], p[2], p[1] + 0.5);
  if (s !== null) p[1] = s;
  if (p[1] < -200) return 'fuera';
  m.inmune = Math.max(0, (m.inmune || 0) - dt);
  return ev;
}
/** @param {any} m @param {number} d @param {number} ang @param {() => number} azar */
function elegirAtaque(m, d, ang, azar) {
  const ult = m.ataque,
    rep = (/** @type {string} */ a) => (a === ult ? 0.35 : 1);
  if (d < 3.0 && ang > 1.9) return 'onda'; // detrás o muy de lado: clava la espada y suelta la onda
  if (ang > 0.55) return '';
  if (d < 2.5) {
    const pt = 0.55 * rep('tajo'),
      pb = 0.45 * rep('barrido');
    return azar() * (pt + pb) < pt ? 'tajo' : 'barrido';
  }
  if (d < 2.8) return azar() < 0.5 * rep('barrido') ? 'barrido' : '';
  if (d < 5.2 && azar() < dtProb(m)) return 'estocada';
  return '';
}
// (que la estocada no salga siempre en cuanto entras en su distancia: más o menos una vez cada 1,5 s)
const dtProb = (/** @type {any} */ m) => (m.ataque === 'estocada' ? 0.004 : 0.012);

/**
 * Un golpe al Custodio: le quita aguante (no vida: eso es de quien lo lleve) y, si se le acaba, se tambalea. Dormido,
 * se despierta. Devuelve el evento ('' | 'tambalea' | 'despierta').
 * @param {any} m @param {number} dano
 */
export function golpeCustodio(m, dano) {
  if (m.est === 'muere') return '';
  if (m.est === 'duerme' || m.est === 'arrodilla') {
    cambia(m, 'despierta');
    return 'despierta';
  }
  if (m.est === 'despierta' || m.est === 'tambalea') return ''; // (levantándose o ya tambaleándose, no cuenta)
  m.aguante = (m.aguante ?? CUSTODIO.aguante) - dano;
  if (m.aguante <= 0) {
    m.aguante = CUSTODIO.aguante;
    cambia(m, 'tambalea');
    return 'tambalea';
  }
  return '';
}
/** @param {any} m */
export function muereCustodio(m) {
  cambia(m, 'muere');
}
