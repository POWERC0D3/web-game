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
