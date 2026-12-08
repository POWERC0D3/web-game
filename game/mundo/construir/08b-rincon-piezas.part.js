  /* --- rincón del descanso: las piezas que se mueven (cada una es una parte del rig; ver mundo/rincon-del-descanso.js).
       Se hornean aparte, ya en su pose de reposo: la tapa de la cajita abierta, la manta extendida (al cargar se pliega) --- */
  const rincon = { faroles: [], llama: [0, 0] };
  {
    const [bx, bz] = CAMA,
      [cx, cz] = CAJA,
      q = (u, y, v) => [bx + u, GY + y, bz + v],
      oro = { r: [21, 59, 50, 48] },
      ciruela = { r: [40, 26, 27, 63] },
      noche = { r: [22, 23, 24, 25] },
      lila = { r: [3, 61, 62, 58] },
      crema = { r: [55, 58, 38, 39] },
      celeste = { r: [23, 24, 25, 58] },
      estrellaC = { r: [58, 38, 39] },
      velo = { r: [3, 61, 62, 58] },
      top = GY + 0.322,
      ym = top + 0.115,
      y0 = ym + 0.099; // encima del terciopelo

    /* la tapa, abierta hacia atrás sobre su bisagra; por dentro, un cielo de noche con estrellas en un marco de oro */
    const H = [cx, ym + 0.09, cz - 0.115],
      th = -1.92,
      c = Math.cos(th),
      s = Math.sin(th),
      ax = [
        [1, 0, 0],
        [0, c, s],
        [0, -s, c]
      ],
      enTapa = (a, b, d) => [H[0] + a, H[1] + c * b - s * d, H[2] + s * b + c * d],
      tapa = {
        r: ciruela.r,
        materialAt: (x, y, z) => {
          const dx = x - H[0],
            dy = y - H[1],
            dz = z - H[2],
            ly = c * dy + s * dz,
            lz = -s * dy + c * dz,
            ex = Math.abs(dx) / 0.175,
            ez = Math.abs(lz - 0.12) / 0.12;
          if (ly < 0.012) {
            const o = Math.hypot(dx / 0.135, (lz - 0.12) / 0.085);
            if (o > 1) return oro;
            const ia = Math.floor(dx / 0.03),
              ib = Math.floor(lz / 0.03),
              h = hash(ia + 50, ib + 70);
            return h > 0.78 && Math.hypot(dx / 0.03 - ia - 0.5, lz / 0.03 - ib - 0.5) < 0.3 ? estrellaC : noche;
          }
          if (ex > 0.92 || ez > 0.9) return oro;
          return ciruela;
        }
      };
    S.box(enTapa(0, 0.022, 0.12), [0.175, 0.022, 0.12], tapa, { res: 0.012, rd: 0.01, ax, tag: 'cajaTapa' });
    S.ball(enTapa(0, 0.036, 0.12), [0.165, 0.03, 0.11], tapa, { res: 0.012, ax, tag: 'cajaTapa' });
    S.ball(enTapa(0, 0.068, 0.12), 0.018, oro, { res: 0.01, tag: 'cajaTapa' });

    /* la figura: una luna creciente y una estrella sobre un platillo de oro, que gira mientras suena la música */
    S.lathe([cx, y0, cz + 0.01], 0.014, [0.05, 0.045], oro, { res: 0.01, tag: 'cajaFigura' });
    S.tube(
      [
        [cx, y0 + 0.012, cz + 0.01],
        [cx, y0 + 0.1, cz + 0.01]
      ],
      0.007,
      0.006,
      oro,
      { res: 0.008, tag: 'cajaFigura' }
    );
    S.ball([cx, y0 + 0.14, cz + 0.01], 0.052, { r: [59, 50, 48, 49] }, { res: 0.009, tag: 'cajaFigura' });
    S.ball([cx + 0.03, y0 + 0.156, cz + 0.01], 0.045, oro, { res: 0.009, neg: true });
    rig.own('cajaFigura', () => {
      const st = (x, y, r) => {
        B.iso(x, y, cz + 0.01, r, P(49), 2.6, { em: true });
        for (let k = 0; k < 5; k++) {
          const a = Math.PI / 2 + (k / 5) * TAU;
          B.iso(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, cz + 0.01, r * 0.65, P(50), 2.6, { em: true });
        }
      };
      st(cx - 0.07, y0 + 0.18, 0.014);
      st(cx + 0.075, y0 + 0.07, 0.01);
    });

    /* la manivela, en el costado derecho */
    S.tube(
      [
        [cx + 0.165, ym, cz],
        [cx + 0.215, ym, cz]
      ],
      0.01,
      0.009,
      oro,
      { res: 0.008, tag: 'cajaManivela' }
    );
    S.tube(
      [
        [cx + 0.215, ym, cz],
        [cx + 0.215, ym + 0.075, cz]
      ],
      0.011,
      0.009,
      oro,
      { res: 0.008, tag: 'cajaManivela' }
    );
    S.ball([cx + 0.235, ym + 0.075, cz], 0.02, { r: [21, 59, 31, 48] }, { res: 0.009, tag: 'cajaManivela' });

    /* la manta de estrellas, extendida sobre quien duerme (con el embozo de sábana), y la misma enrollada a los pies */
    const manta = {
      r: celeste.r,
      materialAt: (x, y, z) => {
        const ia = Math.floor((x - bx) / 0.06),
          ib = Math.floor((z - bz) / 0.06),
          h = hash(ia + 300, ib + 11);
        return h > 0.72 && Math.hypot((x - bx) / 0.06 - ia - 0.5, (z - bz) / 0.06 - ib - 0.5) < 0.3 ? estrellaC : celeste;
      }
    };
    S.box(q(-0.17, 0.41, 0), [0.31, 0.045, 0.37], manta, { res: 0.018, rd: 0.03, tag: 'camaManta' });
    S.ball(q(-0.1, 0.45, 0), [0.26, 0.16, 0.21], manta, { res: 0.018, tag: 'camaManta' });
    {
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const v = -0.37 + (k / 12) * 0.74,
          hmp = Math.max(0, 1 - (v / 0.22) ** 2);
        pts.push(q(0.13, 0.46 + 0.1 * Math.sqrt(hmp), v));
      }
      S.tube(pts, 0.026, 0.026, crema, { res: 0.012, tag: 'camaManta' });
    }
    S.tube([q(-0.39, 0.42, -0.3), q(-0.39, 0.42, 0.3)], 0.042, 0.042, manta, { res: 0.014, tag: 'camaRollo' });
    for (const v of [-0.3, 0.3]) S.ball(q(-0.39, 0.42, v), [0.044, 0.044, 0.01], crema, { res: 0.01, tag: 'camaRollo' });

    /* las cortinas de las cuatro esquinas, recogidas con un lazo de oro en cada poste */
    for (const su of [-1, 1])
      for (const sv of [-1, 1]) {
        const tag = 'cortina' + ((su > 0 ? 2 : 0) + (sv > 0 ? 1 : 0)),
          a = q(su * 0.47, 0.1, sv * 0.39),
          m = q(su * 0.5, 0.68, sv * 0.39),
          b = q(su * 0.4, 1.22, sv * 0.39),
          pts = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14,
            [w0, w1, w2] = t < 0.45 ? [1 - t / 0.45, t / 0.45, 0] : [0, 1 - (t - 0.45) / 0.55, (t - 0.45) / 0.55];
          pts.push([0, 1, 2].map(i => a[i] * w0 + m[i] * w1 + b[i] * w2));
        }
        S.tube(pts, t => (t < 0.45 ? 0.05 - (t / 0.45) * 0.028 : 0.022 + ((t - 0.45) / 0.55) * 0.04), 0, velo, {
          res: 0.014,
          bump: [0.007, 11],
          tag
        });
        S.torus(m, 0.028, 0.009, oro, { res: 0.008, tag });
        rig.own(tag, () => {
          for (let k = 0; k < 4; k++)
            B.iso(m[0], m[1] - 0.03 - k * 0.022, m[2] + sv * 0.03, 0.013, P(k < 3 ? 50 : 48), 2.6, {});
        });
      }

    /* dos guirnaldas de farolillos de colores bajo el faldón (delante y detrás) */
    const COLS = [
      [49, 48],
      [63, 51],
      [57, 56],
      [60, 31],
      [62, 58]
    ];
    for (const sv of [1, -1])
      rig.own(sv > 0 ? 'guirnaldaF' : 'guirnaldaB', () => {
        const yAt = t => 1.21 - 0.11 * Math.sin(Math.PI * t);
        for (let k = 0; k <= 40; k++) {
          const t = k / 40;
          B.iso(...q(-0.5 + t, yAt(t), sv * 0.395), 0.008, P(20), 2.6, {});
        }
        for (let k = 0; k < 7; k++) {
          const t = (k + 0.5) / 7,
            [cB, cD] = COLS[(k + (sv > 0 ? 0 : 2)) % 5],
            p = q(-0.5 + t, yAt(t) - 0.045, sv * 0.395);
          B.iso(p[0], p[1] + 0.034, p[2], 0.014, P(59), 2.6, {});
          const i0 = B.count();
          B.iso(p[0], p[1], p[2], 0.034, P(cB), 2.6, { em: true });
          B.iso(p[0], p[1] - 0.012, p[2], 0.024, P(cB), 2.6, { em: true });
          rincon.faroles.push([i0, B.count(), PACK[cB], PACK[cD], hash(k, sv + 5) * TAU]);
          B.iso(p[0], p[1] - 0.042, p[2], 0.01, P(59), 2.6, {});
        }
      });

    /* la llama de la vela de la mesilla */
    rig.own('vela', () => {
      const p = q(0.82, 0.456, -0.1);
      rincon.llama[0] = B.count();
      B.iso(p[0], p[1] + 0.024, p[2], 0.022, P(31), 2.6, { em: true });
      B.iso(p[0], p[1] + 0.02, p[2], 0.015, P(49), 2.6, { em: true });
      B.iso(p[0], p[1] + 0.05, p[2], 0.011, P(47), 2.6, { em: true });
      rincon.llama[1] = B.count();
      B.iso(p[0], p[1] + 0.004, p[2], 0.005, P(20), 2.6, {});
    });
  }
  await S.bakeAsync();
