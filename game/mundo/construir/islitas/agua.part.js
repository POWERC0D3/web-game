    if (th === 'agua') {
      // laguna transparente con fondo, corales, nenúfares, palmeras, muelle y cascadas
      const L = LAGOON;
      for (let gz = -L.r; gz <= L.r; gz += 0.05)
        for (let gx = -L.r; gx <= L.r; gx += 0.05) {
          const e = Math.hypot(gx / L.r, gz / (L.r * 0.85));
          if (e > 1.06) continue;
          const jx = L.x + gx + (rnd() - 0.5) * 0.02,
            jz = L.z + gz + (rnd() - 0.5) * 0.02;
          B.disc(
            jx,
            y + 0.01,
            jz,
            [0, 1, 0],
            0.042,
            0.005,
            P(e > 0.93 ? (rnd() < 0.5 ? 38 : 49) : e > 0.8 ? 52 : e > 0.55 ? 15 : 8),
            2.6,
            {}
          );
          if (e < 0.94 && rnd() < 0.62)
            B.disc(jx, y + 0.06, jz, [0, 1, 0], 0.05, 0.004, P(rnd() < 0.06 ? 57 : e > 0.7 ? 52 : 56), 0.5, {});
        }
      for (let q = 0; q < 70; q++) {
        const a = rnd() * TAU,
          e = Math.sqrt(rnd()) * 0.85;
        B.iso(
          L.x + Math.cos(a) * e * L.r,
          y + 0.065,
          L.z + Math.sin(a) * e * L.r * 0.85,
          0.014,
          P(rnd() < 0.5 ? 39 : 57),
          2.2,
          { em: true }
        );
      }
      for (let q = 0; q < 160; q++) {
        const a = rnd() * TAU,
          e = 0.96 + rnd() * 0.08;
        B.iso(
          L.x + Math.cos(a) * e * L.r,
          y + 0.05,
          L.z + Math.sin(a) * e * L.r * 0.85,
          0.022,
          P(rnd() < 0.6 ? 39 : 57),
          2.4,
          {}
        );
      }
      for (let c = 0; c < 9; c++) {
        const a = rnd() * TAU,
          e = 0.25 + rnd() * 0.55,
          cx = L.x + Math.cos(a) * e * L.r,
          cz = L.z + Math.sin(a) * e * L.r * 0.85,
          col = [30, 37, 46, 32, 51][c % 5];
        for (let q = 0; q < 14; q++) {
          const h = rnd() * 0.045;
          B.iso(
            cx + (rnd() - 0.5) * 0.1,
            y + 0.015 + h,
            cz + (rnd() - 0.5) * 0.1,
            0.016,
            P(h > 0.03 ? 39 : col),
            2.6,
            {}
          );
        }
      }
      for (let c = 0; c < 7; c++) {
        const a = rnd() * TAU,
          e = 0.3 + rnd() * 0.55,
          cx = L.x + Math.cos(a) * e * L.r,
          cz = L.z + Math.sin(a) * e * L.r * 0.85,
          pr = 0.07 + rnd() * 0.05;
        for (let q = 0; q < 30; q++) {
          const b = rnd() * TAU,
            d = Math.sqrt(rnd()) * pr;
          if (Math.abs(((b - a + 9 * Math.PI) % TAU) - Math.PI) < 0.25) continue;
          B.disc(
            cx + Math.cos(b) * d,
            y + 0.068,
            cz + Math.sin(b) * d,
            [0, 1, 0],
            0.022,
            0.004,
            P(rnd() < 0.5 ? 12 : 13),
            2.6,
            {}
          );
        }
        if (c % 2 === 0)
          for (let q = 0; q < 6; q++)
            B.iso(
              cx + Math.cos(q) * 0.02,
              y + 0.09 + (q % 2) * 0.01,
              cz + Math.sin(q) * 0.02,
              0.016,
              P(q < 5 ? 63 : 49),
              2.6,
              {}
            );
      }
      {
        const a = -0.59,
          ca = Math.cos(a),
          sa = Math.sin(a); // canal hasta el borde y muelle
        for (let d = L.r * 0.9; d < r * 1.1; d += 0.05)
          for (let w = -0.16; w <= 0.16; w += 0.05) {
            const px = L.x + ca * d - sa * w,
              pz = L.z + sa * d * 0.85 + ca * w;
            if (Math.hypot(px - x, (pz - z) / 0.9) > r * 0.97) continue;
            B.disc(
              px,
              y + 0.02,
              pz,
              [0, 1, 0],
              0.04,
              0.005,
              P(Math.abs(w) > 0.12 ? 38 : rnd() < 0.15 ? 57 : 56),
              2.6,
              {}
            );
          }
      }
      {
        const a = 2.2,
          ca = Math.cos(a),
          sa = Math.sin(a);
        for (let k = 0; k < 7; k++) {
          const d = L.r * 1.05 - k * 0.13,
            px = L.x + ca * d,
            pz = L.z + sa * d * 0.85;
          S.box([px, y + 0.1, pz], [0.18, 0.015, 0.05], woodM, { res: 0.02 });
        }
        for (const sd of [-1, 1]) {
          const d = L.r * 0.3,
            px = L.x + ca * d - sa * sd * 0.17,
            pz = L.z + sa * d * 0.85 + ca * sd * 0.17;
          S.tube(
            [
              [px, y - 0.05, pz],
              [px, y + 0.2, pz]
            ],
            0.022,
            0.022,
            woodM,
            { res: 0.018 }
          );
        }
      }
      const palm = (px, pz, h, lean) => {
        const tip = [px + lean[0], y + h, pz + lean[1]],
          pts = [];
        for (let k = 0; k <= 6; k++) {
          const u = k / 6;
          pts.push([px + lean[0] * u * u, y + h * u, pz + lean[1] * u * u]);
        }
        S.tube(pts, 0.065, 0.045, { r: [59, 21, 60, 59] }, { res: 0.022, bump: [0.012, 9] });
        ISLET_COLL.push({ c: [px, pz, 0.08], top: y + h });
        for (let f = 0; f < 7; f++) {
          const a = (f / 7) * TAU + rnd() * 0.3,
            fp = [tip];
          for (let k = 1; k <= 5; k++) {
            const u = k / 5;
            fp.push([
              tip[0] + Math.cos(a) * 0.55 * u,
              tip[1] + 0.12 * u - 0.38 * u * u,
              tip[2] + Math.sin(a) * 0.55 * u
            ]);
          }
          S.tube(fp, 0.05, 0.012, { r: [12, 13, 14, 33] }, { res: 0.018 });
        }
        for (let k = 0; k < 3; k++)
          S.ball(
            [tip[0] + Math.cos(k * 2.1) * 0.06, tip[1] - 0.06, tip[2] + Math.sin(k * 2.1) * 0.06],
            [0.04, 0.04, 0.04],
            { r: [20, 21] },
            { res: 0.015 }
          );
      };
      for (let k = 0; k < 3; k++) {
        const [px, pz] = spotX(L.r + 0.2);
        const out = Math.atan2(pz - z, px - x);
        palm(px, pz, 1.2 + rnd() * 0.4, [Math.cos(out) * 0.35, Math.sin(out) * 0.35]);
      }
      for (let k = 0; k < 14; k++) {
        const a = rnd() * TAU,
          e = 1.02 + rnd() * 0.08,
          px = L.x + Math.cos(a) * e * L.r,
          pz = L.z + Math.sin(a) * e * L.r * 0.85,
          h = 0.25 + rnd() * 0.25;
        S.tube(
          [
            [px, y, pz],
            [px + (rnd() - 0.5) * 0.06, y + h, pz]
          ],
          0.012,
          0.006,
          { r: [12, 13, 33] },
          { res: 0.012 }
        );
        if (k % 3 === 0) S.ball([px, y + h - 0.05, pz], [0.018, 0.04, 0.018], { r: [21, 59] }, { res: 0.012 });
      }
      for (let k = 0; k < 5; k++) {
        const [px, pz] = spotX();
        for (let q = 0; q < 5; q++) {
          const a = (q / 5) * TAU;
          for (let t2 = 0; t2 < 3; t2++)
            B.iso(
              px + Math.cos(a) * (0.02 + t2 * 0.025),
              y + 0.02,
              pz + Math.sin(a) * (0.02 + t2 * 0.025),
              0.018,
              P(k % 2 ? 46 : 30),
              2.6,
              {}
            );
        }
      }
      // cascadas por el canto: se animan cambiando el color (ver updateFauna)
      G_CASC.i0 = B.count();
      for (const a of [-0.59, 1.1, 3.6]) {
        const ca = Math.cos(a),
          sa = Math.sin(a),
          ex = x + ca * r * 0.97,
          ez = z + sa * r * 0.9 * 0.97,
          tx = -sa,
          tz = ca;
        for (let dy = 0; dy < 3.6; dy += 0.045) {
          const f = dy / 3.6,
            out = 0.06 + dy * dy * 0.025;
          for (let w = -0.16; w <= 0.16; w += 0.05)
            B.iso(
              ex + ca * out + tx * w * (1 + f * 0.6) + (rnd() - 0.5) * 0.02,
              y + 0.02 - dy,
              ez + sa * out + tz * w * (1 + f * 0.6) + (rnd() - 0.5) * 0.02,
              0.034 + f * 0.02,
              P(56),
              2.4 * (1 - f * 0.75),
              { nd: true }
            );
        }
      }
      G_CASC.i1 = B.count();
    }
