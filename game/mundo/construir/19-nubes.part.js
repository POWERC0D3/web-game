  /* mar de nubes muy por debajo de la isla y velos altos: dan textura al cielo despejado */
  const sea0 = B.count(),
    sea = [];
  for (let c = 0; c < 70; c++) {
    const a = rnd() * TAU,
      R = 7 + Math.pow(rnd(), 0.8) * 24,
      cx = Math.cos(a) * R,
      cz = Math.sin(a) * R * 0.9 + 2,
      cy = -9.5 - rnd() * 3.5,
      sz = 0.8 + rnd() * 0.9,
      np = 9 + ((rnd() * 8) | 0);
    for (let n = 0; n < np; n++) {
      const u = rnd(),
        w = rnd() * TAU,
        rr = Math.sqrt(rnd()) * 1.6 * sz,
        top = rnd();
      const x = cx + Math.cos(w) * rr * 1.4,
        z = cz + Math.sin(w) * rr * 0.8,
        y = cy + top * 0.55 * sz - rr * 0.12;
      sea.push([x, y, z]);
      B.iso(
        x,
        y,
        z,
        (0.45 + u * 0.55) * sz,
        P(top > 0.7 ? 39 : top > 0.35 ? 38 : top > 0.15 ? 58 : 52),
        0.28 + rnd() * 0.3,
        { nd: true }
      );
    }
  }
  for (let n = 0; n < 160; n++) {
    const a = rnd() * TAU,
      b = 0.15 + rnd() * 0.5,
      d = [Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)],
      L = 1 + ((rnd() * 4) | 0);
    for (let q = 0; q < L; q++) {
      const x = d[0] * 30 - d[2] * q * 1.1,
        y = d[1] * 20 - 4,
        z = d[2] * 30 + d[0] * q * 1.1;
      sea.push([x, y, z]);
      B.iso(x, y, z, 0.9 + rnd() * 0.7, P(rnd() < 0.6 ? 39 : 58), 0.12 + rnd() * 0.12, { nd: true });
    }
  }

  const sea1 = B.count();
