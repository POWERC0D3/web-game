  /* --- terreno --- */
  /* mini islas con estilos de las referencias: molino dorado, cráneo helado, pantano, círculo de piedra y ruinas verdes */
  const TH = {
    molino: { g: { r: [20, 21, 59, 59, 47] } },
    hueso: { g: { r: [53, 54, 55, 58] } },
    pantano: { g: { r: [9, 10, 11, 12] } },
    circulo: { g: { r: [2, 3, 4, 5, 6] } },
    mano: { g: { r: [10, 11, 12, 13, 14] } },
    barro: { g: { r: [16, 17, 18, 20] } },
    agua: { g: { r: [60, 49, 38, 49] } }
  };
  const bone = { r: [54, 55, 58, 39] },
    blueSt = { r: [22, 23, 24, 25] },
    woodM = { r: [20, 21, 59] },
    greenSt = { r: [10, 11, 12, 13, 14] },
    emAmb = { r: [59, 31, 60], em: true },
    emCry = { r: [56, 57, 39], em: true };
  for (const [x, z, r, y, th] of ISLETS) {
    S.ball([x, y - 0.3, z], [r, 0.3, r * 0.9], TH[th].g, { res: 0.085 });
    // decoración extra repartida por la isla (ahora es mucho más grande), con la estética de cada una
    const spotX = (minR = 1.5) => {
      for (let k = 0; k < 40; k++) {
        const a = rnd() * TAU,
          d = minR + rnd() * (r * 0.82 - minR),
          px = x + Math.cos(a) * d,
          pz = z + Math.sin(a) * d * 0.9;
        if (
          Math.hypot(px - (x - r * 0.5), pz - (z + r * 0.35)) > 1.0 &&
          !inLagoon(px, pz) &&
          !inMud(px, pz) &&
          !(th === 'barro' && Math.abs(Math.hypot(px - MUD.pen[0], pz - MUD.pen[1]) - MUD.pen[2]) < 0.25)
        )
          return [px, pz];
      }
      return [x + r * 0.6, z];
    };
    //@include islitas/comun.part.js
    //@include islitas/molino.part.js
    //@include islitas/hueso.part.js
    //@include islitas/pantano.part.js
    //@include islitas/circulo.part.js
    //@include islitas/mano.part.js
    //@include islitas/barro.part.js
    //@include islitas/agua.part.js
  }
  for (const [cx, cz, rx, rz] of LOBES) {
    S.ball([cx, GY - 0.32, cz], [rx, 0.32, rz], grassM, { res: 0.085 });
  }
