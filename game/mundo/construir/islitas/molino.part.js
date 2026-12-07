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
