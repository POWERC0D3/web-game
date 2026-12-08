function buildWorld() {
  rs = 2027;
  const B = makeBuilder(17, PAL),
    S = K.sculpt(makeSculpt(B)),
    rig = K.rig(B, S);
  const P = i => B.shade([0, 1, 0], [i], 0);
  S.progreso = cargaSub;
  Object.assign(S, { pixel: true, amb: 0.2, sky: 0.12, sunK: 0.6, sun: norm([-0.25, 0.75, -0.6]) });
  const stone = { r: [1, 2, 3, 4, 5, 6, 7] },
    floorM = { r: [1, 2, 3, 4, 5] },
    grassM = { r: [9, 10, 11, 12, 13, 14] },
    earth = { r: [16, 17, 18, 19] };
  const wood = { r: [20, 21, 19] },
    leaf = { r: [9, 10, 11, 12, 13, 14] },
    crys = { r: [3, 56, 57], em: true },
    rockU = { r: [1, 16, 17, 18, 19] };

  cargaPaso(0);
  //@include construir/01-terreno-e-islitas.part.js
  cargaPaso(1);
  //@include construir/02-plaza-de-inicio.part.js
  cargaPaso(2);
  //@include construir/03-caminos.part.js
  cargaPaso(3);
  //@include construir/04-capilla.part.js
  cargaPaso(4);
  //@include construir/05-santuario-del-dado.part.js
  cargaPaso(5);
  //@include construir/06-pinos.part.js
  cargaPaso(6);
  //@include construir/07-farolillos.part.js
  cargaPaso(7);
  //@include construir/08-fauna-modelos.part.js
  cargaPaso(8);
  //@include construir/09-rocas.part.js
  cargaPaso(9);
  //@include construir/10-base-de-las-islas.part.js
  cargaPaso(10);
  //@include construir/11-vidriera-y-haz.part.js
  cargaPaso(11);
  //@include construir/12-agua.part.js
  cargaPaso(12);
  //@include construir/13-hierba.part.js
  cargaPaso(13);
  //@include construir/14-personaje.part.js
  cargaPaso(14);
  //@include construir/15-parapente.part.js
  cargaPaso(15);
  //@include construir/16-otros-personajes.part.js
  cargaPaso(16);
  //@include construir/17-luna.part.js
  cargaPaso(17);
  //@include construir/18-reservas-dinamicas.part.js
  cargaPaso(18);
  //@include construir/19-nubes.part.js
  cargaPaso(19);
  //@include construir/20-reservas-de-tecnicas.part.js
  cargaPaso(CARGA_PASOS.length);
  return {
    GLR,
    charFl,
    fx0,
    base0,
    base1,
    hp0,
    sea1,
    mark0,
    sea0,
    sea,
    flame0,
    flame1,
    atk0,
    dring0,
    burst0,
    moonA,
    moonB,
    TI,
    die0,
    moon0,
    star0,
    gey0,
    gcells,
    glow0,
    shadow0,
    water,
    fall0,
    falls,
    lip,
    ldir,
    foot0,
    feet,
    mist0,
    mist,
    leaf0,
    leaves,
    rings: [],
    B,
    world,
    stage,
    rig,
    cap,
    staticEnd,
    grassStart,
    gw,
    dyn0,
    disk,
    tess0,
    TV,
    TE,
    EPN,
    rain0,
    rain,
    clouds,
    mote0,
    motes,
    spark0,
    sparks,
    floorPt
  };
}
