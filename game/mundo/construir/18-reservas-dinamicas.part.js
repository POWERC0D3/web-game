  /* --- dinámicos --- */
  const dyn0 = B.count();
  const TI = buildTessIsle(B, S, rig, P);
  const disk = [];
  const tess0 = B.count(),
    TV = [],
    TE = [],
    EPN = 0;
  const rain0 = B.count(),
    rain = [];
  for (let n = 0; n < 1100; n++) {
    rain.push({ x: 0, y: -99, z: 0, v: 6 + rnd() * 2, sp: 0 });
    for (let s = 0; s < 3; s++)
      B.iso(0, -99, 0, 0.0082, P(s === 2 ? 55 : 54), s === 2 ? 1.1 : 0.55, { em: true, nd: true });
  }
  for (let n = 0; n < 1100; n++) {
    rain.push({ x: 0, y: -99, z: 0, v: 6 + rnd() * 2, sp: 0 });
    for (let s = 0; s < 3; s++)
      B.iso(0, -99, 0, 0.0082, P(s === 2 ? 55 : 54), s === 2 ? 1.1 : 0.55, { em: true, nd: true });
  }
  const cloud0 = B.count(),
    clouds = [];
  for (let c = 0; c < 26; c++) {
    const low = c < 16,
      a = rnd() * TAU,
      r = low ? rnd() * 11 : 12.5 + rnd() * 4;
    const cx = Math.cos(a) * r,
      cz = Math.sin(a) * r,
      cy = low ? -2.4 - rnd() * 3 : -1.4 + rnd() * 1.2,
      sz = 0.9 + rnd() * 1.4;
    const cl = { x: cx, z: cz, sp: 0.12 + rnd() * 0.15, ids: [] };
    for (let n = 0; n < 45; n++) {
      const ox = (rnd() - 0.5) * 2 * sz,
        oz = (rnd() - 0.5) * sz,
        oy = (rnd() - 0.4) * 0.45 * sz;
      cl.ids.push([B.count(), ox, cy + oy - Math.abs(ox) * 0.08, oz]);
      B.iso(
        cx,
        cy,
        cz,
        0.13 + rnd() * 0.13,
        P(low ? [53, 54, 54, 55][(rnd() * 4) | 0] : [54, 55, 58][(rnd() * 3) | 0]),
        low ? 0.5 : 0.32,
        { nd: true }
      );
    }
    clouds.push(cl);
  }
  const mote0 = B.count(),
    motes = [];
  for (let n = 0; n < 150; n++) {
    const inBeam = n < 90;
    const mr = Math.sqrt(rnd()) * 0.9,
      mth = rnd() * TAU,
      mg = glassAt(mr, mth);
    motes.push({ beam: inBeam, s: rnd(), r: mr, th: mth, ph: rnd() * TAU, x: 0, y: 0, z: 0 });
    B.iso(0, -99, 0, inBeam ? 0.018 : 0.014, P(inBeam ? (mg.lead ? 38 : mg.c) : rnd() < 0.5 ? 33 : 32), 3, {
      em: true,
      nd: true
    });
  }
  const spark0 = B.count(),
    sparks = [];
  for (let n = 0; n < 260; n++) {
    sparks.push({ life: 0, x: 0, y: 0, z: 0, vy: 0 });
    B.iso(0, -99, 0, 0.016, P([57, 62, 58, 39][n % 4]), 3, { em: true, nd: true });
  }
  const fall0 = B.count(),
    falls = [];
  const lip = LIP,
    ldir = [0, 0, 1];
  for (let n = 0; n < 320; n++) {
    falls.push({ u: rnd() - 0.5, t: rnd() * 1.6, sp: 0.9 + rnd() * 0.5 });
    // (sin brillo propio: la luz del día y de la noche les afecta igual que al río; el color lo pone 03-agua.part.js)
    B.iso(0, -99, 0, 0.018 + rnd() * 0.012, P([42, 52, 15, 52, 57][(rnd() * 5) | 0]), 1.2, { nd: true });
  }
  const atk0 = B.count();
  for (let n = 0; n < 40; n++) B.iso(0, -99, 0, 0.022, P([39, 58, 57][n % 3]), 3, { em: true, nd: true });
  for (let n = 0; n < 140; n++) B.iso(0, -99, 0, 0.03, P([58, 55, 57, 39][n % 4]), 2.2, { em: true, nd: true });
  const dring0 = B.count();
  for (let n = 0; n < 40 * 6; n++) B.disc(0, -99, 0, [0, 1, 0], 0.018, 0.003, P(58), 2.2, { em: true, nd: true });
  const mark0 = B.count(); // marcador del mago en el mapa
  for (let n = 0; n < 48; n++) B.iso(0, -99, 0, n < 32 ? 0.09 : 0.07, P(n < 32 ? 31 : 32), 3, { em: true, nd: true });
  const burst0 = B.count();
  for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.022, P([39, 58, 57, 62][n % 4]), 3, { em: true, nd: true });
  const gey0 = B.count();
  // mini hogueras (antes géiseres): llamas, chispas y humo caliente que te sigue subiendo
  for (const g of GEYSERS)
    for (let n = 0; n < 160; n++)
      B.iso(
        g[0],
        -99,
        g[1],
        n < 70 ? 0.028 + rnd() * 0.022 : n < 130 ? 0.016 + rnd() * 0.01 : 0.09 + rnd() * 0.06,
        P(n < 70 ? 31 : n < 130 ? 46 : 54),
        n < 130 ? 1.6 : 0.5,
        n < 130 ? { em: true, nd: true } : { nd: true }
      );
  for (const [gx, gz, gy] of GEYSERS) {
    for (let n = 0; n < 14; n++) {
      const a = (n / 14) * TAU + rnd() * 0.15;
      B.iso(
        gx + Math.cos(a) * 0.3,
        gy + 0.04,
        gz + Math.sin(a) * 0.3,
        0.055 + rnd() * 0.02,
        P([4, 5, 6, 5][(rnd() * 4) | 0]),
        3,
        {}
      );
    }
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI + 0.4,
        ca = Math.cos(a),
        sa = Math.sin(a);
      for (let u = -0.2; u <= 0.2; u += 0.03)
        B.iso(gx + ca * u, gy + 0.05 + l * 0.025, gz + sa * u, 0.028, P(Math.abs(u) > 0.15 ? 21 : 59), 3, {});
    }
    for (let n = 0; n < 12; n++) {
      const a = rnd() * TAU,
        r = Math.sqrt(rnd()) * 0.18;
      B.iso(gx + Math.cos(a) * r, gy + 0.035, gz + Math.sin(a) * r, 0.03, P(rnd() < 0.5 ? 46 : 31), 2.4, { em: true });
    }
  }
  const glow0 = B.count();
  for (let n = 0; n < 20; n++) B.disc(0, -99, 0, [0, 1, 0], 0.09, 0.004, P(n % 3 ? 59 : 60), 0.3, { em: true });
  const shadow0 = B.count();
  for (let n = 0; n < 14; n++) {
    const a = (n / 14) * TAU,
      r = n < 7 ? 0.05 : 0.11;
    B.disc(0, -99, 0, [0, 1, 0], 0.07, 0.004, P(0), 1.0, {});
  }
  const foot0 = B.count(),
    feet = [];
  for (let n = 0; n < 40; n++) {
    feet.push({ t: -9, x: 0, z: 0 });
    B.disc(0, -99, 0, [0, 1, 0], 0.03, 0.005, P(8), 2.4, {});
  }
  // huellas propias de cada personaje (ver personajes/personalidad.js): HUELLA_N pisadas de hasta HUELLA_K manchas
  const huella0 = B.count();
  for (let n = 0; n < HUELLA_N * HUELLA_K; n++) B.iso(0, -99, 0, 0.02, P(1), 2.4, {}); // su forma (plana) la pone cada fotograma
  const mist0 = B.count(),
    mist = [];
  for (const [mx, mz, mr] of MISTS)
    for (let n = 0; n < 75; n++) {
      const a = rnd() * TAU,
        r = Math.pow(rnd(), 0.7) * mr;
      const m = {
        x: mx + Math.cos(a) * r,
        z: mz + Math.sin(a) * r,
        y: GY + 0.12 + rnd() * 0.6,
        dx: 0,
        dz: 0,
        dy: 0,
        h: rnd() * TAU,
        a: 0.035 + 0.035 * (1 - r / mr)
      };
      mist.push(m);
      B.iso(m.x, m.y, m.z, 0.14 + rnd() * 0.16, P([55, 58, 55, 54][(rnd() * 4) | 0]), m.a, { nd: true });
    }
  const leaf0 = B.count(),
    leaves = [];
  for (const [x, z, sc] of TREES)
    for (let n = 0; n < 9; n++) {
      const a = rnd() * TAU,
        r = rnd() * 0.5 * sc,
        hgt = (1.0 + rnd() * 1.2) * sc;
      B.iso(x + Math.cos(a) * r, GY + hgt, z + Math.sin(a) * r, 0.022, P([11, 12, 13, 59, 21][(rnd() * 5) | 0]), 2.4, {
        nd: true,
        k: 15,
        ph: rnd(),
        sp: 0.3 + rnd() * 0.15,
        rg: hgt,
        ex: 0.1 + rnd() * 0.1
      });
    }
  /* --- espacio vacío para los mapas que se generan al ir (ver mundo/mapas.js): se escribe al ir a uno. Va dentro
     del tramo dinámico (dyn0…star0) para que también aparezca poco a poco a tu alrededor --- */
  MAPA_POOL.i0 = B.count();
  for (let k = 0; k < MAPA_POOL.n; k++) B.iso(0, -99, 0, 0.01, P(7), 1, {}); // con alpha 1: los de alpha casi 0 se descartan al construir
  // y otro para las entidades (ver mundo/entidades.js)
  ENT_POOL.i0 = B.count();
  for (let k = 0; k < ENT_POOL.n; k++) B.iso(0, -99, 0, 0.01, P(7), 1, {});
  // y el del banco de terreno, solo si se ha pedido (ver mundo/banco-terreno.js)
  BANCO.i0 = B.count();
  for (let k = 0; k < BANCO.n; k++) B.iso(0, -99, 0, 0.01, P(7), 1, {});
  const star0 = B.count();
  for (let n = 0; n < 700; n++) {
    const d = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    B.iso(
      d[0] * 32,
      d[1] * 22 - 4,
      d[2] * 32,
      0.07 + rnd() * 0.05,
      P([39, 58, 62, 57][(rnd() * 4) | 0]),
      1.6 + rnd() * 1.4,
      { em: true, nd: true }
    );
  }
