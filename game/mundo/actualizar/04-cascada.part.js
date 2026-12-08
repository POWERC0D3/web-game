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
  // la cortina: franjas que bajan (como las cascadas de la islita agua); de noche, con los tonos del río
  if (G_CASC2.i1 > G_CASC2.i0 && (G.fr & 1) === 0 && Math.hypot(hero.x - lipx, hero.z - lipz) < GFX.pop + 12) {
    const ad = G.aguaDia ?? 2,
      C =
        ad === 2
          ? [PACK[39], PACK[57], PACK[56], PACK[52], PACK[56]]
          : [5, 4, 3, 4, 3].map(l => PACK[WATER[Math.min(6, l + ad)]]),
      tc = calmaReloj(t);
    for (let i = G_CASC2.i0; i < G_CASC2.i1; i++) {
      const o = i * 16,
        ph = (D[o + 1] * 3.1 + D[o] * 0.7 + tc * 2.6) % 1;
      D[o + 7] = C[((ph < 0 ? ph + 1 : ph) * 5) | 0];
    }
    for (let r = G_CASC2.i0 >> 9; r <= (G_CASC2.i1 - 1) >> 9; r++) rows[r] = 1;
  }
