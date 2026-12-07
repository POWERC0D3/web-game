  /* cascada */
  const [lipx, lipz] = G.lip,
    [ldx, , ldz] = G.ldir;
  G.falls.forEach((f, k) => {
    const o = (G.fall0 + k) * 16;
    f.t += dt * f.sp;
    if (f.t > 1.6) {
      f.t -= 1.75;
      f.u = Math.random() - 0.5;
    }
    // las gotas nacen un poco antes del borde, corren sobre el agua y caen: la transición río → cascada es continua
    const tt = f.t,
      ft = Math.max(0, tt),
      w = LIP_HW * 2 * (1 + ft * 0.35),
      px = lipx + ldz * f.u * w + ldx * (0.5 * tt + 0.6 * ft),
      pz = lipz - ldx * f.u * w + ldz * (0.5 * tt + 0.6 * ft);
    D[o] = px + Math.sin(tt * 9 + k) * 0.02;
    D[o + 1] = GY + 0.025 - 3.2 * ft * ft;
    D[o + 2] = pz;
    D[o + 3] = Math.hypot(px - hx, pz - hz) < R1 ? 1.2 : 0;
  });
  markRange(G.fall0, G.fall0 + G.falls.length);
