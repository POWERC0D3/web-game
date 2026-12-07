/* lo que hace cada habilidad mientras dura (proyectiles, campos, estelas…), llamado cada fotograma */
function updateAbilities(t, dt) {
  const D = G.D;
  // proyectiles arcanos
  for (let k = ABX.proj.length - 1; k >= 0; k--) {
    const q = ABX.proj[k];
    q.t += dt;
    const w = Math.sin(q.t * 18 + q.ph) * 0.9;
    q.p[0] += (q.v[0] + q.v[2] * w * 0.2) * dt;
    q.p[2] += (q.v[2] - q.v[0] * w * 0.2) * dt;
    q.p[1] += Math.cos(q.t * 14 + q.ph) * 0.4 * dt;
    if (q.star) {
      q.p[1] += (q.v[1] -= 3 * dt) * dt;
      fx(q.p.slice(), [rr(0.3), rr(0.3), rr(0.3)], 0.25, [39, 32, 49], 0);
    } else {
      fx(q.p.slice(), [rr(0.2), rr(0.2), rr(0.2)], 0.25, [39, 51, 36], 1);
      fx(q.p.slice(), [rr(0.5), rr(0.5), rr(0.5)], 0.35, [51, 62], 0);
    }
    const [cx, cz] = collide(q.p[0], q.p[2]),
      hit = Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4;
    if (q.t > 0.85 || hit) {
      burst(q.p, 14, 2.2, [39, 51, 62], 0, 0.4);
      pulse('p5', q.p.slice(), 0.9, 1, 0, 0.3);
      Snd.burst(2400, 0.1, 0.08, 'bandpass');
      ABX.proj.splice(k, 1);
    }
  }
  // estela del cometa
  if (ABX.comet > 0) {
    for (let k = 0; k < 5; k++)
      fx(
        [hero.x + rr(0.15), hero.y + 0.3 + rr(0.15), hero.z + rr(0.15)],
        [-ABX.cdir[0] * 2 + rr(0.6), 0.6 + rr(0.3), -ABX.cdir[1] * 2 + rr(0.6)],
        0.5,
        [32, 31, 46, 30, 1],
        k % 2,
        0,
        1.5
      );
    pulse('p4', [hero.x, hero.y + 0.3, hero.z], 1.1, 1.3, 0, 0.12);
  }
  // sombra: el mago se vuelve casi invisible y deja humo
  if (G.heroD) {
    const was = ABX.shW || 0,
      k = ABX.shadow > 0 ? 0.12 : 1;
    if (k !== 1 || was !== 1) {
      for (let n = 0; n < G.heroIdx.length; n++) {
        const i = G.heroIdx[n];
        D[i * 16 + 3] = G.heroD[n] * k;
      }
      ABX.shW = k;
    }
  }
  if (ABX.shadow > 0) {
    ABX.shadow -= dt;
    if (Math.random() < 0.7)
      fx(
        [hero.x + rr(0.2), hero.y + 0.2 + Math.random() * 0.4, hero.z + rr(0.2)],
        [0, 0.4, 0],
        0.7,
        [53, 4, 1],
        1,
        0,
        0.5,
        1.6
      );
    if (ABX.shadow <= 0) burst([hero.x, hero.y + 0.3, hero.z], 16, 1.2, [53, 4, 1], 1, 0.5);
  }
  if (hero.flip > 0) hero.flip -= dt;
  // barrera / escarcha (mantener clic derecho)
  if (ABX.hold) {
    ABX.holdT += dt;
    const f = fwd();
    if (ABX.hold === 'barrier') {
      for (let k = 0; k < 12; k++) {
        const y = Math.random() * 2 - 1,
          a = Math.random() * TAU,
          q = Math.sqrt(1 - y * y),
          R = 0.95;
        fx(
          [hero.x + Math.cos(a) * q * R, hero.y + 0.35 + y * R * 0.85, hero.z + Math.sin(a) * q * R],
          [0, 0, 0],
          0.12,
          [57, 34, 39],
          k % 3 ? 0 : 1,
          0,
          0,
          2
        );
      }
      pulse('p4', [hero.x, hero.y + 0.3, hero.z], 1.5, 1.1, 0, 0.15);
      if (t - (ABX.hum || 0) > 0.5) {
        ABX.hum = t;
        Snd.tone(330, 330, 0.5, 0.012, 'sine');
      }
    }
    if (ABX.hold === 'frost') {
      const L = 5.5,
        h = [hero.x + f[0] * 0.3, hero.y + 0.45, hero.z + f[1] * 0.3];
      for (let k = 0; k < 9; k++) {
        const u = Math.random();
        fx(
          [h[0] + f[0] * L * u + rr(0.12), h[1] + rr(0.1), h[2] + f[1] * L * u + rr(0.12)],
          [f[0] * 1.2 + rr(0.3), rr(0.3), f[1] * 1.2 + rr(0.3)],
          0.3,
          [39, 57, 34, 55],
          k % 4 ? 0 : 1,
          0,
          1
        );
      }
      ABX.f4 = [h[0] + f[0] * L, h[1], h[2] + f[1] * L, 1.3];
      ABX.f4d = [h[0], h[2], 1.0, 2];
      ABX.p4 = null;
      if (t - (ABX.hum || 0) > 0.3) {
        ABX.hum = t;
        Snd.burst(4000 + Math.random() * 2000, 0.3, 0.05, 'highpass');
      }
    }
  }
  // meteoros
  for (let k = ABX.meteors.length - 1; k >= 0; k--) {
    const m = ABX.meteors[k];
    m.t += dt;
    const u = Math.min(1, m.t / 0.75),
      p = [m.a[0] + (m.b[0] - m.a[0]) * u, m.a[1] + (m.b[1] - m.a[1]) * u * u, m.a[2] + (m.b[2] - m.a[2]) * u];
    for (let s2 = 0; s2 < 5; s2++)
      fx(
        [p[0] + rr(0.15), p[1] + rr(0.15), p[2] + rr(0.15)],
        [rr(0.4), 1 + rr(0.4), rr(0.4)],
        0.55,
        [39, 32, 31, 46, 1],
        s2 % 2 ? 1 : 2,
        0,
        1
      );
    if (u >= 1) {
      ABX.meteors.splice(k, 1);
      const b = m.b;
      burst([b[0], b[1] + 0.2, b[2]], 60, 6, [39, 32, 31, 46, 1], 1, 0.9, 6, 2);
      burst([b[0], b[1] + 0.3, b[2]], 30, 2, [55, 54, 53], 2, 1.4, -0.3, 0.5);
      pulse('p4', [b[0], b[1] + 0.3, b[2]], 3, 2.4, 0, 0.9);
      pulse('p5', [b[0], b[1] - 0.2, b[2]], 1.0, 1, 3, 2.2);
      HOL.shake = Math.max(HOL.shake, 0.7);
      flash(0.45, 70);
      Snd.burst(70, 1.6, 0.5, 'lowpass', true);
      Snd.burst(2000, 0.3, 0.25, 'bandpass');
      Snd.tone(90, 30, 1.2, 0.2, 'sine', false);
    }
  }
  // géiseres arcanos
  for (let k = ABX.geys.length - 1; k >= 0; k--) {
    const g = ABX.geys[k];
    g.t += dt;
    const p = g.p;
    for (let s2 = 0; s2 < 6; s2++) {
      const a = Math.random() * TAU,
        r = Math.random() * 0.45;
      fx(
        [p[0] + Math.cos(a) * r, p[1] + 0.05, p[2] + Math.sin(a) * r],
        [rr(0.3), 4 + Math.random() * 3, rr(0.3)],
        0.7,
        [39, 57, 34, 35],
        s2 % 3 ? 0 : 1,
        2,
        0.5
      );
    }
    ABX.f4 = [p[0], p[1] + 0.5, p[2], 1.6];
    ABX.f4d = [0, 0, 1, 1];
    ABX.p4 = null;
    const d = Math.hypot(hero.x - p[0], hero.z - p[2]);
    if (d < 0.9 && hero.y < p[1] + 6) {
      hero.vy = Math.max(hero.vy, 6.5);
      hero.ground = false;
    }
    if (g.t > 2.6) ABX.geys.splice(k, 1);
  }
  // tormenta: rayos alrededor del mago
  if (ABX.storm > 0) {
    ABX.storm -= dt;
    ABX.stormT -= dt;
    if (ABX.stormT <= 0) {
      ABX.stormT = 0.28 + Math.random() * 0.25;
      const a = Math.random() * TAU,
        r = 1.6 + Math.random() * 4,
        x = hero.x + Math.cos(a) * r,
        z = hero.z + Math.sin(a) * r,
        y = groundAt(x, z, hero.y + 4) ?? hero.y;
      bolt([x + rr(1.5), y + 9, z + rr(1.5)], [x, y, z], [39, 39, 57, 62], 34, 0.9);
      burst([x, y + 0.1, z], 24, 3.5, [39, 57, 62], 0, 0.4, 4, 1);
      pulse('p5', [x, y + 0.3, z], 1.8, 2, 0, 0.4);
      flash(0.25, 50);
      HOL.shake = Math.max(HOL.shake, 0.35);
      Snd.burst(3000, 0.18, 0.3, 'bandpass');
      Snd.burst(90, 1.2, 0.3, 'lowpass', true);
    }
  }
  // fénix: alas de fuego mientras vuelas
  if (ABX.phoenix > 0) {
    ABX.phoenix -= dt;
    const f = fwd(),
      sd = [f[1], -f[0]],
      fl = Math.sin(t * 9);
    for (const sx of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const u = (k + Math.random()) / 4,
          wx = sd[0] * sx * (0.25 + u * 1.1),
          wz = sd[1] * sx * (0.25 + u * 1.1),
          wy = 0.55 + Math.sin(u * 2.6) * 0.35 * (0.6 + 0.4 * fl) - u * 0.1;
        fx(
          [hero.x + wx - f[0] * (0.1 + u * 0.3), hero.y + wy, hero.z + wz - f[1] * (0.1 + u * 0.3)],
          [-f[0] * 1.5 + rr(0.3), rr(0.3) - 0.3, -f[1] * 1.5 + rr(0.3)],
          0.35 + u * 0.2,
          [32, 31, 46, 30],
          k % 2,
          0,
          1
        );
      }
    if (ABX.phoenix <= 0) {
      hero.gliding = false;
      burst([hero.x, hero.y + 0.4, hero.z], 30, 2.5, [31, 46, 30, 1], 1, 0.6);
    }
  }
  // pulsos de fuerza (se desvanecen solos)
  for (const sl of ['p4', 'p5']) {
    const q = ABX[sl],
      f = sl === 'p4' ? 'f4' : 'f5';
    if (!q) {
      if (
        sl === 'p5' ||
        !(ABX.hold === 'frost' || ABX.hold === 'dragon' || ABX.geys.length || ABX.nova || ABX.leaf || ABX.sing)
      ) {
        ABX[f] = [0, 0, 0, 0];
        ABX[f + 'd'] = [0, 0, 0, 0];
      }
      continue;
    }
    q.t += dt;
    const u = q.t / q.dur,
      k =
        q.k *
        (q.type === 3 ? (u < 0.15 ? u / 0.15 : u > 0.7 ? Math.max(0, (1 - u) / 0.3) : 1) : Math.max(0, 1 - u) ** 1.5);
    if (q.type === 3) {
      ABX[f] = [q.p[0], q.p[1], q.p[2], q.R * 1.7];
      ABX[f + 'd'] = [q.p[0], q.p[2], k, 3];
    } else {
      ABX[f] = [q.p[0], q.p[1], q.p[2], q.R];
      ABX[f + 'd'] = [q.dir[0], q.dir[1], k, q.type];
    }
    if (u >= 1) ABX[sl] = null;
  }
  // enredadera: te arrastra en arco hasta el punto
  if (ABX.grap) {
    const g = ABX.grap;
    g.t += dt;
    const u = Math.min(1, g.t / g.dur),
      e = u * u * (3 - 2 * u);
    hero.x = g.a[0] + (g.b[0] - g.a[0]) * e;
    hero.z = g.a[2] + (g.b[2] - g.a[2]) * e;
    hero.y = g.a[1] + (g.b[1] - g.a[1]) * e + Math.sin(u * Math.PI) * 0.9;
    hero.vx = ((g.b[0] - g.a[0]) / g.dur) * 0.5;
    hero.vz = ((g.b[2] - g.a[2]) / g.dur) * 0.5;
    hero.vy = 0;
    hero.ground = false;
    fx([hero.x + rr(0.1), hero.y + 0.4, hero.z + rr(0.1)], [0, 0, 0], 0.3, [33, 12], 0);
    if (u >= 1) {
      ABX.grap = null;
      hero.vy = 2.2;
    }
  }
  // bumerán: va y vuelve
  if (ABX.boom) {
    const b = ABX.boom;
    b.t += dt;
    const out = b.t < 0.42,
      hp = [hero.x, hero.y + 0.45, hero.z];
    if (out) {
      b.p[0] += b.d[0] * 11 * dt;
      b.p[2] += b.d[1] * 11 * dt;
    } else {
      const dx = hp[0] - b.p[0],
        dy = hp[1] - b.p[1],
        dz = hp[2] - b.p[2],
        l = Math.hypot(dx, dy, dz) || 1,
        sp = Math.min(l, 13 * dt);
      b.p[0] += (dx / l) * sp;
      b.p[1] += (dy / l) * sp;
      b.p[2] += (dz / l) * sp;
      if (l < 0.3 || b.t > 2) ABX.boom = null;
    }
    for (let k = 0; k < 4; k++) {
      const a = b.t * 30 + (k * Math.PI) / 2;
      fx([b.p[0] + Math.cos(a) * 0.22, b.p[1], b.p[2] + Math.sin(a) * 0.22], [0, 0, 0], 0.15, [39, 57, 34], k % 2);
    }
    pulse('p5', b.p.slice(), 0.9, 1, 0, 0.12);
  }
  // bola de fuego
  if (ABX.fball) {
    const q = ABX.fball;
    q.t += dt;
    q.p[0] += q.v[0] * dt;
    q.p[2] += q.v[2] * dt;
    for (let k = 0; k < 3; k++)
      fx(
        [q.p[0] + rr(0.1), q.p[1] + rr(0.1), q.p[2] + rr(0.1)],
        [rr(0.4), 0.5, rr(0.4)],
        0.4,
        [39, 32, 31, 46, 30],
        k ? 0 : 2,
        0,
        1
      );
    const [cx, cz] = collide(q.p[0], q.p[2]),
      gy = groundAt(q.p[0], q.p[2], q.p[1] + 0.5);
    if (Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4 || q.t > 0.9 || (gy !== null && q.p[1] < gy + 0.1)) {
      burst(q.p, 40, 4.5, [39, 32, 31, 46, 1], 1, 0.6, 3, 1);
      pulse('p4', q.p.slice(), 2.2, 2, 0, 0.6);
      HOL.shake = Math.max(HOL.shake, 0.4);
      flash(0.2, 40);
      Snd.burst(100, 0.9, 0.4, 'lowpass', true);
      Snd.burst(1500, 0.2, 0.15, 'bandpass');
      ABX.fball = null;
    }
  }
  // raíces: brotan una tras otra
  if (ABX.roots) {
    const r2 = ABX.roots;
    r2.t += dt;
    while (r2.n < 8 && r2.t > r2.n * 0.08) {
      const s2 = 1 + r2.n * 0.75,
        x = r2.o[0] + r2.d[0] * s2,
        z = r2.o[2] + r2.d[1] * s2,
        y = groundAt(x, z, r2.o[1] + 2) ?? r2.o[1];
      for (let k = 0; k < 14; k++)
        fx(
          [x + rr(0.2), y + 0.05, z + rr(0.2)],
          [rr(0.6), 2.5 + Math.random() * 2.5, rr(0.6)],
          0.55,
          [21, 59, 12, 33],
          k % 4 ? 0 : 1,
          6,
          0.5
        );
      pulse('p5', [x, y + 0.2, z], 1.1, 1.3, 1, 0.5);
      Snd.burst(300 + r2.n * 40, 0.15, 0.12, 'lowpass');
      r2.n++;
    }
    if (r2.n >= 8 && r2.t > 1) ABX.roots = null;
  }
  // nova de escarcha: anillo que crece
  if (ABX.nova) {
    const n2 = ABX.nova;
    n2.t += dt;
    const u = Math.min(1, n2.t / 0.55),
      R2 = 0.3 + u * 3.2;
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * TAU;
      fx(
        [n2.p[0] + Math.cos(a) * R2, n2.p[1] + 0.12 + Math.random() * 0.2, n2.p[2] + Math.sin(a) * R2],
        [Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5],
        0.4,
        [39, 57, 34],
        k % 3 ? 0 : 1
      );
    }
    ABX.f4 = [n2.p[0], n2.p[1] + 0.3, n2.p[2], R2 + 0.6];
    ABX.f4d = [0, 0, 1.4 * (1 - u * 0.6), 0];
    ABX.p4 = null;
    if (u >= 1) ABX.nova = null;
  }
  // torbellino de hojas que avanza
  if (ABX.leaf) {
    const l2 = ABX.leaf;
    l2.t += dt;
    l2.p[0] += l2.d[0] * 2.6 * dt;
    l2.p[2] += l2.d[1] * 2.6 * dt;
    const gy = groundAt(l2.p[0], l2.p[2], l2.p[1] + 2);
    if (gy !== null) l2.p[1] = gy;
    for (let k = 0; k < 8; k++) {
      const h2 = Math.random() * 2.4,
        a = Math.random() * TAU + l2.t * 8,
        r = 0.25 + h2 * 0.4;
      fx(
        [l2.p[0] + Math.cos(a) * r, l2.p[1] + h2, l2.p[2] + Math.sin(a) * r],
        [-Math.sin(a) * 3, 1.2, Math.cos(a) * 3],
        0.35,
        [33, 13, 48, 12],
        k % 3 ? 0 : 1
      );
    }
    ABX.f4 = [l2.p[0], l2.p[1] + 0.4, l2.p[2], 1.5];
    ABX.f4d = [0, 0, 1.1, 1];
    ABX.p4 = null;
    if (l2.t > 2.6) ABX.leaf = null;
  }
  // aliento de dragón (mantener clic derecho)
  if (ABX.hold === 'dragon') {
    const f = fwd(),
      h = [hero.x + f[0] * 0.3, hero.y + 0.45, hero.z + f[1] * 0.3];
    for (let k = 0; k < 10; k++) {
      const sp = rr(0.38),
        a = hero.face + sp,
        v = 6 + Math.random() * 2;
      fx(
        h.slice(),
        [Math.sin(a) * v, rr(0.6) + 0.3, Math.cos(a) * v],
        0.45,
        [39, 32, 31, 46, 30, 1],
        k % 3 ? 0 : 1,
        -1,
        2.2
      );
    }
    ABX.f4 = [h[0] + f[0] * 2.4, h[1], h[2] + f[1] * 2.4, 1.6];
    ABX.f4d = [f[0], f[1], 1.2, 0];
    ABX.p4 = null;
    if (t - (ABX.hum || 0) > 0.25) {
      ABX.hum = t;
      Snd.burst(300 + Math.random() * 300, 0.3, 0.08, 'lowpass');
    }
  }
  // singularidad: agujero negro que lo atrae todo y al final estalla
  if (ABX.sing) {
    const g = ABX.sing;
    g.t += dt;
    const p = g.p,
      k = g.t < 0.4 ? g.t / 0.4 : g.t > 4.6 ? Math.max(0, (5 - g.t) / 0.4) : 1;
    for (let n = 0; n < 6; n++) {
      const y = Math.random() * 2 - 1,
        a = Math.random() * TAU,
        q = Math.sqrt(1 - y * y),
        R2 = 0.55 * k;
      fx(
        [p[0] + Math.cos(a) * q * R2, p[1] + y * R2, p[2] + Math.sin(a) * q * R2],
        [0, 0, 0],
        0.1,
        [29, 1, 2],
        2,
        0,
        0,
        3.4
      );
    }
    for (let n = 0; n < 8; n++) {
      const a = Math.random() * TAU,
        R2 = (1.2 + Math.random() * 2.4) * k;
      fx(
        [p[0] + Math.cos(a) * R2, p[1] + rr(0.25), p[2] + Math.sin(a) * R2],
        [-Math.sin(a) * 4 - Math.cos(a) * 2, 0, Math.cos(a) * 4 - Math.sin(a) * 2],
        0.35,
        [51, 36, 62, 61],
        n % 3 ? 0 : 1
      );
    }
    ABX.f4 = [p[0], p[1], p[2], 3.6];
    ABX.f4d = [0, 0, k, 4];
    ABX.p4 = null;
    HOL.shake = Math.max(HOL.shake, 0.12 * k);
    if (g.t >= 5) {
      ABX.sing = null;
      burst(p, 70, 6, [39, 51, 36, 62], 1, 0.8, 0, 0);
      pulse('p4', p.slice(), 4, 2.6, 0, 0.8);
      flash(0.45, 80);
      HOL.shake = 0.8;
      Snd.burst(70, 1.8, 0.5, 'lowpass', true);
      Snd.tone(400, 60, 1, 0.12, 'sawtooth');
    }
  }
  // estela del personaje
  {
    const T = CH.trail,
      spd = Math.hypot(hero.vx, hero.vz);
    if (T && T.rate > 0 && spd > 0.8 && Math.random() < T.rate * Math.min(1, spd / 2.5)) {
      const p = [
        hero.x + rr(0.12),
        hero.y + (T.smoke ? 0.1 + Math.random() * 0.3 : 0.08 + Math.random() * 0.15),
        hero.z + rr(0.12)
      ];
      fx(
        p,
        [-hero.vx * 0.1 + rr(0.2), T.up * (0.5 + Math.random() * 0.5), -hero.vz * 0.1 + rr(0.2)],
        T.slow ? 1.4 : T.smoke ? 0.9 : 0.55,
        T.cols,
        T.smoke ? 1 : 0,
        T.drop ? 4 : 0,
        T.slow ? 0.6 : 1.2,
        T.smoke ? 1.4 : 2.6
      );
    }
    if (T && T.land && hero.land > 0.35 && !ABX.landFx) {
      ABX.landFx = true;
      burst([hero.x, hero.y + 0.05, hero.z], 16, 2.2, T.cols, 0, 0.35, 5, 1.2);
    } else if (!(hero.land > 0.35)) ABX.landFx = false;
  }
  fxUpdate(dt);
}
