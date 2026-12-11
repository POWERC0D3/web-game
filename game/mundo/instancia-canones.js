/* ---- instancia «Cañones»: salas unidas por pasillos, entre paredes de arenisca ----
   El plan (instCanonesPlan) sale de la semilla: una rejilla de CAN.G × CAN.G huecos de lado / G m; se empieza en el
   hueco de abajo en medio y se van añadiendo salas al lado de otras ya puestas (cada una unida a la suya por un
   pasillo), con alguna vuelta de más. La sala final es la más lejana de la de entrada contando pasillos.
   El terreno es un campo de distancias: dentro de una sala o de un pasillo, el suelo (a la altura de su sala, y los
   pasillos en rampa de una a otra); fuera, la pared sube CAN.alto m en CAN.ancho m (pendiente ~2: no se sube andando
   y el suelo se ve sin huecos) y arriba una meseta. Materiales: prado, hierba o tierra en las salas, tierra en los
   pasillos y arenisca en paredes y mesetas. */
const CAN = { lado: 160, G: 5, alto: 4.6, ancho: 3.4, margen: 9 };

// las formas cerca de un sitio: { s: distancia firmada (dentro < 0), L: la altura del suelo de esa forma ahí }
function canDist(sh, x, z) {
  if (sh.tipo === 'sala') {
    const dx = x - sh.x,
      dz = z - sh.z,
      d = Math.hypot(dx, dz),
      a = Math.atan2(dz, dx),
      r = sh.r * (1 + 0.16 * Math.sin(3 * a + sh.k1) + 0.08 * Math.sin(5 * a + sh.k2));
    return { s: d - r, L: sh.L };
  }
  // pasillo: dos tramos a → m → b; la altura va de la de una sala a la de la otra
  let mejor = Infinity,
    t = 0;
  for (let q = 0; q < 2; q++) {
    const [ax, az] = q ? sh.m : sh.a,
      [bx, bz] = q ? sh.b : sh.m,
      ux = bx - ax,
      uz = bz - az,
      l2 = ux * ux + uz * uz,
      f = clamp(((x - ax) * ux + (z - az) * uz) / l2, 0, 1),
      d = Math.hypot(x - ax - ux * f, z - az - uz * f);
    if (d < mejor) {
      mejor = d;
      t = (q + f) / 2;
    }
  }
  return { s: mejor - sh.w / 2, L: lerp(sh.La, sh.Lb, smooth01(t)) };
}
// lo que hay en un punto: la distancia a lo abierto (s < 0: dentro) y la altura del suelo de alrededor (mezclada)
function canCampo(I, x, z) {
  const P = I.plan;
  let s = Infinity,
    sw = 0,
    sl = 0,
    sala = null;
  for (const sh of P.formas) {
    if (x < sh.caja[0] || x > sh.caja[1] || z < sh.caja[2] || z > sh.caja[3]) continue;
    const d = canDist(sh, x, z),
      w = 1 / (0.4 + Math.max(d.s, 0)) ** 2;
    sw += w;
    sl += w * d.L;
    if (d.s < s) {
      s = d.s;
      sala = sh;
    }
  }
  return { s, L: sw ? sl / sw : 0, forma: sala };
}
function canAltura(I, x, z) {
  const { s, L } = canCampo(I, x, z),
    k = I.semilla * 7,
    d = Math.max(s, 0),
    rugoso = (instMancha(I, x, z, 1.6, k + 1) - 0.5) * 0.12,
    alto = CAN.alto * (0.85 + 0.35 * instMancha(I, x, z, 9, k + 2));
  return (
    I.y +
    L +
    rugoso +
    alto * smooth01(d / CAN.ancho) +
    1.4 * (instMancha(I, x, z, 5, k + 3) - 0.5) * smooth01((d - CAN.ancho) / 4)
  );
}

