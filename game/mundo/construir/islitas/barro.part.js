    if (th === 'barro') {
      // charcas de barro, corral de madera, abrevadero, pocilga y paja
      for (const [px, pz, pr] of MUD.pools) {
        for (let gz = -pr; gz <= pr; gz += 0.055)
          for (let gx = -pr * 1.2; gx <= pr * 1.2; gx += 0.055) {
            const e = Math.hypot(gx / 1.2, gz) / pr;
            if (e > 1.05) continue;
            const jx = px + gx + (rnd() - 0.5) * 0.03,
              jz = pz + gz / 1.2 + (rnd() - 0.5) * 0.03;
            B.disc(
              jx,
              y + 0.012,
              jz,
              [0, 1, 0],
              0.045,
              0.006,
              P(e > 0.85 ? (rnd() < 0.5 ? 18 : 20) : rnd() < 0.06 ? 19 : rnd() < 0.5 ? 16 : 17),
              2.6,
              {}
            );
            if (e < 0.8 && rnd() < 0.015) B.iso(jx, y + 0.03, jz, 0.018, P(rnd() < 0.5 ? 19 : 59), 2.6, {});
          }
        for (let q = 0; q < 26; q++) {
          const a = rnd() * TAU,
            d = pr * (1 + rnd() * 0.25);
          B.iso(
            px + Math.cos(a) * d * 1.2,
            y + 0.03,
            pz + Math.sin(a) * d,
            0.03,
            P([20, 21, 17][(rnd() * 3) | 0]),
            2.6,
            {}
          );
        }
      }
      const [pcx, pcz, pR] = MUD.pen,
        NP = 22,
        gapA = Math.atan2(z + r * 0.35 - pcz, x - r * 0.5 - pcx);
      for (let k = 0; k < NP; k++) {
        const a = (k / NP) * TAU,
          a2 = ((k + 1) / NP) * TAU,
          da = Math.abs(((a - gapA + Math.PI * 3) % TAU) - Math.PI);
        if (da < 0.35) continue;
        const px = pcx + Math.cos(a) * pR,
          pz = pcz + Math.sin(a) * pR * 0.9,
          qx = pcx + Math.cos(a2) * pR,
          qz = pcz + Math.sin(a2) * pR * 0.9;
        S.tube(
          [
            [px, y - 0.02, pz],
            [px, y + 0.34, pz]
          ],
          0.03,
          0.026,
          woodM,
          { res: 0.02 }
        );
        ISLET_COLL.push({ c: [px, pz, 0.05], top: y + 0.34 });
        if (Math.abs(((a2 - gapA + Math.PI * 3) % TAU) - Math.PI) >= 0.35)
          for (const hh of [0.14, 0.28])
            S.tube(
              [
                [px, y + hh, pz],
                [qx, y + hh + (rnd() - 0.5) * 0.03, qz]
              ],
              0.017,
              0.017,
              woodM,
              { res: 0.018 }
            );
      }
      {
        const tx = pcx + 0.5,
          tz = pcz + 0.9;
        S.box([tx, y + 0.08, tz], [0.32, 0.08, 0.12], woodM, { res: 0.025 });
        for (let gx = -0.27; gx <= 0.27; gx += 0.04)
          for (let gz = -0.07; gz <= 0.07; gz += 0.04)
            B.disc(tx + gx, y + 0.165, tz + gz, [0, 1, 0], 0.03, 0.004, P(rnd() < 0.3 ? 52 : 56), 2.6, {});
        ISLET_COLL.push({ box: [tx - 0.34, tx + 0.34, tz - 0.14, tz + 0.14], top: y + 0.17 });
      }
      {
        const hx = x - 1.3,
          hz = z - 2.05;
        S.box([hx, y + 0.28, hz], [0.42, 0.28, 0.32], { r: [20, 21, 59, 19] }, { res: 0.03, rd: 0.02 });
        S.lathe([hx, y + 0.56, hz], 0.32, [0.58, 0.02], { r: [46, 47, 48, 49] }, { res: 0.03 });
        S.box([hx + 0.1, y + 0.16, hz + 0.33], [0.13, 0.16, 0.01], { r: [1, 29] }, { res: 0.02 });
        ISLET_COLL.push({ box: [hx - 0.44, hx + 0.44, hz - 0.34, hz + 0.34], top: y + 0.88 });
      }
      for (let k = 0; k < 3; k++) {
        const [px, pz] = spotX();
        S.lathe([px, y, pz], 0.2, [0.17, 0.15], { r: [46, 47, 48, 49] }, { res: 0.035 });
        ISLET_COLL.push({ c: [px, pz, 0.18], top: y + 0.2 });
      }
      for (let k = 0; k < 160; k++) {
        const [px, pz] = spotX(1.2);
        B.iso(px, y + 0.03 + rnd() * 0.06, pz, 0.024, P([47, 48, 49, 46, 13][(rnd() * 5) | 0]), 2.4, {});
      }
    }
