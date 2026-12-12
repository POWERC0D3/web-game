/* ---- prototipos: los moldes de los que salen las entidades ----
   Un prototipo es un grupo de splats hecho una sola vez, centrado en su origen (el suelo en y = 0, mirando a +z). Las
   entidades (fase 2) son copias suyas colocadas en el mundo con posición, giro y escala: 20 árboles salen de 5 pinos.
   Se construyen la primera vez que hacen falta (protoDatos) con un constructor propio, igual que el de la isla
   (makeBuilder + escultor, misma paleta y misma luz), así que no alargan la carga.
   Añadir uno: proto('nombre', 'categoría', ({ S, B, P, azar }) => { …dibujarlo en el origen… }, { choque }).
   choque (opcional): { r } cilindro centrado, { caja: [x0, x1, z0, z1] }, { cajas: [[x0, x1, z0, z1], …] } (varias,
   como los dos pilares de un marco con hueco) o false; sin él, sale de la categoría y de su
   caja (árbol: el tronco; roca: un cilindro algo menor que la roca; lo demás: la caja entera).
   crudo: true (opcional): hacer({ azar }) devuelve la lista de splats a mano, [x, y, z, sx, sy, sz, color, alfa, tipo]
   (color empaquetado, PACK[i]; alfa < 1 = semitransparente; tipo 32 = brilla), sin escultor ni luz: para lo que
   necesita transparencias o se deforma entero (los mobs).
   copia: true (opcional): hacer() devuelve ya los splats hechos (16 floats cada uno, en su espacio), tal cual: para las
   piezas copiadas de la isla (mundo/catalogo-isla.js).
   luz, sonido (opcionales): la entidad da luz o suena donde esté (ver entVivos en entidades.js y mundo/vivos.js):
   luz: { y, r, color: [r, g, b], k, haz, parpadeo }, sonido: { clase: 'agua' | 'fuego', y, r, vol }.
   Los datos quedan sin movimiento propio (viento, mecerse): esos tipos dependen de dónde está cada splat. */
