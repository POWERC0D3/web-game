  /* --- agua: río, estanque y charcos (su color se anima cada fotograma) --- */
  const water = [];
  for (let z = -2.0; z <= 6.2; z += 0.045)
    for (let x = -8.4; x <= 0.8; x += 0.045) {
      const rv = river(x, z);
      if (rv.e > 1.0 || !inIsland(x, z, 0.995) || z > LIP[1] + 0.02) continue;
      // f: cercanía al borde de la cascada (0 lejos, 1 en el borde) para el degradado de espuma
      const f = rv.s > 2 ? clamp(1 - (LIP[1] - z) / 1.1, 0, 1) : 0;
      water.push({ i: B.count(), x, z, s: rv.s, e: rv.e, h: rnd(), last: -1, pud: 0, f });
      B.disc(x, GY + 0.012, z, [0, 1, 0], 0.03, 0.006, P(15), 2.8, {});
    }
  for (const [px, pz, pr] of PUDDLES)
    for (let z = pz - pr; z <= pz + pr; z += 0.04)
      for (let x = px - pr * 1.3; x <= px + pr * 1.3; x += 0.04) {
        const e = Math.hypot((x - px) / 1.3, z - pz) / pr + Math.sin(Math.atan2(z - pz, x - px) * 3 + px) * 0.12;
        if (e > 1) continue;
        water.push({ i: B.count(), x, z, s: 0, e, h: rnd(), last: -1, pud: 1 });
        B.disc(x, GY + 0.042, z, [0, 1, 0], 0.025, 0.005, P(8), 2.2, {});
      }
  /* --- cascada: una cortina de agua que cae por el canto, como las de la islita agua (se anima cambiando el color,
     ver 04-cascada.part.js); por delante siguen cayendo algunas gotas sueltas (reservas dinámicas) --- */
  G_CASC2.i0 = B.count();
  {
    const CL = 4.6; // largo de la caída
    for (let w = -LIP_HW; w <= LIP_HW + 1e-6; w += 0.045) {
      // el canto de la isla en esta columna
      let z0 = LIP[1] - 0.1;
      while (inIsland(LIP[0] + w, z0 + 0.02, 1) && z0 < LIP[1] + 1) z0 += 0.02;
      const borde = 1 - (Math.abs(w) / LIP_HW) ** 4; // los lados, más finos y cortos
      for (let dy = 0; dy < CL * (0.75 + 0.25 * borde); dy += 0.045) {
        const f = dy / CL,
          out = 0.05 + 0.3 * Math.sqrt(dy);
        B.iso(
          LIP[0] + w * (1 + f * 0.5) + (rnd() - 0.5) * 0.025,
          GY + 0.01 - dy,
          z0 + out + (rnd() - 0.5) * 0.03,
          0.034 + f * 0.022,
          P(56),
          2.4 * (1 - f * 0.78) * (0.55 + 0.45 * borde),
          { nd: true }
        );
      }
    }
  }
  G_CASC2.i1 = B.count();
