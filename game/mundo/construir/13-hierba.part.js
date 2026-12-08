  /* --- hierba por celdas (para que el viento solo toque filas cercanas) --- */
  const grassStart = B.count(),
    gw = [];
  const gcells = [];
  for (let cx = -11; cx < 11; cx++)
    for (let cz = -10; cz < 9; cz++) {
      const gc0 = B.count();
      for (let n = 0; n < 66; n++) {
        const x = cx + rnd(),
          z = cz + rnd();
        if (
          !inIsland(x, z, 0.93) ||
          inChapel(x, z, 0.1) ||
          nearPath(x, z, 0.47) ||
          Math.hypot(x - SPAWN[0], z - SPAWN[1]) < 1.15 ||
          (bareAt(x, z) && !nearPath(x, z, 0.62)) ||
          Math.hypot(x - T[0], z - T[2]) < 1.1 ||
          enDescanso(x, z, 0.02) ||
          TREES.some(([a, b]) => Math.hypot(x - a, z - b) < 0.22)
        )
          continue;
        const rv = river(x, z);
        if (rv.e < 1.12 || PUDDLES.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.04)) continue;
        const reed = rv.e < 1.6 && rnd() < 0.5;
        const h = reed ? 0.3 + rnd() * 0.25 : 0.1 + rnd() * 0.2 + (rnd() < 0.08 ? 0.12 : 0),
          segs = h > 0.22 ? 4 : 3,
          flower = rnd() < 0.025;
        for (let s = 0; s < segs; s++) {
          const f = (s + 1) / segs,
            top = s === segs - 1;
          const col =
            top && flower
              ? [58, 32, 37, 58][(rnd() * 4) | 0]
              : (reed ? [9, 10, 11, 12, 14] : [10, 11, 12, 13, 14])[Math.min(4, Math.floor(f * 3.2 + rnd() * 1.4))];
          B.iso(
            x + (rnd() - 0.5) * 0.02 * f,
            GY - 0.02 + h * f,
            z + (rnd() - 0.5) * 0.02 * f,
            top && flower ? 0.034 : 0.03,
            P(col),
            2.6,
            {}
          );
          gw.push(f * f);
        }
      }
      if (B.count() > gc0) gcells.push({ x: cx + 0.5, z: cz + 0.5, a: gc0, b: B.count() });
    }
  const staticEnd = B.count();