const PROTOS = {};
const PROTO_CATS = ['árbol', 'roca', 'mob', 'decoración'];
function proto(nombre, cat, hacer, opc = {}) {
  PROTOS[nombre] = { nombre, cat, hacer, opc, datos: null, n: 0, caja: null, choque: null, ms: 0 };
}
// el prototipo con sus splats ya hechos: { datos (16 floats por splat), n, caja: { min, max }, … }
function protoDatos(nombre) {
  const p = PROTOS[nombre];
  if (!p) throw new Error(`No hay ningún prototipo «${nombre}».`);
  if (!p.datos) {
    protoConstruir(p);
    lumbreMaterial(p);
  }
  return p;
}
// azar propio de cada prototipo (sale igual siempre y no toca el azar con el que se construye la isla)
function protoAzar(nombre) {
  let s = 2166136261;
  for (const c of nombre) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function protoConstruir(p) {
  if (p.opc.crudo) return protoCrudo(p);
  if (p.opc.copia) return protoCopia(p);
  const t0 = performance.now(),
    B = makeBuilder(17, PAL_TODO),
    S = K.sculpt(makeSculpt(B)),
    P = i => B.shade([0, 1, 0], [i], 0);
  Object.assign(S, { pixel: true, amb: 0.2, sky: 0.12, sunK: 0.6, sun: norm([-0.25, 0.75, -0.6]) });
  p.hacer({ S, B, P, azar: protoAzar(p.nombre) });
  S.bake();
  const w = B.finish({ detail: 14, dither: 0.3, radius: 14 }),
    n = w.count,
    D = w.data.slice(0, n * 16),
    min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const o = i * 16,
      k = D[o + 11];
    D[o + 11] = k - (k % 16); // sin movimiento propio
    D[o + 12] = p.opc.marca || 0; // (marca: -72 = agua, para sus reflejos y cáusticas, como el río)
    D[o + 13] = D[o + 14] = D[o + 15] = 0;
    if (D[o + 3] <= 0) continue;
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], D[o + a]);
      max[a] = Math.max(max[a], D[o + a]);
    }
  }
  Object.assign(p, { datos: D, n, caja: { min, max }, ms: performance.now() - t0 });
  p.choque = protoChoque(p);
}
function protoCrudo(p) {
  const t0 = performance.now(),
    L = p.hacer({ azar: protoAzar(p.nombre) }),
    n = L.length,
    D = new Float32Array(n * 16),
    min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  L.forEach(([x, y, z, sx, sy, sz, c, a, tipo = 0], i) => {
    const o = i * 16;
    D[o] = x;
    D[o + 1] = y;
    D[o + 2] = z;
    D[o + 3] = a;
    D[o + 4] = sx * sx;
    D[o + 7] = c;
    D[o + 8] = sy * sy;
    D[o + 10] = sz * sz;
    D[o + 11] = tipo;
    D[o + 12] = p.opc.marca || 0;
    const v = [x, y, z];
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], v[k]);
      max[k] = Math.max(max[k], v[k]);
    }
  });
  Object.assign(p, { datos: D, n, caja: { min, max }, ms: performance.now() - t0 });
  p.choque = protoChoque(p);
}
function protoCopia(p) {
  const t0 = performance.now(),
    D = p.hacer(),
    n = D.length / 16,
    min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++)
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], D[i * 16 + a]);
      max[a] = Math.max(max[a], D[i * 16 + a]);
    }
  if (!n) {
    min.fill(0);
    max.fill(0);
  }
  Object.assign(p, { datos: D, n, caja: { min, max }, ms: performance.now() - t0 });
  p.choque = protoChoque(p);
}
// la forma con la que choca, en su espacio: { cil: [x, z, r] } o { caja: [x0, x1, z0, z1] }, con alto (o null)
function protoChoque(p) {
  const o = p.opc.choque,
    { min, max } = p.caja,
    alto = max[1];
  if (o === false) return null;
  if (o && o.r) return { cil: [0, 0, o.r], alto: o.alto ?? alto };
  if (o && o.caja) return { caja: o.caja, alto: o.alto ?? alto };
  if (o && o.cajas) return { cajas: o.cajas, alto: o.alto ?? alto };
  if (p.cat === 'árbol') return { cil: [0, 0, 0.14], alto };
  const cx = (min[0] + max[0]) / 2,
    cz = (min[2] + max[2]) / 2;
  if (p.cat === 'roca') return { cil: [cx, cz, ((max[0] - min[0] + max[2] - min[2]) / 4) * 0.75], alto: alto * 0.95 };
  return { caja: [min[0], max[0], min[2], max[2]], alto };
}

