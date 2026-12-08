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
  persHuellas();
