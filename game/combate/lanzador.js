/* ---- quién lanza: las habilidades y los ataques se escriben para «el que lanza» ----
   - LZ es su cuerpo (posición, giro, velocidad…) y ABX, ATK y HOL lo que tiene en marcha (combate/particulas.js,
     ataques.js y purpura-hueco.js). Casi siempre es tu personaje: hero, ABX_YO, ATK_YO y HOL_YO.
   - Cada jugador del online que lanza algo tiene su propio juego (lzNuevo), y lzComo(c, fn) lo pone en su sitio
     mientras se lanza o se actualiza lo suyo (red/habilidades-red.js). Así lo que hacen es exactamente lo que harías
     tú: las mismas funciones, partículas, sonidos y destellos, con sus reservas de splats (G.lzReservas, LZ_RESERVAS a
     la vez) y con el sonido y los destellos más flojos cuanto más lejos (LZ_K).
   - Lo que es de tu partida solo pasa cuando lanzas tú (lzYo()): golpes a los mobs, estamina, recargas, avisos a la
     red y tu cuerpo medio invisible. */
let LZ = hero,
  LZ_K = 1;
const LZ_RESERVAS = 4;
const lzYo = () => LZ === hero;

function lzNuevo() {
  return {
    lz: {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      face: 0,
      ground: true,
      gliding: false,
      flip: 0,
      roll: 0,
      rollDir: [0, 1],
      dashFx: 0,
      obj: null, // (a dónde apunta: su objetivo; combate/objetivo.js)
      rid: 0 // (su id corto en la sala: así sus proyectiles no se paran en él)
    },
    abx: abxNuevo(),
    atk: atkNuevo(),
    hol: holNuevo(),
    snd: { ch: null, vx: null }, // (la carga y el torbellino, sonidos que duran: los suyos)
    res: null, // su reserva de splats (de G.lzReservas), o null si no queda ninguna libre
    k: 1
  };
}
function lzComo(c, fn) {
  const antes = [LZ, LZ_K, ABX, ATK, HOL, G.atk0, G.hp0, Snd.ch, Snd.vx, Snd.k];
  LZ = c.lz;
  LZ_K = Snd.k = c.k;
  ABX = c.abx;
  ATK = c.atk;
  HOL = c.hol;
  G.atk0 = c.res ? c.res.atk0 : -1;
  G.hp0 = c.res ? c.res.hp0 : -1;
  Snd.ch = c.snd.ch;
  Snd.vx = c.snd.vx;
  try {
    return fn();
  } finally {
    c.snd.ch = Snd.ch;
    c.snd.vx = Snd.vx;
    [LZ, LZ_K, ABX, ATK, HOL, G.atk0, G.hp0, Snd.ch, Snd.vx, Snd.k] = antes;
    // la sacudida de la cámara y el borrado del púrpura (uno para todos, en la GPU): también por los demás
    HOL.shake = Math.max(HOL.shake, c.hol.shake * c.k);
    if (c.hol.f3d[2] > 0 && !(HOL.f3d[2] > 0)) {
      HOL.f3 = c.hol.f3;
      HOL.f3d = c.hol.f3d;
    }
  }
}
// ¿tiene algo en marcha?
function lzActivo(c) {
  const A = c.abx,
    K = c.atk,
    H = c.hol,
    L = c.lz;
  return !!(
    A.conjuros?.length ||
    A.relampago ||
    A.hold ||
    A.comet > 0 ||
    A.shadow > 0 ||
    A.phoenix > 0 ||
    A.storm > 0 ||
    A.proj.length ||
    A.geys.length ||
    A.meteors.length ||
    A.grap ||
    A.boom ||
    A.fball ||
    A.roots ||
    A.nova ||
    A.leaf ||
    A.sing ||
    K.lDown ||
    K.rDown ||
    K.vortex > 0 ||
    K.lunge > 0 ||
    G.now - K.slash < 0.8 ||
    H.on ||
    H.q ||
    H.e ||
    H.red ||
    H.blue ||
    L.flip > 0 ||
    L.roll > 0 ||
    L.dashFx > 0
  );
}
// una reserva de splats libre para él (si queda)
function lzReservar(c) {
  if (c.res) return;
  c.res = (G.lzReservas || []).find(r => r.libre) || null;
  if (c.res) c.res.libre = false;
}
// ya no tiene nada: callar lo que dura, vaciar y devolver su reserva
function lzSoltar(c) {
  lzComo(c, () => {
    if (ATK.lDown) Snd.charge(false);
  });
  const vx = c.snd.vx;
  if (vx && Snd.ctx) {
    const t = Snd.ctx.currentTime;
    vx.gain.setTargetAtTime(0, t, 0.1);
    for (const n of vx.fuentes || []) n.stop(t + 0.5);
  }
  c.snd.vx = null;
  if (!c.res) return;
  const D = G.D,
    tramos = [
      [c.res.atk0, 180],
      [c.res.hp0, TOTAL_N]
    ];
  for (const [i0, n] of tramos) {
    for (let i = i0; i < i0 + n; i++) D[i * 16 + 3] = 0;
    for (let r = i0 >> 9; r <= (i0 + n - 1) >> 9; r++) G.stage.rows[r] = 1;
  }
  c.res.libre = true;
  c.res = null;
}
