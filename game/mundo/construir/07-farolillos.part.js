  /* --- farolillos colgando de las ramas de los árboles muertos (se balancean con el viento) --- */
  DEAD_TIPS.forEach(([x, y, z], k) =>
    rig.own('lan' + k, () => {
      for (let q = 0; q < 8; q++) B.iso(x, y - q * 0.022, z, 0.008, P(q % 2 ? 4 : 50), 2.6, {});
      const cy = y - 0.26;
      for (const sd of [-1, 1])
        for (const sz of [-1, 1])
          for (let q = 0; q < 6; q++) B.iso(x + sd * 0.045, cy - 0.05 + q * 0.02, z + sz * 0.045, 0.011, P(1), 2.6, {});
      for (let q = 0; q < 14; q++) {
        const a = (q / 14) * TAU;
        B.iso(x + Math.cos(a) * 0.05, cy + 0.065, z + Math.sin(a) * 0.05, 0.016, P(q % 2 ? 2 : 50), 2.6, {});
        B.iso(x + Math.cos(a) * 0.045, cy - 0.065, z + Math.sin(a) * 0.045, 0.014, P(2), 2.6, {});
      }
      B.iso(x, cy + 0.085, z, 0.02, P(50), 2.6, {});
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * TAU;
        B.iso(
          x + Math.cos(a) * 0.028,
          cy + ((q % 3) - 1) * 0.02,
          z + Math.sin(a) * 0.028,
          0.026,
          P(q % 3 ? 31 : 47),
          2.4,
          { em: true }
        );
      }
      B.iso(x, cy, z, 0.03, P(49), 2.6, { em: true });
    })
  );
