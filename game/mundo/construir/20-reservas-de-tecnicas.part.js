  /* púrpura hueco: orbe azul, orbe rojo y la esfera morada (fuera de los rangos que tocan las fuerzas y el recorte) */
  const reservaHp = () => {
    for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.05, P([35, 34, 39][n % 3]), 3, { em: true, nd: true });
    for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.05, P([30, 46, 39][n % 3]), 3, { em: true, nd: true });
    for (let n = 0; n < 320; n++) B.iso(0, -99, 0, 0.075, P([61, 36, 62, 63, 36][n % 5]), 3, { em: true, nd: true });
    for (let n = 0; n < 60; n++) B.iso(0, -99, 0, 0.09, P([39, 51, 62][n % 3]), 3, { em: true, nd: true });
    for (let n = 0; n < 140; n++) B.iso(0, -99, 0, 0.035, P([51, 62, 39, 36][n % 4]), 3, { em: true, nd: true });
    for (let n = 0; n < 80; n++) B.iso(0, -99, 0, 0.04, P([30, 46, 31, 39][n % 4]), 3, { em: true, nd: true }); // chispas del rojo
    for (let n = 0; n < 80; n++) B.iso(0, -99, 0, 0.035, P([35, 34, 39, 57][n % 4]), 3, { em: true, nd: true }); // remolino del azul
  };
  const hp0 = B.count();
  reservaHp();
  /* reserva de partículas para las técnicas extra: pequeñas, medianas y grandes */
  for(let i=0;i<TRAZOS_MAX;i++)B.iso(0,-99,0,.03,P(39),0,{em:true,nd:true});
 const fx0 = B.count();
  for (let n = 0; n < 640; n++)
    B.iso(0, -99, 0, n < 360 ? 0.028 : n < 560 ? 0.055 : 0.1, P(39), 3, { em: true, nd: true });
  /* las mismas reservas de ataques y técnicas para lo que lanzan los demás del online (red/habilidades-red.js), para
     LZ_RESERVAS jugadores a la vez */
  const lzReservas = [];
  for (let r = 0; r < LZ_RESERVAS; r++) {
    const atk = B.count();
    reservaAtk();
    const hp = B.count();
    reservaHp();
    lzReservas.push({ atk0: atk, hp0: hp, libre: true });
  }
  const world = B.finish({
    cam: { target: [0, 0.3, 1], dist: 9, yaw: 0, pitch: 0.85 },
    detail: 14,
    dither: 0.3,
    radius: 14
  });
  {
    const Dd = world.data;
    for (let i = TI.ta; i < TI.tb; i++) {
      const o = i * 16;
      Dd[o] += TESS_O[0];
      Dd[o + 1] += TESS_O[1];
      Dd[o + 2] += TESS_O[2];
    }
    for (let i = TI.tess0; i < TI.tess1; i++) Dd[i * 16 + 3] = 0;
    for (let i = TI.ray0; i < TI.tb; i++) Dd[i * 16 + 3] = 0;
  }
  const stage = K.stage(world);
  rig.bind(stage);
