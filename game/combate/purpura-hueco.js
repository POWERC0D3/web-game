/* ---- técnicas: Q = rojo (inversión: repele y revienta lo que toca), E = azul (atracción: absorbe y aplasta hacia un punto),
   Q + E mantenidas a la vez = púrpura hueco (la esfera que borra todo a su paso). Lo que se mueve o se borra lo hace la GPU (campo u_f3). ---- */
const holNuevo = () => ({
  on: false,
  t: 0,
  dir: [0, 1],
  a: [0, 0, 0],
  head: [0, 0, 0],
  R: 1.05,
  f3: [0, 0, 0, 0],
  f3d: [0, 0, 0, 0],
  lastHum: 0,
  qT: 0,
  eT: 0,
  q: false,
  e: false,
  red: null,
  blue: null,
  flashT: -9,
  shake: 0,
  from: [
    [0, 0, 0],
    [0, 0, 0]
  ]
});
// el del que lanza (combate/lanzador.js): el tuyo (HOL_YO) o, un momento, el de otro jugador del online
let HOL = holNuevo();
const HOL_YO = HOL;
const HP_CH = 0.6,
  HP_GO = 5.4,
  HP_HOLD = 2.4,
  HP_END = 1.6,
  HP_SPEED = 1.5;
const TOTAL_N = 800;
function techKey(code, down) {
  if (menuOpen || (down && (planeoForzado() || VIDA.muerto))) return;
  if (down && code === 'KeyX' && EQUIP.X && EQUIP.X !== 'purple') {
    castUlt(EQUIP.X);
    return;
  }
  if (down && code === 'KeyQ' && EQUIP.Q && EQUIP.Q !== 'red') {
    castMagic(EQUIP.Q);
    return;
  }
  if (down && code === 'KeyE' && EQUIP.E && EQUIP.E !== 'blue') {
    castMagic(EQUIP.E);
    return;
  }
  if ((code === 'KeyQ' && EQUIP.Q !== 'red') || (code === 'KeyE' && EQUIP.E !== 'blue')) return;
  if (code === 'KeyX' && down && EQUIP.X) {
    if (purpleReady()) {
      const f = fwd();
      HOL.from = [handPt(-1, f), handPt(1, f)];
      purpleStart();
    }
    return;
  }
  if (code === 'KeyQ' && !EQUIP.Q) return;
  if (code === 'KeyE' && !EQUIP.E) return;
  if (code === 'KeyQ') {
    if (down && !HOL.q) {
      orbeCargar('q', true);
      habAviso('red', 'cargar');
    } else if (!down && HOL.q) {
      orbeCargar('q', false);
      if (!(!HOL.on && HOL.qT > 0.04 && fireRed())) habAviso('red', 'soltar');
    }
  }
  if (code === 'KeyE') {
    if (down && !HOL.e) {
      orbeCargar('e', true);
      habAviso('blue', 'cargar');
    } else if (!down && HOL.e) {
      orbeCargar('e', false);
      if (!(!HOL.on && HOL.eT > 0.04 && fireBlue())) habAviso('blue', 'soltar');
    }
  }
}
// el orbe en la mano mientras mantienes Q (rojo) o E (azul)
function orbeCargar(k, on) {
  HOL[k] = on;
  if (on) HOL[k + 'T'] = 0;
}
const handPt = (sx, f) => {
  const side = [f[1], -f[0]];
  return [LZ.x + side[0] * 0.36 * sx + f[0] * 0.2, LZ.y + 0.48, LZ.z + side[1] * 0.36 * sx + f[1] * 0.2];
};
function fireRed() {
  // rojo: sale disparado de la mano derecha y estalla repeliéndolo todo
  if (!manaOk(ABIL.red.mana)) return false;
  HOL.q = false;
  const f = fwd();
  HOL.red = { p: handPt(-1, f), d: f, t: 0, boom: -1, apunta: !!LZ.obj };
  habAviso('red');
  Snd.burst(700, 0.18, 0.12, 'bandpass');
  Snd.tone(500, 900, 0.15, 0.03, 'square');
  return true;
}
function fireBlue() {
  // azul: aparece delante y lo atrae todo hacia su centro, aplastándolo
  if (!manaOk(ABIL.blue.mana)) return false;
  HOL.e = false;
  fwd(); // (mirando al objetivo, si lo hay: aparece en él si está a menos de 7 m)
  const [bx, bz] = objDestino(2.3, 7),
    o = LZ.obj,
    by = o && Math.hypot(o[0] - bx, o[2] - bz) < 0.1 ? o[1] : LZ.y + 0.55;
  HOL.blue = { p: [bx, by, bz], t: 0 };
  habAviso('blue');
  Snd.tone(900, 180, 0.6, 0.04, 'sine');
  Snd.burst(300, 0.7, 0.12, 'lowpass');
  return true;
}
function purpleReady(quiet) {
  // que no esté ya en marcha ni recargándose, y que haya maná
  if (Snd.ctx && Snd.ctx.state !== 'running') Snd.ctx.resume?.();
  if (!HOL.on && G.now >= (HOL.cd || 0) && manaHay(ABIL.purple.mana, quiet)) return true;
  if (!quiet && G.now - (HOL.fizz || -9) > 0.4) {
    HOL.fizz = G.now;
    Snd.tone(300, 150, 0.15, 0.03, 'square');
  }
  return false;
}
function purpleStart() {
  HOL.on = true;
  HOL.t = 0;
  HOL.cd = G.now + HP_CH + HP_GO + 1.5;
  HOL.cdT = HP_CH + HP_GO + 1.5; // (para la barra de habilidades)
  if (lzYo()) manaPagar(ABIL.purple.mana);
  HOL.dir = fwd();
  HOL.pend = clamp(objPend([LZ.x, LZ.y + 0.55, LZ.z]), -0.6, 0.6); // (inclinado hacia el objetivo, poco: es enorme)
  HOL.q = HOL.e = false;
  habAviso('purple');
  HOL.red = HOL.blue = null;
  if (lzYo()) ST.wait = 0.8;
  Snd.tone(160, 900, 0.6, 0.06, 'sawtooth');
  Snd.tone(2000, 6000, 0.6, 0.015, 'triangle');
  Snd.burst(5000, 0.6, 0.04, 'highpass', true);
}
function purpleBoom() {
  // la fusión: golpe grave, crujido, acorde que se rompe y un silencio
  HOL.flashT = performance.now();
  HOL.shake = 1;
  Snd.tone(95, 26, 1.8, 0.3, 'sine', false);
  Snd.burst(180, 1.4, 0.55, 'lowpass');
  Snd.burst(3200, 0.22, 0.3, 'bandpass');
  for (const fq of [110, 138.6, 164.8, 207.7]) Snd.tone(fq, fq * 0.5, 2.2, 0.035, 'sawtooth');
  Snd.tone(4200, 1200, 0.9, 0.02, 'triangle', true);
  setTimeout(() => Snd.burst(60, 2.5, 0.25, 'lowpass', true), 120);
}
function orbAt(D, base, n0, c, rr, t, spin, dens) {
  for (let n = 0; n < n0; n++) {
    const o = (base + n) * 16,
      y = 1 - (((n + 0.5) / (n0 / 2)) % 2),
      a = n * 2.39996 + t * spin,
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      r = rr * (n < n0 / 2 ? 1 : 0.55);
    D[o] = c[0] + Math.cos(a) * q * r;
    D[o + 1] = c[1] + y * r;
    D[o + 2] = c[2] + Math.sin(a) * q * r;
    D[o + 3] = dens;
  }
}
function updateHollow(t, dt) {
  if (G.hp0 < 0) {
    // (otro jugador sin reserva de splats libre: sin técnicas a la vista; combate/lanzador.js)
    HOL.on = HOL.q = HOL.e = false;
    HOL.red = HOL.blue = null;
    HOL.shake = 0;
    return;
  }
  const D = G.D,
    i0 = G.hp0,
    f = [Math.sin(LZ.face), Math.cos(LZ.face)];
  if (HOL.q) HOL.qT += dt;
  if (HOL.e) HOL.eT += dt;
  if (HOL.on && HOL.t > HP_CH + HP_GO + HP_HOLD + HP_END + 1.5) {
    HOL.on = false;
  } // por si algo lo dejó colgado
  if (
    lzYo() &&
    !HOL.on &&
    HOL.q &&
    HOL.e &&
    EQUIP.X === 'purple' &&
    Math.min(HOL.qT, HOL.eT) > 0.15 &&
    purpleReady(true)
  ) {
    HOL.from = [handPt(1, f), handPt(-1, f)];
    purpleStart();
  }
  for (let n = 0; n < TOTAL_N; n++) D[(i0 + n) * 16 + 3] = 0;
  HOL.f3d = [0, 0, 0, 0];
  HOL.shake = Math.max(0, HOL.shake - dt * 1.6);
  if (!HOL.on) {
    // orbes cargando en las manos mientras mantienes Q / E
    if (HOL.e) orbAt(D, i0, 60, handPt(1, f), 0.06 + 0.06 * Math.min(1, HOL.eT * 3), t, -7, 2.6);
    if (HOL.q) orbAt(D, i0 + 60, 60, handPt(-1, f), 0.06 + 0.06 * Math.min(1, HOL.qT * 3), t, 7, 2.6);
    // rojo en vuelo y su estallido
    const R = HOL.red;
    if (R) {
      R.t += dt;
      if (R.boom < 0) {
        if (R.apunta) R.p[1] += objSube(R.p, 9) * dt; // (a la altura del objetivo)
        R.p[0] += R.d[0] * 9 * dt;
        R.p[2] += R.d[1] * 9 * dt;
        orbAt(D, i0 + 60, 60, R.p, 0.13, t, 12, 2.8);
        if (R.t > 0.42) {
          R.boom = 0;
          HOL.shake = Math.max(HOL.shake, 0.45);
          Snd.burst(140, 0.7, 0.4, 'lowpass');
          Snd.burst(1800, 0.2, 0.15, 'bandpass');
          Snd.tone(220, 60, 0.4, 0.06, 'square');
        }
      } else {
        R.boom += dt;
        const u = R.boom / 0.9,
          k = 1 - u;
        for (let n = 0; n < 80; n++) {
          const o = (i0 + 640 + n) * 16,
            a = n * 2.39996,
            y = 1 - (n + 0.5) / 40,
            q = Math.sqrt(Math.max(0, 1 - y * y)),
            r = 0.2 + u * (1.6 + hash(n, 7) * 1.4);
          D[o] = R.p[0] + Math.cos(a) * q * r;
          D[o + 1] = R.p[1] + y * r * 0.6;
          D[o + 2] = R.p[2] + Math.sin(a) * q * r;
          D[o + 3] = 3 * k;
        }
        if (u >= 1) HOL.red = null;
      }
    }
    // azul: un punto que lo atrae todo, con remolino
    const Bl = HOL.blue;
    if (Bl && !(R && R.boom >= 0)) {
      Bl.t += dt;
      const u = Bl.t / 2.0,
        k = u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1;
      orbAt(D, i0, 60, Bl.p, 0.16 * (0.6 + 0.4 * k) * (1 + 0.1 * Math.sin(t * 20)), t, -10, 3);
      for (let n = 0; n < 80; n++) {
        const o = (i0 + 720 + n) * 16,
          ph = (n * 0.618 + t * 1.4) % 1,
          a = n * 2.4 - t * (6 + ph * 8),
          r = (1 - ph) * 1.8 + 0.15,
          tl = Math.sin(n * 1.7) * 0.5;
        D[o] = Bl.p[0] + Math.cos(a) * r;
        D[o + 1] = Bl.p[1] + Math.sin(a) * r * tl;
        D[o + 2] = Bl.p[2] + Math.sin(a) * r;
        D[o + 3] = 2.4 * k * Math.sin(ph * Math.PI);
      }
      if (u >= 1) HOL.blue = null;
    }
  } else {
    HOL.t += dt;
    const T = HOL.t,
      d = HOL.dir;
    const meet = [LZ.x + d[0] * 1.2, LZ.y + 0.55, LZ.z + d[1] * 1.2];
    if (T < HP_CH) {
      // los dos orbes se juntan delante
      const cv = smooth01(T / HP_CH),
        L = HOL.from[0],
        Rr = HOL.from[1];
      orbAt(D, i0, 60, [lerp(L[0], meet[0], cv), lerp(L[1], meet[1], cv), lerp(L[2], meet[2], cv)], 0.13, t, -9, 2.8);
      orbAt(
        D,
        i0 + 60,
        60,
        [lerp(Rr[0], meet[0], cv), lerp(Rr[1], meet[1], cv), lerp(Rr[2], meet[2], cv)],
        0.13,
        t,
        9,
        2.8
      );
      HOL.a = meet.slice();
      HOL.head = meet.slice();
      HOL.shake = Math.max(HOL.shake, 0.15 * cv);
      if (T + dt >= HP_CH) purpleBoom();
    } else {
      const g = T - HP_CH,
        head = HOL.head;
      let vis = 0,
        er = 1;
      const grow = smooth01(g / 0.25);
      if (g < HP_GO) {
        head[0] = HOL.a[0] + d[0] * HP_SPEED * g;
        head[1] = HOL.a[1] + (HOL.pend || 0) * HP_SPEED * g;
        head[2] = HOL.a[2] + d[1] * HP_SPEED * g;
        vis = 1;
        HOL.shake = Math.max(HOL.shake, 0.18);
      } else if (g < HP_GO + 0.5) vis = 1 - (g - HP_GO) / 0.5;
      else if (g < HP_GO + HP_HOLD) vis = 0;
      else {
        er = 1 - smooth01((g - HP_GO - HP_HOLD) / HP_END);
        if (er <= 0) HOL.on = false;
      }
      const R = HOL.R * grow * (0.25 + 0.75 * vis);
      if (vis > 0.5 && t - HOL.lastHum > 0.42) {
        HOL.lastHum = t;
        Snd.burst(80 + Math.random() * 30, 0.55, 0.2, 'lowpass');
        if (Math.random() < 0.7) Snd.burst(1200 + Math.random() * 1500, 0.07, 0.06, 'bandpass');
      }
      if (vis > 0) {
        for (let n = 0; n < 320; n++) {
          const o = (i0 + 120 + n) * 16,
            y = 1 - (n + 0.5) / 160,
            yy = clamp(y, -1, 1),
            a = n * 2.39996 + t * 1.3,
            q = Math.sqrt(Math.max(0, 1 - yy * yy)),
            w = 1 + 0.14 * Math.sin(t * 6 + n * 1.7),
            rr = R * (n < 160 ? 1 : 0.8) * w;
          D[o] = head[0] + Math.cos(a) * q * rr;
          D[o + 1] = head[1] + yy * rr;
          D[o + 2] = head[2] + Math.sin(a) * q * rr;
          D[o + 3] = 2.4 * vis;
        }
        for (let n = 0; n < 60; n++) {
          const o = (i0 + 440 + n) * 16,
            y = 1 - (n + 0.5) / 30,
            a = n * 2.39996 - t * 3,
            q = Math.sqrt(Math.max(0, 1 - y * y)),
            rr = R * 0.42 * (1 + 0.15 * Math.sin(t * 17 + n));
          D[o] = head[0] + Math.cos(a) * q * rr;
          D[o + 1] = head[1] + y * rr;
          D[o + 2] = head[2] + Math.sin(a) * q * rr;
          D[o + 3] = 3 * vis;
        }
        for (let n = 0; n < 140; n++) {
          const o = (i0 + 500 + n) * 16,
            ph = (n * 0.618 + t * 0.9) % 1,
            a = n * 2.4 + t * (4 + ph * 6),
            rr = R * (2.3 - 1.3 * ph),
            tilt = Math.sin(n * 1.3) * 0.35;
          D[o] = head[0] + Math.cos(a) * rr;
          D[o + 1] = head[1] + Math.sin(a) * rr * tilt;
          D[o + 2] = head[2] + Math.sin(a) * rr;
          D[o + 3] = 2.2 * vis * Math.sin(ph * Math.PI);
        }
      }
      // el borrado: cápsula desde donde nació hasta donde llegó; se queda abierta un rato y luego el mundo vuelve a crecer
      HOL.f3 = [head[0], head[1], head[2], Math.max(0.01, HOL.R * grow * 1.7)];
      HOL.f3d = [HOL.a[0], HOL.a[2], er * grow, 3];
    }
  }
  for (let r = i0 >> 9; r <= (i0 + TOTAL_N - 1) >> 9; r++) G.stage.rows[r] = 1;
}
