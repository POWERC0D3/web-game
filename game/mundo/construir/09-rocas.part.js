  /* --- rocas facetadas (K.facets): caras planas de 3-4 tonos, nada de 'blobs' --- */
  const hexOf = i => '#' + PAL[i].toString(16).padStart(6, '0');
  const ROCKPAL = 'stone',
    MOSS = 'moss',
    mossM = { r: [2, 3, 10, 11, 12] };
  G_ROCKS.length = 0;
  const facetRock = (x, y, z, rx, ry, rz, pal, cell) => {
    if (DBG.noRocks) return;
    const n = 9 + ((rnd() * 4) | 0),
      planes = [{ n: [0, -1, 0], d: ry * 0.55 }];
    for (let k = 0; k < n; k++) {
      const u = rnd() * 2 - 1,
        a = rnd() * TAU,
        q = Math.sqrt(1 - u * u * 0.6),
        nv = norm([Math.cos(a) * q, Math.abs(u) * 0.9 + 0.1, Math.sin(a) * q]);
      planes.push({ n: nv, d: Math.hypot(nv[0] * rx, nv[1] * ry, nv[2] * rz) * (0.82 + rnd() * 0.18) });
    }
    S.poly([x, y, z], planes, pal === MOSS ? mossM : rockPretty, {
      res: Math.max(0.024, Math.min(rx, ry, rz) * 0.28),
      rd: Math.min(rx, ry, rz) * 0.12
    });
    // musgo por encima y piedrecitas alrededor
    if (rx > 0.1) {
      for (let k = 0, n = (rx * 60) | 0; k < n; k++) {
        const a = rnd() * TAU,
          d = Math.sqrt(rnd()) * rx * 0.6;
        if (rnd() < (pal === MOSS ? 0.9 : 0.35))
          B.iso(
            x + Math.cos(a) * d,
            y + ry * 0.55 + (1 - d / rx) * ry * 0.25,
            z + Math.sin(a) * d * (rz / rx),
            0.02,
            P([11, 12, 13, 33][(rnd() * 4) | 0]),
            2.6,
            {}
          );
      }
      for (let k = 0; k < 5; k++) {
        const a = rnd() * TAU,
          d = rx * (1.05 + rnd() * 0.5);
        B.iso(
          x + Math.cos(a) * d,
          GY + 0.02,
          z + Math.sin(a) * d,
          0.02 + rnd() * 0.015,
          P([4, 5, 6, 55][(rnd() * 4) | 0]),
          2.6,
          {}
        );
      }
    }
  };
  const rockPretty = { r: [3, 4, 5, 6, 7, 55] };
  const okSpot = (x, z, r) =>
    inIsland(x, z, 0.9) &&
    !inChapel(x, z, 0.4) &&
    !nearPath(x, z, r + 0.25) &&
    river(x, z).e > 1.3 + r &&
    Math.hypot(x - T[0], z - T[2]) > 1.8 + r &&
    !TREES.some(([a, b]) => Math.hypot(x - a, z - b) < r + 0.4) &&
    !enDescanso(x, z, r) &&
    Math.hypot(x - SPAWN[0], z - SPAWN[1]) > 1.2;
  for (let k = 0, tries = 0; k < 16 && tries < 400; tries++) {
    const x = (rnd() - 0.5) * 20,
      z = (rnd() - 0.5) * 17,
      r = (0.28 + rnd() * 0.32) * 0.7;
    if (!okSpot(x, z, r)) continue;
    facetRock(x, GY + r * 0.35, z, r, r * 0.75, r * (0.8 + rnd() * 0.3), rnd() < 0.4 ? MOSS : ROCKPAL);
    G_ROCKS.push([x, z, r * 0.9]);
    if (rnd() < 0.6) {
      const a = rnd() * TAU;
      facetRock(x + Math.cos(a) * r * 1.2, GY + r * 0.12, z + Math.sin(a) * r * 1.2, r * 0.4, r * 0.3, r * 0.4);
    }
    k++;
  }
  for (let k = 0; k < RIV.length - 1; k++) {
    const [ax, az] = RIV[k],
      [bx, bz] = RIV[k + 1],
      L = Math.hypot(bx - ax, bz - az),
      nx = -(bz - az) / L,
      nz = (bx - ax) / L;
    for (let u = 0.3; u < L; u += 0.75) {
      const sg = rnd() < 0.5 ? -1 : 1,
        x = ax + ((bx - ax) * u) / L,
        z = az + ((bz - az) * u) / L,
        hw = river(x, z).hw,
        r = 0.1 + rnd() * 0.12,
        px = x + nx * sg * (hw + r * 0.6),
        pz = z + nz * sg * (hw + r * 0.6);
      if (!inIsland(px, pz, 0.95)) continue;
      facetRock(px, GY + r * 0.2, pz, r, r * 0.6, r * 0.9, rnd() < 0.5 ? MOSS : ROCKPAL, 0.045);
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + rnd() * 0.3,
      r = POND[2] + 0.08;
    facetRock(
      POND[0] + Math.cos(a) * r,
      GY + 0.03,
      POND[1] + Math.sin(a) * r,
      0.14 + rnd() * 0.08,
      0.08,
      0.13,
      rnd() < 0.5 ? MOSS : ROCKPAL,
      0.045
    );
  }
  for (let k = 0; k < 8; k++)
    facetRock(
      C[0] + (rnd() - 0.5) * 3.4,
      GY + 0.06,
      C[2] + 1.4 + rnd() * 0.5 - (k % 3) * 0.9,
      0.12 + rnd() * 0.1,
      0.09,
      0.12,
      ROCKPAL,
      0.045
    );

  await S.bakeAsync(); // rocas antes, para que la base de las islas quede en su propio tramo
