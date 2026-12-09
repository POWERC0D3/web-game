/* ---- animales: la fauna de las islitas como mobs ----
   El mismo modelo que en la isla: cada especie es un prototipo copiado de uno de sus bichos (sus partes del rig, ver
   construir/08-fauna-modelos.part.js y catalogo-isla.js), así que la isla no cambia. Pasean por su zona, huyen si te
   acercas y, al golpearlos, se asustan y salen corriendo; los que van a saltos (rana, conejo, cuervo) saltan.
   La especie se elige en el editor (props). */
const ANIMALES = {
  // especie: [tipo en la isla (CRE.kind), cuál de ellos (si hay varios distintos), velocidad, vida, ¿a saltos?, colores]
  gallina: ['hen', 0, 0.45, 2, false, [38, 39, 28]],
  cuervo: ['crow', 0, 0.6, 2, true, [1, 2, 29]],
  rana: ['frog', 0, 0.6, 1, true, [12, 13, 33]],
  conejo: ['bunny', 0, 0.9, 2, true, [55, 7, 58]],
  cerdo: ['pig', 0, 0.45, 4, false, [63, 38, 63]],
  cerdito: ['piglet', 0, 0.6, 2, false, [63, 38, 63]],
  jabali: ['boar', 0, 0.5, 6, false, [20, 21, 59]],
  jabato: ['boarlet', 0, 0.65, 2, false, [59, 21, 59]],
  pato: ['duck', 0, 0.3, 2, false, [38, 39, 47]],
  anade: ['duck', 1, 0.3, 2, false, [59, 21, 13]],
  tortuga: ['turtle', 0, 0.15, 5, false, [12, 13, 14]]
};
const ANIMAL_HUYE = 1.8; // a esta distancia de ti sale corriendo
for (const [esp, [kind, k]] of Object.entries(ANIMALES))
  proto(
    `animal_${esp}`,
    'mob',
    () => {
      const c = CRE.filter(c => c.kind === kind)[k];
      return catCopiar({ partes: [c.tag, c.tag + 'L', c.tag + 'R'], origen: c.home });
    },
    { copia: true, choque: false }
  );
