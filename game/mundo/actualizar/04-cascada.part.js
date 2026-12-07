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
