  /* --- rincón del descanso (abajo a la derecha): la cama con dosel y la cajita de música sobre un tocón.
       Aquí va lo quieto, que se hornea con el resto de la isla; lo que se mueve (tapa, figura, manivela, manta, cortinas,
       guirnaldas y la llama de la vela) está en 08b-rincon-piezas. Sin rnd(): el azar es hash, para no mover lo demás. */
  {
    const [bx, bz] = CAMA,
      [cx, cz] = CAJA,
      q = (u, y, v) => [bx + u, GY + y, bz + v],
      madera = { r: [20, 21, 59] },
      oro = { r: [21, 59, 50, 48] },
      noche = { r: [22, 23, 24, 25] },
      ciruela = { r: [40, 26, 27, 63] },
      lila = { r: [3, 61, 62, 58] },
      crema = { r: [55, 58, 38, 39] },
      rosa = { r: [26, 27, 63, 38] },
      ambar = { r: [21, 59, 31, 48] },
      cielo = { r: [23, 24, 25, 58] },
      dosel = { r: [3, 61, 36, 62] },
      corteza = { r: [16, 20, 17, 21] };

    // alfombra redonda: borde azul noche, filete de oro, una corona de rombos ciruela y lila, y el centro ciruela
    const alfombra = {
      r: noche.r,
      materialAt: (x, y, z) => {
        const dx = x - bx + 0.05,
          dz = z - bz,
          d = Math.hypot(dx, dz);
        if (d > 0.84) return noche;
        if (d > 0.79) return oro;
        if (d > 0.6) {
          const w = Math.abs((((Math.atan2(dz, dx) / TAU) * 20 + 10) % 1) - 0.5) * 2;
          return Math.abs((d - 0.695) / 0.095) < w ? lila : ciruela;
        }
        if (d > 0.55) return oro;
        return ciruela;
      }
    };
    S.lathe([bx - 0.05, GY - 0.02, bz], 0.045, [0.92, 0.9], alfombra, { res: 0.03 });
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * TAU;
      B.iso(bx - 0.05 + Math.cos(a) * 0.94, GY + 0.012, bz + Math.sin(a) * 0.94, 0.016, P(k % 2 ? 38 : 58), 2.6, {});
    }

    // el cabecero y el piecero: azul noche con estrellas de oro (y alguna lila)
    const estrellado = {
      r: noche.r,
      materialAt: (x, y, z) => {
        const a = (y - GY) / 0.075,
          b = (z - bz) / 0.075,
          ia = Math.floor(a),
          ib = Math.floor(b),
          h = hash(ia * 7 + 3, ib * 13 + 5);
        if (h < 0.4) return noche;
        const ca = ia + 0.3 + hash(ia, ib) * 0.4,
          cb = ib + 0.3 + hash(ib, ia + 9) * 0.4;
        return Math.hypot(a - ca, b - cb) < 0.24 ? (h > 0.85 ? lila : oro) : noche;
      }
    };
    // cuatro postes torneados, con pomos de oro por encima del dosel
    for (const su of [-1, 1])
      for (const sv of [-1, 1]) {
        const [x, , z] = q(su * 0.5, 0, sv * 0.33);
        S.lathe([x, GY - 0.01, z], 0.1, t => 0.052 - t * 0.016, madera, { res: 0.016 });
        S.tube(
          [
            [x, GY + 0.08, z],
            [x, GY + 1.3, z]
          ],
          0.03,
          0.025,
          madera,
          { res: 0.016 }
        );
        S.ball([x, GY + 0.5, z], 0.043, madera, { res: 0.014 });
        S.lathe([x, GY + 0.86, z], 0.035, [0.034, 0.034], oro, { res: 0.012 });
        S.ball([x, GY + 1.38, z], 0.042, oro, { res: 0.012 });
      }
    // largueros, somier y colchón
    for (const sv of [-1, 1]) S.box(q(0, 0.2, sv * 0.33), [0.5, 0.05, 0.022], madera, { res: 0.016, rd: 0.01 });
    S.box(q(0, 0.29, 0), [0.475, 0.065, 0.305], crema, { res: 0.02, rd: 0.04 });
    // piecero: tabla con el borde de arriba en arco
    S.box(q(-0.5, 0.28, 0), [0.022, 0.18, 0.33], estrellado, { res: 0.016, rd: 0.008 });
    S.ball(q(-0.5, 0.46, 0), [0.022, 0.07, 0.33], estrellado, { res: 0.016 });
    {
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10,
          v = -0.33 + t * 0.66;
        pts.push(q(-0.5, 0.46 + 0.07 * Math.sqrt(Math.max(0, 1 - (v / 0.33) ** 2)), v));
      }
      S.tube(pts, 0.028, 0.028, madera, { res: 0.014 });
    }
    // cabecero: más alto, en arco, con el canto de oro y una luna creciente de oro en lo alto
    S.box(q(0.5, 0.45, 0), [0.025, 0.35, 0.33], estrellado, { res: 0.016, rd: 0.008 });
    S.ball(q(0.5, 0.8, 0), [0.025, 0.2, 0.33], estrellado, { res: 0.016 });
    {
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const v = -0.33 + (k / 16) * 0.66;
        pts.push(q(0.5, 0.8 + 0.2 * Math.sqrt(Math.max(0, 1 - (v / 0.33) ** 2)), v));
      }
      S.tube(pts, 0.03, 0.03, oro, { res: 0.013 });
    }
    S.ball(q(0.5, 1.1, 0), 0.075, oro, { res: 0.012 });
    S.ball(q(0.53, 1.135, 0.0), 0.064, oro, { res: 0.012, neg: true });
    // colcha de retales (rosa, lila, ámbar y celeste) con las costuras azul noche; cae por los lados
    const retales = [rosa, lila, ambar, cielo];
    const colcha = {
      r: noche.r,
      materialAt: (x, y, z, nx, ny) => {
        const u = (x - bx + 0.49) / 0.122,
          w = ny > 0.6 ? (z - bz + 0.36) / 0.144 : 10 + (GY + 0.375 - y) / 0.09,
          iu = Math.floor(u),
          iw = Math.floor(w);
        if (u - iu < 0.16 || w - iw < 0.16) return noche;
        return retales[(iu + iw * 3 + ((hash(iu + 40, iw + 7) * 2) | 0)) % 4];
      }
    };
    S.box(q(-0.185, 0.285, 0), [0.305, 0.09, 0.358], colcha, { res: 0.02, rd: 0.035 });
    // almohada y un cojín rosa
    S.ball(q(0.36, 0.4, 0), [0.085, 0.05, 0.24], crema, { res: 0.016 });
    S.ball(q(0.27, 0.41, 0.2), [0.045, 0.045, 0.06], rosa, { res: 0.014 });
    // el dosel: tejado de tela en cúpula, faldón festoneado con borlas de oro y un remate de oro
    // (en gajos, como una carpa: violeta y lila)
    const gajos = {
      r: dosel.r,
      materialAt: (x, y, z) => ((((Math.atan2(z - bz, x - bx) / TAU) * 16 + 16.5) | 0) % 2 ? dosel : lila)
    };
    S.box(q(0, 1.315, 0), [0.54, 0.018, 0.37], gajos, { res: 0.022 });
    S.ball(q(0, 1.33, 0), [0.5, 0.1, 0.33], gajos, { res: 0.022 });
    S.ball(q(0, 1.45, 0), 0.036, oro, { res: 0.012 });
    for (const sv of [-1, 1]) {
      S.box(q(0, 1.27, sv * 0.37), [0.54, 0.05, 0.01], lila, { res: 0.016 });
      S.box(q(0, 1.322, sv * 0.375), [0.545, 0.008, 0.008], oro, { res: 0.012 });
      for (let k = 0; k < 10; k++) {
        const u = -0.486 + k * 0.108;
        S.ball(q(u, 1.225, sv * 0.37), [0.054, 0.04, 0.012], lila, { res: 0.014 });
        B.iso(...q(u, 1.18, sv * 0.378), 0.015, P(50), 2.6, {});
      }
    }
    for (const su of [-1, 1]) {
      S.box(q(su * 0.54, 1.27, 0), [0.01, 0.05, 0.37], lila, { res: 0.016 });
      S.box(q(su * 0.545, 1.322, 0), [0.008, 0.008, 0.375], oro, { res: 0.012 });
      for (let k = 0; k < 7; k++) {
        const v = -0.315 + k * 0.105;
        S.ball(q(su * 0.54, 1.225, v), [0.012, 0.04, 0.052], lila, { res: 0.014 });
        B.iso(...q(su * 0.548, 1.18, v), 0.015, P(50), 2.6, {});
      }
    }
    // mesilla junto al cabecero: cajón con tirador de oro, dos libros y una vela en su palmatoria
    S.box(q(0.8, 0.17, -0.12), [0.11, 0.15, 0.11], madera, { res: 0.016, rd: 0.015 });
    S.box(q(0.8, 0.24, -0.009), [0.085, 0.04, 0.004], { r: [20, 21, 19] }, { res: 0.012 });
    S.ball(q(0.8, 0.24, -0.002), 0.014, oro, { res: 0.01 });
    S.box(q(0.785, 0.334, -0.14), [0.07, 0.013, 0.05], rosa, { res: 0.012, rd: 0.004 });
    S.box(q(0.795, 0.358, -0.13), [0.06, 0.011, 0.045], cielo, { res: 0.012, rd: 0.004 });
    S.lathe(q(0.82, 0.369, -0.1), 0.012, [0.042, 0.036], oro, { res: 0.01 });
    S.lathe(q(0.82, 0.381, -0.1), 0.075, 0.017, crema, { res: 0.01 });
    // unas zapatillas rosas con pompón sobre la alfombra
    for (const dz of [0.5, 0.575]) {
      S.ball(q(-0.1, 0.045, dz), [0.06, 0.026, 0.028], rosa, { res: 0.012 });
      B.iso(...q(-0.155, 0.07, dz), 0.017, P(39), 2.6, {});
    }

    /* la cajita de música, sobre un tocón con raíces, musgo y unas setas */
    const top = GY + 0.322,
      anilloOsc = { r: [20, 21, 59] },
      anilloClaro = { r: [59, 60, 38] },
      anillos = {
        r: [21, 59, 60],
        materialAt: (x, y, z) => {
          const d = Math.hypot(x - cx, z - cz);
          return d > 0.14 ? corteza : (d * 33) % 1 < 0.35 ? anilloOsc : anilloClaro;
        }
      };
    S.lathe([cx, GY - 0.04, cz], 0.36, t => 0.16 + 0.09 * (1 - t) ** 4, corteza, { res: 0.02, bump: [0.008, 14] });
    S.lathe([cx, GY + 0.3, cz], 0.022, [0.158, 0.155], anillos, { res: 0.012 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.4 + hash(k, 3) * 0.5,
        ca = Math.cos(a),
        sa = Math.sin(a);
      S.tube(
        [
          [cx + ca * 0.15, GY + 0.1, cz + sa * 0.15],
          [cx + ca * 0.23, GY + 0.0, cz + sa * 0.23],
          [cx + ca * 0.3, GY - 0.04, cz + sa * 0.3]
        ],
        0.045,
        0.014,
        corteza,
        { res: 0.018 }
      );
    }
    for (let k = 0; k < 26; k++) {
      const a = hash(k, 11) * TAU,
        y = GY + 0.02 + hash(k, 12) * 0.22,
        r = 0.16 + 0.09 * (1 - (y - GY + 0.04) / 0.36) ** 4 + 0.006;
      if (Math.sin(a) < -0.2) continue;
      B.iso(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0.018, P([11, 12, 13, 33][k % 4]), 2.6, {});
    }
    for (const [dx, dz, h, s] of [
      [-0.2, 0.17, 0.06, 1],
      [-0.26, 0.11, 0.04, 0.75],
      [-0.15, 0.24, 0.035, 0.6]
    ]) {
      S.lathe([cx + dx, GY - 0.01, cz + dz], h, 0.012 * s + 0.004, crema, { res: 0.01 });
      S.ball(
        [cx + dx, GY + h - 0.005, cz + dz],
        [0.038 * s, 0.024 * s, 0.038 * s],
        { r: [26, 27, 28, 63] },
        { res: 0.011 }
      );
      B.iso(cx + dx - 0.012 * s, GY + h + 0.012 * s, cz + dz + 0.02 * s, 0.011, P(39), 2.6, {});
      B.iso(cx + dx + 0.018 * s, GY + h + 0.008 * s, cz + dz + 0.012 * s, 0.009, P(39), 2.6, {});
    }
    // la caja: laca ciruela con los cantos de oro, patas de bola y un medallón con flor en el frente; dentro, terciopelo
    const ym = top + 0.115,
      caja = {
        r: ciruela.r,
        materialAt: (x, y, z, nx, ny, nz) => {
          const lx = Math.abs(x - cx) / 0.17,
            ly = Math.abs(y - ym) / 0.09,
            lz = Math.abs(z - cz) / 0.115;
          if ((lx > 0.9) + (ly > 0.82) + (lz > 0.88) >= 2) return oro;
          if (nz > 0.7) {
            const dx = x - cx,
              dy = y - ym,
              d = Math.hypot(dx, dy * 1.15);
            if (d < 0.026) return oro;
            if (d > 0.034 && d < 0.066 && Math.cos(6 * Math.atan2(dy, dx)) > 0.25) return d < 0.048 ? rosa : lila;
          }
          if (Math.abs(nx) > 0.7 && Math.abs(y - ym) < 0.012) return oro;
          return ciruela;
        }
      };
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) S.ball([cx + sx * 0.15, top + 0.016, cz + sz * 0.095], 0.022, oro, { res: 0.01 });
    S.box([cx, ym, cz], [0.17, 0.09, 0.115], caja, { res: 0.014, rd: 0.012 });
    S.box([cx, ym + 0.094, cz], [0.15, 0.005, 0.095], { r: [26, 27, 63] }, { res: 0.012 });

    // chocar: la cama se puede subir de un salto (el cabecero y el piecero, más altos); la cajita y la mesilla también
    ISLET_COLL.push(
      { box: [bx - 0.47, bx + 0.47, bz - 0.36, bz + 0.36], top: GY + 0.375 },
      { box: [bx - 0.53, bx - 0.47, bz - 0.36, bz + 0.36], top: GY + 0.53 },
      { box: [bx + 0.47, bx + 0.53, bz - 0.36, bz + 0.36], top: GY + 1.0 },
      { box: [bx + 0.69, bx + 0.91, bz - 0.23, bz - 0.01], top: GY + 0.32 },
      { c: [cx, cz, 0.2], top: top + 0.2 }
    );
  }
