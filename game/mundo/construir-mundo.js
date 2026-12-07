function buildWorld() {
  rs = 2027;
  const B = makeBuilder(17, PAL),
    S = K.sculpt(makeSculpt(B)),
    rig = K.rig(B, S);
  const P = i => B.shade([0, 1, 0], [i], 0);
  Object.assign(S, { pixel: true, amb: 0.2, sky: 0.12, sunK: 0.6, sun: norm([-0.25, 0.75, -0.6]) });
  const stone = { r: [1, 2, 3, 4, 5, 6, 7] },
    floorM = { r: [1, 2, 3, 4, 5] },
    grassM = { r: [9, 10, 11, 12, 13, 14] },
    earth = { r: [16, 17, 18, 19] };
  const wood = { r: [20, 21, 19] },
    leaf = { r: [9, 10, 11, 12, 13, 14] },
    crys = { r: [3, 56, 57], em: true },
    rockU = { r: [1, 16, 17, 18, 19] };

  //@include construir/01-terreno-e-islitas.part.js
  //@include construir/02-plaza-de-inicio.part.js
  //@include construir/03-caminos.part.js
  //@include construir/04-capilla.part.js
  //@include construir/05-santuario-del-dado.part.js
  //@include construir/06-pinos.part.js
  //@include construir/07-farolillos.part.js
  //@include construir/08-fauna-modelos.part.js
  //@include construir/09-rocas.part.js
  //@include construir/10-base-de-las-islas.part.js
  //@include construir/11-vidriera-y-haz.part.js
  //@include construir/12-agua.part.js
  //@include construir/13-hierba.part.js
  //@include construir/14-personaje.part.js
  //@include construir/15-parapente.part.js
  //@include construir/16-otros-personajes.part.js
  //@include construir/17-luna.part.js
  //@include construir/18-reservas-dinamicas.part.js
  //@include construir/19-nubes.part.js
  //@include construir/20-reservas-de-tecnicas.part.js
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
