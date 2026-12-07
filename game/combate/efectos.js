/* efectos compartidos por las habilidades: partículas, pulsos de fuerza en la GPU, destellos, rayos y estallidos */
function fx(p, v, life, cols, tier = 0, g = 0, drag = 0, dens = 2.6) {
  if (!FXP.life) fxInit();
  const [a, b] = FXP.tiers[tier];
  let i = -1;
  for (let k = 0; k < 24; k++) {
    const j = a + ((Math.random() * (b - a)) | 0);
    if (FXP.life[j] <= 0) {
      i = j;
      break;
    }
  }
  if (i < 0)
    for (let j = a; j < b; j++)
      if (FXP.life[j] <= 0) {
        i = j;
        break;
      }
  if (i < 0) return;
  const q = FXP.st[i];
  q.x = p[0];
  q.y = p[1];
  q.z = p[2];
  q.vx = v[0];
  q.vy = v[1];
  q.vz = v[2];
  q.max = life;
  q.cols = cols;
  q.g = g;
  q.drag = drag;
  q.dens = dens;
  FXP.life[i] = life;
}
function fxUpdate(dt) {
  if (!FXP.life) fxInit();
  const D = G.D,
    i0 = G.fx0;
  for (let i = 0; i < FXP.n; i++) {
    const o = (i0 + i) * 16,
      L = FXP.life[i];
    if (L <= 0) {
      if (D[o + 3] !== 0) D[o + 3] = 0;
      continue;
    }
    const q = FXP.st[i];
    FXP.life[i] = L - dt;
    q.vy -= q.g * dt;
    const dr = Math.exp(-q.drag * dt);
    q.vx *= dr;
    q.vy *= dr;
    q.vz *= dr;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    const u = 1 - Math.max(0, FXP.life[i]) / q.max,
      c = q.cols[Math.min(q.cols.length - 1, (u * q.cols.length) | 0)];
    D[o] = q.x;
    D[o + 1] = q.y;
    D[o + 2] = q.z;
    D[o + 3] = FXP.life[i] > 0 ? q.dens * (u < 0.15 ? 0.6 + u * 2.7 : 1 - Math.max(0, u - 0.6) / 0.4) : 0;
    D[o + 7] = PACK[c];
  }
  for (let r = i0 >> 9; r <= (i0 + FXP.n - 1) >> 9; r++) G.stage.rows[r] = 1;
}
const fwd = () => [Math.sin(hero.face), Math.cos(hero.face)];
const rr = (a = 1) => (Math.random() - 0.5) * 2 * a;
function cdOk(id, t) {
  if (G.now < (ABX.cd[id] || 0)) {
    if (G.now - (ABX.fz || -9) > 0.3) {
      ABX.fz = G.now;
      Snd.tone(300, 150, 0.1, 0.02, 'square');
    }
    return false;
  }
  ABX.cd[id] = G.now + t;
  return true;
}
function stOk(n) {
  if (ST.v < n) {
    Snd.tone(300, 150, 0.1, 0.02, 'square');
    return false;
  }
  ST.v -= n;
  ST.wait = 0.5;
  return true;
}
// pulsos de fuerza en la GPU: tipo 0 empujón, 1 torbellino (levanta), 2 túnel, 3 borrar esfera (cráter)
function pulse(slot, p, R, k, type, dur, dir = [0, 0]) {
  ABX[slot] = { p, R, k, type, dur, t: 0, dir };
}
function flash(a = 0.35, ms = 70) {
  const fl = document.getElementById('flash');
  fl.style.transition = 'none';
  fl.style.opacity = a;
  setTimeout(() => {
    fl.style.transition = 'opacity .25s';
    fl.style.opacity = 0;
  }, ms);
}
function bolt(a, b, cols = [39, 57, 34], n = 26, jag = 0.35) {
  // un rayo hecho de partículas entre dos puntos
  let prev = a;
  for (let k = 1; k <= n; k++) {
    const u = k / n,
      j = Math.sin(u * Math.PI) * jag,
      q = [a[0] + (b[0] - a[0]) * u + rr(j), a[1] + (b[1] - a[1]) * u + rr(j * 0.6), a[2] + (b[2] - a[2]) * u + rr(j)];
    for (let s2 = 0; s2 < 2; s2++) {
      const v = s2 / 2;
      fx(
        [prev[0] + (q[0] - prev[0]) * v, prev[1] + (q[1] - prev[1]) * v, prev[2] + (q[2] - prev[2]) * v],
        [0, 0, 0],
        0.16 + Math.random() * 0.08,
        cols,
        k % 5 ? 0 : 1,
        0,
        0,
        3.2
      );
    }
    prev = q;
  }
}
function burst(p, n, speed, cols, tier = 0, life = 0.6, g = 0, up = 0) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * TAU,
      e = rr(1),
      s2 = speed * (0.4 + Math.random() * 0.6);
    fx(
      p,
      [Math.cos(a) * s2 * Math.sqrt(1 - e * e), e * s2 * 0.6 + up, Math.sin(a) * s2 * Math.sqrt(1 - e * e)],
      life * (0.6 + Math.random() * 0.6),
      cols,
      tier,
      g,
      1.5
    );
  }
}
