  /* (el brillo del farolillo pintado en el suelo y la luz del farol sobre la hierba se quitaron: teñían de rojo la hierba
     al pasar. La luz del personaje la da ahora la iluminación nueva, si está activada) */
  {
    const fl = flicker(t, dt);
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
      D[o + 3] = FL.d[j] * (l === 2 ? 0.25 + 0.95 * v : 0.6 + 0.5 * v) * POSE.flame;
    }
    markRange(G.flame0, G.flame1);
  }
