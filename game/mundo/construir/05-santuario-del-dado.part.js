  /* --- santuario del teseracto --- */
  // pedestal del dado: plataforma con sillares tallados, grada, columna con anillo de oro, cuenco y cuatro garras de cristal
  {
    const tx = T[0],
      tz = T[2],
      lightS = { r: [5, 6, 7, 55] },
      darkS = { r: [2, 3, 4, 5] },
      gold = { r: [21, 59, 50, 48] };
    S.lathe([tx, GY - 0.02, tz], 0.07, [1.0, 0.97], darkS, { res: 0.04 });
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU;
      S.box(
        [tx + Math.cos(a) * 0.98, GY + 0.03, tz + Math.sin(a) * 0.98],
        [0.11, 0.055, 0.11],
        k % 2 ? lightS : stone,
        { res: 0.03, rd: 0.02 }
      );
    }
    S.lathe([tx, GY + 0.05, tz], 0.1, [0.74, 0.7], lightS, { res: 0.035 });
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * TAU;
      B.iso(tx + Math.cos(a) * 0.73, GY + 0.11, tz + Math.sin(a) * 0.73, 0.016, P(k % 6 ? 51 : 36), 2.6, { em: true });
    }
    S.lathe([tx, GY + 0.15, tz], 0.08, [0.46, 0.36], stone, { res: 0.03 });
    S.tube(
      [
        [tx, GY + 0.22, tz],
        [tx, GY + 0.5, tz]
      ],
      0.3,
      0.26,
      { r: [4, 5, 6, 7] },
      { res: 0.03, bump: [0.02, 8] }
    );
    S.lathe([tx, GY + 0.33, tz], 0.04, [0.31, 0.31], gold, { res: 0.018 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      for (let q = 0; q < 4; q++)
        B.iso(tx + Math.cos(a) * 0.3, GY + 0.39 + q * 0.025, tz + Math.sin(a) * 0.3, 0.015, P(q % 2 ? 51 : 62), 2.6, {
          em: true
        });
    }
    S.lathe([tx, GY + 0.5, tz], 0.1, [0.3, 0.48], lightS, { res: 0.028 });
    S.lathe([tx, GY + 0.6, tz], 0.025, [0.49, 0.47], gold, { res: 0.016 });
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU,
        d = Math.sqrt(rnd()) * 0.38;
      B.disc(
        tx + Math.cos(a) * d,
        GY + 0.6,
        tz + Math.sin(a) * d,
        [0, 1, 0],
        0.05,
        0.008,
        P(rnd() < 0.5 ? 61 : 36),
        1.6,
        { em: true }
      );
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4,
        ca = Math.cos(a),
        sa = Math.sin(a),
        pts = [];
      for (let q = 0; q <= 5; q++) {
        const u = q / 5,
          r = 0.46 + Math.sin(u * Math.PI) * 0.12 - u * 0.18,
          h = GY + 0.6 + u * 0.55;
        pts.push([tx + ca * r, h, tz + sa * r]);
      }
      S.tube(pts, 0.05, 0.015, gold, { res: 0.016 });
      const tp = pts[5];
      S.tube([tp, [tp[0] - ca * 0.04, tp[1] + 0.16, tp[2] - sa * 0.04]], 0.04, 0.005, crys, { res: 0.014 });
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3,
      r = 1.25 + (k % 2) * 0.25,
      x = T[0] + Math.cos(a) * r,
      z = T[2] + Math.sin(a) * r,
      h = 0.45 + rnd() * 0.6;
    S.tube(
      [
        [x, GY - 0.05, z],
        [x + Math.cos(a) * 0.15, GY + h, z + Math.sin(a) * 0.15]
      ],
      0.13 + rnd() * 0.05,
      0.02,
      crys,
      { res: 0.04 }
    );
  }

