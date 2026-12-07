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

