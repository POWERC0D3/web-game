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