const animalAzar = (a, b) => a + Math.random() * (b - a);
mobTipo('animal', {
  props: [
    {
      k: 'especie',
      nombre: 'especie',
      opciones: Object.keys(ANIMALES).map(e => [e, e === 'anade' ? 'ánade' : e === 'jabali' ? 'jabalí' : e])
    }
  ],
  crear(m, { especie = 'gallina' } = {}) {
    const A = ANIMALES[especie];
    if (!A) throw new Error(`Especie: ${Object.keys(ANIMALES).join(', ')}.`);
    const P = protoDatos(`animal_${especie}`),
      { min, max } = P.caja;
    Object.assign(m, {
      especie,
      vida: A[3],
      vidaMax: A[3],
      est: 'quieto',
      t: animalAzar(0.3, 2),
      fase: Math.random() * TAU,
      r: Math.max(0.06, (max[0] - min[0] + max[2] - min[2]) / 4),
      h: Math.max(0.05, max[1]),
      destello: 0,
      salto: 0,
      ritmo: 0
    });
    m.sombra = mobPieza(m, 'sombra', { escala: m.r * 1.3 });
    m.sombra.noElegir = true;
    m.cuerpo = mobPieza(m, `animal_${especie}`);
  },
  radio: m => m.r,
  alto: m => m.h,
  paso(m, dt, t) {
    const A = ANIMALES[m.especie],
      p = m.pos,
      suelo = groundAt(p[0], p[2], p[1] + 0.3) ?? p[1],
      dh = Math.hypot(hero.x - p[0], hero.z - p[2]),
      cerca = dh < ANIMAL_HUYE && mapaEn(hero.x, hero.z) === m.mapa;
    // el cerebro: quieto un rato → va a otro sitio de su zona; si te acercas, se aleja de ti deprisa
    if (cerca && m.est !== 'huye') {
      const a = Math.atan2(p[0] - hero.x, p[2] - hero.z) + animalAzar(-0.5, 0.5);
      m.destino = [p[0] + Math.sin(a) * 2, p[2] + Math.cos(a) * 2];
      m.est = 'huye';
      m.t = 1.6;
    } else if (m.est === 'quieto' && (m.t -= dt) <= 0) {
      const a = Math.random() * TAU,
        r = Math.random() * 2.5;
      m.destino = [m.casa[0] + Math.cos(a) * r, m.casa[2] + Math.sin(a) * r];
      m.est = 'anda';
      m.t = 6;
    }
    let v = 0;
    if (m.est === 'anda' || m.est === 'huye') {
      const [ox, oz] = m.destino,
        dx = ox - p[0],
        dz = oz - p[2],
        d = Math.hypot(dx, dz);
      v = A[2] * (m.est === 'huye' ? 2.6 : 1);
      if (d < 0.05 || (m.t -= dt) <= 0) {
        m.est = 'quieto';
        m.t = animalAzar(1, 4);
        v = 0;
      } else {
        m.giroObj = Math.atan2(dx, dz);
        const s = Math.min(d, v * dt),
          nx = p[0] + (dx / d) * s,
          nz = p[2] + (dz / d) * s,
          delante = groundAt(nx, nz, p[1] + 0.3);
        // un borde sin suelo o un escalón alto: se para y piensa otra cosa
        if (delante === null || delante > p[1] + 0.12) {
          m.est = 'quieto';
          m.t = animalAzar(0.3, 1);
        } else {
          p[0] = nx;
          p[2] = nz;
        }
      }
    }
    // al suelo (con una caída sencilla si se quedó en el aire)
    if (p[1] > suelo + 0.01) {
      m.vel[1] -= 12 * dt;
      p[1] = Math.max(suelo, p[1] + m.vel[1] * dt);
    } else {
      p[1] = suelo;
      m.vel[1] = 0;
    }
    if (p[1] < -200) return mobBorrar(m);
    if (m.giroObj !== undefined) {
      let dg = ((m.giroObj - m.giro + Math.PI) % TAU) - Math.PI;
      if (dg < -Math.PI) dg += TAU;
      m.giro += dg * Math.min(1, dt * 8);
    }
    // dibujar: a saltitos (los que saltan) o con un balanceo al andar; quieto, respira
    m.ritmo += dt * (v > 0 ? 4 + v * 6 : 0);
    const alza = v > 0 ? (A[4] ? Math.abs(Math.sin(m.ritmo)) * 0.08 : Math.abs(Math.sin(m.ritmo)) * 0.012) : 0,
      resp = v > 0 ? 0 : 0.015 * Math.sin(t * 2.2 + m.fase),
      inclina = v > 0 && !A[4] ? Math.sin(m.ritmo) * 0.06 : 0;
    m.destello = Math.max(0, m.destello - dt);
    m.cuerpo.capa = m.destello > 0 ? 2 : 0;
    entPose(m.cuerpo, [p[0], p[1] + alza, p[2]], m.giro, [1, 1 + resp, 1], inclina);
    m.sombra.escala = m.r * 1.3 * (1 - Math.min(0.5, alza * 3));
    entPose(m.sombra, [p[0], suelo, p[2]], 0, null);
  },
  golpe(m, dir) {
    m.destello = 0.12;
    m.destino = [m.pos[0] + dir[0] * 2.5, m.pos[2] + dir[1] * 2.5];
    m.est = 'huye';
    m.t = 2;
    m.vel[1] = 2.2;
    m.pos[1] += 0.02;
    burst([m.pos[0], m.pos[1] + m.h * 0.6, m.pos[2]], 6, 1.2, ANIMALES[m.especie][5], 0, 0.35, 6, 1);
  },
  morir(m) {
    burst([m.pos[0], m.pos[1] + m.h * 0.5, m.pos[2]], 16, 1.8, ANIMALES[m.especie][5], 1, 0.5, 7, 1.2);
  }
});
