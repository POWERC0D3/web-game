  /* --- capilla en ruinas: sillares de piedra uno a uno, fachada con rosetón y espadaña, arcos apuntados, altar con velas y hiedra --- */
  {
    const SETS = [
        { r: [3, 4, 5, 6] },
        { r: [4, 5, 6, 7] },
        { r: [2, 3, 4, 5] },
        { r: [4, 5, 6, 55] },
        { r: [3, 4, 5, 18] },
        { r: [4, 5, 6, 58] }
      ],
      light = { r: [5, 6, 7, 55] },
      dk = { r: [2, 3, 4] };
    const blk = (x, y, z, hx, hy, hz, m) =>
      S.box([x, y, z], [hx * 0.95, hy * 0.9, hz], m || SETS[(rnd() * SETS.length) | 0], { res: 0.04, rd: 0.016 });
    const bz = C[2] - 1.4,
      wy = WIN[1],
      CH_ = 0.17;
    // basamento y suelo de baldosas a dos tonos con huecos de musgo
    S.box([C[0], GY - 0.035, C[2] - 0.1], [1.72, 0.06, 1.42], dk, { res: 0.05, rd: 0.02 });
    for (let k = 0; k < 30; k++) {
      const t2 = k / 30,
        per = 2 * (3.44 + 2.84),
        d = t2 * per;
      let x, z;
      if (d < 3.44) {
        x = -1.72 + d;
        z = 1.32;
      } else if (d < 3.44 + 2.84) {
        x = 1.72;
        z = 1.32 - (d - 3.44);
      } else if (d < 6.88 + 2.84) {
        x = 1.72 - (d - 6.28);
        z = -1.52;
      } else {
        x = -1.72;
        z = -1.52 + (d - 9.72);
      }
      blk(C[0] + x, GY - 0.005, C[2] + z, 0.12, 0.04, 0.1, light);
    }
    for (let gz = -1.2; gz <= 1.28; gz += 0.042)
      for (let gx = -1.68; gx <= 1.68; gx += 0.042) {
        const ti = Math.floor((gx + 2) / 0.24),
          tj = Math.floor((gz + 2) / 0.24),
          fx2 = ((gx + 2) / 0.24) % 1,
          fz2 = ((gz + 2) / 0.24) % 1,
          h = hash(ti * 7 + 3, tj * 13 + 5);
        const joint = fx2 < 0.1 || fz2 < 0.1;
        if (h < 0.07) {
          if (rnd() < 0.7)
            B.disc(
              C[0] + gx,
              GY + 0.024,
              C[2] + gz,
              [0, 1, 0],
              0.03,
              0.005,
              P([11, 12, 13, 33][(rnd() * 4) | 0]),
              2.6,
              {}
            );
          continue;
        }
        B.disc(
          C[0] + gx,
          GY + 0.026,
          C[2] + gz,
          [0, 1, 0],
          0.03,
          0.005,
          P(joint ? (rnd() < 0.35 ? 12 : 2) : (ti + tj) % 2 ? (h < 0.5 ? 5 : 6) : h < 0.5 ? 3 : 4),
          2.6,
          {}
        );
      }
    // fachada: sillares al tresbolillo, hastial a dos aguas y hueco del rosetón
    const top = dx => 2.15 + (1.45 - Math.abs(dx)) * 0.55;
    for (let row = 0, y = GY + 0.02; y < 3.0; row++, y += CH_) {
      let x = -1.45 - (row % 2) * 0.15;
      while (x < 1.45) {
        const w = 0.24 + rnd() * 0.12,
          xa = Math.max(x, -1.45),
          xb = Math.min(x + w, 1.45),
          cx = (xa + xb) / 2;
        x += w;
        if (xb - xa < 0.06 || y + CH_ > top(cx) + 0.02 || Math.hypot(cx, y + CH_ / 2 - wy) < WR + 0.1) continue;
        blk(C[0] + cx, y + CH_ / 2, bz, (xb - xa) / 2, CH_ / 2, 0.17);
      }
    }
    for (const sd of [-1, 1])
      for (let d = 0; d <= 1.45; d += 0.13) blk(C[0] + sd * d, top(d) + 0.05, bz, 0.075, 0.05, 0.2, light); // albardilla del hastial
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TAU;
      blk(C[0] + Math.cos(a) * (WR + 0.06), wy + Math.sin(a) * (WR + 0.06), bz + 0.03, 0.05, 0.05, 0.19, light);
    } // marco del rosetón
    const arch = (cx, cz, alongX, hw, ys, R, frac, z0, sz, m) => {
      const off = R - hw,
        a1 = Math.acos(off / R); // arco apuntado de dovelas (frac < 1 = arco roto)
      for (const sd of [-1, 1]) {
        const n = Math.ceil((R * (Math.PI - a1)) / 0.1);
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          if (u > frac && sd > 0) break;
          if (sd < 0 && frac < 1 && u > frac * 0.4) break;
          const an = Math.PI - u * (Math.PI - a1),
            px = sd * -(off + R * Math.cos(an)),
            py = ys + R * Math.sin(an);
          if (alongX) blk(cx + px, py, cz, 0.05, 0.05, sz, m);
          else blk(cx, py, cz + px, sz, 0.05, 0.05, m);
        }
      }
    };
    arch(C[0], bz + 0.05, true, WR + 0.2, wy, (WR + 0.2) * 1.6, 1, 0, 0.2, light); // guardapolvo sobre el rosetón
    // espadaña con campana en lo alto del hastial
    {
      const yb = top(0) + 0.1;
      for (const sd of [-1, 1]) blk(C[0] + sd * 0.24, yb + 0.25, bz, 0.07, 0.25, 0.12);
      blk(C[0], yb + 0.55, bz, 0.33, 0.05, 0.14, light);
      arch(C[0], bz, true, 0.17, yb + 0.32, 0.25, 1, 0, 0.1, light);
      S.lathe([C[0], yb + 0.6, bz], 0.22, [0.2, 0.02], { r: [2, 3, 4] }, { res: 0.035 });
      S.tube(
        [
          [C[0], yb + 0.82, bz],
          [C[0], yb + 1.0, bz]
        ],
        0.015,
        0.015,
        { r: [50, 48] },
        { res: 0.012 }
      );
      S.box([C[0], yb + 0.94, bz], [0.06, 0.012, 0.012], { r: [50, 48] }, { res: 0.012 });
      S.lathe([C[0], yb + 0.1, bz], 0.17, [0.1, 0.05], { r: [21, 59, 50, 48] }, { res: 0.02 });
      S.ball([C[0], yb + 0.09, bz], [0.02, 0.02, 0.02], { r: [59, 21] }, { res: 0.012 });
    }
    for (const sd of [-1, 1])
      for (const dx of [0.95, 1.5]) {
        blk(C[0] + sd * dx, GY + 0.6, bz - 0.3, 0.12, 0.6, 0.16);
        blk(C[0] + sd * dx, GY + 1.45, bz - 0.25, 0.1, 0.25, 0.12);
        blk(C[0] + sd * dx, GY + 1.75, bz - 0.22, 0.09, 0.05, 0.1, light);
      } // contrafuertes
    // muros laterales en ruinas, con una ventana ojival en el izquierdo
    for (const sd of [-1, 1]) {
      const prof = sd < 0 ? WALL_L : WALL_R,
        xw = C[0] + sd * 1.6;
      for (let row = 0, y = GY + 0.02; y < 2.2; row++, y += CH_) {
        let lz = -1.22 - (row % 2) * 0.14;
        while (lz < 1.05) {
          const w = 0.24 + rnd() * 0.12,
            za = Math.max(lz, -1.22),
            zb = Math.min(lz + w, 1.05),
            cz = (za + zb) / 2;
          lz += w;
          if (zb - za < 0.06 || y + CH_ > GY + prof(cz) + 0.02) continue;
          if (
            sd < 0 &&
            Math.abs(cz + 0.75) < 0.2 &&
            y + CH_ / 2 > GY + 0.72 &&
            y + CH_ / 2 < GY + 1.3 + (0.2 - Math.abs(cz + 0.75)) * 1.4
          )
            continue;
          blk(xw, y + CH_ / 2, C[2] + cz, 0.16, CH_ / 2, (zb - za) / 2);
        }
      }
    }
    arch(C[0] - 1.6, C[2] - 0.75, false, 0.2, GY + 1.12, 0.3, 1, 0, 0.17, light);
    for (const dz of [-0.95, -0.55])
      for (let y = GY + 0.72; y < GY + 1.12; y += 0.1) blk(C[0] - 1.6, y + 0.05, C[2] + dz, 0.17, 0.05, 0.03, light);
    // columnas con basa, fuste y capitel; arcos que las unen (alguno roto) y tambores caídos
    for (const [px, pz, h] of COLS) {
      const cx = C[0] + px,
        cz = C[2] + pz;
      blk(cx, GY + 0.06, cz, 0.17, 0.06, 0.17, light);
      S.lathe([cx, GY + 0.12, cz], 0.07, [0.15, 0.12], light, { res: 0.03 });
      S.tube(
        [
          [cx, GY + 0.18, cz],
          [cx, GY + h - 0.12, cz]
        ],
        0.105,
        0.095,
        { r: [4, 5, 6, 7] },
        { res: 0.035, bump: [0.008, 8] }
      );
      if (h > 1.5) {
        S.lathe([cx, GY + h - 0.12, cz], 0.1, [0.1, 0.17], light, { res: 0.028 });
        blk(cx, GY + h + 0.0, cz, 0.19, 0.03, 0.19, light);
      } else
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU;
          B.iso(
            cx + Math.cos(a) * 0.08,
            GY + h - 0.1 + (k % 3) * 0.03,
            cz + Math.sin(a) * 0.08,
            0.04,
            P([4, 5, 6][k % 3]),
            2.6,
            {}
          );
        }
      for (let k = 0; k < 26; k++) {
        const u = k / 26,
          a = u * 9 + px;
        if (rnd() < 0.8)
          B.iso(
            cx + Math.cos(a) * 0.115,
            GY + 0.2 + u * (h - 0.4),
            cz + Math.sin(a) * 0.115,
            0.03,
            P([11, 12, 13, 14, 37][(rnd() * 5) | 0]),
            2.6,
            {}
          );
      }
    }
    const ys = GY + 1.78;
    arch(C[0], C[2] - 0.55, true, 0.85, ys, 1.1, 1, 0, 0.1, light);
    arch(C[0] + 0.85, C[2] + 0.025, false, 0.575, ys, 0.75, 1, 0, 0.1, light);
    arch(C[0] - 0.85, C[2] + 0.025, false, 0.575, ys, 0.75, 0.45, 0, 0.1, light);
    arch(C[0], C[2] + 0.6, true, 0.85, ys, 1.1, 0.4, 0, 0.1, light);
    S.tube(
      [
        [C[0] - 0.55, GY + 0.1, C[2] + 0.95],
        [C[0] - 0.22, GY + 0.1, C[2] + 1.05]
      ],
      0.1,
      0.1,
      { r: [4, 5, 6, 7] },
      { res: 0.035 }
    );
    S.tube(
      [
        [C[0] - 1.05, GY + 0.1, C[2] + 0.98],
        [C[0] - 1.2, GY + 0.1, C[2] + 1.2]
      ],
      0.1,
      0.1,
      { r: [4, 5, 6, 7] },
      { res: 0.035 }
    );
    // altar con mantel y velas
    {
      const az = bz + 0.48;
      blk(C[0], GY + 0.26, az, 0.42, 0.24, 0.17);
      S.box([C[0], GY + 0.53, az], [0.48, 0.03, 0.22], light, { res: 0.03, rd: 0.01 });
      S.box([C[0], GY + 0.565, az], [0.3, 0.008, 0.235], { r: [26, 27, 28] }, { res: 0.02 });
      S.box([C[0], GY + 0.47, az + 0.236], [0.3, 0.09, 0.006], { r: [26, 27, 28] }, { res: 0.02 });
      for (let k = 0; k < 9; k++) B.iso(C[0] - 0.24 + k * 0.06, GY + 0.395, az + 0.24, 0.012, P(50), 3, {});
      for (const [dx, hh] of [
        [-0.36, 0.12],
        [-0.22, 0.17],
        [0.2, 0.1],
        [0.34, 0.15],
        [0.05, 0.08]
      ]) {
        S.tube(
          [
            [C[0] + dx, GY + 0.56, az - 0.06],
            [C[0] + dx, GY + 0.56 + hh, az - 0.06]
          ],
          0.02,
          0.02,
          { r: [38, 49] },
          { res: 0.012 }
        );
        B.iso(C[0] + dx, GY + 0.59 + hh, az - 0.06, 0.016, P(31), 2.6, { em: true });
        B.iso(C[0] + dx, GY + 0.61 + hh, az - 0.06, 0.01, P(49), 2.6, { em: true });
      }
      for (const sd of [-1, 1]) {
        const x2 = C[0] + sd * 0.75;
        S.tube(
          [
            [x2, GY + 0.03, az],
            [x2, GY + 0.75, az]
          ],
          0.018,
          0.014,
          { r: [21, 59, 50] },
          { res: 0.014 }
        );
        S.lathe([x2, GY + 0.03, az], 0.05, [0.08, 0.02], { r: [21, 59, 50] }, { res: 0.015 });
        S.lathe([x2, GY + 0.75, az], 0.03, [0.03, 0.06], { r: [59, 50, 48] }, { res: 0.012 });
        S.tube(
          [
            [x2, GY + 0.78, az],
            [x2, GY + 0.9, az]
          ],
          0.022,
          0.022,
          { r: [38, 49] },
          { res: 0.012 }
        );
        B.iso(x2, GY + 0.93, az, 0.02, P(31), 2.6, { em: true });
        B.iso(x2, GY + 0.955, az, 0.012, P(49), 2.6, { em: true });
      }
    }
    // hiedra colgando de la fachada y de los muros, con alguna flor
    const ivy = (x, y, z, nx, nz, len) => {
      let px = x,
        py = y;
      for (let k = 0; k < len / 0.035; k++) {
        px += (rnd() - 0.5) * 0.03;
        py -= 0.035;
        for (let q = 0; q < 2; q++)
          B.iso(
            px + (rnd() - 0.5) * 0.06 + nx * 0.02,
            py,
            z + (rnd() - 0.5) * 0.06 * (nx ? 1 : 0) + nz * 0.02 + (nx ? 0 : 0),
            0.022,
            P(rnd() < 0.05 ? 37 : [11, 12, 13, 14, 33][(rnd() * 5) | 0]),
            2.6,
            {}
          );
      }
    };
    for (const dx of [-1.25, -0.95, 0.85, 1.2, -0.3]) ivy(C[0] + dx, top(dx) - 0.05, bz + 0.2, 0, 1, 0.6 + rnd() * 1.1);
    for (const lz of [-1.1, -0.35, 0.4]) ivy(C[0] - 1.42, GY + WALL_L(lz) - 0.02, C[2] + lz, 1, 0, 0.3 + rnd() * 0.6);
    for (const lz of [-1.0, -0.5]) ivy(C[0] + 1.42, GY + WALL_R(lz) - 0.02, C[2] + lz, -1, 0, 0.2 + rnd() * 0.4);
  }

