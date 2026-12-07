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
