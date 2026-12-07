    {
      const spot = spotX;
      const stoneR = { r: [3, 4, 5, 6, 7] };
      for (let k = 0; k < 7; k++) {
        const [px, pz] = spot();
        const rr = 0.14 + rnd() * 0.2;
        S.ball(
          [px, y + rr * 0.3, pz],
          [rr, rr * 0.7, rr * 0.9],
          th === 'molino'
            ? { r: [59, 20, 46] }
            : th === 'hueso'
              ? bone
              : th === 'pantano'
                ? { r: [9, 10, 11, 2] }
                : th === 'barro'
                  ? { r: [16, 17, 20, 21] }
                  : stoneR,
          { res: 0.035 }
        );
      }
      if (th === 'molino') {
        for (let k = 0; k < 5; k++) {
          const [px, pz] = spot();
          S.lathe([px, y, pz], 0.22, [0.18, 0.16], { r: [46, 47, 48, 49] }, { res: 0.035 });
          ISLET_COLL.push({ c: [px, pz, 0.2], top: y + 0.22 });
        }
        for (let k = 0; k < 9; k++) {
          const a = -0.6 + k * 0.17,
            px = x + Math.cos(a) * r * 0.8,
            pz = z + Math.sin(a) * r * 0.72;
          S.tube(
            [
              [px, y, pz],
              [px, y + 0.35, pz]
            ],
            0.025,
            0.025,
            woodM,
            { res: 0.02 }
          );
        }
        for (let k = 0; k < 500; k++) {
          const a = rnd() * TAU,
            d = 1.4 + rnd() * (r * 0.75 - 1.4),
            px = x + Math.cos(a) * d,
            pz = z - Math.abs(Math.sin(a)) * d * 0.85;
          B.iso(px, y + 0.05 + rnd() * 0.22, pz, 0.03, P([47, 48, 49, 46][(rnd() * 4) | 0]), 2.4, {});
        }
      }
      if (th === 'hueso') {
        // calaveras pequeñas (alguna con vela), huesos largos tirados y vértebras sueltas
        const skull = (px, pz, sc, ang, candle) => {
          const ca = Math.cos(ang),
            sa = Math.sin(ang),
            Q = (f, u, h) => [px + ca * f * sc - sa * u * sc, y + h * sc, pz + sa * f * sc + ca * u * sc];
          S.ball(Q(0, 0, 0.13), [0.14 * sc, 0.13 * sc, 0.13 * sc], bone, { res: 0.018 });
          S.ball(Q(0.09, 0, 0.07), [0.08 * sc, 0.06 * sc, 0.09 * sc], bone, { res: 0.016 });
          for (const sd of [-1, 1])
            S.ball(Q(0.115, sd * 0.055, 0.14), [0.035 * sc, 0.04 * sc, 0.035 * sc], { r: [29, 1] }, { res: 0.012 });
          S.ball(Q(0.15, 0, 0.09), [0.02 * sc, 0.025 * sc, 0.015 * sc], { r: [29, 1] }, { res: 0.01 });
          for (let k = -2; k <= 2; k++) B.iso(...Q(0.155, k * 0.018, 0.045), 0.013 * sc, P(39), 2.6, {});
          for (let k = 0; k < 6; k++) B.iso(...Q(-0.02 + k * 0.02, 0.07 - k * 0.012, 0.24), 0.008, P(2), 2.6, {});
          if (candle) {
            const c = Q(-0.02, 0, 0.25);
            S.tube([c, [c[0], c[1] + 0.1, c[2]]], 0.02, 0.02, { r: [38, 49] }, { res: 0.012 });
            for (let k = 0; k < 3; k++)
              B.iso(c[0], c[1] + 0.1 + k * 0.012, c[2], 0.015 - k * 0.003, P(k ? 49 : 31), 2.6, { em: true });
            for (let k = 0; k < 5; k++)
              B.iso(
                c[0] + (rnd() - 0.5) * 0.05,
                c[1] - 0.01 - rnd() * 0.08,
                c[2] + (rnd() - 0.5) * 0.05,
                0.012,
                P(38),
                2.6,
                {}
              );
          }
          ISLET_COLL.push({ c: [px, pz, 0.15 * sc], top: y + 0.27 * sc });
        };
        for (let k = 0; k < 4; k++) {
          const [px, pz] = spot();
          skull(px, pz, 0.9 + rnd() * 0.5, rnd() * TAU, k < 2);
        }
        for (let k = 0; k < 7; k++) {
          const [px, pz] = spot(1.2),
            a = rnd() * TAU,
            L = 0.2 + rnd() * 0.18,
            e = [Math.cos(a) * L, Math.sin(a) * L];
          S.tube(
            [
              [px - e[0], y + 0.03, pz - e[1]],
              [px + e[0], y + 0.03, pz + e[1]]
            ],
            0.028,
            0.024,
            bone,
            { res: 0.014 }
          );
          for (const sd of [-1, 1])
            for (const o of [-1, 1])
              S.ball(
                [px + sd * e[0] * 1.06 - o * e[1] * 0.12, y + 0.04, pz + sd * e[1] * 1.06 + o * e[0] * 0.12],
                [0.035, 0.035, 0.035],
                bone,
                { res: 0.013 }
              );
        }
        for (let k = 0; k < 10; k++) {
          const [px, pz] = spot(1.2);
          S.ball([px, y + 0.03, pz], [0.05, 0.035, 0.05], bone, { res: 0.014 });
          B.iso(px, y + 0.08, pz, 0.018, P(55), 2.6, {});
        }
      }
      if (th === 'pantano') {
        for (let k = 0; k < 4; k++) {
          const [px, pz] = spot();
          const pr = 0.3 + rnd() * 0.3;
          for (let q = 0; q < 90; q++) {
            const a = rnd() * TAU,
              d = Math.sqrt(rnd()) * pr;
            B.disc(
              px + Math.cos(a) * d * 1.3,
              y + 0.03,
              pz + Math.sin(a) * d,
              [0, 1, 0],
              0.04,
              0.005,
              P(q % 3 ? 15 : 8),
              2.2,
              {}
            );
          }
          for (let q = 0; q < 30; q++) {
            const a = rnd() * TAU,
              d = pr + rnd() * 0.15;
            for (let h2 = 0; h2 < 3; h2++)
              B.iso(
                px + Math.cos(a) * d * 1.3,
                y + 0.05 + h2 * 0.08,
                pz + Math.sin(a) * d,
                0.03,
                P([9, 10, 11, 12][(rnd() * 4) | 0]),
                2.4,
                {}
              );
          }
        }
        for (let k = 0; k < 2; k++) {
          const [px, pz] = spot();
          S.tube(
            [
              [px, y, pz],
              [px, y + 0.6, pz]
            ],
            0.025,
            0.025,
            woodM,
            { res: 0.02 }
          );
          S.ball([px, y + 0.66, pz], [0.05, 0.07, 0.05], emAmb, { res: 0.02 });
        }
      }
      if (th === 'circulo') {
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU + 0.2,
            px = x + Math.cos(a) * r * 0.7,
            pz = z + Math.sin(a) * r * 0.63,
            h = 0.6 + (k % 3) * 0.25;
          if (Math.hypot(px - (x - r * 0.5), pz - (z + r * 0.35)) < 1.0) continue;
          S.tube(
            [
              [px, y, pz],
              [px, y + h, pz]
            ],
            0.15,
            0.13,
            stone,
            { res: 0.035 }
          );
          ISLET_COLL.push({ c: [px, pz, 0.17], top: y + h });
        }
      }
      if (th === 'mano') {
        for (let k = 0; k < 4; k++) {
          const [px, pz] = spot(1.8),
            h = 0.4 + rnd() * 0.5;
          S.tube(
            [
              [px, y, pz],
              [px + (rnd() - 0.5) * 0.15, y + h, pz]
            ],
            0.09,
            0.07,
            greenSt,
            { res: 0.025 }
          );
          S.ball([px, y + h, pz], [0.08, 0.06, 0.08], greenSt, { res: 0.02 });
          ISLET_COLL.push({ c: [px, pz, 0.1], top: y + h });
        }
      }
    }
