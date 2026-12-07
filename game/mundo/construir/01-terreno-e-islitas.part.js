  /* --- terreno --- */
  /* mini islas con estilos de las referencias: molino dorado, cráneo helado, pantano, círculo de piedra y ruinas verdes */
  const TH = {
    molino: { g: { r: [20, 21, 59, 59, 47] } },
    hueso: { g: { r: [53, 54, 55, 58] } },
    pantano: { g: { r: [9, 10, 11, 12] } },
    circulo: { g: { r: [2, 3, 4, 5, 6] } },
    mano: { g: { r: [10, 11, 12, 13, 14] } },
    barro: { g: { r: [16, 17, 18, 20] } },
    agua: { g: { r: [60, 49, 38, 49] } }
  };
  const bone = { r: [54, 55, 58, 39] },
    blueSt = { r: [22, 23, 24, 25] },
    woodM = { r: [20, 21, 59] },
    greenSt = { r: [10, 11, 12, 13, 14] },
    emAmb = { r: [59, 31, 60], em: true },
    emCry = { r: [56, 57, 39], em: true };
  for (const [x, z, r, y, th] of ISLETS) {
    S.ball([x, y - 0.3, z], [r, 0.3, r * 0.9], TH[th].g, { res: 0.085 });
    // decoración extra repartida por la isla (ahora es mucho más grande), con la estética de cada una
    const spotX = (minR = 1.5) => {
      for (let k = 0; k < 40; k++) {
        const a = rnd() * TAU,
          d = minR + rnd() * (r * 0.82 - minR),
          px = x + Math.cos(a) * d,
          pz = z + Math.sin(a) * d * 0.9;
        if (
          Math.hypot(px - (x - r * 0.5), pz - (z + r * 0.35)) > 1.0 &&
          !inLagoon(px, pz) &&
          !inMud(px, pz) &&
          !(th === 'barro' && Math.abs(Math.hypot(px - MUD.pen[0], pz - MUD.pen[1]) - MUD.pen[2]) < 0.25)
        )
          return [px, pz];
      }
      return [x + r * 0.6, z];
    };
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
    if (th === 'molino') {
      const tx = x + 0.35,
        tz = z - 0.3;
      S.lathe([tx, y, tz], 1.15, [0.34, 0.22], blueSt, { res: 0.04 });
      S.lathe([tx, y + 1.15, tz], 0.36, [0.27, 0.02], woodM, { res: 0.035 });
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * TAU;
        S.box(
          [tx + Math.cos(a) * 0.38, y + 1.0 + Math.sin(a) * 0.38, tz + 0.3],
          [Math.abs(Math.cos(a)) * 0.3 + 0.05, Math.abs(Math.sin(a)) * 0.3 + 0.05, 0.015],
          woodM,
          { res: 0.025, tag: 'mill' + th }
        );
      }
      for (let k = 0; k < 3; k++)
        S.box([x - 0.5 + k * 0.32, y + 0.05, z + 0.45], [0.12, 0.06, 0.32], { r: [46, 47, 48, 49] }, { res: 0.035 });
      ISLET_COLL.push({ c: [tx, tz, 0.36], top: y + 1.5 });
    }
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
    if (th === 'pantano') {
      const hx = x + 0.3,
        hz = z - 0.35;
      for (const [sx, sz] of [
        [-0.25, -0.2],
        [0.25, -0.2],
        [-0.25, 0.2],
        [0.25, 0.2]
      ])
        S.tube(
          [
            [hx + sx, y - 0.1, hz + sz],
            [hx + sx * 0.9, y + 0.45, hz + sz * 0.9]
          ],
          0.03,
          0.03,
          woodM,
          { res: 0.02 }
        );
      S.box([hx, y + 0.47, hz], [0.34, 0.03, 0.3], woodM, { res: 0.025 });
      S.lathe([hx, y + 0.5, hz], 0.42, [0.26, 0.22], greenSt, { res: 0.03 });
      S.lathe([hx, y + 0.92, hz], 0.55, [0.36, 0.02], { r: [9, 10, 11, 12] }, { res: 0.03 });
      S.tube(
        [
          [hx, y + 1.42, hz],
          [hx + 0.12, y + 1.55, hz - 0.06],
          [hx + 0.2, y + 1.5, hz]
        ],
        0.03,
        0.01,
        { r: [9, 10, 11] },
        { res: 0.02 }
      );
      S.box([hx, y + 0.7, hz + 0.24], [0.06, 0.08, 0.01], emAmb, { res: 0.015 });
      S.box([hx + 0.2, y + 0.72, hz + 0.16], [0.05, 0.06, 0.01], emAmb, { res: 0.015 });
      ISLET_COLL.push({ box: [hx - 0.36, hx + 0.36, hz - 0.32, hz + 0.32], top: y + 0.5 });
    }
    if (th === 'circulo') {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU,
          px = x + Math.cos(a) * 0.95,
          pz = z + Math.sin(a) * 0.85,
          h = 0.5 + (k % 3) * 0.2;
        S.tube(
          [
            [px, y, pz],
            [px, y + h, pz]
          ],
          0.13,
          0.12,
          stone,
          { res: 0.03 }
        );
        ISLET_COLL.push({ c: [px, pz, 0.15], top: y + h });
      }
      S.box([x, y + 0.18, z], [0.22, 0.18, 0.22], stone, { res: 0.03, rd: 0.02 });
      S.tube(
        [
          [x, y + 0.36, z],
          [x, y + 0.66, z]
        ],
        0.09,
        0.01,
        emCry,
        { res: 0.02 }
      );
      ISLET_COLL.push({ c: [x, z, 0.28], top: y + 0.38 });
    }
    if (th === 'mano') {
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI;
        S.box([x - 0.3 + Math.cos(a) * 0.75, y + Math.sin(a) * 1.05, z - 0.4], [0.1, 0.1, 0.12], greenSt, {
          res: 0.03
        });
      }
      S.box([x + 0.25, y + 0.45, z + 0.1], [0.2, 0.25, 0.07], greenSt, { res: 0.03 });
      for (let f = 0; f < 4; f++)
        S.tube(
          [
            [x + 0.12 + f * 0.09, y + 0.7, z + 0.1],
            [x + 0.1 + f * 0.11, y + 0.95 + (f % 2) * 0.08, z + 0.1]
          ],
          0.035,
          0.03,
          greenSt,
          { res: 0.02 }
        );
      S.ball([x + 0.25, y + 0.47, z + 0.17], [0.09, 0.09, 0.03], { r: [14, 58, 39] }, { res: 0.015 });
      S.ball([x + 0.25, y + 0.47, z + 0.2], [0.04, 0.04, 0.01], emAmb, { res: 0.012 });
      for (const [cx, cz] of [
        [-0.8, 0.5],
        [0.9, -0.3]
      ])
        S.tube(
          [
            [x + cx, y, z + cz],
            [x + cx, y + 0.35, z + cz]
          ],
          0.12,
          0.11,
          greenSt,
          { res: 0.03 }
        );
      ISLET_COLL.push({ c: [x + 0.25, z + 0.1, 0.25], top: y + 1.0 });
    }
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
  }
  for (const [cx, cz, rx, rz] of LOBES) {
    S.ball([cx, GY - 0.32, cz], [rx, 0.32, rz], grassM, { res: 0.085 });
  }