// el plan: salas en una rejilla, unidas en árbol (y alguna vuelta), con su altura y su sitio
function canPlan(I) {
  const rnd = instAzar(I.semilla),
    { G, lado } = CAN,
    hueco = lado / G,
    x0 = I.x - lado / 2,
    z0 = I.z - lado / 2,
    salas = [],
    en = new Map(),
    enlaces = [],
    clave = (i, j) => i + ',' + j,
    nuevaSala = (i, j, padre) => {
      const r = padre ? 6 + rnd() * 4.5 : 7.5,
        juego = Math.max(0, hueco / 2 - r * 1.25 - 3),
        S = {
          tipo: 'sala',
          n: salas.length,
          i,
          j,
          x: x0 + (i + 0.5) * hueco + (rnd() * 2 - 1) * juego,
          z: z0 + (j + 0.5) * hueco + (rnd() * 2 - 1) * juego,
          r,
          L: padre ? clamp(padre.L + (rnd() - 0.5) * 1.4, -1.6, 1.6) : 0,
          k1: rnd() * TAU,
          k2: rnd() * TAU,
          suelo: ['prado', 'hierba', 'tierra'][Math.floor(rnd() * 3)],
          vecinas: []
        };
      salas.push(S);
      en.set(clave(i, j), S);
      if (padre) enlazar(padre, S);
      return S;
    },
    enlazar = (a, b) => {
      a.vecinas.push(b.n);
      b.vecinas.push(a.n);
      enlaces.push([a.n, b.n]);
    },
    DIRS = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
  const inicio = nuevaSala(Math.floor(G / 2), G - 1, null),
    cuantas = 8 + Math.floor(rnd() * 4);
  for (let intento = 0; salas.length < cuantas && intento < 400; intento++) {
    // (más a menudo desde las últimas: sale más largo que ancho)
    const p = salas[Math.min(salas.length - 1, Math.floor(salas.length * (0.35 + 0.65 * rnd())))],
      [di, dj] = DIRS[Math.floor(rnd() * 4)],
      i = p.i + di,
      j = p.j + dj;
    if (i < 0 || j < 0 || i >= G || j >= G || en.has(clave(i, j))) continue;
    nuevaSala(i, j, p);
  }
  // alguna vuelta de más: dos salas vecinas en la rejilla que no estaban unidas
  const vueltas = 1 + Math.floor(rnd() * 2);
  for (let v = 0, intento = 0; v < vueltas && intento < 60; intento++) {
    const a = salas[Math.floor(rnd() * salas.length)],
      [di, dj] = DIRS[Math.floor(rnd() * 4)],
      b = en.get(clave(a.i + di, a.j + dj));
    if (!b || a.vecinas.includes(b.n) || a === inicio || b === inicio) continue;
    enlazar(a, b);
    v++;
  }
  // la final: la más lejana de la entrada, contando pasillos
  const dist = new Array(salas.length).fill(-1),
    cola = [0];
  dist[0] = 0;
  while (cola.length) {
    const a = cola.shift();
    for (const b of salas[a].vecinas)
      if (dist[b] < 0) {
        dist[b] = dist[a] + 1;
        cola.push(b);
      }
  }
  const final = salas.reduce((m, S) => (dist[S.n] > dist[m.n] ? S : m), inicio);
  final.r = Math.max(final.r, 10);
  final.final = true;
  final.suelo = 'prado';
  // los pasillos: de centro a centro, con un codo hacia un lado
  const pasillos = enlaces.map(([na, nb]) => {
    const a = salas[na],
      b = salas[nb],
      dx = b.x - a.x,
      dz = b.z - a.z,
      l = Math.hypot(dx, dz),
      codo = (rnd() * 2 - 1) * 4;
    return {
      tipo: 'pasillo',
      a: [a.x, a.z],
      b: [b.x, b.z],
      m: [(a.x + b.x) / 2 - (dz / l) * codo, (a.z + b.z) / 2 + (dx / l) * codo],
      w: 3.2 + rnd() * 1.4,
      La: a.L,
      Lb: b.L,
      salas: [na, nb]
    };
  });
  const formas = [...salas, ...pasillos];
  // la caja de cada forma (con lo que llega su pared y la mezcla de alturas), para no mirarlas todas en cada punto
  for (const f of formas) {
    const M = CAN.margen + (f.tipo === 'sala' ? f.r * 1.3 : f.w);
    const xs = f.tipo === 'sala' ? [f.x] : [f.a[0], f.m[0], f.b[0]],
      zs = f.tipo === 'sala' ? [f.z] : [f.a[1], f.m[1], f.b[1]];
    f.caja = [Math.min(...xs) - M, Math.max(...xs) + M, Math.min(...zs) - M, Math.max(...zs) + M];
  }
  // cofres: uno en cada sala sin salida (al fondo, mirando a su pasillo) y el de la final, que tiene la llave
  const cofres = [];
  for (const S of salas) {
    if (S === inicio || (!S.final && S.vecinas.length !== 1)) continue;
    const V = salas[S.vecinas[0]],
      dx = V.x - S.x,
      dz = V.z - S.z,
      l = Math.hypot(dx, dz) || 1,
      fondo = S.final ? 5.2 : S.r * 0.45;
    cofres.push({
      x: S.x - (dx / l) * fondo,
      z: S.z - (dz / l) * fondo,
      giro: Math.atan2(dx / l, dz / l),
      premio: S.final ? 'llave' : 'cristales',
      sala: S.n
    });
  }
  return { salas, pasillos, formas, inicio, final, pasos: dist[final.n], cofres };
}

