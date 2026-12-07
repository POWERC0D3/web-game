const spring = (o, k, target, stiff, damp, dt) => {
  const a = stiff * (target - o[k]) - damp * o[k + 'v'];
  o[k + 'v'] += a * dt;
  o[k] += o[k + 'v'] * dt;
};
const CP = {
  gr: 0,
  grv: 0,
  gq: 0,
  gqv: 0,
  gt: 0,
  gtv: 0,
  sk: 0,
  skv: 0,
  sr: 0,
  srv: 0,
  hp: 0,
  hpv: 0,
  hr: 0,
  hrv: 0,
  p1: 0,
  p1v: 0,
  r1: 0,
  r1v: 0,
  p2: 0,
  p2v: 0,
  r2: 0,
  r2v: 0,
  lf: 0,
  lfv: 0,
  ls: 0,
  lsv: 0
};
function updateWorld(t, dt, sp) {
  const { D, base, stage, rig } = G,
    rows = stage.rows,
    N = G.staticEnd,
    S = G.st,
    W = G.w;
  const hx = hero.x,
    hz = hero.z,
    R1 = GFX.radius >= 99 ? 999 : GFX.radius,
    R0 = R1 - BAND,
    R0q = R0 * R0,
    R1q = (R1 + 0.3) ** 2,
    WINDQ = GFX.wind ? 30 : -1;
  const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1),
    wdx = 0.92,
    wdz = 0.38,
    WS = 0.7 + WX.wind;
  /* chispas mágicas en el borde donde el mundo aparece */
  if (sp > 0.3 && R1 < 99)
    for (let n = 0; n < 2; n++) {
      const s = G.sparks.find(s => s.life <= 0);
      if (!s) break;
      const a = Math.atan2(hero.vz, hero.vx) + (Math.random() - 0.5) * 2.2,
        r = Math.min(R1, 30) - BAND * 0.5 + (Math.random() - 0.5) * 1.2;
      s.x = hx + Math.cos(a) * r;
      s.z = hz + Math.sin(a) * r;
      if (!inIsland(s.x, s.z)) continue;
      s.y = GY - 0.6 - Math.random() * 0.6;
      s.vy = 0.5 + Math.random() * 0.6;
      s.life = 0.7 + Math.random() * 0.6;
    }
  G.sparks.forEach((s, k) => {
    const o = (G.spark0 + k) * 16;
    if (s.life > 0) {
      s.life -= dt;
      s.y = Math.min(GY + 0.35, s.y + s.vy * dt);
      D[o] = s.x;
      D[o + 1] = s.y;
      D[o + 2] = s.z;
      D[o + 3] = s.life > 0 ? 3 : 0;
    } else D[o + 3] = 0;
  });
  markRange(G.spark0, G.spark0 + G.sparks.length);

  G.fr = (G.fr || 0) + 1;
  /* viento como en la versión 1: ráfagas que recorren el prado en la dirección del viento y la hierba se aparta a tu paso */
  if (GFX.wind || G.windWas) {
    G.windWas = GFX.wind;
    for (const c of G.gcells) {
      const dcx = c.x - hx,
        dcz = c.z - hz;
      if (dcx * dcx + dcz * dcz > 42) continue;
      for (let i = c.a; i < c.b; i++) {
        const o = i * 16,
          w = GFX.wind ? G.gwA[i - G.grassStart] : 0,
          bx = base[o],
          bz = base[o + 2];
        let x = bx,
          y = base[o + 1],
          z = bz;
        if (w > 0) {
          const sw =
            w *
            (0.05 * Math.sin(t * 2.7 + bx * 1.7 + bz * 1.3) +
              0.04 * Math.sin(t * 4.3 + bx * 3.1 - bz * 2.2) +
              0.1 * gust * (0.6 + 0.4 * Math.sin(t * 1.1 + bx * 0.4)) * WS);
          x += sw * wdx;
          z += sw * wdz;
          const dx = bx - hx,
            dz = bz - hz,
            d = Math.hypot(dx, dz);
          if (d < 0.55 && hero.y < GY + 0.3) {
            const pp = ((0.55 - d) / 0.55) * w * 0.22;
            x += (dx / (d + 1e-3)) * pp;
            z += (dz / (d + 1e-3)) * pp;
            y -= pp * 0.45;
          }
        }
        D[o] = x;
        D[o + 1] = y;
        D[o + 2] = z;
      }
      for (let r = c.a >> 9; r <= (c.b - 1) >> 9; r++) rows[r] = 1;
    }
  }
  /* agua: corriente, destellos, anillos y reflejo del farolillo */
  const rings = G.rings.filter(r => t - r.t0 < r.life);
  G.rings = rings;
  const lx = hero.x,
    lz = hero.z;
  if (G.fr % 2 === 0)
    for (const w of G.water) {
      const dx = w.x - hx,
        dz = w.z - hz;
      if (dx * dx + dz * dz > R1q) continue;
      let lv = w.pud ? 2 : w.e > 0.72 ? 2 : w.s === 0 && w.e < 0.7 ? 0 : 1;
      if (!w.pud) {
        const fl = Math.sin(w.s * 7.5 - t * 2.6 + w.h * 2 + Math.sin(w.x * 3 + w.z * 2) * 1.2);
        if (fl > 0.96) lv += 2;
        else if (fl > 0.78) lv += 1;
      }
      const gl = Math.sin(w.x * 5.3 + t * 1.7 + w.h) * Math.sin(w.z * 4.1 - t * 1.3);
      if (gl > 0.9) lv += 1;
      for (const r of rings) {
        const age = t - r.t0,
          rad = age * r.sp,
          ax = w.x - r.x,
          az = w.z - r.z;
        if (ax > rad + 0.1 || ax < -rad - 0.1 || az > rad + 0.1 || az < -rad - 0.1) continue;
        const d = Math.hypot(ax, az);
        if (Math.abs(d - rad) < 0.05 + age * 0.015) lv += Math.ceil(r.amp * (1 - age / r.life) * 2);
      }
      const ld = Math.hypot(w.x - lx, w.z - lz);
      if (ld < 0.28) lv += 2;
      else if (ld < 0.55 && ((w.x * 31 + w.z * 17 + t * 6) | 0) % 3 === 0) lv += 1;
      lv = lv > 6 ? 6 : lv;
      if (lv !== w.last) {
        w.last = lv;
        D[w.i * 16 + 7] = PACK[WATER[lv]];
        rows[w.i >> 9] = 1;
      }
    }
  /* cascada */
  const [lipx, lipz] = G.lip,
    [ldx, , ldz] = G.ldir;
  G.falls.forEach((f, k) => {
    const o = (G.fall0 + k) * 16;
    f.t += dt * f.sp;
    if (f.t > 1.6) {
      f.t -= 1.6;
      f.u = Math.random() - 0.5;
    }
    const tt = f.t,
      px = lipx + ldz * f.u * 1.2 + ldx * 1.1 * tt,
      pz = lipz - ldx * f.u * 1.2 + ldz * 1.1 * tt;
    D[o] = px + Math.sin(tt * 9 + k) * 0.02;
    D[o + 1] = GY + 0.02 - 3.2 * tt * tt;
    D[o + 2] = pz;
    D[o + 3] = Math.hypot(px - hx, pz - hz) < R1 ? 1.2 : 0;
  });
  markRange(G.fall0, G.fall0 + G.falls.length);
  /* sombra bajo el personaje: ancla su posición y su altura al suelo */
  {
    const fy = groundAt(hero.x, hero.z, hero.y + 0.05),
      hgt = fy === null ? 9 : hero.y - fy,
      k = fy === null ? 0 : clamp(1 - hgt / 2.5, 0, 1);
    for (let n = 0; n < 14; n++) {
      const o = (G.shadow0 + n) * 16,
        a = (n / 14) * TAU * 2,
        r = (n < 7 ? 0.05 : 0.11) * (1 + hgt * 0.15);
      D[o] = hero.x + Math.cos(a) * r;
      D[o + 1] = (fy ?? -99) + 0.02;
      D[o + 2] = hero.z + Math.sin(a) * r * 0.8;
      D[o + 3] = 1.1 * k;
    }
    markRange(G.shadow0, G.shadow0 + 14);
  }
  /* brillo del farolillo pintado en el suelo (sustituye a la luz dinámica) */
  {
    const fl = flicker(t, dt),
      hp = handPos(),
      lx2 = hp[0],
      lz2 = hp[2],
      fy = groundAt(lx2, lz2, hero.y + 0.05),
      on = GFX.lights && fy !== null ? clamp(1 - (hero.y - fy) / 1.5, 0, 1) : 0;
    for (let n = 0; n < 20; n++) {
      const o = (G.glow0 + n) * 16,
        a = n * 2.39996,
        r = 0.05 + Math.sqrt(n / 20) * 0.26;
      D[o] = lx2 + Math.cos(a) * r;
      D[o + 1] = (fy ?? -99) + 0.025;
      D[o + 2] = lz2 + Math.sin(a) * r * 0.85;
      D[o + 3] = on * (G.nightWas ?? 0) * (0.36 - r * 0.9) * (0.55 + 0.5 * fl) * (0.95 + 0.05 * Math.sin(t * 9 + n));
    }
    markRange(G.glow0, G.glow0 + 20);
    /* llamitas del candelabro: color y densidad bailan con el parpadeo */
    if (!FL.d) {
      FL.d = [];
      for (let i = G.flame0; i < G.flame1; i++) FL.d.push(D[i * 16 + 3]);
    }
    for (let i = G.flame0, j = 0; i < G.flame1; i++, j++) {
      const o = i * 16,
        c = (j / 3) | 0,
        l = j % 3,
        v = clamp(fl + 0.13 * Math.sin(t * (17 + c * 3) + c * 2.1), 0, 1.1);
      const fc = CH.flame;
      D[o + 7] =
        PACK[
          l === 0
            ? v > 0.8
              ? fc[0][0]
              : fc[0][1]
            : l === 1
              ? v > 0.82
                ? fc[1][0]
                : v > 0.62
                  ? fc[1][1]
                  : fc[1][2]
              : v > 0.78
                ? fc[2][0]
                : fc[2][1]
        ];
      D[o + 3] = FL.d[j] * (l === 2 ? 0.25 + 0.95 * v : 0.6 + 0.5 * v);
    }
    markRange(G.flame0, G.flame1);
  }
  /* anillos de las gotas en el suelo */
  for (let k = 0; k < 40; k++) {
    const g = DRING[k];
    for (let q = 0; q < 6; q++) {
      const o = (G.dring0 + k * 6 + q) * 16;
      if (!g) {
        D[o + 3] = 0;
        continue;
      }
      const e = (t - g.t) / 0.32,
        a = (q / 6) * TAU;
      D[o] = g.x + Math.cos(a) * (0.03 + e * 0.1);
      D[o + 1] = GY + 0.02;
      D[o + 2] = g.z + Math.sin(a) * (0.03 + e * 0.1) * 0.85;
      D[o + 3] = e < 1 ? 1.8 * (1 - e) : 0;
    }
  }
  markRange(G.dring0, G.dring0 + 240);
  /* ataques */
  updateAttacks(t, dt);
  updateFauna(t, dt);
  updateZone();
  /* chispas del choque del wall jump */
  for (let k = 0; k < 60; k++) {
    const o = (G.burst0 + k) * 16,
      b = BURST[k];
    if (b && b.life > 0) {
      b.life -= dt;
      b.vy -= 7 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      D[o] = b.x;
      D[o + 1] = b.y;
      D[o + 2] = b.z;
      D[o + 3] = 3 * clamp(b.life / 0.25, 0, 1);
    } else D[o + 3] = 0;
  }
  for (let k = BURST.length - 1; k >= 0; k--) if (BURST[k].life <= 0) BURST.splice(k, 1);
  markRange(G.burst0, G.burst0 + 60);
  /* géiseres */
  {
    let id = G.gey0;
    for (const [gx, gz, gy] of GEYSERS) {
      const near = Math.hypot(gx - hx, gz - hz) < R1 + 2;
      for (let n = 0; n < 160; n++, id++) {
        const o = id * 16;
        if (!near) {
          D[o + 3] = 0;
          continue;
        }
        if (n < 70) {
          // llamas: suben, se estrechan y pasan de naranja a amarillo a rojo oscuro
          const ph = (n * 0.618 + t * (1.4 + (n % 5) * 0.18)) % 1,
            a = n * 2.4 + t * 2,
            r = (0.05 + 0.13 * hash(n, 3)) * (1 - ph * 0.85),
            wob = Math.sin(t * 9 + n) * 0.025 * ph;
          D[o] = gx + Math.cos(a) * r + wob;
          D[o + 1] = gy + 0.07 + ph * (0.38 + 0.2 * hash(n, 9));
          D[o + 2] = gz + Math.sin(a) * r;
          D[o + 7] = PACK[ph < 0.25 ? 32 : ph < 0.55 ? 31 : ph < 0.8 ? 46 : 30];
          D[o + 3] = 2.2 * (1 - ph * 0.7);
        } else if (n < 130) {
          // chispas que suben muy alto (marcan la corriente caliente)
          const ph = (n * 0.37 + t * (0.18 + (n % 7) * 0.025)) % 1,
            a = n * 1.7 + t * 0.8,
            r = 0.05 + ph * 0.5 * hash(n, 5);
          D[o] = gx + Math.cos(a) * r + Math.sin(t * 3 + n) * 0.06 * ph;
          D[o + 1] = gy + 0.25 + ph * 5.5;
          D[o + 2] = gz + Math.sin(a) * r;
          D[o + 3] = (ph < 0.85 ? 1.7 : (1.7 * (1 - ph)) / 0.15) * (0.6 + 0.4 * Math.sin(t * 14 + n * 3));
        } else {
          // humo caliente
          const ph = (n * 0.618 + t * 0.12) % 1,
            a = n * 2.4,
            r = 0.08 + ph * 0.7;
          D[o] = gx + Math.cos(a) * r * 0.5 + Math.sin(t * 0.7 + n) * 0.2 * ph;
          D[o + 1] = gy + 0.6 + ph * 4;
          D[o + 2] = gz + Math.sin(a) * r * 0.5;
          D[o + 3] = 0.5 * Math.sin(ph * Math.PI) * (1 - 0.5 * ph);
        }
      }
    }
    markRange(G.gey0, id);
  }
  /* huellas mojadas */
  G.feet.forEach((f, k) => {
    const o = (G.foot0 + k) * 16,
      age = t - f.t;
    D[o] = f.x;
    D[o + 1] = GY + 0.004;
    D[o + 2] = f.z;
    D[o + 3] = age < 3.5 ? 2.4 * f.w * (1 - age / 3.5) : 0;
  });
  markRange(G.foot0, G.foot0 + G.feet.length);
  /* niebla baja que el personaje arrastra un poco */
  const hvx = hero.vx,
    hvz = hero.vz,
    dec = Math.exp(-0.45 * dt);
  G.mist.forEach((m, k) => {
    const o = (G.mist0 + k) * 16,
      px = m.x + m.dx,
      pz = m.z + m.dz,
      ddx = px - hx,
      ddz = pz - hz,
      d = Math.hypot(ddx, ddz);
    if (d < 0.75 && Math.abs(m.y - hero.y - 0.25) < 0.5) {
      const f = ((0.75 - d) / 0.75) * dt;
      m.dx += ((ddx / (d + 1e-3)) * 0.9 + hvx * 0.55) * f;
      m.dz += ((ddz / (d + 1e-3)) * 0.9 + hvz * 0.55) * f;
      m.dy += 0.25 * f;
    }
    m.dx *= dec;
    m.dz *= dec;
    m.dy *= dec;
    D[o] = m.x + m.dx + Math.sin(t * 0.3 + m.h) * 0.08;
    D[o + 1] = m.y + m.dy + Math.sin(t * 0.5 + m.h) * 0.03;
    D[o + 2] = m.z + m.dz;
    D[o + 3] =
      Math.hypot(m.x - hx, m.z - hz) < R1 && GFX.clouds ? m.a * (1 + Math.min(1.5, Math.hypot(m.dx, m.dz) * 2)) : 0;
  });
  markRange(G.mist0, G.mist0 + G.mist.length);
  /* lluvia */
  const rainOn = GFX.rain && WX.rain > 0.05;
  if (!rainOn) {
    if (!G.rainOff) {
      G.rainOff = 1;
      for (let k = 0; k < G.rain.length * 3; k++) D[(G.rain0 + k) * 16 + 3] = 0;
      markRange(G.rain0, G.rain0 + G.rain.length * 3);
    }
  } else {
    G.rainOff = 0;
    G.rain.forEach((r, k) => {
      const o = (G.rain0 + k * 3) * 16;
      if (r.sp > 0) {
        r.sp -= dt;
        const e = 1 - r.sp / 0.24;
        for (let s = 0; s < 3; s++) {
          const a = s * 2.1 + k * 0.7,
            q = o + s * 16,
            sp2 = 0.11 + (s % 2) * 0.05;
          D[q] = r.x + Math.cos(a) * e * sp2;
          D[q + 1] = r.y + e * (0.16 - e * 0.15);
          D[q + 2] = r.z + Math.sin(a) * e * sp2;
          D[q + 3] = r.sp > 0 ? 2.6 * (1 - e * 0.6) : 0;
        }
        if (r.sp <= 0) r.y = -99;
        return;
      }
      if (r.y < -6 || r.y === -99) {
        if (Math.random() > WX.rain) {
          r.y = -99;
          for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = 0;
          return;
        }
        for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = q === 2 ? 1.1 : 0.55;
        const a = Math.random() * TAU,
          rr = Math.sqrt(Math.random()) * 5.5;
        r.x = hx + Math.cos(a) * rr;
        r.z = hz + Math.sin(a) * rr;
        r.y = 3.5 + Math.random() * 3;
      }
      r.y -= r.v * dt;
      r.x += 0.9 * dt;
      r.z += 0.35 * dt;
      if (r.y < GY && r.y > GY - 0.3 && inIsland(r.x, r.z, 0.97)) {
        r.y = GY + 0.01;
        r.sp = 0.24;
        if (Math.random() < 0.45) dropRing(r.x, r.z);
        if (Math.random() < 0.1 && inWater(r.x, r.z)) ring(r.x, r.z, 0.6, 0.45, 0.6);
        if (Math.random() < 0.04) Snd.drop();
      }
      for (let s = 0; s < 3; s++) {
        const q = o + s * 16;
        D[q] = r.x - s * 0.012;
        D[q + 1] = r.y + s * 0.045;
        D[q + 2] = r.z - s * 0.005;
        D[q + 3] = s === 2 ? 2 : 1.3;
      }
    });
    markRange(G.rain0, G.rain0 + G.rain.length * 3);
  }
  /* nubes */
  if (!GFX.clouds) {
    if (!G.cloudOff) {
      G.cloudOff = 1;
      for (const c of G.clouds) for (const [i] of c.ids) D[i * 16 + 3] = 0;
      markRange(G.clouds[0].ids[0][0], G.mote0);
    }
  } else if (G.fr % 3 === 0 || G.cloudOff) {
    const was = G.cloudOff;
    G.cloudOff = 0;
    for (const c of G.clouds) {
      c.x += c.sp * dt * 3;
      if (c.x > 13) c.x -= 26;
      for (const [i, ox, oy, oz] of c.ids) {
        const o = i * 16;
        D[o] = c.x + ox + Math.sin(t * 0.3 + oz * 2) * 0.1;
        D[o + 1] = oy + Math.sin(t * 0.4 + ox) * 0.05;
        D[o + 2] = c.z + oz;
        if (was) D[o + 3] = G.base[o + 3];
      }
    }
    markRange(G.clouds[0].ids[0][0], G.mote0);
  }
  /* motas en el haz y luciérnagas */
  G.motes.forEach((m, k) => {
    const o = (G.mote0 + k) * 16;
    if (m.beam) {
      m.s = (m.s + dt * 0.03) % 1;
      const f = G.floorPt(m.r, m.th),
        w = [WIN[0] + Math.cos(m.th) * m.r * WR, WIN[1] + Math.sin(m.th) * m.r * WR, WIN[2]];
      D[o] = lerp(w[0], f[0], m.s) + Math.sin(t + m.ph) * 0.04;
      D[o + 1] = lerp(w[1], f[1] + 0.05, m.s) + Math.sin(t * 0.7 + m.ph) * 0.05;
      D[o + 2] = lerp(w[2], f[2], m.s);
      D[o + 3] = Math.hypot(D[o] - hx, D[o + 2] - hz) < R1 ? (0.5 + 0.5 * Math.sin(t * 3 + m.ph)) * 3 : 0;
    } else {
      const a = m.th + t * 0.2,
        r = 1 + m.r * 3.5;
      D[o] = hx * 0.3 + Math.cos(a + m.ph) * r + Math.sin(t * 0.9 + m.ph) * 0.3;
      D[o + 2] = hz * 0.3 + Math.sin(a) * r;
      D[o + 1] = GY + 0.3 + 0.25 * Math.sin(t * 1.3 + m.ph);
      const ok = inIsland(D[o], D[o + 2]) && Math.hypot(D[o] - hx, D[o + 2] - hz) < R1 - 0.5;
      D[o + 3] = ok ? (0.5 + 0.5 * Math.sin(t * 2 + m.ph * 3)) * 3 : 0;
    }
  });
  markRange(G.mote0, G.mote0 + G.motes.length);

  /* isla del teseracto: rotura, rayos, polvo, cometas y teseracto 4D (solo si está cerca) */
  {
    const TI = G.TI,
      O = TESS_O,
      near = Math.hypot(O[0] - hx, O[2] - hz) < R1 + 4;
    if (near) {
      const tt = t % 12; // solo el dado: gira, se deshace en alambre y se vuelve a reconstruir (sin explosión ni teseracto)
      const wire = smooth(3.6, 5.4, tt) - smooth(7.4, 9.2, tt),
        shrink = 0,
        burst = 0,
        bt = 0,
        brk = 0,
        tess = 0;
      G.tAng = (G.tAng || 0) + dt * (0.45 + wire * 2.4);
      const DCw = add3(TI.DC, O),
        A = scaleM(rotM([0.3, 1, 0.2], G.tAng), 1);
      if (!G.millHub) {
        const [mx, mz, , my] = ISLETS[0];
        G.millHub = [mx + 0.35, my + 1.0, mz - 0.3 + 0.3];
      }
      rig.set('Tdie', A, DCw, [DCw[0], DCw[1] + Math.sin(tt * 1.3) * 0.05, DCw[2]]);
      for (const id of TI.faceIds) {
        const o = id * 16,
          d = hash(id, 77) > wire ? 3 : 0;
        if (D[o + 3] !== d) {
          D[o + 3] = d;
          rows[id >> 9] = 1;
        }
      }
      if (brk > 0 || G.tBrk > 0) {
        G.tBrk = brk;
        for (const c of TI.chunks) {
          const e = brk,
            ang = c.orbit * e * (1 + tt * 0.06);
          const p0 = [
              c.c[0] + c.dir[0] * c.dist * e * 0.8,
              c.c[1] + c.dir[1] * c.dist * e * 0.7 + Math.sin(tt * 0.9 + c.spin) * 0.12 * e,
              c.c[2] + c.dir[2] * c.dist * e * 0.55
            ],
            ca = Math.cos(ang),
            sa = Math.sin(ang);
          rig.set(c.tag, K.M.mul(rotM([0, 1, 0], -ang), rotM(c.ax, c.spin * e * (1.2 + tt * 0.08))), add3(c.c, O), [
            p0[0] * ca - p0[2] * sa + O[0],
            p0[1] + O[1],
            p0[0] * sa + p0[2] * ca + O[2]
          ]);
        }
      }
      const vis = tess > 0.01,
        rot4 = v => {
          let [x, y, z, w] = v;
          const r = (a, b, an) => {
            const c = Math.cos(an),
              s = Math.sin(an);
            return [a * c - b * s, a * s + b * c];
          };
          [x, w] = r(x, w, tt * 0.7);
          [y, w] = r(y, w, tt * 0.43);
          [z, w] = r(z, w, Math.sin(tt * 0.5) * 0.8);
          [x, z] = r(x, z, tt * 0.3);
          return [x, y, z, w];
        };
      const sc = 0.5 * tess,
        proj = TI.TV.map(v => {
          const q = rot4(v),
            s = 2.6 / (3.2 - q[3]);
          return [O[0] + q[0] * s * sc, O[1] + 1.75 + q[1] * s * sc, O[2] + q[2] * s * sc];
        });
      let id = TI.tess0;
      for (const [a, b] of TI.TE)
        for (let s = 0; s < TI.EPN; s++) {
          const u = s / (TI.EPN - 1),
            o = id * 16;
          D[o] = lerp(proj[a][0], proj[b][0], u);
          D[o + 1] = lerp(proj[a][1], proj[b][1], u);
          D[o + 2] = lerp(proj[a][2], proj[b][2], u);
          D[o + 3] = vis ? 3 : 0;
          id++;
        }
      for (const f of TI.innerFaces) {
        const [p00, p01, p10, p11] = f.map(i => proj[i]);
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 9; j++) {
            const u = (i + 0.5) / 9,
              v = (j + 0.5) / 9,
              o = id * 16;
            for (let k = 0; k < 3; k++) D[o + k] = lerp(lerp(p00[k], p01[k], v), lerp(p10[k], p11[k], v), u);
            D[o + 3] = vis ? 1.2 : 0;
            id++;
          }
      }
      id = TI.ray0;
      for (const [dx, dy, dz, len] of TI.rays)
        for (let s = 0; s < 26; s++) {
          const o = id * 16,
            f = s / 25,
            rr = (0.15 + f * len * 3.2) * (0.3 + bt * 0.9);
          D[o] = DCw[0] + dx * rr;
          D[o + 1] = DCw[1] + dy * rr;
          D[o + 2] = DCw[2] + dz * rr;
          D[o + 3] = burst > 0.02 && f < burst * 0.8 && ((id / 26) | 0) % 3 === 0 ? 3 : 0;
          id++;
        }
      const dAmt = 0.06 + 0.1 * brk;
      for (const [r, a0, y0, spd, ph] of TI.dust) {
        const o = id * 16,
          a = a0 + tt * spd * (1.4 / r),
          rr = r * 0.55 * (0.7 + 0.5 * brk);
        D[o] = O[0] + Math.cos(a) * rr;
        D[o + 1] = O[1] + 0.2 + y0 * (0.5 + brk) + Math.sin(tt * spd + ph * 9) * 0.15;
        D[o + 2] = O[2] + Math.sin(a) * rr * 0.9;
        D[o + 3] = hash(id, 1) < dAmt ? 3 : 0;
        id++;
      }
      for (const [r, a0, inc, spd, dir] of TI.comets)
        for (let s = 0; s < 34; s++) {
          const o = id * 16,
            a = a0 + dir * (tt * spd - s * 0.022),
            x = Math.cos(a) * r * 0.55,
            z = Math.sin(a) * r * 0.55;
          D[o] = O[0] + x;
          D[o + 1] = O[1] + 0.9 + z * Math.sin(inc) * 0.6;
          D[o + 2] = O[2] + z * Math.cos(inc);
          D[o + 3] = 0;
          id++;
        }
      markRange(TI.tess0, id);
    }
  }
  /* personaje (rig) con capa y cuerpo con física de muelle */
  const sdt = Math.min(dt, 1 / 30),
    lf = hero.lf || 0,
    ls = hero.ls || 0,
    vy = hero.vy;
  const wl = 0.35 + 0.65 * gust,
    wfx = 0.92 * Math.sin(hero.face) + 0.38 * Math.cos(hero.face),
    wsx = 0.92 * Math.cos(hero.face) - 0.38 * Math.sin(hero.face);
  const flut = Math.sin(t * 7.3 + hero.phase * 0.5) * 0.06 + Math.sin(t * 11.1) * 0.03;
  // el aire relativo empuja la capa: avanzar la levanta hacia atrás, el lateral la gira, caer la sube
  const relF = lf + wfx * wl * 0.8,
    relS = ls - wsx * wl * 0.8;
  spring(
    CP,
    'p1',
    clamp(0.26 + relF * 0.32 + Math.max(0, -vy) * 0.12 - Math.max(0, vy) * 0.06 + (hero.af || 0) * 0.012, -0.45, 1.45) +
      flut * (0.4 + Math.abs(relF) * 0.2),
    90,
    11,
    sdt
  );
  spring(CP, 'r1', clamp(-relS * 0.22 - (hero.as || 0) * 0.01, -0.7, 0.7), 70, 9, sdt);
  spring(CP, 'p2', clamp(0.08 + CP.p1 * 0.45 + relF * 0.12 + flut * 1.4, -0.4, 1.0), 55, 6, sdt);
  spring(CP, 'r2', CP.r1 * 0.6, 45, 5, sdt);
  spring(CP, 'lf', clamp(lf * 0.045 + (hero.af || 0) * 0.012, -0.25, 0.4), 60, 10, sdt);
  spring(CP, 'ls', clamp(-(hero.as || 0) * 0.012 - ls * 0.02, -0.35, 0.35), 60, 10, sdt);
  const Y = rotM([0, 1, 0], hero.face),
    squash = hero.land || 0;
  const AN = CH.anim,
    mv01 = clamp(sp / 2, 0, 1),
    rs = (n, A, o, p) => rig.set(n + CH.sfx, A, o, p);
  const bob =
    (hero.ground
      ? Math.abs(Math.sin(hero.phase)) * AN.bob * mv01 +
        Math.pow(Math.abs(Math.sin(hero.phase)), 2) * AN.hop * mv01 -
        squash * 0.03 * AN.squash
      : 0) +
    AN.float * (0.6 + 0.4 * Math.sin(t * 2.2));
  const stretch =
    1 +
    (hero.ground
      ? -squash * 0.25 * AN.squash + Math.abs(Math.sin(hero.phase)) * 0.04 * AN.squash * mv01 * (AN.hop > 0 ? 1 : 0.4)
      : Math.min(0.12, Math.abs(vy) * 0.02) * AN.squash);
  const fp = hero.flip > 0 ? 1 - hero.flip / 0.55 : 0,
    rp = hero.roll > 0 ? 1 - hero.roll / 0.45 : fp,
    ra = hero.roll > 0 ? TAU * rp * rp * (3 - 2 * rp) : fp > 0 ? -TAU * fp * fp * (3 - 2 * fp) : 0,
    RR = rotM([1, 0, 0], ra),
    rc = [0, 0.26, 0],
    rrc = mv(RR, rc),
    rof = mv(Y, [rc[0] - rrc[0], rc[1] - rrc[1], rc[2] - rrc[2]]),
    tuck = 1 - 0.18 * Math.sin(Math.PI * rp);
  const sq = Math.max(0.6, stretch),
    sqx = tuck / Math.sqrt(sq),
    sway = AN.sway * Math.sin(hero.phase) * mv01;
  const YB = mul(
      Y,
      mul(
        RR,
        mul(
          rotM([1, 0, 0], CP.lf * AN.lean * (1 - Math.sin(Math.PI * rp))),
          mul(rotM([0, 0, 1], CP.ls * AN.lean + sway), [sqx, 0, 0, 0, tuck * sq, 0, 0, 0, sqx])
        )
      )
    ),
    HP = [hero.x + rof[0], hero.y + bob + rof[1] - 0.05 * Math.sin(Math.PI * rp), hero.z + rof[2]];
  rs('hero', YB, [0, 0, 0], HP);
  rs('face', YB, [0, 0, 0], HP);
  // falda del traje y punta del gorro: muelles propios
  const stepW = hero.ground ? Math.sin(hero.phase * 2) * clamp(sp / 2.5, 0, 1) : 0;
  spring(CP, 'sk', clamp(lf * 0.06 + (hero.af || 0) * 0.008 - vy * 0.03, -0.3, 0.45) + stepW * 0.05, 80, 8, sdt);
  spring(
    CP,
    'sr',
    clamp(-ls * 0.06 - (hero.as || 0) * 0.008, -0.35, 0.35) + Math.sin(hero.phase) * 0.06 * clamp(sp / 2, 0, 1),
    80,
    8,
    sdt
  );
  spring(
    CP,
    'hp',
    clamp(
      -0.1 - lf * 0.12 - Math.max(0, -vy) * 0.1 + Math.max(0, vy) * 0.08 + squash * 0.5 - wfx * wl * 0.15,
      -1.0,
      0.5
    ) +
      stepW * 0.12 +
      flut * 0.5,
    50,
    4.5,
    sdt
  );
  spring(CP, 'hr', clamp(ls * 0.15 + wsx * wl * 0.1, -0.6, 0.6), 45, 4, sdt);
  const sk = [0, 0.245, 0],
    skw = mv(YB, sk);
  rs('skirt', mul(YB, mul(rotM([1, 0, 0], CP.sk), rotM([0, 0, 1], CP.sr))), sk, [
    HP[0] + skw[0],
    HP[1] + skw[1],
    HP[2] + skw[2]
  ]);
  const hd = [0, 0.51, -0.04],
    hdw = mv(YB, hd);
  rs('hood', mul(YB, mul(rotM([1, 0, 0], CP.hp * (AN.stiff ? 0.4 : 1)), rotM([0, 0, 1], CP.hr))), hd, [
    HP[0] + hdw[0],
    HP[1] + hdw[1],
    HP[2] + hdw[2]
  ]);
  // planeador
  hero.glideK = lerp(hero.glideK || 0, hero.gliding ? 1 : 0, 1 - Math.exp(-14 * dt));
  spring(CP, 'gr', clamp(-ls * 0.1 - (hero.as || 0) * 0.012, -0.5, 0.5), 40, 6, sdt);
  spring(CP, 'gq', clamp(-vy * 0.06 + lf * 0.02, -0.3, 0.3), 35, 5, sdt);
  spring(
    CP,
    'gt',
    clamp(0.25 + lf * 0.08 + Math.max(0, -vy) * 0.06, 0, 0.9) +
      Math.sin(t * 13) * 0.05 * hero.glideK +
      Math.sin(t * 19) * 0.18 * (hero.inflate || 0),
    70,
    6,
    sdt
  );
  // al subir con el aire caliente de una hoguera, la vela se hincha y respira
  hero.inflate = lerp(
    hero.inflate || 0,
    hero.gliding && G.now - (hero.liftT ?? -9) < 0.15 ? 1 : 0,
    1 - Math.exp(-(hero.gliding ? 6 : 10) * dt)
  );
  if (hero.glideK > 0.02) {
    G.glHidden = 0;
    const gp = [0, 0.42, 0],
      gw = mv(YB, gp),
      k = hero.glideK,
      sway = Math.sin(t * 2.3) * 0.04,
      inf = hero.inflate,
      br = Math.sin(t * 7.5) * 0.07 * inf;
    const sx = k * (1 + 0.1 * inf - br * 0.4),
      sy = (0.3 + 0.7 * k) * (1 + 0.55 * inf + br),
      sz = k * (1 + 0.14 * inf - br * 0.3);
    const GA = mul(YB, mul(mul(rotM([0, 0, 1], CP.gr + sway), rotM([1, 0, 0], CP.gq)), [sx, 0, 0, 0, sy, 0, 0, 0, sz])),
      gpos = [HP[0] + gw[0], HP[1] + gw[1] + Math.sin(t * 9) * 0.008 + 0.06 * inf, HP[2] + gw[2]];
    rig.set('glider', GA, gp, gpos);
    const GG = GLIDE_GEO,
      wv = 0.5 + 0.5 * Math.min(1, (Math.hypot(hero.vx, hero.vz) + Math.abs(hero.vy)) / 4);
    const W = p => {
      const d = mv(GA, [p[0] - gp[0], p[1] - gp[1], p[2] - gp[2]]);
      return [gpos[0] + d[0], gpos[1] + d[1], gpos[2] + d[2]];
    };
    for (let c = 0; c < GG.N; c++) {
      const u = -1 + ((c + 0.5) * 2) / GG.N,
        [ax, ay] = GG.arc(u),
        L = [ax, ay, GG.z(0)],
        H = [ax, ay, GG.z(GG.hv)];
      const fA = mul(
          GA,
          rotM([1, 0, 0], (Math.sin(t * 11 + c * 0.9) * 0.025 + Math.sin(t * 23 + c * 2.1) * 0.012) * wv)
        ),
        Lw = W(L);
      rig.set('gc' + c, fA, L, Lw);
      const hw = mv(fA, [H[0] - L[0], H[1] - L[1], H[2] - L[2]]);
      rig.set(
        'gt' + c,
        mul(
          fA,
          rotM([1, 0, 0], CP.gt * 0.55 + (Math.sin(t * 17 + c * 1.3) * 0.09 + Math.sin(t * 29 + c * 0.7) * 0.04) * wv)
        ),
        H,
        [Lw[0] + hw[0], Lw[1] + hw[1], Lw[2] + hw[2]]
      );
    }
    for (const sd of [-1, 1]) {
      let P0 = W(GG.tail(sd)),
        Rk = GA;
      const nm = 'gs' + (sd < 0 ? 'L' : 'R');
      for (let k = 0; k < GG.SEG; k++) {
        const ph = t * 15 - k * 1.4 + (sd > 0 ? 1.7 : 0),
          b = GG.tail(sd),
          S0 = [b[0], b[1], b[2] - k * GG.SL];
        Rk = mul(
          Rk,
          mul(
            rotM([0, 1, 0], Math.sin(ph) * (0.25 + k * 0.15) * wv),
            rotM([0, 0, 1], Math.sin(ph * 0.7 + 1) * 0.35 * wv)
          )
        );
        rig.set(nm + k, Rk, S0, P0);
        const st = mv(Rk, [0, 0, -GG.SL]);
        P0 = [P0[0] + st[0], P0[1] + st[1], P0[2] + st[2]];
      }
    }
  } else {
    const Z = [0.001, 0, 0, 0, 0.001, 0, 0, 0, 0.001],
      far = [hero.x, -200, hero.z],
      gp0 = [0, 0.42, 0];
    if (!G.glHidden) {
      G.glHidden = 1;
      rig.set('glider', Z, gp0, far);
      for (let c = 0; c < GLIDE_GEO.N; c++) {
        rig.set('gc' + c, Z, gp0, far);
        rig.set('gt' + c, Z, gp0, far);
      }
      for (const n of ['gsL', 'gsR']) for (let k = 0; k < GLIDE_GEO.SEG; k++) rig.set(n + k, Z, gp0, far);
    }
  }
  const swg = hero.ground ? Math.sin(hero.phase) * 0.75 * clamp(sp / 2, 0, 1) : -0.5;
  for (const [nm, x, sg] of [
    ['legL', -0.05, 1],
    ['legR', 0.05, -1]
  ]) {
    const hip = [x, 0.12, 0],
      hp = mv(YB, hip);
    rs(nm, mul(YB, rotM([1, 0, 0], (hero.ground ? swg * sg : swg * (sg > 0 ? 1 : 0.4)) * (AN.stiff ? 0.55 : 1))), hip, [
      HP[0] + hp[0],
      HP[1] + hp[1],
      HP[2] + hp[2]
    ]);
  }
  const c1 = [0, 0.385, -0.125],
    c2 = [0, 0.235, -0.14];
  const R1m = mul(YB, mul(rotM([1, 0, 0], CP.p1), rotM([0, 0, 1], CP.r1))),
    w1 = mv(YB, c1);
  const P1 = [HP[0] + w1[0], HP[1] + w1[1], HP[2] + w1[2]];
  rs('cape1', R1m, c1, P1);
  const d12 = mv(R1m, [c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]]);
  rs('cape2', mul(R1m, mul(rotM([1, 0, 0], CP.p2), rotM([0, 0, 1], CP.r2))), c2, [
    P1[0] + d12[0],
    P1[1] + d12[1],
    P1[2] + d12[2]
  ]);
  /* estela del dash */
  if (hero.dashFx > 0)
    for (let n = 0; n < 4; n++) {
      const s = G.sparks.find(s => s.life <= 0);
      if (!s) break;
      s.x = hero.x + (Math.random() - 0.5) * 0.2;
      s.z = hero.z + (Math.random() - 0.5) * 0.2;
      s.y = hero.y + 0.1 + Math.random() * 0.35;
      s.vy = 0.2;
      s.life = 0.35 + Math.random() * 0.2;
    }
  if (G.millHub) rig.set('millmolino', rotM([0, 0, 1], t * 0.9), G.millHub, G.millHub);
  else {
    const [mx, mz, , my] = ISLETS[0];
    G.millHub = [mx + 0.35, my + 1.0, mz];
  }
  /* sol-luna: al fondo, en la parte alta de la vista; cruza de izquierda a derecha durante el día y de noche se vuelve carmesí y baja */
  {
    const az = 0.6 + WX.day * TAU,
      el = 0.34,
      dist = 34;
    const dir = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)],
      c = [dir[0] * dist, GY + dir[1] * dist, dir[2] * dist];
    rig.set('moon', mul(mul(rotM([0, 1, 0], az), rotM([1, 0, 0], -el)), rotM([0, 0, 1], t * 0.03)), [0, 0, 0], c);
  }

  rig.apply();
  /* luces */
  if (G.lit && G.litOn !== GFX.lights) {
    G.litOn = GFX.lights;
    for (const l of Object.values(G.lamps)) l.off = !GFX.lights;
    G.lamp.off = !GFX.lights || (G.nightWas ?? 0) < 0.15;
    G.lit.touch();
    G.litH && G.litH.touch();
  }
  if (G.litH && GFX.lights) {
    const Lh = G.lamp,
      fl = FL.v;
    Lh.p = handPos(0.34);
    const moved = Math.hypot(Lh.p[0] - (G.lpx ?? 1e9), Lh.p[1] - (G.lpy ?? 0), Lh.p[2] - (G.lpz ?? 0)) > 0.03;
    G.lfc = (G.lfc || 0) + 1;
    if (moved || (G.lfc % 3 === 0 && (Math.abs(fl - (G.lfl ?? 0)) > 0.04 || G.lnw !== G.nightWas))) {
      const nw = G.nightWas ?? 0;
      Lh.off = nw < 0.15;
      Lh.s = 0.95 * (0.6 + 0.48 * fl) * nw;
      Lh.r = 1.15 * (0.88 + 0.16 * fl);
      G.lfl = fl;
      G.lnw = G.nightWas;
      G.lpx = Lh.p[0];
      G.lpy = Lh.p[1];
      G.lpz = Lh.p[2];
      G.litH.touch();
    }
  }
  function markRange(a, b) {
    for (let r = a >> 9; r <= (b - 1) >> 9; r++) rows[r] = 1;
  }
}

