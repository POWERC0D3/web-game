  // plaza de inicio: círculo de losas radiales con una rosa de los vientos y mojones con runas
  {
    const [sx0, sz0] = SPAWN,
      R0 = 1.05,
      flag = { r: [4, 5, 6, 7, 55, 58] };
    S.box([sx0, GY - 0.03, sz0], [R0 + 0.05, 0.04, R0 + 0.05], { r: [2, 3, 4] }, { res: 0.05, rd: 0.04 });
    for (let ring = 0; ring < 4; ring++) {
      const r0 = 0.18 + ring * 0.23,
        n = 6 + ring * 6;
      for (let k = 0; k < n; k++) {
        const a0 = ((k + (ring % 2) * 0.5) / n) * TAU,
          a1 = a0 + TAU / n,
          planes = [
            { n: [0, 1, 0], d: 0.02 },
            { n: [0, -1, 0], d: 0.03 }
          ],
          am = (a0 + a1) / 2,
          rm = r0 + 0.11;
        planes.push(
          { n: [Math.cos(am), 0, Math.sin(am)], d: 0.1 },
          { n: [-Math.cos(am), 0, -Math.sin(am)], d: 0.1 },
          { n: [-Math.sin(a0 + 0.04), 0, Math.cos(a0 + 0.04)].map(v => -v), d: rm * Math.sin(TAU / n / 2) - 0.012 },
          { n: [-Math.sin(a1 - 0.04), 0, Math.cos(a1 - 0.04)], d: rm * Math.sin(TAU / n / 2) - 0.012 }
        );
        S.poly([sx0 + Math.cos(am) * rm, GY - 0.002, sz0 + Math.sin(am) * rm], planes, flag, { res: 0.03, rd: 0.012 });
      }
    }
    S.lathe([sx0, GY - 0.01, sz0], 0.035, [0.17, 0.16], { r: [5, 6, 7, 58] }, { res: 0.025 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU,
        L = k % 2 ? 0.13 : 0.16;
      for (let q = 0; q < 8; q++) {
        const u = q / 8;
        B.iso(
          sx0 + Math.cos(a) * L * u,
          GY + 0.032,
          sz0 + Math.sin(a) * L * u,
          0.016 * (1 - u * 0.6),
          P(k % 2 ? 50 : 51),
          2.6,
          { em: k % 2 === 0 }
        );
      }
    }
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * TAU;
      B.iso(
        sx0 + Math.cos(a) * (R0 + 0.02),
        GY + 0.03,
        sz0 + Math.sin(a) * (R0 + 0.02),
        0.022,
        P(k % 3 ? 12 : 13),
        2.6,
        {}
      );
    }
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU,
        px = sx0 + Math.cos(a) * (R0 + 0.12),
        pz = sz0 + Math.sin(a) * (R0 + 0.12);
      if (
        Math.abs(((a - Math.atan2(PATH[1][1] - sz0, PATH[1][0] - sx0) + 9 * Math.PI) % TAU) - Math.PI) < 0.5 ||
        Math.abs(((a - Math.atan2(PATH[16][1] - sz0, PATH[16][0] - sx0) + 9 * Math.PI) % TAU) - Math.PI) < 0.5
      )
        continue;
      S.tube(
        [
          [px, GY - 0.02, pz],
          [px, GY + 0.3, pz]
        ],
        0.08,
        0.06,
        { r: [3, 4, 5, 6] },
        { res: 0.025, bump: [0.01, 5] }
      );
      B.iso(px + Math.cos(a) * 0.065, GY + 0.22, pz + Math.sin(a) * 0.065, 0.02, P(36), 2.6, { em: true });
      B.iso(px, GY + 0.33, pz, 0.03, P(12), 2.6, {});
      SPAWN_POSTS.push([px, pz]);
    }
  }