/* ---------------- los prototipos ---------------- */
// pinos oscuros: la misma receta que los de la isla (construir/06-pinos.part.js), con 5 tamaños
const PINO_ESC = [0.8, 0.9, 1, 1.1, 1.25];
PINO_ESC.forEach((sc, v) =>
  proto(
    `pino_${v + 1}`,
    'árbol',
    ({ S, azar }) => {
      const pine = { r: [9, 10, 11, 12] },
        bark = { r: [16, 20, 17, 21] },
        h = (2.0 + azar() * 1.1) * sc,
        lean = [(azar() - 0.5) * 0.25, (azar() - 0.5) * 0.25];
      S.tube(
        [
          [0, -0.05, 0],
          [lean[0], h * 0.85, lean[1]]
        ],
        0.11 * sc + 0.03,
        0.03,
        bark,
        { res: 0.045 }
      );
      const tiers = 4 + (azar() < 0.5 ? 1 : 0);
      for (let k = 0; k < tiers; k++) {
        const f = k / tiers,
          y = h * (0.18 + f * 0.7),
          r = (0.62 - f * 0.44) * sc * (0.9 + azar() * 0.25);
        S.lathe(
          [lean[0] * f + (azar() - 0.5) * 0.08, y, lean[1] * f + (azar() - 0.5) * 0.08],
          h * 0.34 * (1 - f * 0.25),
          [r, 0.02],
          pine,
          { res: 0.09, bump: [0.07, 5] }
        );
      }
    },
    { material: 'conífera' }
  )
);
// rocas facetadas: la misma receta que las de la isla (construir/09-rocas.part.js). [radio, ¿con musgo?]
const ROCA_TIPOS = [
  [0.22, false],
  [0.34, true],
  [0.5, false]
];
ROCA_TIPOS.forEach(([r, musgo], v) =>
  proto(`roca_${v + 1}`, 'roca', ({ S, B, P, azar }) => {
    const rx = r,
      ry = r * 0.75,
      rz = r * (0.8 + azar() * 0.3),
      y = r * 0.35,
      n = 9 + ((azar() * 4) | 0),
      planes = [{ n: [0, -1, 0], d: ry * 0.55 }];
    for (let k = 0; k < n; k++) {
      const u = azar() * 2 - 1,
        a = azar() * TAU,
        q = Math.sqrt(1 - u * u * 0.6),
        nv = norm([Math.cos(a) * q, Math.abs(u) * 0.9 + 0.1, Math.sin(a) * q]);
      planes.push({ n: nv, d: Math.hypot(nv[0] * rx, nv[1] * ry, nv[2] * rz) * (0.82 + azar() * 0.18) });
    }
    S.poly([0, y, 0], planes, musgo ? { r: [2, 3, 10, 11, 12] } : { r: [3, 4, 5, 6, 7, 55] }, {
      res: Math.max(0.024, Math.min(rx, ry, rz) * 0.28),
      rd: Math.min(rx, ry, rz) * 0.12
    });
    // musgo por encima y piedrecitas alrededor
    for (let k = 0, m = (rx * 60) | 0; k < m; k++) {
      const a = azar() * TAU,
        d = Math.sqrt(azar()) * rx * 0.6;
      if (azar() < (musgo ? 0.9 : 0.35))
        B.iso(
          Math.cos(a) * d,
          y + ry * 0.55 + (1 - d / rx) * ry * 0.25,
          Math.sin(a) * d * (rz / rx),
          0.02,
          P([11, 12, 13, 33][(azar() * 4) | 0]),
          2.6,
          {}
        );
    }
    for (let k = 0; k < 5; k++) {
      const a = azar() * TAU,
        d = rx * (1.05 + azar() * 0.5);
      B.iso(Math.cos(a) * d, 0.02, Math.sin(a) * d, 0.02 + azar() * 0.015, P([4, 5, 6, 55][(azar() * 4) | 0]), 2.6, {});
    }
  })
);
// caja de madera: el primer objeto con choque de caja (se puede subir encima)
proto('caja_1', 'decoración', ({ S }) => {
  S.box([0, 0.25, 0], [0.25, 0.25, 0.25], { r: [20, 21, 19] }, { res: 0.05 });
});
// portal de viaje: un arco de piedra sobre un estrado, con runas y un remolino de luz dentro. Junto a él, F: viajar a
// otra zona (mundo/zonas.js). Se pasa por delante (+z) o por detrás; el arco choca
proto(
  'portal',
  'decoración',
  ({ S, B, P, azar }) => {
    const piedra = { r: [3, 4, 5, 6, 7] },
      R = 0.55, // radio del arco (por el centro de la piedra)
      Y = 0.78, // alto de los pilares
      LUZ = [39, 57, 34, 25]; // de blanco a cian y a azul, como el haz de volver a base
    S.lathe([0, 0, 0], 0.08, [0.82, 0.76], piedra, { res: 0.035, bump: [0.008, 6] });
    for (const x of [-R, R])
      S.tube(
        [
          [x, 0.05, 0],
          [x, Y, 0]
        ],
        0.1,
        0.09,
        piedra,
        { res: 0.03, bump: [0.012, 5] }
      );
    const arco = a => [R * Math.cos(a), Y + R * Math.sin(a), 0];
    for (let k = 0; k < 10; k++)
      S.tube([arco((k / 10) * Math.PI), arco(((k + 1) / 10) * Math.PI)], 0.09, 0.09, piedra, {
        res: 0.03,
        bump: [0.01, 5]
      });
    S.box([0, Y + R + 0.03, 0], [0.07, 0.08, 0.1], piedra, { res: 0.025 });
    // runas que brillan en las dos caras del arco y de los pilares
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI,
        [x, y] = arco(a);
      for (const z of [-0.095, 0.095]) B.iso(x, y, z, 0.017, P(k % 3 ? 57 : 39), 2.6, { em: true });
    }
    for (const x of [-R, R])
      for (let y = 0.2; y < Y; y += 0.16)
        for (const z of [-0.1, 0.1]) B.iso(x, y, z, 0.015, P(y > 0.5 ? 57 : 34), 2.6, { em: true });
    // el remolino: una espiral de luz que llena el hueco del arco (más blanca en el centro)
    const hueco = (x, y) => (y < Y ? Math.abs(x) < R - 0.1 && y > 0.1 : Math.hypot(x, y - Y) < R - 0.1);
    for (let k = 0; k < 520; k++) {
      const t = k / 520,
        a = t * 7 * Math.PI + azar() * 0.5,
        r = 0.52 * Math.sqrt(t) * (0.9 + azar() * 0.2),
        x = Math.cos(a) * r,
        y = Y - 0.06 + Math.sin(a) * r * 1.15;
      if (!hueco(x, y)) continue;
      B.iso(x, y, (azar() - 0.5) * 0.05, 0.03 - t * 0.012, P(LUZ[Math.min(3, Math.floor(t * 4))]), 1.6, { em: true });
    }
    // un corro de puntos de luz en el estrado
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      B.iso(Math.cos(a) * 0.7, 0.085, Math.sin(a) * 0.7, 0.016, P(k % 2 ? 57 : 34), 2.6, { em: true });
    }
  },
  {
    choque: { caja: [-0.68, 0.68, -0.13, 0.13], alto: 1.4 },
    luz: { y: 0.8, r: 3.4, color: [0.45, 0.7, 1], k: 1.3, parpadeo: 0.08 }
  }
);
// corriente de subida: un corro de losas alrededor de una boca de luz y, encima, una columna de viento que sube en
// espiral hasta las nubes (40 m). Se ve desde lejos: no la recorta el radio de lo que se ve (opc.lejos) y la bruma no
// la tapa (sus splats no escriben profundidad: nd). Metido dentro, el planeador se abre solo y la tormenta te sube hasta
// tu isla (mundo/bajada.js). No choca
proto(
  'corriente',
  'decoración',
  ({ S, B, P, azar }) => {
    const piedra = { r: [3, 4, 5, 6, 7] },
      LUZ = [39, 57, 34, 25];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + azar() * 0.2,
        r = 1.2 + azar() * 0.08;
      S.box([Math.cos(a) * r, 0.05, Math.sin(a) * r], [0.2, 0.06 + azar() * 0.04, 0.13], piedra, {
        res: 0.03,
        bump: [0.01, 6]
      });
    }
    // la boca: un remolino de luz en el suelo, más blanco en el centro
    for (let k = 0; k < 140; k++) {
      const t = k / 140,
        a = t * 6 * Math.PI + azar() * 0.4,
        r = 0.95 * Math.sqrt(t);
      B.iso(Math.cos(a) * r, 0.03, Math.sin(a) * r, 0.03, P(LUZ[Math.min(3, Math.floor(t * 4))]), 2.2, { em: true });
    }
    // la columna: hebras finas de viento que suben en espiral y se abren hacia arriba como un embudo, y un velo blando
    // alrededor (lo que se ve desde lejos)
    for (let h = 0; h < 6; h++)
      for (let k = 0; k < 260; k++) {
        const t = k / 260,
          y = 0.15 + Math.pow(t, 1.2) * 40,
          a = (h / 6) * TAU + y * 0.5,
          r = 0.55 + t * t * 4 + (azar() - 0.5) * 0.12;
        if (azar() < t * 0.35) continue;
        B.iso(Math.cos(a) * r, y, Math.sin(a) * r, 0.03 + t * 0.05, P(LUZ[(k + h) % 3]), 1.5 - t * 0.6, {
          em: true,
          nd: true
        });
      }
    for (let k = 0; k < 160; k++) {
      const t = azar(),
        y = 1 + t * 39,
        a = azar() * TAU,
        r = (0.7 + t * t * 4) * (0.8 + azar() * 0.4);
      B.iso(Math.cos(a) * r, y, Math.sin(a) * r, 0.3 + t * 0.6, P(azar() < 0.5 ? 57 : 39), 0.1 + t * 0.08, {
        em: true,
        nd: true
      });
    }
  },
  {
    choque: false,
    lejos: true,
    luz: { y: 0.6, r: 4, color: [0.6, 0.85, 1], k: 1.1, parpadeo: 0.12 }
  }
);
// nubes sueltas para atravesar al bajar y al subir (mundo/bajada.js): bultos blandos de splats grandes y transparentes
// que no escriben profundidad (como el mar de nubes de la isla). Claras (bajar) y de tormenta (subir), 3 de cada
for (const [tipo, cols] of [
  ['clara', [39, 39, 38, 58]],
  ['tormenta', [58, 7, 55, 6]]
])
  for (let v = 0; v < 3; v++)
    proto(
      `nube_${tipo}_${v + 1}`,
      'decoración',
      ({ B, P, azar }) => {
        // varios bultos redondos juntos (cada uno, muchos splats pequeños): arriba claros, abajo en sombra
        const lobulos = 3 + v,
          L = 1.4 + v * 0.45;
        for (let l = 0; l < lobulos; l++) {
          const cx = (l / (lobulos - 1 || 1) - 0.5) * L * 1.6 + (azar() - 0.5) * 0.4,
            cz = (azar() - 0.5) * L * 0.6,
            R = (0.75 + azar() * 0.45) * (1 - Math.abs(l / (lobulos - 1 || 1) - 0.5) * 0.6),
            cy = R * 0.35;
          for (let k = 0; k < 26; k++) {
            const u = azar() * TAU,
              w = Math.acos(2 * azar() - 1),
              rr = R * Math.cbrt(azar()),
              x = cx + Math.sin(w) * Math.cos(u) * rr * 1.2,
              y = cy + Math.cos(w) * rr * 0.75,
              z = cz + Math.sin(w) * Math.sin(u) * rr,
              h = (y + R * 0.4) / (R * 1.4); // (0 abajo, 1 arriba)
            if (y < -0.05) continue; // (la base, plana)
            B.iso(
              x,
              y,
              z,
              0.22 + azar() * 0.26,
              P(cols[h > 0.62 ? 0 : h > 0.4 ? 1 : h > 0.18 ? 2 : 3]),
              0.7 + azar() * 0.3,
              { nd: true }
            );
          }
        }
      },
      { choque: false }
    );
