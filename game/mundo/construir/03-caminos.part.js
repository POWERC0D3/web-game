  // caminos: losas irregulares de piedra clara, al tresbolillo, con juntas de musgo y un bordillo de guijarros
  {
    const flag = { r: [4, 5, 6, 7, 55, 58] },
      segs = [PATH.slice(0, 15), PATH.slice(15)];
    const stone = (cx, cz, ang, rx, rz) => {
      const planes = [
          { n: norm([(rnd() - 0.5) * 0.12, 1, (rnd() - 0.5) * 0.12]), d: 0.022 },
          { n: [0, -1, 0], d: 0.03 }
        ],
        ns = 7;
      for (let k = 0; k < ns; k++) {
        const th2 = ang + (k / ns) * TAU + (rnd() - 0.5) * 0.4,
          c2 = Math.cos(th2 - ang),
          s2 = Math.sin(th2 - ang);
        planes.push({ n: [Math.cos(th2), 0, Math.sin(th2)], d: Math.hypot(rx * c2, rz * s2) * (0.82 + rnd() * 0.18) });
      }
      S.poly([cx, GY - 0.004, cz], planes, flag, { res: 0.032, rd: 0.014 });
    };
    for (const seg of segs) {
      let row = 0;
      for (let i = 0; i < seg.length - 1; i++) {
        const a = seg[i],
          b = seg[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let u = 0; u < L; u += 0.19, row++) {
          const f = u / L,
            pm = seg[Math.max(0, i - 1)],
            pn = seg[Math.min(seg.length - 1, i + 2)];
          const cx = a[0] + (b[0] - a[0]) * f,
            cz = a[1] + (b[1] - a[1]) * f,
            tx = lerp(b[0] - pm[0], pn[0] - a[0], f),
            tz = lerp(b[1] - pm[1], pn[1] - a[1], f),
            tl = Math.hypot(tx, tz) || 1,
            dx = tx / tl,
            dz = tz / tl,
            nx = -dz,
            nz = dx,
            ang = Math.atan2(dz, dx);
          const lanes = row % 2 ? [-0.2, 0.0, 0.2] : [-0.3, -0.1, 0.1, 0.3];
          if (Math.hypot(cx - SPAWN[0], cz - SPAWN[1]) < 1.15) continue;
          for (const off of lanes) {
            if (rnd() < 0.07) continue;
            const w = row % 2 ? 0.092 : 0.082,
              o2 = off + (rnd() - 0.5) * 0.03,
              along = (rnd() - 0.5) * 0.03;
            stone(
              cx + nx * o2 + dx * along,
              cz + nz * o2 + dz * along,
              ang + (rnd() - 0.5) * 0.35,
              0.085 + rnd() * 0.02,
              w + rnd() * 0.015
            );
          }
          for (let k = 0; k < 4; k++) {
            const o2 = (rnd() - 0.5) * 0.72;
            B.iso(
              cx + nx * o2 + dx * (rnd() - 0.5) * 0.18,
              GY + 0.008,
              cz + nz * o2 + dz * (rnd() - 0.5) * 0.18,
              0.018,
              P([11, 12, 13, 33, 18][(rnd() * 5) | 0]),
              2.6,
              {}
            );
          }
          for (const sd of [-1, 1]) {
            if (rnd() < 0.7)
              B.iso(
                cx + nx * sd * (0.42 + rnd() * 0.05),
                GY + 0.018,
                cz + nz * sd * (0.42 + rnd() * 0.05),
                0.022 + rnd() * 0.014,
                P([4, 5, 6, 55][(rnd() * 4) | 0]),
                2.6,
                {}
              );
            if (rnd() < 0.2)
              for (let q = 0; q < 4; q++)
                B.iso(
                  cx + nx * sd * 0.47 + (rnd() - 0.5) * 0.05,
                  GY + 0.03 + q * 0.025,
                  cz + nz * sd * 0.47 + (rnd() - 0.5) * 0.05,
                  0.016,
                  P(q > 2 && rnd() < 0.4 ? 32 : [12, 13, 14][q % 3]),
                  2.6,
                  {}
                );
          }
        }
      }
    }
  }
  // tierra de las calvas: discos de tierra y alguna piedrecita
  for (const [bx, bz, br] of BARE)
    for (let z = bz - br; z <= bz + br; z += 0.065)
      for (let x = bx - br; x <= bx + br; x += 0.065) {
        const jx = x + (rnd() - 0.5) * 0.04,
          jz = z + (rnd() - 0.5) * 0.04;
        if (!bareAt(jx, jz) || !inIsland(jx, jz, 0.95) || river(jx, jz).e < 1.15 || nearPath(jx, jz, 0.62)) continue;
        B.disc(
          jx,
          GY + 0.012,
          jz,
          [0, 1, 0],
          0.042,
          0.006,
          P(rnd() < 0.05 ? 59 : rnd() < 0.35 ? 21 : rnd() < 0.85 ? 20 : 3),
          2.6,
          {}
        );
        if (rnd() < 0.03) B.iso(jx, GY + 0.03, jz, 0.025, P([4, 5, 6][(rnd() * 3) | 0]), 2.6, {});
      }

