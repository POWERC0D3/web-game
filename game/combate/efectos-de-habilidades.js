/* lo que hace cada habilidad mientras dura (proyectiles, campos, estelas…), llamado cada fotograma para cada uno que
   lanza (combate/lanzador.js): tú y, en el online, los demás que tengan algo en marcha */
//@include formas-magicas.js
function habPaso(t, dt) {
  magiaPaso(dt);
  formasDeCombate(t, dt);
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
      if (q.apunta) q.v[1] = objSube(q.p, 7); // (hacia la altura del objetivo, donde esté ahora)
      q.p[1] += q.v[1] * dt;
      fx(q.p.slice(), [rr(0.2), rr(0.2), rr(0.2)], 0.25, [39, 51, 36], 1);
      fx(q.p.slice(), [rr(0.5), rr(0.5), rr(0.5)], 0.35, [51, 62], 0);
    }
    const [cx, cz] = collide(q.p[0], q.p[2]),
      hit = Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4 || mobToca(q.p, 0.08);
    if (q.t > 0.85 || hit) {
      mobGolpe(q.p, 0.4, 1, { empuje: 2 });
      burst(q.p, 14, 2.2, [39, 51, 62], 0, 0.4);
      pulse('p5', q.p.slice(), 0.45, 0.5, 0, 0.3); // lo único que aparta: flojo
      Snd.burst(2400, 0.1, 0.08, 'bandpass');
      ABX.proj.splice(k, 1);
    }
  }
  // estela del cometa
  if (ABX.comet > 0) {
    for (let k = 0; k < 5; k++)
      fx(
        [LZ.x + rr(0.15), LZ.y + 0.3 + rr(0.15), LZ.z + rr(0.15)],
        [-ABX.cdir[0] * 2 + rr(0.6), 0.6 + rr(0.3), -ABX.cdir[1] * 2 + rr(0.6)],
        0.5,
        [32, 31, 46, 30, 1],
        k % 2,
        0,
        1.5
      );
  }
  // sombra: el mago se vuelve casi invisible y deja humo
  if (G.heroD && lzYo()) {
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
        [LZ.x + rr(0.2), LZ.y + 0.2 + Math.random() * 0.4, LZ.z + rr(0.2)],
        [0, 0.4, 0],
        0.7,
        [53, 4, 1],
        1,
        0,
        0.5,
        1.6
      );
    if (ABX.shadow <= 0) burst([LZ.x, LZ.y + 0.3, LZ.z], 16, 1.2, [53, 4, 1], 1, 0.5);
  }
  if (LZ.flip > 0) LZ.flip -= dt;
  // barrera / escarcha (mantener clic derecho)
  if (ABX.hold) {
    ABX.holdT += dt;
    const f = fwd();
    if (ABX.hold === 'barrier') {
      for (let k = 0; k < 2; k++) {
        const y = Math.random() * 2 - 1,
          a = Math.random() * TAU,
          q = Math.sqrt(1 - y * y),
          R = 0.95;
        fx(
          [LZ.x + Math.cos(a) * q * R, LZ.y + 0.35 + y * R * 0.85, LZ.z + Math.sin(a) * q * R],
          [0, 0, 0],
          0.12,
          [57, 34, 39],
          k % 3 ? 0 : 1,
          0,
          0,
          2
        );
      }
      if (t - (ABX.hum || 0) > 0.5) {
        ABX.hum = t;
        Snd.tone(330, 330, 0.5, 0.012, 'sine');
      }
    }
    if (ABX.hold === 'frost') {
      const L = 5.5,
        h = [LZ.x + f[0] * 0.3, LZ.y + 0.45, LZ.z + f[1] * 0.3],
        pe = objPend(h); // (inclinado hacia el objetivo)
      for (let k = 0; k < 3; k++) {
        const u = Math.random();
        fx(
          [h[0] + f[0] * L * u + rr(0.12), h[1] + pe * L * u + rr(0.1), h[2] + f[1] * L * u + rr(0.12)],
          [f[0] * 1.2 + rr(0.3), pe * 1.2 + rr(0.3), f[1] * 1.2 + rr(0.3)],
          0.3,
          [39, 57, 34, 55],
          k % 4 ? 0 : 1,
          0,
          1
        );
      }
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
    aroMagico(altoMagico(m.b, 0.15), 1.6, 0xff7831, 0.06);
    aroMagico(altoMagico(m.b, 0.16), 1.6 * (1 - u), 0xffcf5a, 0.036);
    trazo(p, p, 0.43, 0xff5221);
    trazo(p, p, 0.25, 0xffcb45);
    trazo(p, [p[0] - 0.55, p[1] + 1.54, p[2] - 0.29], 0.24, 0xff9524, 1.3);
    for (let s2 = 0; s2 < 3; s2++)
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
      mobGolpe(b, 1.6, 4, { empuje: 5 });
      burst([b[0], b[1] + 0.2, b[2]], 60, 6, [39, 32, 31, 46, 1], 1, 0.9, 6, 2);
      burst([b[0], b[1] + 0.3, b[2]], 30, 2, [55, 54, 53], 2, 1.4, -0.3, 0.5);
      pulse('p5', [b[0], b[1] - 0.2, b[2]], 1.0, 1, 3, 2.5); // un hueco en el suelo que dura 2,5 s (sin empujón)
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
    if (g.t >= 0.25 && !g.golpe) {
      g.golpe = true;
      mobGolpe(p, 0.9, 2, { empuje: 2 });
    }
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
    const d = Math.hypot(LZ.x - p[0], LZ.z - p[2]);
    if (d < 0.9 && LZ.y < p[1] + 6) {
      LZ.vy = Math.max(LZ.vy, 6.5);
      LZ.ground = false;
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
        x = LZ.x + Math.cos(a) * r,
        z = LZ.z + Math.sin(a) * r,
        y = groundAt(x, z, LZ.y + 4) ?? LZ.y;
      bolt([x + rr(1.5), y + 9, z + rr(1.5)], [x, y, z], [39, 39, 57, 62], 34, 0.9);
      mobGolpe([x, y + 0.2, z], 0.9, 2, { empuje: 3 });
      burst([x, y + 0.1, z], 24, 3.5, [39, 57, 62], 0, 0.4, 4, 1);
      flash(0.25, 50);
      HOL.shake = Math.max(HOL.shake, 0.35);
      Snd.burst(3000, 0.18, 0.3, 'bandpass');
      Snd.burst(90, 1.2, 0.3, 'lowpass', true);
    }
  }
  // fénix: alas de fuego mientras vuelas
  if (ABX.phoenix > 0) {
    ABX.phoenix -= dt;
    const f = [Math.sin(LZ.face), Math.cos(LZ.face)],
      sd = [f[1], -f[0]],
      fl = Math.sin(t * 9);
    for (const sx of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const u = (k + Math.random()) / 4,
          wx = sd[0] * sx * (0.25 + u * 1.1),
          wz = sd[1] * sx * (0.25 + u * 1.1),
          wy = 0.55 + Math.sin(u * 2.6) * 0.35 * (0.6 + 0.4 * fl) - u * 0.1;
        fx(
          [LZ.x + wx - f[0] * (0.1 + u * 0.3), LZ.y + wy, LZ.z + wz - f[1] * (0.1 + u * 0.3)],
          [-f[0] * 1.5 + rr(0.3), rr(0.3) - 0.3, -f[1] * 1.5 + rr(0.3)],
          0.35 + u * 0.2,
          [32, 31, 46, 30],
          k % 2,
          0,
          1
        );
      }
    if (ABX.phoenix <= 0) {
      LZ.gliding = false;
      burst([LZ.x, LZ.y + 0.4, LZ.z], 30, 2.5, [31, 46, 30, 1], 1, 0.6);
    }
  }
  // pulsos de fuerza (se desvanecen solos; son de la GPU, uno para todos: los lleva el tuyo)
  if (lzYo())
    for (const sl of ['p4', 'p5']) {
      const q = ABX[sl],
        f = sl === 'p4' ? 'f4' : 'f5';
      if (!q) {
        ABX[f] = [0, 0, 0, 0];
        ABX[f + 'd'] = [0, 0, 0, 0];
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
    LZ.x = g.a[0] + (g.b[0] - g.a[0]) * e;
    LZ.z = g.a[2] + (g.b[2] - g.a[2]) * e;
    LZ.y = g.a[1] + (g.b[1] - g.a[1]) * e + Math.sin(u * Math.PI) * 0.9;
    LZ.vx = ((g.b[0] - g.a[0]) / g.dur) * 0.5;
    LZ.vz = ((g.b[2] - g.a[2]) / g.dur) * 0.5;
    LZ.vy = 0;
    LZ.ground = false;
    fx([LZ.x + rr(0.1), LZ.y + 0.4, LZ.z + rr(0.1)], [0, 0, 0], 0.3, [33, 12], 0);
    if (u >= 1) {
      ABX.grap = null;
      LZ.vy = 2.2;
    }
  }
  // bumerán: va y vuelve
  if (ABX.boom) {
    const b = ABX.boom;
    b.t += dt;
    const out = b.t < 0.42,
      hp = [LZ.x, LZ.y + 0.45, LZ.z];
    if (out) {
      if (b.apunta) b.p[1] += objSube(b.p, 11) * dt; // (a la altura del objetivo)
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
  }
  // bola de fuego
  if (ABX.fball) {
    const q = ABX.fball;
    q.t += dt;
    if (q.apunta) q.v[1] = objSube(q.p, 8); // (a la altura del objetivo, donde esté ahora)
    q.p[0] += q.v[0] * dt;
    q.p[1] += q.v[1] * dt;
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
    if (
      Math.hypot(cx - q.p[0], cz - q.p[2]) > 1e-4 ||
      q.t > 0.9 ||
      (gy !== null && q.p[1] < gy + 0.1) ||
      mobToca(q.p, 0.15)
    ) {
      mobGolpe(q.p, 1.4, 3, { empuje: 4 });
      burst(q.p, 40, 4.5, [39, 32, 31, 46, 1], 1, 0.6, 3, 1);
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
      mobGolpe([x, y + 0.2, z], 0.55, 1, { empuje: 1.5 });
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
    if (l2.t > 2.6) ABX.leaf = null;
  }
  // aliento de dragón (mantener clic derecho)
  if (ABX.hold === 'dragon') {
    const f = fwd(),
      h = [LZ.x + f[0] * 0.3, LZ.y + 0.45, LZ.z + f[1] * 0.3],
      pe = objPend(h); // (inclinado hacia el objetivo)
    for (let k = 0; k < 4; k++) {
      const sp = rr(0.38),
        a = LZ.face + sp,
        v = 6 + Math.random() * 2;
      fx(
        h.slice(),
        [Math.sin(a) * v, rr(0.6) + 0.3 + pe * v, Math.cos(a) * v],
        0.45,
        [39, 32, 31, 46, 30, 1],
        k % 3 ? 0 : 1,
        -1,
        2.2
      );
    }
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
    HOL.shake = Math.max(HOL.shake, 0.12 * k);
    if (g.t >= 5) {
      ABX.sing = null;
      mobGolpe(p, 3, 4, { empuje: 6 });
      burst(p, 70, 6, [39, 51, 36, 62], 1, 0.8, 0, 0);
      flash(0.45, 80);
      HOL.shake = 0.8;
      Snd.burst(70, 1.8, 0.5, 'lowpass', true);
      Snd.tone(400, 60, 1, 0.12, 'sawtooth');
    }
  }
}
