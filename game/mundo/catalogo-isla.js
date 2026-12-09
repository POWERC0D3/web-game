/* ---- catálogo de la isla: las piezas de la isla principal y de las islitas, como prototipos para la biblioteca ----
   No se vuelven a construir: se copian sus splats de G.base (ya horneados, con su luz) la primera vez que hacen falta,
   así que salen idénticas a las de la isla y la isla no cambia. Cada pieza es una zona y/o unas partes del rig:
     zona: [x, z, r] (círculo) o { caja: [x0, x1, z0, z1] }; y: [y0, y1] (alto que se coge; por defecto todo)
     suelo: la y del suelo de la pieza (su origen queda ahí); partes: nombres de partes del rig que se añaden
   De la zona se quita lo que no es la pieza: la hierba, la base de las islas, el agua, las partes del rig que no se piden
   y la cáscara del suelo (las bolas de césped de la isla y de las islitas, ver construir/01-terreno-e-islitas.part.js).
   El origen es el centro de la zona en el suelo (o origen: [x, y, z]); los datos quedan sin movimiento propio (viento).
   def también puede ser una función que la devuelve (para lo que se colocó al azar al construir: se busca al copiarlo). */
PROTO_CATS.push('isla');
const CAT_ISLA = [];
function catPieza(nombre, def, choque = def.choque ?? false) {
  CAT_ISLA.push(nombre);
  proto(nombre, 'isla', () => catCopiar(typeof def === 'function' ? def() : def), { copia: true, choque });
}
// la altura del terreno en (x, z): la de la bola de césped más alta que pasa por ahí (o null)
function catTerreno(x, z) {
  let h = null;
  const bola = (cx, cy, cz, rx, ry, rz) => {
    const q = 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2;
    if (q > 0) h = Math.max(h ?? -99, cy + ry * Math.sqrt(q));
  };
  for (const [ix, iz, r, iy] of ISLETS) bola(ix, iy - 0.3, iz, r, 0.3, r * 0.9);
  for (const [cx, cz, rx, rz] of LOBES) bola(cx, GY - 0.32, cz, rx, 0.32, rz);
  return h;
}
// ¿es suelo? El césped queda justo en esa superficie (de -0,015 a +0,005); los pisos (plaza, capilla), de +0,02 arriba.
// Lo que queda bien por debajo, enterrado, tampoco se ve
function catEsSuelo(x, y, z) {
  const h = catTerreno(x, z);
  return h !== null && y - h < 0.012;
}
// lo que hay cerca y no es de la pieza: árboles, árboles muertos y rocas de la isla (ya están en la biblioteca)
const catVecinos = () => [
  ...TREES.map(([x, z, sc]) => [x, z, 0.75 * sc]),
  ...DEAD.map(([x, z]) => [x, z, 0.6]),
  ...G_ROCKS.map(([x, z, r]) => [x, z, r * 1.4])
];
function catCopiar({ zona, y = [-99, 99], suelo = GY, partes = [], origen, sinSuelo = true, vecinos = true }) {
  const B = G.base,
    R = G.rig,
    agua = new Set(),
    L = [],
    // (menos el que es la propia pieza, si está en el centro de la zona)
    fuera = vecinos
      ? catVecinos().filter(([x, z]) => !zona || zona.caja || Math.hypot(x - zona[0], z - zona[1]) > 0.05)
      : [];
  for (const w of G.water) for (let i = w.i0 ?? w.i; i < (w.i1 ?? w.i + 1); i++) agua.add(i);
  // la zona: splats estáticos (antes de la hierba) dentro, que no sean de una parte del rig, ni agua, ni base, ni suelo
  if (zona)
    for (let i = 0; i < G.grassStart; i++) {
      if (i >= G.base0 && i < G.base1) continue;
      const o = i * 16,
        x = B[o],
        yy = B[o + 1],
        z = B[o + 2];
      if (B[o + 3] <= 0 || yy < y[0] || yy > y[1]) continue;
      if (zona.caja) {
        const [x0, x1, z0, z1] = zona.caja;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      } else if (Math.hypot(x - zona[0], z - zona[1]) > zona[2]) continue;
      if (
        R.bid[i] ||
        agua.has(i) ||
        B[o + 12] === -72 ||
        (sinSuelo && catEsSuelo(x, yy, z)) ||
        fuera.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < fr)
      )
        continue;
      L.push(i);
    }
  for (const nm of partes) {
    const b = R.names.indexOf(nm);
    if (b > 0 && R.list[b]) for (const i of R.list[b]) if (B[i * 16 + 3] > 0) L.push(i);
  }
  // el origen: el centro de la zona en el suelo (o, si solo hay partes, el centro de su caja por abajo)
  let O = origen;
  if (!O && zona)
    O = zona.caja
      ? [(zona.caja[0] + zona.caja[1]) / 2, suelo, (zona.caja[2] + zona.caja[3]) / 2]
      : [zona[0], suelo, zona[1]];
  if (!O) {
    const m = [Infinity, Infinity, Infinity],
      M = [-Infinity, -Infinity, -Infinity];
    for (const i of L)
      for (let a = 0; a < 3; a++) {
        m[a] = Math.min(m[a], B[i * 16 + a]);
        M[a] = Math.max(M[a], B[i * 16 + a]);
      }
    O = [(m[0] + M[0]) / 2, m[1], (m[2] + M[2]) / 2];
  }
  const D = new Float32Array(L.length * 16);
  L.forEach((i, n) => {
    const o = i * 16,
      q = n * 16;
    for (let k = 0; k < 12; k++) D[q + k] = B[o + k];
    D[q] -= O[0];
    D[q + 1] -= O[1];
    D[q + 2] -= O[2];
    D[q + 11] -= B[o + 11] % 16; // sin movimiento propio
  });
  return D;
}