// los datos de una celda: alturas, materiales y, en las mesetas, rocas
function canCelda(I, T, c) {
  const P = TER_N + 1,
    Q = P + 2,
    h = new Float32Array(Q * Q),
    x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA;
  for (let b = 0; b < Q; b++)
    for (let a = 0; a < Q; a++) h[a + b * Q] = canAltura(I, x0 + (a - 1) * TER_PASO, z0 + (b - 1) * TER_PASO);
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const k = a + 1 + (b + 1) * Q,
        gx = (h[k + 1] - h[k - 1]) / (2 * TER_PASO),
        gz = (h[k + Q] - h[k - Q]) / (2 * TER_PASO),
        ny = 1 / Math.sqrt(1 + gx * gx + gz * gz),
        x = x0 + a * TER_PASO,
        z = z0 + b * TER_PASO,
        { s, forma } = canCampo(I, x, z);
      c.alt[a + b * P] = terCuantizar(h[k]);
      c.mat[a + b * P] =
        s > 0.6 || ny < 0.8 ? TER_MAT.arenisca : forma && forma.tipo === 'sala' ? TER_MAT[forma.suelo] : TER_MAT.tierra;
    }
  const sal = (x, z) => canCampo(I, x, z);
  // cristales al pie de las paredes (dan luz: van como cosas de la celda, no como piezas)
  instPiezas(I, c, x0, z0, {
    casilla: 4,
    prob: 0.75,
    protos: ['cristal_1', 'cristal_2', 'cristal_3'],
    escala: [1.1, 2.1],
    cosa: 'cristal',
    sal: 1,
    ok: (x, z) => {
      const { s } = sal(x, z);
      return s > 0 && s < 1.6;
    }
  });
  // pinos en las salas de hierba (no en medio ni en la final)
  instPiezas(I, c, x0, z0, {
    casilla: 6,
    prob: 0.45,
    protos: ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5'],
    escala: [0.7, 1.1],
    sal: 2,
    ok: (x, z) => {
      const { s, forma: f } = sal(x, z);
      return s < -1.5 && f.tipo === 'sala' && !f.final && f.suelo !== 'tierra' && Math.hypot(x - f.x, z - f.z) > 3.5;
    }
  });
  // slimes: en algunas salas (no en la de entrada) y más en la final
  const colores = Object.keys(SLIME_COL);
  for (const S of I.plan.salas) {
    if (S === I.plan.inicio || S.x < x0 || S.x >= x0 + TER_CELDA || S.z < z0 || S.z >= z0 + TER_CELDA) continue;
    if (!S.final && tpAzar(S.n, 7, I.semilla) > 0.55) continue;
    c.cosas.push({
      tipo: 'mobs',
      id: `slimes-${S.n}`,
      mob: 'slime',
      x: S.x,
      z: S.z,
      r: S.r * 0.5,
      max: S.final ? 5 : 3,
      cada: 9999,
      opc: { color: colores[Math.floor(tpAzar(S.n, 8, I.semilla) * colores.length)], tam: S.final ? 'g' : 'm' }
    });
  }
  // rocas en las mesetas (una casilla de 7 m cada una como mucho) y alguna en el borde de las salas
  instPiezas(I, c, x0, z0, {
    casilla: 7,
    prob: 0.55,
    protos: ['roca_1', 'roca_2', 'roca_3'],
    escala: [0.9, 1.8],
    ok: (x, z) => canCampo(I, x, z).s > CAN.ancho + 1
  });
}

instTipo('canones', {
  protos: ['inst_salida', 'cristal_1', 'cristal_2', 'cristal_3', 'cofre', 'cofre_tapa', 'slime_*', 'sombra'],
  piezas: ['pino_1', 'pino_2', 'pino_3', 'pino_4', 'pino_5', 'roca_1', 'roca_2', 'roca_3'],
  nombre: 'Cañones',
  lado: CAN.lado,
  plan: canPlan,
  fuente: canCelda,
  altura: (I, x, z) => terCuantizar(canAltura(I, x, z)),
  entrada: I => [I.plan.inicio.x, I.plan.inicio.z + 2.5],
  sitios: I => ({ final: instSitio(I, I.plan.final.x, I.plan.final.z) }),
  ruta: I => I.plan.salas.map(S => [S.x, S.z]),
  entidades: I => [
    {
      id: `${I.id}-salida`,
      proto: 'inst_salida',
      pos: instSitio(I, I.plan.inicio.x, I.plan.inicio.z - 2.5),
      giro: 0,
      escala: 1
    },
    {
      id: `${I.id}-salida-final`,
      proto: 'inst_salida',
      pos: instSitio(I, I.plan.final.x, I.plan.final.z),
      giro: 0,
      escala: 1.3
    }
  ]
});
