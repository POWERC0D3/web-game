/* arranque: construye el mundo, sube los splats a la gráfica y prepara las luces y el estado inicial */
async function setup() {
  G = await buildWorld();
  for (const [x, z] of SPAWN_POSTS) COLL.push({ c: [x, z, 0.09], top: GY + 0.32 });
  for (const c of ISLET_COLL) COLL.push(c);
  for (const [x, z, r] of G_ROCKS) COLL.push({ c: [x, z, r], top: GY + r * 1.15 });
  const { world, stage, cap } = G,
    D = world.data,
    N = G.staticEnd;
  G.D = D;
  for (let i = 0; i < ESPACIO.n; i++) D[(ESPACIO.i0 + i) * 16 + 3] = 0; // el espacio que se reparte al jugar, vacío
  G.base = stage.base;
  G.st = new Uint8Array(N).fill(255);
  G.h1 = new Float32Array(N);
  G.h2 = new Float32Array(N);
  G.w = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    G.h1[i] = Math.random();
    G.h2[i] = Math.random();
  }
  // viento en la GPU: hierba (tipo 11, ya puesto al construir) y pinos (tipo 14: se mecen desde el pie)
  G.gwA = Float32Array.from(G.gw);
  {
    const R = G.rig,
      L = [];
    for (const nm of ['hero', 'face', 'skirt', 'hood', 'legL', 'legR', 'cape1', 'cape2']) {
      const b = R.names.indexOf(nm);
      if (b > 0 && R.list[b]) for (const i of R.list[b]) L.push(i);
    }
    G.heroIdx = Int32Array.from(L);
    G.heroD = Float32Array.from(L, i => D[i * 16 + 3]);
  }
  setTimeout(() => setChar(CHI, true), 0);
  G.moonD = new Float32Array(G.dyn0 - G.moon0);
  for (let i = G.moon0; i < G.dyn0; i++) G.moonD[i - G.moon0] = D[i * 16 + 3];
  G.starA = new Float32Array(G.sea0 - G.star0);
  for (let i = G.star0; i < G.sea0; i++) G.starA[i - G.star0] = D[i * 16 + 3];
  G.seaA = new Float32Array(G.sea1 - G.sea0);
  for (let i = G.sea0; i < G.sea1; i++) G.seaA[i - G.sea0] = D[i * 16 + 3];
  // la hierba de la isla se mueve en la GPU (ver u_grass en el shader): cada splat lleva en rg (campo 14) cuánto se mece
  for (let i = G.grassStart; i < G.staticEnd; i++) D[i * 16 + 14] = G.base[i * 16 + 14] = G.gwA[i - G.grassStart];
  G.treeIdx = [];
  const tintes = [];
  for (let i = 0; i < G.grassStart; i++) {
    const o = i * 16,
      x = D[o],
      y = D[o + 1],
      z = D[o + 2];
    for (const [tx, tz, sc] of TREES) {
      if (Math.hypot(x - tx, z - tz) < 0.9 * sc && y > GY + 0.5) {
        const k = D[o + 11];
        D[o + 11] = k - (k % 16) + 14;
        D[o + 12] = tx * 1.7 + tz;
        D[o + 13] = 1.0 + ((tx * 7) % 1) * 0.4;
        D[o + 14] = 0.032;
        D[o + 15] = GY + 0.45;
        G.treeIdx.push(i);
        // Iluminación por pisos de ramas, en el mismo espacio que la sombra proyectada.
        const color = D[o + 7],
          nivel = PACK.indexOf(color, 9);
        let nuevo = color;
        if (nivel >= 9 && nivel <= 12) {
          const dx = (x - tx) / sc,
            dz = (z - tz) / sc,
            alt = (y - GY) / sc,
            luz = (dx * SOL_MAPA[0] + dz * SOL_MAPA[2]) / Math.max(0.13, Math.hypot(dx, dz)),
            piso = 0.5 + 0.5 * Math.sin(alt * 11 + 0.9 * tpMancha(x, z, 0.27, 8)),
            indice = 9.9 + luz * 1.65 + 0.39 * alt + 0.43 * (nivel - 9) + 1.15 * piso + tpMancha(x, z, 0.18, 7) * 0.82;
          nuevo = PACK[clamp(Math.floor(indice), 9, 14)];
        }
        tintes.push(color, nuevo);
        break;
      }
    }
  }
  G.tintesPino = Uint32Array.from(tintes);
  G.lamps = {
    win: { p: [WIN[0], 1.0, WIN[2] + 0.9], r: 3.0, s: 0.6, ramp: [3, 61, 36, 62, 58] },
    floor: { p: [FLOOR[0], 0.6, FLOOR[2]], r: 1.6, s: 0.45, ramp: [59, 31, 60, 38] },
    tess: { p: [DC[0], DC[1], DC[2]], r: 3.3, s: 1.0, ramp: [2, 41, 51, 62, 58] },
    crys: { p: [T[0] - 1.2, 0.6, T[2] + 0.6], r: 2.2, s: 0.7, ramp: [3, 56, 57, 58] },
    altar: { p: [C[0], GY + 0.75, C[2] - 0.85], r: 1.0, s: 0.5, ramp: [21, 59, 46, 31, 60] }
  };
  {
    const RAMP = {
      30: [26, 27, 30, 28],
      31: [59, 46, 31, 47],
      32: [59, 31, 32, 49],
      33: [11, 13, 33, 57],
      34: [42, 56, 34, 57],
      35: [22, 24, 35, 25],
      36: [40, 61, 36, 62],
      37: [40, 41, 37, 51]
    };
    [0.35, 1.15, 1.95, 2.75, 3.55, 4.35, 5.15, 5.95].forEach((th, k) => {
      const g = glassAt(0.62, th),
        p2 = G.floorPt(0.62, th);
      G.lamps['vid' + k] = { p: [p2[0], GY + 0.3, p2[2]], r: 0.75, s: 0.55, ramp: RAMP[g.c] || RAMP[36] };
    });
  }
  DEAD_TIPS.forEach((d, k) => {
    G.lamps['farolillo' + k] = { p: [d[0], d[1] - 0.45, d[2]], r: 2.2, s: 0.95, ramp: [21, 59, 46, 31, 60, 49] };
  });
  // rincón del descanso: los farolillos de la cama y la vela de la mesilla
  G.lamps.cama = { p: [CAMA[0], GY + 1.05, CAMA[1] + 0.25], r: 1.8, s: 0.7, ramp: [21, 59, 46, 31, 60, 49] };
  G.lamps.vela = { p: [CAMA[0] + 0.82, GY + 0.55, CAMA[1] - 0.1], r: 0.8, s: 0.5, ramp: [21, 59, 46, 31, 60] };
  GEYSERS.forEach(([gx, gz, gy], k) => {
    G.lamps['fuego' + k] = { p: [gx, gy + 0.35, gz], r: 1.1, s: 0.45, ramp: [21, 59, 46, 31, 60] };
  });
  try {
    G.lit = stage.add(K.light.system(stage, cap, Object.values(G.lamps)));
  } catch (e) {
    console.warn('luces', e);
  }
  G.lamp = { p: [hero.x, 0.6, hero.z], r: 2.1, s: 0.85, ramp: [21, 59, 46, 31, 60] };
  // la luz del candelabro también alcanza la hierba: se le da a cada brizna su escalón en una rampa de verdes (solo para esta luz)
  const capH = {
    ...cap,
    ramp: cap.ramp.slice(),
    t: cap.t.slice(),
    n: cap.n.slice(),
    ramps: cap.ramps.slice(),
    ids: new Map(cap.ids)
  };
  {
    const up = {
        9: [12, 59, 59],
        10: [13, 59, 46],
        11: [14, 59, 46],
        12: [14, 59, 31],
        13: [59, 46, 31],
        14: [59, 31, 60]
      },
      gid = {},
      inv = new Map(PACK.map((v, k) => [v, k]));
    for (const c in up) {
      const r = [+c, +c, +c, +c, +c, +c, +c, up[c][0], up[c][1], up[c][2]];
      gid[c] = capH.ramps.length;
      capH.ramps.push(r);
      capH.ids.set(r, gid[c]);
    }
    // en reposo cae en su propio verde (escalón 6 de 10); la luz la sube a verdes claros y, muy cerca, a los tonos cálidos del candelabro
    for (const c of G.gcells)
      for (let i = c.a; i < c.b; i++) {
        const k = inv.get(D[i * 16 + 7]);
        if (gid[k] === undefined || capH.ramp[i]) continue;
        capH.ramp[i] = gid[k] + 1;
        capH.t[i] = 0.65;
        capH.n[i] = [0, 1, 0];
      }
    // y también el césped esculpido del suelo (las manchas verdes grandes), que tenía una rampa demasiado corta para notarse
    for (let i = 0; i < G.grassStart; i++) {
      const o = i * 16;
      if (!capH.ramp[i] || D[o + 1] < GY - 0.12) continue;
      const k = inv.get(D[o + 7]);
      if (gid[k] === undefined) continue;
      capH.ramp[i] = gid[k] + 1;
      capH.t[i] = 0.65;
    }
  }
  G.capH = capH;
  G.litH = null; // (la luz del farol sobre la hierba se quitó: teñía de rojo la hierba al pasar)
  // base de la isla: los splats esculpidos por debajo del suelo no se ven nunca; se apagan para siempre
  for (let i = 0; i < G.staticEnd; i++) {
    const o = i * 16;
    const c = D[o + 7],
      cr = c % 256,
      cg = Math.floor(c / 256) % 256,
      cb = Math.floor(c / 65536);
    if (
      cap.ramp[i] &&
      G.base[o + 1] < GY - 0.24 &&
      cg > cr &&
      cg > cb &&
      G.base[o + 1] > GY - 0.8 &&
      inIsland(G.base[o], G.base[o + 2], 1.02)
    ) {
      D[o + 3] = 0;
      G.base[o + 3] = 0;
    }
  } // solo la cara de abajo del césped
}