// hoguera: un corro de piedras, leña cruzada y la llama (splats que brillan). Da luz que tiembla y chisporrotea
proto(
  'hoguera',
  'decoración',
  ({ azar }) => {
    const L = [],
      s = (x, y, z, r, c, a = 3, tipo = 0) => L.push([x, y, z, r, r * 0.8, r, PACK[c], a, tipo]);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU + azar() * 0.2,
        r = 0.36 + azar() * 0.04;
      s(Math.cos(a) * r, 0.05, Math.sin(a) * r, 0.065 + azar() * 0.02, [3, 4, 5, 6][(azar() * 4) | 0]);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI + 0.3;
      for (let t = -0.26; t <= 0.26; t += 0.045)
        s(Math.cos(a) * t, 0.06 + (0.26 - Math.abs(t)) * 0.35, Math.sin(a) * t, 0.035, [16, 17, 20, 21][k]);
    }
    for (let k = 0; k < 110; k++) {
      const h = Math.pow(azar(), 1.3),
        r = (1 - h) * 0.2 * Math.sqrt(azar()),
        a = azar() * TAU;
      s(Math.cos(a) * r, 0.1 + h * 0.6, Math.sin(a) * r, 0.045 - h * 0.02, h < 0.3 ? 60 : h < 0.65 ? 31 : 49, 2.6, 32);
    }
    return L;
  },
  {
    crudo: true,
    choque: { r: 0.3, alto: 0.2 },
    luz: { y: 0.45, r: 3.2, color: [1, 0.62, 0.32], k: 1.5, parpadeo: 0.25 },
    sonido: { clase: 'fuego', y: 0.2, r: 6 }
  }
);
