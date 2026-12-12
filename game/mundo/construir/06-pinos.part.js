  /* --- pinos oscuros, cada uno distinto --- */
  const pine = { r: [9, 10, 11, 12] },
    bark = { r: [16, 20, 17, 21] },
    deadM = { r: [16, 17, 18, 19] };
  const copasPino = [];
  for (const [x, z, sc] of TREES) {
    const h = (2.0 + rnd() * 1.1) * sc,
      lean = [(rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25];
    S.tube(
      [
        [x, GY - 0.05, z],
        [x + lean[0], GY + h * 0.85, z + lean[1]]
      ],
      0.11 * sc + 0.03,
      0.03,
      bark,
      { res: 0.045 }
    );
    const tiers = 4 + (rnd() < 0.5 ? 1 : 0);
    copasPino.push({ x, z, sc, h, lean, tiers });
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers,
        y = GY + h * (0.18 + f * 0.7),
        r = (0.62 - f * 0.44) * sc * (0.9 + rnd() * 0.25);
      S.lathe(
        [x + lean[0] * f + (rnd() - 0.5) * 0.08, y, z + lean[1] * f + (rnd() - 0.5) * 0.08],
        h * 0.34 * (1 - f * 0.25),
        [r, 0.02],
        pine,
        { res: 0.09, bump: [0.07, 5] }
      );
    }
  }
  for (const [x, z] of DEAD) {
    const h = 1.6 + rnd() * 0.6;
    S.tube(
      [
        [x, GY - 0.05, z],
        [x + 0.1, GY + h, z - 0.05]
      ],
      0.1,
      0.03,
      deadM,
      { res: 0.045 }
    );
    for (let b = 0; b < 4; b++) {
      const a = rnd() * TAU,
        y = GY + h * (0.45 + b * 0.13),
        l = 0.5 - b * 0.08,
        ty = y + 0.25 + rnd() * 0.2;
      S.tube(
        [
          [x + 0.03 * b, y, z],
          [x + Math.cos(a) * l, ty, z + Math.sin(a) * l]
        ],
        0.035,
        0.008,
        deadM,
        { res: 0.035 }
      );
      if (b === 1 || b === 2) DEAD_TIPS.push([x + Math.cos(a) * l * 0.85, ty - 0.03, z + Math.sin(a) * l * 0.85]);
    }
  }
  const cap = K.light.capture(B, S);
  S.pre = (x, y, z) => !splatOculto(x, y, z); // sin la panza del césped, que nunca se ve (ver geografia.js)
  await S.bakeAsync();
  S.pre = null;
