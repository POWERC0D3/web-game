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