/* ---------------- las piezas ---------------- */
{
  const isla = th => {
      const [x, z, r, y] = ISLETS.find(i => i[4] === th);
      return { x, z, r, y };
    },
    GYs = GY + 0.004;
  // isla principal
  catPieza('capilla', { zona: { caja: [C[0] - 2.2, C[0] + 2.4, C[2] - 2.4, C[2] + 2.6] }, suelo: GYs, choque: false });
  catPieza('santuario', { zona: [T[0], T[2], 1.4], suelo: GYs, partes: ['Tdie'], choque: { r: 0.9 } });
  catPieza('plaza', { zona: [SPAWN[0], SPAWN[1], 1.55], suelo: GYs, choque: false });
  catPieza('cama', {
    zona: [CAMA[0] - 0.05, CAMA[1], CAMA_ALFOMBRA + 0.1],
    suelo: GYs,
    partes: ['camaRollo', 'cortina0', 'cortina1', 'cortina2', 'cortina3', 'guirnaldaF', 'guirnaldaB', 'vela'],
    choque: { caja: [-0.55, 0.55, -0.35, 0.35] }
  });
  catPieza('caja-de-musica', {
    zona: [CAJA[0], CAJA[1], 0.3],
    suelo: GYs,
    partes: ['cajaTapa', 'cajaFigura', 'cajaManivela'],
    choque: { r: 0.22 }
  });
  catPieza('farolillo', { partes: ['lan0'] });
  catPieza('arbol-muerto', {
    zona: [DEAD[0][0], DEAD[0][1], 1.1],
    suelo: GYs,
    choque: { r: 0.14 }
  });
  catPieza('parapente', { partes: ['glider', 'gc0', 'gc1', 'gc2', 'gc3', 'gt0', 'gt1', 'gt2', 'gt3'] });
  // islitas
  {
    const { x, z, y } = isla('molino');
    catPieza('molino', { zona: [x + 0.35, z - 0.3, 0.5], suelo: y, partes: ['millmolino'], choque: { r: 0.36 } });
    catPieza('pacas', {
      zona: { caja: [x - 0.7, x + 0.25, z + 0.05, z + 0.85] },
      suelo: y,
      choque: { caja: [-0.45, 0.45, -0.35, 0.35] }
    });
  }
  {
    const { x, z, y } = isla('hueso'),
      cx = x + 0.15,
      cz = z - 0.35;
    catPieza('craneo', { zona: [cx + 0.4, cz, 1.0], suelo: y, choque: { r: 0.5 } });
    catPieza('costillar', { zona: [x + 1.1, z + 0.9, 1.05], suelo: y, choque: false });
  }
  {
    const { x, z, y } = isla('pantano');
    catPieza('cabana-pantano', {
      zona: [x + 0.3, z - 0.35, 0.62],
      suelo: y,
      choque: { caja: [-0.36, 0.36, -0.32, 0.32] }
    });
  }
  {
    const { x, z, y } = isla('circulo');
    catPieza('circulo-de-piedras', { zona: [x, z, 1.2], suelo: y, choque: { r: 0.28 } });
  }
  {
    const { x, z, y } = isla('mano');
    catPieza('mano', { zona: [x + 0.05, z - 0.15, 1.15], suelo: y, choque: { r: 0.25 } });
  }
  {
    const { x, z, y } = isla('barro'),
      [pcx, pcz, pR] = MUD.pen;
    catPieza('corral', { zona: [pcx, pcz, pR + 0.12], suelo: y, choque: false });
    catPieza('abrevadero', {
      zona: { caja: [pcx + 0.1, pcx + 0.9, pcz + 0.7, pcz + 1.1] },
      suelo: y,
      choque: { caja: [-0.34, 0.34, -0.14, 0.14] }
    });
    catPieza('pocilga', { zona: [x - 1.3, z - 2.05, 0.65], suelo: y, choque: { caja: [-0.44, 0.44, -0.34, 0.34] } });
  }
  {
    const { x, z, r, y } = isla('agua'),
      L = LAGOON,
      a = 2.2,
      d = L.r * 0.65,
      enIsla = ([px, pz]) => Math.hypot(px - x, pz - z) < r;
    // el muelle: solo las tablas y los postes (por debajo está el fondo de la laguna)
    catPieza('muelle', {
      zona: [L.x + Math.cos(a) * d, L.z + Math.sin(a) * d * 0.85, 0.62],
      y: [y + 0.075, 99],
      suelo: y + 0.075,
      sinSuelo: false
    });
    // las palmeras: las tres que hay alrededor de la laguna (su tronco es el choque fino de lo alto)
    const palmas = () => ISLET_COLL.filter(c => c.c && c.c[2] === 0.08 && enIsla(c.c) && c.top > y + 1.1);
    for (let k = 0; k < 3; k++)
      catPieza(
        `palmera_${k + 1}`,
        () => {
          const [px, pz] = palmas()[k].c,
            out = Math.atan2(pz - z, px - x),
            tx = px + Math.cos(out) * 0.35,
            tz = pz + Math.sin(out) * 0.35;
          return { zona: [(px + tx) / 2, (pz + tz) / 2, 0.85], origen: [px, y, pz] };
        },
        { r: 0.08 }
      );
    // los nenúfares: las hojas flotan a y + 0,068; cada uno, el grupo de hojas alrededor de una
    const nenufares = () => {
      const B = G.base,
        C = [];
      for (let i = 0; i < G.grassStart; i++) {
        const o = i * 16;
        if (Math.abs(B[o + 1] - (y + 0.068)) > 0.002 || !inLagoon(B[o], B[o + 2]) || G.rig.bid[i]) continue;
        const g = C.find(c => Math.hypot(c[0] / c[2] - B[o], c[1] / c[2] - B[o + 2]) < 0.16);
        if (g) {
          g[0] += B[o];
          g[1] += B[o + 2];
          g[2]++;
        } else C.push([B[o], B[o + 2], 1]);
      }
      return C.filter(c => c[2] > 8).map(([sx, sz, n]) => [sx / n, sz / n]);
    };
    for (let k = 0; k < 3; k++)
      catPieza(`nenufar_${k + 1}`, () => {
        const [cx, cz] = nenufares()[k];
        return { zona: [cx, cz, 0.13], y: [y + 0.06, y + 0.12], suelo: y + 0.06, sinSuelo: false, vecinos: false };
      });
  }
}
