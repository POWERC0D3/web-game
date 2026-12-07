    if (th === 'hueso') {
      // cráneo de bestia con cuernos, cuencas que brillan, dientes y mandíbula; y un costillar con su columna
      const cx = x + 0.15,
        cz = z - 0.35,
        bD = { r: [53, 54, 55, 58] },
        holeM = { r: [29, 1, 2] };
      S.ball([cx, y + 0.48, cz], [0.42, 0.36, 0.38], bone, { res: 0.026 });
      S.ball([cx + 0.24, y + 0.62, cz], [0.24, 0.1, 0.38], bone, { res: 0.024 });
      S.ball([cx + 0.6, y + 0.34, cz], [0.38, 0.17, 0.22], bone, { res: 0.024 });
      S.ball([cx + 0.92, y + 0.3, cz], [0.12, 0.12, 0.17], bone, { res: 0.02 });
      for (const sd of [-1, 1]) {
        S.ball([cx + 0.38, y + 0.53, cz + sd * 0.19], [0.1, 0.1, 0.1], holeM, { res: 0.016 });
        for (let k = 0; k < 4; k++)
          B.iso(
            cx + 0.44,
            y + 0.53 + (k % 2) * 0.02,
            cz + sd * 0.19 + (k > 1 ? 0.02 : -0.02),
            0.028,
            P(k ? 57 : 39),
            2.6,
            { em: true }
          );
        S.ball([cx + 1.0, y + 0.34, cz + sd * 0.06], [0.04, 0.05, 0.035], holeM, { res: 0.012 });
        S.ball([cx - 0.02, y + 0.44, cz + sd * 0.36], [0.16, 0.14, 0.06], holeM, { res: 0.016 });
        S.tube(
          [
            [cx + 0.05, y + 0.72, cz + sd * 0.26],
            [cx - 0.12, y + 0.98, cz + sd * 0.5],
            [cx - 0.45, y + 1.12, cz + sd * 0.62],
            [cx - 0.68, y + 1.38, cz + sd * 0.5],
            [cx - 0.72, y + 1.6, cz + sd * 0.36]
          ],
          0.1,
          0.012,
          bD,
          { res: 0.02, bump: [0.012, 7] }
        );
        for (let k = 0; k < 7; k++) {
          const tx = cx + 0.32 + k * 0.09;
          S.tube(
            [
              [tx, y + 0.22, cz + sd * (0.17 - k * 0.012)],
              [tx + 0.01, y + 0.08, cz + sd * (0.16 - k * 0.012)]
            ],
            0.025,
            0.006,
            { r: [58, 39] },
            { res: 0.01 }
          );
        }
        S.tube(
          [
            [cx - 0.05, y + 0.1, cz + sd * 0.3],
            [cx + 0.35, y + 0.06, cz + sd * 0.24],
            [cx + 0.85, y + 0.05, cz + sd * 0.15]
          ],
          0.06,
          0.04,
          bone,
          { res: 0.018 }
        );
        for (let k = 0; k < 6; k++) {
          const tx = cx + 0.4 + k * 0.08;
          S.tube(
            [
              [tx, y + 0.08, cz + sd * (0.2 - k * 0.012)],
              [tx, y + 0.18, cz + sd * (0.2 - k * 0.012)]
            ],
            0.022,
            0.005,
            { r: [58, 39] },
            { res: 0.01 }
          );
        }
      }
      for (let k = 0; k < 40; k++) {
        const u = k / 40;
        B.iso(
          cx - 0.1 + u * 0.35,
          y + 0.82 - u * 0.12 + Math.sin(u * 20) * 0.012,
          cz + 0.08 + Math.sin(u * 7) * 0.05,
          0.012,
          P(53),
          2.6,
          {}
        );
      }
      for (let k = 0; k < 120; k++) {
        const a = rnd() * TAU,
          e = Math.sqrt(rnd());
        B.iso(
          cx + Math.cos(a) * e * 0.35,
          y + 0.84 - e * 0.1,
          cz + Math.sin(a) * e * 0.33,
          0.02,
          P(rnd() < 0.7 ? 39 : 58),
          2.6,
          {}
        );
      }
      ISLET_COLL.push({ c: [cx + 0.1, cz, 0.45], top: y + 0.85 }, { c: [cx + 0.75, cz, 0.25], top: y + 0.48 });
      // costillar: columna medio enterrada con apófisis y costillas que se cierran en arco
      const sp0 = [x + 0.35, z + 1.25],
        sp1 = [x + 1.85, z + 0.55],
        NV = 11;
      for (let k = 0; k < NV; k++) {
        const u = k / (NV - 1),
          vx = lerp(sp0[0], sp1[0], u),
          vz = lerp(sp0[1], sp1[1], u) + Math.sin(u * 3) * 0.08,
          vy = y + 0.06 - u * 0.03;
        S.ball([vx, vy, vz], [0.075 - u * 0.025, 0.06, 0.075 - u * 0.025], bone, { res: 0.015 });
        S.tube(
          [
            [vx, vy + 0.04, vz],
            [vx - 0.02, vy + 0.16 - u * 0.05, vz]
          ],
          0.025,
          0.008,
          bone,
          { res: 0.01 }
        );
        if (k > 0 && k < 9) {
          const R = 0.55 - Math.abs(k - 3.5) * 0.06,
            dx = sp1[0] - sp0[0],
            dz = sp1[1] - sp0[1],
            dl = Math.hypot(dx, dz),
            nx = -dz / dl,
            nz = dx / dl;
          for (const sd of [-1, 1]) {
            const pts = [];
            for (let q = 0; q <= 6; q++) {
              const t2 = (q / 6) * 0.88,
                lat = Math.sin(t2 * Math.PI) * R * 0.85 + (1 - t2) * 0.05,
                hh = (1 - Math.cos(t2 * Math.PI)) * 0.5 * R * 1.35;
              pts.push([vx + nx * sd * lat, vy + hh, vz + nz * sd * lat]);
            }
            S.tube(pts, 0.032, 0.014, bone, { res: 0.013 });
          }
        }
      }
      ISLET_COLL.push({ c: [x + 1.1, z + 0.9, 0.35], top: y + 0.7 });
    }
