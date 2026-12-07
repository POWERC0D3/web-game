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
