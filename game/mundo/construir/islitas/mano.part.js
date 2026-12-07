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
