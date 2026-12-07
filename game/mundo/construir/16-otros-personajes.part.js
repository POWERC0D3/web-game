  // los demás personajes: mismas articulaciones (cadera, capa, capucha...), otra forma y otros colores
  const charFl = [[flame0, flame1]];
  {
    const fg = (x, y, z, k = 1) => {
      B.iso(x, y, z, 0.0085 * k, P(31), 3, { em: true });
      B.iso(x, y + 0.009 * k, z, 0.007 * k, P(49), 3, { em: true });
      B.iso(x, y + 0.017 * k, z, 0.005 * k, P(39), 3, { em: true });
    };
    const hx = -0.128,
      hz = 0.075;
    // 1 · Yuki, la zorra de nieve
    {
      const sf = '@1',
        wht = { r: [55, 58, 39] },
        org = { r: [45, 46, 47] },
        drk = { r: [53, 54] };
      S.lathe([0, 0.1, 0], 0.14, [0.15, 0.11], wht, { res: 0.017, tag: 'skirt' + sf });
      S.lathe([0, 0.235, 0], 0.15, [0.11, 0.07], wht, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.43, 0.01], [0.105, 0.095, 0.1], wht, { res: 0.016, tag: 'hero' + sf });
      S.ball([0, 0.415, 0.09], [0.04, 0.03, 0.05], wht, { res: 0.013, tag: 'hero' + sf });
      for (const sx of [-1, 1])
        S.tube(
          [
            [sx * 0.05, 0.49, -0.01],
            [sx * 0.08, 0.62, -0.03]
          ],
          0.035,
          0.006,
          org,
          { res: 0.012, tag: 'hood' + sf }
        );
      for (const sx of [-1, 1])
        S.box([sx * 0.05, 0.06, 0], [0.03, 0.06, 0.034], drk, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.ball([0, 0.22, -0.15], [0.06, 0.06, 0.09], wht, { res: 0.015, tag: 'cape1' + sf });
      S.ball([0, 0.19, -0.26], [0.07, 0.065, 0.09], wht, { res: 0.015, tag: 'cape2' + sf });
      S.ball([0, 0.19, -0.34], [0.04, 0.04, 0.045], org, { res: 0.013, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('face' + sf, () => {
        for (const x of [-0.04, 0.04]) {
          B.iso(x, 0.445, 0.093, 0.017, P(57), 3, { em: true });
          B.iso(x * 1.15, 0.452, 0.09, 0.01, P(29), 3, {});
        }
        B.iso(0, 0.425, 0.142, 0.014, P(29), 3, {});
        for (const x of [-0.06, 0.06]) B.iso(x, 0.555, 0.0, 0.016, P(37), 3, {});
        f0 = B.count();
        fg(hx, 0.25, hz, 1.6);
        fg(hx - 0.02, 0.24, hz + 0.01, 1.1);
        fg(hx + 0.02, 0.242, hz - 0.01, 1.1);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 2 · Clank, el caballero de hojalata
    {
      const sf = '@2',
        met = { r: [3, 4, 5, 6, 7, 55] },
        red = { r: [26, 27, 28] };
      S.box([0, 0.1, 0], [0.11, 0.07, 0.09], met, { res: 0.016, tag: 'skirt' + sf });
      S.box([0, 0.25, 0], [0.125, 0.09, 0.1], met, { res: 0.016, rd: 0.02, tag: 'hero' + sf });
      S.box([0, 0.44, 0], [0.1, 0.1, 0.1], met, { res: 0.016, rd: 0.025, tag: 'hero' + sf });
      S.tube(
        [
          [0, 0.53, 0],
          [0, 0.63, -0.03],
          [0, 0.66, -0.12]
        ],
        0.035,
        0.012,
        red,
        { res: 0.012, tag: 'hood' + sf }
      );
      for (const sx of [-1, 1])
        S.box([sx * 0.055, 0.06, 0], [0.04, 0.06, 0.045], met, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.31, -0.115], [0.1, 0.07, 0.012], red, { res: 0.014, tag: 'cape1' + sf });
      S.box([0, 0.17, -0.12], [0.1, 0.065, 0.012], red, { res: 0.014, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('face' + sf, () => {
        for (let x = -0.07; x <= 0.071; x += 0.012) B.iso(x, 0.45, 0.103, 0.011, P(29), 3, {});
        for (let x = -0.055; x <= 0.056; x += 0.011) B.iso(x, 0.45, 0.108, 0.008, P(50), 3, { em: true });
        for (const [dx, dz] of [
          [-0.022, -0.02],
          [0.022, -0.02],
          [-0.022, 0.02],
          [0.022, 0.02]
        ])
          for (let y = 0.2; y < 0.27; y += 0.01) B.iso(hx + dx, y, hz + dz, 0.006, P(21), 3, {});
        for (let k = 0; k < 6; k++) B.iso(hx, 0.27 + k * 0.006, hz, 0.007, P(59), 3, {});
        f0 = B.count();
        fg(hx, 0.218, hz, 1.2);
        fg(hx - 0.008, 0.214, hz, 0.8);
        fg(hx + 0.008, 0.214, hz, 0.8);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 3 · Moko, el champiñón
    {
      const sf = '@3',
        crm = { r: [59, 60, 38] },
        cap = { r: [26, 43, 44, 28] },
        brn = { r: [21, 59] },
        lf = { r: [11, 12, 13] };
      S.lathe([0, 0.08, 0], 0.12, [0.12, 0.1], crm, { res: 0.016, tag: 'skirt' + sf });
      S.lathe([0, 0.2, 0], 0.14, [0.1, 0.09], crm, { res: 0.016, tag: 'hero' + sf });
      S.ball([0, 0.33, 0.02], [0.09, 0.08, 0.085], crm, { res: 0.015, tag: 'hero' + sf });
      S.ball([0, 0.45, 0], [0.19, 0.11, 0.19], cap, { res: 0.016, tag: 'hood' + sf });
      for (const sx of [-1, 1])
        S.ball([sx * 0.05, 0.04, 0], [0.035, 0.04, 0.035], brn, { res: 0.013, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.27, -0.1], [0.06, 0.06, 0.01], lf, { res: 0.013, tag: 'cape1' + sf });
      S.box([0, 0.18, -0.11], [0.04, 0.045, 0.01], lf, { res: 0.013, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('hood' + sf, () => {
        for (let k = 0; k < 22; k++) {
          const a = rnd() * TAU,
            e = 0.25 + rnd() * 0.6,
            y = 0.45 + Math.sin(e * 1.3) * 0.11,
            r = Math.cos(e * 1.3) * 0.19;
          B.iso(Math.cos(a) * r, y, Math.sin(a) * r, 0.02 + rnd() * 0.012, P(39), 3, {});
        }
      });
      rig.own('face' + sf, () => {
        for (const x of [-0.035, 0.035]) {
          B.iso(x, 0.345, 0.1, 0.02, P(29), 3, {});
          B.iso(x * 1.1, 0.352, 0.112, 0.007, P(39), 3, { em: true });
          B.iso(x * 1.9, 0.318, 0.088, 0.016, P(37), 2.2, {});
        }
        for (let y = 0.2; y < 0.25; y += 0.008) B.iso(hx, y, hz, 0.009, P(38), 3, {});
        f0 = B.count();
        fg(hx, 0.255, hz, 1.3);
        fg(hx - 0.018, 0.25, hz, 1.1);
        fg(hx + 0.018, 0.25, hz, 1.1);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 4 · Nox, la bruja de la ceniza
    {
      const sf = '@4',
        robe = { r: [29, 1, 2, 53] },
        hat = { r: [1, 40, 61] },
        gld = { r: [21, 50, 48] },
        cp = { r: [1, 40, 41] };
      S.lathe([0, 0.1, 0], 0.17, [0.165, 0.12], robe, { res: 0.017, tag: 'skirt' + sf });
      S.lathe([0, 0.26, 0], 0.19, [0.11, 0.07], robe, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.49, 0], [0.095, 0.09, 0.09], { r: [29, 1, 2] }, { res: 0.015, tag: 'hero' + sf });
      S.lathe([0, 0.565, 0], 0.02, [0.2, 0.19], hat, { res: 0.014, tag: 'hood' + sf });
      S.lathe([0, 0.585, 0], 0.025, [0.105, 0.1], gld, { res: 0.012, tag: 'hood' + sf });
      S.tube(
        [
          [0, 0.58, 0],
          [0, 0.72, -0.03],
          [0.05, 0.84, -0.13]
        ],
        0.1,
        0.008,
        hat,
        { res: 0.014, tag: 'hood' + sf }
      );
      for (const sx of [-1, 1])
        S.box([sx * 0.045, 0.05, 0.01], [0.028, 0.05, 0.03], robe, {
          res: 0.015,
          tag: (sx < 0 ? 'legL' : 'legR') + sf
        });
      S.box([0, 0.37, -0.13], [0.13, 0.1, 0.012], cp, { res: 0.014, tag: 'cape1' + sf });
      S.box([0, 0.15, -0.15], [0.15, 0.115, 0.012], cp, { res: 0.014, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('face' + sf, () => {
        for (const x of [-0.035, 0.035]) B.iso(x, 0.49, 0.086, 0.016, P(51), 3, { em: true });
        for (let y = 0.1; y < 0.27; y += 0.01) B.iso(hx, y, hz, 0.008, P(y > 0.24 ? 59 : 1), 3, {});
        f0 = B.count();
        fg(hx, 0.283, hz, 1.4);
        fg(hx - 0.014, 0.275, hz + 0.008, 1);
        fg(hx + 0.014, 0.275, hz - 0.008, 1);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 5 · Pip, la rana del chubasquero
    {
      const sf = '@5',
        coat = { r: [47, 48, 49, 50] },
        skin = { r: [11, 12, 13, 14, 33] },
        bag = { r: [20, 21, 59] };
      S.lathe([0, 0.1, 0], 0.14, [0.16, 0.12], coat, { res: 0.017, tag: 'skirt' + sf });
      S.lathe([0, 0.235, 0], 0.15, [0.12, 0.08], coat, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.42, 0.02], [0.12, 0.09, 0.11], skin, { res: 0.016, tag: 'hero' + sf });
      S.ball([0, 0.47, -0.045], [0.125, 0.085, 0.1], coat, { res: 0.016, tag: 'hood' + sf });
      for (const sx of [-1, 1])
        S.box([sx * 0.06, 0.04, 0.02], [0.045, 0.04, 0.06], skin, { res: 0.015, tag: (sx < 0 ? 'legL' : 'legR') + sf });
      S.box([0, 0.29, -0.13], [0.075, 0.085, 0.04], bag, { res: 0.015, rd: 0.015, tag: 'cape1' + sf });
      S.box([0, 0.19, -0.16], [0.07, 0.026, 0.026], bag, { res: 0.013, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('face' + sf, () => {
        for (const x of [-0.055, 0.055]) {
          for (let k = 0; k < 7; k++)
            B.iso(
              x + (rnd() - 0.5) * 0.03,
              0.505 + (rnd() - 0.5) * 0.03,
              0.06 + (rnd() - 0.5) * 0.02,
              0.018,
              P(39),
              3,
              {}
            );
          B.iso(x, 0.51, 0.083, 0.014, P(29), 3, {});
        }
        for (let x = -0.05; x <= 0.05; x += 0.01) B.iso(x, 0.395 - Math.abs(x) * 0.2, 0.125, 0.006, P(1), 3, {});
        for (let k = 0; k < 16; k++) {
          const a = rnd() * TAU,
            y = 0.2 + rnd() * 0.07;
          B.iso(hx + Math.cos(a) * 0.025, y, hz + Math.sin(a) * 0.025, 0.01, P(57), 0.6, {});
        }
        B.iso(hx, 0.275, hz, 0.012, P(21), 3, {});
        f0 = B.count();
        fg(hx, 0.225, hz, 0.9);
        fg(hx - 0.012, 0.24, hz + 0.008, 0.8);
        fg(hx + 0.012, 0.215, hz - 0.006, 0.8);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 6 · Brasa, el gólem de carbón
    {
      const sf = '@6',
        rock = { r: [1, 2, 3, 4] },
        dk = { r: [1, 2, 53] };
      S.box([0, 0.1, 0], [0.13, 0.07, 0.1], rock, { res: 0.016, rd: 0.03, tag: 'skirt' + sf });
      S.box([0, 0.27, 0], [0.155, 0.1, 0.115], rock, { res: 0.016, rd: 0.035, tag: 'hero' + sf });
      S.box([0, 0.45, 0.01], [0.1, 0.08, 0.09], rock, { res: 0.016, rd: 0.03, tag: 'hero' + sf });
      S.ball([0.03, 0.54, -0.02], [0.065, 0.04, 0.06], dk, { res: 0.014, tag: 'hood' + sf });
      S.ball([-0.05, 0.53, 0.0], [0.04, 0.03, 0.04], rock, { res: 0.013, tag: 'hood' + sf });
      for (const sx of [-1, 1])
        S.box([sx * 0.07, 0.055, 0], [0.048, 0.055, 0.055], dk, {
          res: 0.015,
          rd: 0.015,
          tag: (sx < 0 ? 'legL' : 'legR') + sf
        });
      S.ball([0, 0.31, -0.13], [0.1, 0.08, 0.045], dk, { res: 0.015, tag: 'cape1' + sf });
      S.ball([0.02, 0.17, -0.12], [0.07, 0.055, 0.04], rock, { res: 0.014, tag: 'cape2' + sf });
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('cape1' + sf, () => {
        for (let k = 0; k < 10; k++) {
          const t = k / 9;
          B.iso(-0.07 + t * 0.14, 0.27 + Math.sin(t * 9) * 0.03 + t * 0.04, -0.176, 0.009, P(k % 3 ? 46 : 31), 3, {
            em: true
          });
        }
      });
      rig.own('face' + sf, () => {
        for (const x of [-0.04, 0.04]) {
          B.iso(x, 0.46, 0.102, 0.017, P(31), 3, { em: true });
          B.iso(x, 0.462, 0.108, 0.009, P(49), 3, { em: true });
        }
        for (let k = 0; k < 16; k++) {
          const t = k / 15;
          B.iso(-0.1 + t * 0.12 + Math.sin(t * 11) * 0.012, 0.33 - t * 0.12, 0.118, 0.009, P(k % 4 ? 46 : 32), 3, {
            em: true
          });
        }
        for (let k = 0; k < 7; k++) {
          const t = k / 6;
          B.iso(0.04 + t * 0.06, 0.24 + Math.sin(t * 7) * 0.015, 0.118, 0.008, P(46), 3, { em: true });
        }
        for (let k = 0; k < 10; k++) {
          const a = rnd() * TAU;
          B.iso(
            hx + Math.cos(a) * 0.022,
            0.21 + rnd() * 0.04,
            hz + Math.sin(a) * 0.022,
            0.012,
            P(k % 3 ? 1 : 2),
            3,
            {}
          );
        }
        f0 = B.count();
        fg(hx, 0.25, hz, 1.5);
        fg(hx - 0.016, 0.243, hz + 0.008, 1.1);
        fg(hx + 0.016, 0.243, hz - 0.008, 1.1);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
    // 7 · Lumi, la polilla lunar
    {
      const sf = '@7',
        fluf = { r: [58, 39, 38] },
        lav = { r: [61, 62, 58] },
        ant = { r: [4, 5, 6] };
      S.lathe([0, 0.1, 0], 0.14, [0.135, 0.1], lav, { res: 0.017, tag: 'skirt' + sf });
      S.lathe([0, 0.235, 0], 0.15, [0.115, 0.085], fluf, { res: 0.017, tag: 'hero' + sf });
      S.ball([0, 0.42, 0.01], [0.1, 0.095, 0.1], fluf, { res: 0.016, tag: 'hero' + sf });
      for (const sx of [-1, 1]) {
        S.tube(
          [
            [sx * 0.03, 0.5, 0.03],
            [sx * 0.075, 0.6, 0.06],
            [sx * 0.12, 0.65, 0.02]
          ],
          0.012,
          0.007,
          ant,
          { res: 0.011, tag: 'hood' + sf }
        );
        S.ball([sx * 0.125, 0.655, 0.02], [0.03, 0.022, 0.022], { r: [48, 49] }, { res: 0.011, tag: 'hood' + sf });
      }
      for (const sx of [-1, 1])
        S.box([sx * 0.045, 0.045, 0.01], [0.03, 0.045, 0.035], lav, {
          res: 0.015,
          tag: (sx < 0 ? 'legL' : 'legR') + sf
        });
      for (const sx of [-1, 1]) {
        S.ball([sx * 0.13, 0.35, -0.11], [0.12, 0.1, 0.012], { r: [62, 58] }, { res: 0.013, tag: 'cape1' + sf });
        S.ball([sx * 0.09, 0.2, -0.115], [0.08, 0.07, 0.012], { r: [61, 62] }, { res: 0.013, tag: 'cape2' + sf });
      }
      S.bake();
      let f0 = 0,
        f1 = 0;
      rig.own('cape1' + sf, () => {
        for (const sx of [-1, 1]) {
          B.iso(sx * 0.15, 0.36, -0.125, 0.026, P(36), 3, { em: true });
          B.iso(sx * 0.15, 0.36, -0.128, 0.012, P(39), 3, { em: true });
        }
      });
      rig.own('face' + sf, () => {
        for (const x of [-0.045, 0.045]) {
          B.iso(x, 0.43, 0.093, 0.024, P(29), 3, {});
          B.iso(x * 0.8, 0.442, 0.11, 0.008, P(39), 3, { em: true });
        }
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * TAU;
          B.iso(Math.cos(a) * 0.1, 0.33, Math.sin(a) * 0.09 + 0.01, 0.022, P(39), 2.5, {});
        }
        for (let y = 0.205; y < 0.26; y += 0.009) B.iso(hx, y, hz, 0.007, P(5), 3, {});
        f0 = B.count();
        fg(hx, 0.265, hz, 1.5);
        fg(hx - 0.012, 0.26, hz + 0.006, 1);
        fg(hx + 0.012, 0.26, hz - 0.006, 1);
        f1 = B.count();
      });
      charFl.push([f0, f1]);
    }
  }

  const die0 = B.count();

