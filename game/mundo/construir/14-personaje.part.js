  /* --- personaje (se hornea aparte para poder moverlo) --- */
  const cloak = { r: [22, 23, 24, 25] },
    capeM = { r: [26, 27, 28] },
    dark = { r: [29, 1, 2] };
  S.lathe([0, 0.1, 0], 0.14, [0.155, 0.118], cloak, { res: 0.017, tag: 'skirt' });
  S.lathe([0, 0.235, 0], 0.165, [0.118, 0.075], cloak, { res: 0.017, tag: 'hero' });
  S.ball([0, 0.45, 0], [0.11, 0.1, 0.105], cloak, { res: 0.017, tag: 'hero' });
  S.tube(
    [
      [0, 0.51, -0.04],
      [0.01, 0.66, -0.17]
    ],
    0.055,
    0.008,
    cloak,
    { res: 0.015, tag: 'hood' }
  );
