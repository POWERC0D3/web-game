  /* parapente: cajones inflados en arco (las 'curvitas'), borde de fuga que tiembla, suspentes finas y cintas en las puntas.
     Cada cajón es su propia pieza (delante y detrás) para que la tela ondee; los colores se guardan por 'papel' y cada personaje los repinta */
  const GLR = { idx: [], role: [], lit: [] },
    GLD = GLIDE_GEO;
  const glPut = (x, y, z, sz, role, lit, dens = 2.6) => {
    GLR.idx.push(B.count());
    GLR.role.push(role);
    GLR.lit.push(lit);
    B.iso(
      x,
      y,
      z,
      sz,
      P(GLIDE_PAL[0][role][Math.min(GLIDE_PAL[0][role].length - 1, (lit * GLIDE_PAL[0][role].length) | 0)]),
      dens,
      {}
    );
  };
  const lam = n => clamp(0.5 + 0.5 * (n[0] * -0.45 + n[1] * 0.75 + n[2] * 0.5), 0, 0.999);
  for (let c = 0; c < GLD.N; c++)
    for (const rear of [0, 1])
      rig.own((rear ? 'gt' : 'gc') + c, () => {
        for (let ux = 0; ux <= 1.0001; ux += 1 / 7) {
          const u = -1 + ((c + ux) * 2) / GLD.N,
            ph = GLD.ph(u),
            [ax, ay] = GLD.arc(u),
            bul = Math.sin(ux * Math.PI);
          for (let v = rear ? GLD.hv : 0; v <= (rear ? 1.0001 : GLD.hv); v += 0.055) {
            const z = GLD.z(v),
              th = GLD.thick(v) * (0.55 + 0.45 * bul),
              nrm = [Math.sin(ph) * 0.8, Math.cos(ph), (0.5 - v) * 0.6];
            const role = ux < 0.07 || ux > 0.93 ? 2 : v > 0.9 ? 3 : c % 2 ? 1 : 0;
            glPut(ax + Math.sin(ph) * th, ay + Math.cos(ph) * th, z, 0.024, role, lam(nrm)); // extradós (arriba)
            glPut(ax - Math.sin(ph) * 0.006, ay - Math.cos(ph) * 0.006, z, 0.022, role === 3 ? 3 : 2, 0.2); // intradós (abajo, en sombra)
            if (!rear && v < 0.01)
              for (let q = 1; q < 4; q++)
                glPut(
                  ax + (Math.sin(ph) * th * q) / 4,
                  ay + (Math.cos(ph) * th * q) / 4,
                  z + 0.004,
                  0.02,
                  ux < 0.15 || ux > 0.85 ? 2 : 4,
                  0.3
                );
          }
        }
      });
  // puntas cerradas (estabilos) con ribete
  for (const sd of [-1, 1])
    rig.own(sd < 0 ? 'gc0' : 'gc' + (GLD.N - 1), () => {
      const [ax, ay] = GLD.arc(sd);
      for (let v = 0; v <= 1; v += 0.06)
        for (let h = 0; h < 0.09; h += 0.02)
          glPut(ax + sd * 0.01, ay - h, GLD.z(v), 0.02, h > 0.07 ? 3 : sd < 0 ? 0 : 1, 0.55);
    });
  // suspentes hasta los mosquetones
  rig.own('glider', () => {
    for (let c = 0; c <= GLD.N; c++) {
      const u = -1 + (c * 2) / GLD.N,
        [ax, ay] = GLD.arc(u),
        sx = Math.sign(u) || 1,
        R0 = [sx * 0.06, 0.43, 0.0];
      for (const v of [0.12, 0.55]) {
        const e = [ax, ay - 0.01, GLD.z(v)];
        for (let s2 = 0; s2 <= 1.0001; s2 += 1 / 26)
          glPut(
            R0[0] + (e[0] - R0[0]) * s2,
            R0[1] + (e[1] - R0[1]) * s2,
            R0[2] + (e[2] - R0[2]) * s2,
            0.0055,
            3,
            0.7,
            1.6
          );
      }
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) glPut(sx * 0.06, 0.43 + k * 0.012, 0, 0.012, 3, 0.8);
  });
  // cintas finas que ondean en las puntas
  for (const sd of [-1, 1])
    for (let k = 0; k < GLD.SEG; k++)
      rig.own('gs' + (sd < 0 ? 'L' : 'R') + k, () => {
        const b = GLD.tail(sd);
        for (let q = 0; q < 9; q++)
          for (const w of [-0.012, 0, 0.012])
            glPut(
              b[0] + w * (1 - k * 0.25),
              b[1],
              b[2] - k * GLD.SL - (q * GLD.SL) / 9,
              0.009,
              4,
              0.6 + (q % 2) * 0.3,
              2.2
            );
      });

  S.box([-0.05, 0.06, 0], [0.032, 0.06, 0.035], dark, { res: 0.015, tag: 'legL' });
  S.box([0.05, 0.06, 0], [0.032, 0.06, 0.035], dark, { res: 0.015, tag: 'legR' });
  S.box([0, 0.31, -0.13], [0.12, 0.075, 0.012], capeM, { res: 0.014, tag: 'cape1' });
  S.box([0, 0.16, -0.14], [0.13, 0.075, 0.012], capeM, { res: 0.014, tag: 'cape2' });
  await S.bakeAsync();
  let flame0 = 0,
    flame1 = 0;
  rig.own('face', () => {
    for (let n = 0; n < 60; n++) {
      const a = rnd() * TAU,
        r = Math.sqrt(rnd()) * 0.07;
      B.disc(Math.cos(a) * r, 0.44 + Math.sin(a) * r * 0.85, 0.09, [0, 0, 1], 0.014, 0.004, P(29), 3, {});
    }
    for (const x of [-0.033, 0.033]) B.iso(x, 0.445, 0.105, 0.016, P(32), 3, { em: true });
    /* mini candelabro en la mano izquierda: mano, vástago, platillo, dos brazos, tres velitas y sus llamas */
    const hx = -0.128,
      hz = 0.075;
    B.iso(hx, 0.205, hz - 0.01, 0.02, P(24), 3, {});
    B.iso(hx, 0.212, hz, 0.014, P(23), 3, {});
    for (let y = 0.222; y < 0.272; y += 0.007) B.iso(hx, y, hz, 0.0085, P(y < 0.24 ? 21 : 59), 3, {});
    for (let k = 0; k < 8; k++) {
      const a = (k * TAU) / 8;
      B.iso(hx + Math.cos(a) * 0.014, 0.272, hz + Math.sin(a) * 0.01, 0.008, P(k % 2 ? 50 : 59), 3, {});
    }
    for (const sx of [-1, 1])
      for (let t = 0; t <= 1.001; t += 0.2)
        B.iso(hx + sx * 0.034 * t, 0.268 + 0.02 * t * t, hz, 0.0075, P(t > 0.5 ? 50 : 59), 3, {});
    const tips = [
      [hx, 0.278],
      [hx - 0.034, 0.29],
      [hx + 0.034, 0.29]
    ];
    for (const [x, y] of tips) {
      B.iso(x, y + 0.002, hz, 0.0095, P(48), 3, {});
      for (let c = 0; c < 2; c++) B.iso(x, y + 0.01 + c * 0.008, hz, 0.0075, P(38), 3, {});
    }
    flame0 = B.count();
    for (const [x, y] of tips) {
      B.iso(x, y + 0.03, hz, 0.0085, P(31), 3, { em: true });
      B.iso(x, y + 0.039, hz, 0.007, P(49), 3, { em: true });
      B.iso(x, y + 0.047, hz, 0.005, P(39), 3, { em: true });
    }
    flame1 = B.count();
  });
