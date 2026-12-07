  /* --- vidriera (splats emisivos) --- */
  for (let y = -WR; y <= WR; y += 0.028)
    for (let x = -WR; x <= WR; x += 0.028) {
      const r = Math.hypot(x, y) / WR;
      if (r > 1) continue;
      const g = glassAt(r, Math.atan2(y, x));
      B.disc(
        WIN[0] + x,
        WIN[1] + y,
        WIN[2] - 0.05,
        [0, 0, 1],
        0.02,
        0.008,
        P(g.lead ? 29 : g.c),
        3,
        g.lead ? {} : { em: true }
      );
    }
  /* --- haz de luz coloreado y proyección en el suelo --- */
  const floorPt = (r, th) => [FLOOR[0] + Math.cos(th) * r * 0.85, FLOOR[1], FLOOR[2] - Math.sin(th) * r * 0.62];
  for (let n = 0; n < 2600; n++) {
    const r = Math.sqrt(rnd()) * 0.97,
      th = rnd() * TAU,
      g = glassAt(r, th);
    if (g.lead) continue;
    const s = Math.pow(rnd(), 0.9),
      w = [WIN[0] + Math.cos(th) * r * WR, WIN[1] + Math.sin(th) * r * WR, WIN[2]],
      f = floorPt(r, th);
    B.iso(lerp(w[0], f[0], s), lerp(w[1], f[1] + 0.05, s), lerp(w[2], f[2], s), 0.04, P(g.c), 0.11 + 0.16 * s * s, {
      em: true,
      nd: true
    });
  }
  for (let y = -1; y <= 1; y += 0.04)
    for (let x = -1; x <= 1; x += 0.04) {
      const r = Math.hypot(x, y);
      if (r > 0.98) continue;
      const g = glassAt(r, Math.atan2(y, x));
      if (g.lead) continue;
      const p = floorPt(r, Math.atan2(y, x));
      B.disc(p[0], p[1], p[2], [0, 1, 0], 0.026, 0.006, P(g.c), 1.6, { em: true });
    }
  /* runas del santuario */
  for (let n = 0; n < 360; n++) {
    const a = (n / 360) * TAU,
      rr = n % 4 === 0 ? 0.82 : 1.0;
    if (Math.sin(a * 9) > 0.7) continue;
    B.iso(T[0] + Math.cos(a) * rr, GY + 0.03, T[2] + Math.sin(a) * rr, 0.02, P(n % 3 ? 51 : 50), 3, { em: true });
  }

