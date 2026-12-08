  /* --- base de la isla: solo de vista, muy pocas caras planas (antes 77.600 splats) --- */
  const UNDER = [hexOf(1), hexOf(16), hexOf(17), hexOf(2)];
  // islas como losas: el mismo contorno de la isla con un grosor fijo y fondo plano; el canto lleva su bioma (hierba que cuelga, paja, huesos, musgo...)
  const earthM = { r: [1, 21, 20, 59] },
    slabAx = [
      [1, 0, 0],
      [0, 0, 1],
      [0, 1, 0]
    ];
  const slab = (cx, cz, loop, top, T) =>
    S.extrude([loop.map(([x, z]) => [x - cx, z - cz])], [cx, top - T / 2, cz], T, earthM, {
      ax: slabAx,
      res: 0.17,
      rd: 0.1
    });
  const THEME_EDGE = {
    main: { p: 0.85, cols: [11, 12, 13, 14, 12], tip: [37, 58, 49, 32], tipP: 0.12, len: [0.12, 0.75], drip: null },
    molino: { p: 0.9, cols: [46, 47, 48, 49], tip: [32, 49, 48], tipP: 0.3, len: [0.1, 0.55], drip: null },
    hueso: { p: 0.35, cols: [54, 55, 58, 39], tip: [39], tipP: 0.2, len: [0.2, 1.0], drip: null },
    pantano: { p: 0.9, cols: [9, 10, 11, 12], tip: [15, 8], tipP: 0.25, len: [0.2, 1.1], drip: [15, 8] },
    circulo: { p: 0.55, cols: [3, 4, 5, 6, 12], tip: [12, 13], tipP: 0.3, len: [0.08, 0.3], drip: null },
    mano: { p: 0.8, cols: [10, 11, 12, 13], tip: [57, 34], tipP: 0.18, len: [0.15, 0.9], drip: null, glow: true },
    barro: { p: 0.92, cols: [16, 17, 20, 21, 17], tip: [19, 59], tipP: 0.3, len: [0.15, 1.1], drip: [16, 20, 17] },
    agua: { p: 0.75, cols: [56, 52, 57, 15, 12], tip: [39, 57], tipP: 0.35, len: [0.25, 1.5], drip: [57, 56, 39] }
  };
  const decorEdge = (loop, top, T, th) => {
    const E = THEME_EDGE[th],
      n = loop.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = loop[i],
        [bx, bz] = loop[(i + 1) % n],
        L = Math.hypot(bx - ax, bz - az),
        nx = (bz - az) / (L || 1),
        nz = -(bx - ax) / (L || 1);
      for (let u = 0; u < L; u += 0.1) {
        const x = ax + ((bx - ax) * u) / L,
          z = az + ((bz - az) * u) / L;
        // estratos de tierra más clara a dos alturas del canto
        if (rnd() < 0.55)
          for (const f of [0.38, 0.72])
            B.iso(
              x + nx * 0.06,
              top - T * (f + (rnd() - 0.5) * 0.06),
              z + nz * 0.06,
              0.045,
              P(rnd() < 0.6 ? 59 : 20),
              2.6,
              {}
            );
        if (rnd() > E.p) continue;
        const len = E.len[0] + Math.pow(rnd(), 1.6) * (E.len[1] - E.len[0]) * (rnd() < 0.08 ? 2.2 : 1),
          seg = Math.max(2, Math.round(len / 0.07));
        for (let k = 0; k < seg; k++) {
          const f = k / seg,
            out = 0.05 + f * 0.05 + (th === 'circulo' ? 0.03 : 0);
          B.iso(
            x + nx * out + (rnd() - 0.5) * 0.02,
            top + 0.02 - f * len,
            z + nz * out + (rnd() - 0.5) * 0.02,
            th === 'circulo' ? 0.06 : 0.035,
            P(E.cols[(rnd() * E.cols.length) | 0]),
            2.6,
            E.glow && k === seg - 1 ? { em: true } : {}
          );
        }
        if (rnd() < E.tipP)
          B.iso(
            x + nx * 0.1,
            top + 0.02 - len,
            z + nz * 0.1,
            0.045,
            P(E.tip[(rnd() * E.tip.length) | 0]),
            2.6,
            E.glow ? { em: true } : {}
          );
        if (E.drip && rnd() < 0.08)
          B.iso(
            x + nx * 0.1,
            top - len - 0.15 - rnd() * 0.3,
            z + nz * 0.1,
            0.03,
            P(E.drip[(rnd() * E.drip.length) | 0]),
            2.2,
            {}
          );
      }
    }
  };
  const base0 = B.count();
  if (!DBG.noUnder) {
    // contorno de la isla principal: desde el centro, hasta dónde llega la isla en cada dirección
    const main = [];
    for (let k = 0; k < 160; k++) {
      const a = (k / 160) * TAU,
        ca = Math.cos(a),
        sa = Math.sin(a);
      let r = 0;
      for (let d = 12; d > 0; d -= 0.04)
        if (inIsland(ca * d, sa * d, 1)) {
          r = d;
          break;
        }
      main.push([ca * r * 0.965, sa * r * 0.965]);
    }
    slab(0, 0, main, GY - 0.45, 1.35);
    decorEdge(
      main.map(([x, z]) => [(x / 0.965) * 0.985, (z / 0.965) * 0.985]),
      GY - 0.06,
      1.74,
      'main'
    );
    for (const [x, z, r, y, th] of ISLETS) {
      const loop = [];
      for (let k = 0; k < 72; k++) {
        const a = (k / 72) * TAU;
        loop.push([x + Math.cos(a) * r * 0.965, z + Math.sin(a) * r * 0.9 * 0.965]);
      }
      slab(x, z, loop, y - 0.45, 1.05);
      decorEdge(
        loop.map(([lx, lz]) => [x + ((lx - x) / 0.965) * 0.985, z + ((lz - z) / 0.965) * 0.985]),
        y - 0.06,
        1.44,
        th
      );
    }
  }
  S.pre = (x, y, z) => !splatOculto(x, y, z); // sin la tapa de la losa, que la tapa el césped (ver geografia.js)
  await S.bakeAsync();
  S.pre = null;
  const base1 = B.count();

  await S.bakeAsync();
