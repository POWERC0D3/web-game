/* ---- instancia «Flores gigantes»: un prado redondo y abierto, con flores más altas que tú ----
   Lomas suaves de prado, cerradas por un borde que sube (no se sale andando). Flores gigantes repartidas (piezas del
   terreno: chocan con el tallo), conejos y polen que flota a tu alrededor. Tres cofres escondidos entre las flores, a
   20–40 m del centro: uno tiene la llave. Se entra en el centro, junto a la salida. */
const FLO = { lado: 128, borde: 46, sube: 6.5 };

function floAltura(I, x, z) {
  const u = x - I.x,
    v = z - I.z,
    r = Math.hypot(u, v),
    k = I.semilla * 5,
    lomas = 1.5 * (instMancha(I, x, z, 16, k) - 0.5) + 0.5 * (instMancha(I, x, z, 6, k + 1) - 0.5),
    llano = smooth01((r - 4) / 8); // (llano en el centro, donde se entra)
  return I.y + lomas * llano + FLO.sube * smooth01((r - FLO.borde) / 7) + 2 * smooth01((r - FLO.borde - 8) / 6);
}
function floPlan(I) {
  const rnd = instAzar(I.semilla),
    cofres = [],
    llave = Math.floor(rnd() * 3);
  for (let intento = 0; cofres.length < 3 && intento < 80; intento++) {
    const a = rnd() * TAU,
      r = 20 + rnd() * 20,
      x = I.x + Math.cos(a) * r,
      z = I.z + Math.sin(a) * r;
    if (cofres.some(C => Math.hypot(C.x - x, C.z - z) < 18)) continue;
    cofres.push({ x, z, giro: Math.atan2(I.x - x, I.z - z), premio: cofres.length === llave ? 'llave' : 'cristales' });
  }
  const conejos = [];
  for (let k = 0; k < 4; k++) {
    const a = rnd() * TAU,
      r = 10 + rnd() * 28;
    conejos.push([I.x + Math.cos(a) * r, I.z + Math.sin(a) * r]);
  }
  return { cofres, conejos };
}
function floCelda(I, T, c) {
  const P = TER_N + 1,
    Q = P + 2,
    h = new Float32Array(Q * Q),
    x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA;
  for (let b = 0; b < Q; b++)
    for (let a = 0; a < Q; a++) h[a + b * Q] = floAltura(I, x0 + (a - 1) * TER_PASO, z0 + (b - 1) * TER_PASO);
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const k = a + 1 + (b + 1) * Q,
        gx = (h[k + 1] - h[k - 1]) / (2 * TER_PASO),
        gz = (h[k + Q] - h[k - Q]) / (2 * TER_PASO),
        ny = 1 / Math.sqrt(1 + gx * gx + gz * gz),
        x = x0 + a * TER_PASO,
        z = z0 + b * TER_PASO;
      c.alt[a + b * P] = terCuantizar(h[k]);
      c.mat[a + b * P] =
        ny < 0.8 ? TER_MAT.roca : instMancha(I, x, z, 9, I.semilla * 5 + 7) > 0.62 ? TER_MAT.hierba : TER_MAT.prado;
    }
  const libre = (x, z) => {
    const r = Math.hypot(x - I.x, z - I.z);
    return r > 7 && r < FLO.borde - 2 && !I.plan.cofres.some(C => Math.hypot(C.x - x, C.z - z) < 2.2);
  };
  instPiezas(I, c, x0, z0, {
    casilla: 6.5,
    prob: 0.6,
    protos: ['flor_gigante_1', 'flor_gigante_2', 'flor_gigante_3'],
    escala: [0.75, 1.25],
    ok: libre
  });
  instPiezas(I, c, x0, z0, {
    casilla: 9,
    prob: 0.3,
    protos: ['roca_1', 'roca_2', 'roca_3'],
    escala: [0.8, 1.6],
    sal: 3,
    ok: libre
  });
  for (const [n, [x, z]] of I.plan.conejos.entries())
    if (x >= x0 && x < x0 + TER_CELDA && z >= z0 && z < z0 + TER_CELDA)
      c.cosas.push({
        tipo: 'mobs',
        id: `conejos-${n}`,
        mob: 'animal',
        x,
        z,
        r: 5,
        max: 2,
        cada: 9999,
        opc: { especie: 'conejo' }
      });
}
// polen: motas que flotan despacio a tu alrededor
function floPaso(I, dt) {
  I.tPolen = (I.tPolen || 0) - dt;
  if (I.tPolen > 0) return;
  I.tPolen = 0.06;
  const a = Math.random() * TAU,
    r = 2 + Math.random() * 9,
    p = [hero.x + Math.cos(a) * r, hero.y + 0.3 + Math.random() * 3, hero.z + Math.sin(a) * r];
  fx(
    p,
    [(Math.random() - 0.5) * 0.4, 0.15 + Math.random() * 0.2, (Math.random() - 0.5) * 0.4],
    4,
    [38, 49, 58],
    0,
    0,
    0.2,
    1.6,
    FXM.DERIVA | FXM.TITILA,
    0.8,
    1.2,
    0.3
  );
}

instTipo('flores', {
  protos: ['inst_salida', 'cofre', 'cofre_tapa', 'animal_conejo', 'sombra'],
  piezas: ['flor_gigante_1', 'flor_gigante_2', 'flor_gigante_3', 'roca_1', 'roca_2', 'roca_3'],
  nombre: 'Flores gigantes',
  lado: FLO.lado,
  plan: floPlan,
  fuente: floCelda,
  altura: (I, x, z) => terCuantizar(floAltura(I, x, z)),
  entrada: I => [I.x, I.z + 2.5],
  sitios: I => Object.fromEntries(I.plan.cofres.map((C, k) => [`cofre${k + 1}`, instSitio(I, C.x, C.z + 1.5)])),
  ruta: I => [[I.x, I.z], ...I.plan.cofres.map(C => [C.x, C.z]), [I.x, I.z]],
  paso: floPaso,
  entidades: I => [
    { id: `${I.id}-salida`, proto: 'inst_salida', pos: instSitio(I, I.x, I.z - 2.5), giro: 0, escala: 1 }
  ]
});
