/* ---- rigs: modelos con esqueleto y tela (los mobs de élite) ----
   Un rig es un prototipo hecho de varias partes. Cada parte es un prototipo esculpido en el espacio del modelo (los
   pies en y = 0, mirando a +z) y dice qué huesos mueven cada uno de sus splats (su «piel», hasta 4 huesos con su
   peso), así que todo se dobla sin costuras.
   - Huesos: [nombre, padre, articulación (en el modelo, en reposo)]. La pose de cada fotograma es el giro de cada
     hueso respecto a su padre (R.rot[nombre] = [rx, ry, rz]: primero z, luego x, luego y) y, si hace falta, un
     desplazamiento (R.off[nombre]).
   - Telas: una rejilla de S columnas × (K + 1) nudos colgada de un hueso (nodo(s, j): dónde está en reposo; la fila 0
     va pegada al hueso). Se mueven solas (verlet): cada nudo tira hacia donde estaría si la tela fuera rígida (con
     más fuerza arriba que abajo: rig[j]), con gravedad, viento, la inercia del cuerpo y choques con cápsulas
     (piernas, cuerpo) y con el suelo. Cada tramo de cada columna es un hueso más, con el giro que lleva de la tela en
     reposo a la de ahora. Una parte de tela da, para cada punto, su sitio en la rejilla (coord(x, y, z) → [s, u]).
   rigDef(nombre, { huesos, telas, choques, partes }) define el prototipo `${nombre}` (copia: las partes juntas);
   rigNuevo(nombre) → R; rigPaso(R, pos, giro, dt, suelo) coloca los huesos y mueve las telas; rigEstampar(R, e, vis,
   capa) escribe los splats de la entidad e (la del prototipo del rig). rigHueso(R, nombre, [x, y, z]) → dónde está
   ahora un punto del modelo pegado a ese hueso (la punta de la espada, un pie…). */
const RIGS = {};
function rigDef(nombre, def) {
  const H = def.huesos.map(([n, padre, art]) => ({ n, padre, art }));
  const idx = new Map(H.map((h, i) => [h.n, i]));
  for (const h of H) h.p = h.padre ? idx.get(h.padre) : -1;
  const telas = (def.telas || []).map(t => {
    const nod = [];
    for (let s = 0; s < t.S; s++) {
      nod.push([]);
      for (let j = 0; j <= t.K; j++) nod[s].push(t.nodo(s, j));
    }
    return { ...t, nod, padre: idx.get(t.padre) };
  });
  // los huesos de las telas van detrás de los del cuerpo: uno por tramo (s, j)
  let n = H.length;
  for (const t of telas) {
    t.base = n;
    n += t.S * t.K;
    t.F0 = [];
    for (let s = 0; s < t.S; s++)
      for (let j = 0; j < t.K; j++) t.F0.push(rigMarco(t.nod[s][j + 1], t.nod[s][j], rigLado(t, t.nod, s, j)));
  }
  const D = {
    nombre,
    H,
    idx,
    telas,
    nH: n,
    choques: (def.choques || []).map(c => ({ ...c, h: idx.get(c.hueso) })),
    piel: null
  };
  RIGS[nombre] = D;
  proto(
    nombre,
    'mob',
    () => {
      // las partes, juntas, y la piel de cada splat
      const datos = def.partes.map(P => protoDatos(P.proto)),
        N = datos.reduce((a, p) => a + p.n, 0),
        out = new Float32Array(N * 16),
        hu = new Int16Array(N * 4),
        pe = new Float32Array(N * 4);
      let q = 0;
      def.partes.forEach((P, k) => {
        const p = datos[k],
          tela = P.tela !== undefined ? telas.find(t => t.nombre === P.tela) : null;
        for (let i = 0; i < p.n; i++, q++) {
          const o = i * 16;
          out.set(p.datos.subarray(o, o + 16), q * 16);
          if (P.brilla) out[q * 16 + 11] = 32;
          const x = p.datos[o],
            y = p.datos[o + 1],
            z = p.datos[o + 2];
          let L;
          if (tela) L = rigPielTela(tela, x, y, z, D);
          else if (P.piel) L = P.piel(x, y, z).map(([h, w]) => [idx.get(h), w]);
          else L = [[idx.get(P.hueso), 1]];
          let sw = 0;
          for (const [, w] of L) sw += w;
          for (let a = 0; a < 4; a++) {
            hu[q * 4 + a] = a < L.length ? L[a][0] : -1;
            pe[q * 4 + a] = a < L.length ? L[a][1] / sw : 0;
          }
        }
      });
      D.piel = { hu, pe };
      return out;
    },
    { copia: true, choque: false }
  );
  return D;
}
// el lado de una columna en un nudo (hacia la columna siguiente): para orientar el tramo
function rigLado(t, nod, s, j) {
  const S = t.S,
    a = t.cerrada ? nod[(s - 1 + S) % S][j] : nod[Math.max(0, s - 1)][j],
    b = t.cerrada ? nod[(s + 1) % S][j] : nod[Math.min(S - 1, s + 1)][j];
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}
// un marco (3×3, por filas: e1, e2, e3 como columnas) a partir de la dirección del tramo y su lado
function rigMarco(b, a, lado, M = new Array(9)) {
  let dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    l = Math.hypot(dx, dy, dz) || 1;
  dx /= l;
  dy /= l;
  dz /= l;
  const k = lado[0] * dx + lado[1] * dy + lado[2] * dz;
  let ex = lado[0] - k * dx,
    ey = lado[1] - k * dy,
    ez = lado[2] - k * dz;
  l = Math.hypot(ex, ey, ez) || 1;
  ex /= l;
  ey /= l;
  ez /= l;
  const fx = dy * ez - dz * ey,
    fy = dz * ex - dx * ez,
    fz = dx * ey - dy * ex;
  M[0] = dx;
  M[1] = ex;
  M[2] = fx;
  M[3] = dy;
  M[4] = ey;
  M[5] = fy;
  M[6] = dz;
  M[7] = ez;
  M[8] = fz;
  return M;
}
// la piel de un punto de una tela: las dos columnas más cercanas, en el tramo que le toca (arriba de la fila 0, el padre)
function rigPielTela(t, x, y, z, D) {
  const [s, u] = t.coord(x, y, z);
  if (u < 0) return [[t.padre, 1]];
  const j = Math.min(t.K - 1, Math.floor(u)),
    sc = t.cerrada ? ((s % t.S) + t.S) % t.S : clamp(s, 0, t.S - 1),
    s0 = Math.min(Math.floor(sc), t.cerrada ? t.S - 1 : t.S - 2),
    f = sc - s0,
    s1 = t.cerrada ? (s0 + 1) % t.S : s0 + 1,
    h = (ss, jj) => t.base + ss * t.K + jj;
  // (el primer tramo se mezcla con el padre cerca de donde cuelga: así no se despega del cuerpo)
  const pegado = j === 0 ? Math.max(0, 1 - u * 3) : 0;
  const L = [
    [h(s0, j), (1 - f) * (1 - pegado)],
    [h(s1, j), f * (1 - pegado)]
  ];
  if (pegado > 0) L.push([t.padre, pegado]);
  return L.filter(([, w]) => w > 1e-4);
}

/* ---------------- el rig de cada mob ---------------- */
function rigNuevo(nombre) {
  const D = RIGS[nombre];
  protoDatos(nombre); // (para tener la piel)
  const R = {
    D,
    rot: {},
    off: {},
    loc: {}, // (un giro ya hecho, en lugar de rot: lo que sale de la cinemática inversa)
    M: new Float32Array(D.nH * 12), // cada hueso: su matriz A (9) y t (3): x' = A·x + t
    W: D.H.map(() => ({ A: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] })), // en el mundo: giro y articulación
    telas: D.telas.map(t => ({
      x: new Float32Array(t.S * (t.K + 1) * 3),
      xp: new Float32Array(t.S * (t.K + 1) * 3),
      listo: false
    })),
    viento: 0,
    empuje: [0, 0, 0] // un soplo que llega a las telas (un golpe, un barrido): se gasta solo
  };
  for (const h of D.H) {
    R.rot[h.n] = [0, 0, 0];
    R.off[h.n] = [0, 0, 0];
  }
  return R;
}
function rigEuler([x, y, z]) {
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  // Ry·Rx·Rz
  return [
    cy * cz + sy * sx * sz,
    -cy * sz + sy * sx * cz,
    sy * cx,
    cx * sz,
    cx * cz,
    -sx,
    -sy * cz + cy * sx * sz,
    sy * sz + cy * sx * cz,
    cy * cx
  ];
}
// dónde está ahora un punto del modelo pegado a un hueso
function rigHueso(R, nombre, v) {
  const i = R.D.idx.get(nombre),
    M = R.M,
    o = i * 12;
  return [
    M[o] * v[0] + M[o + 1] * v[1] + M[o + 2] * v[2] + M[o + 9],
    M[o + 3] * v[0] + M[o + 4] * v[1] + M[o + 5] * v[2] + M[o + 10],
    M[o + 6] * v[0] + M[o + 7] * v[1] + M[o + 8] * v[2] + M[o + 11]
  ];
}
function rigPaso(R, pos, giro, dt, suelo, soloCuerpo = false) {
  const D = R.D,
    M = R.M,
    raiz = rotM([0, 1, 0], giro);
  // el cuerpo
  D.H.forEach((h, i) => {
    const w = R.W[i],
      L = R.loc[h.n] || rigEuler(R.rot[h.n]),
      of = R.off[h.n];
    if (h.p < 0) {
      w.A = mul(raiz, L);
      const q = mv(raiz, [h.art[0] + of[0], h.art[1] + of[1], h.art[2] + of[2]]);
      w.p = [pos[0] + q[0], pos[1] + q[1], pos[2] + q[2]];
    } else {
      const P = R.W[h.p],
        pa = D.H[h.p].art,
        q = mv(P.A, [h.art[0] - pa[0] + of[0], h.art[1] - pa[1] + of[1], h.art[2] - pa[2] + of[2]]);
      w.A = mul(P.A, L);
      w.p = [P.p[0] + q[0], P.p[1] + q[1], P.p[2] + q[2]];
    }
    const t = mv(w.A, h.art),
      o = i * 12;
    for (let k = 0; k < 9; k++) M[o + k] = w.A[k];
    M[o + 9] = w.p[0] - t[0];
    M[o + 10] = w.p[1] - t[1];
    M[o + 11] = w.p[2] - t[2];
  });
  if (soloCuerpo) return;
  // las cápsulas con las que chocan las telas, en el mundo
  const C = D.choques.map(c => [rigHueso(R, D.H[c.h].n, c.a), rigHueso(R, D.H[c.h].n, c.b), c.r, c.grupo]);
  const h = Math.min(dt, 1 / 30),
    E = R.empuje;
  D.telas.forEach((t, ti) => rigTela(R, t, R.telas[ti], h, C, suelo, E));
  const ke = Math.exp(-6 * dt);
  E[0] *= ke;
  E[1] *= ke;
  E[2] *= ke;
}
const RIG_MARCO = new Array(9);
function rigTela(R, t, T, dt, C, suelo, E) {
  const { S, K, nod } = t,
    M = R.M,
    o = t.padre * 12,
    x = T.x,
    xp = T.xp,
    N = K + 1,
    // dónde estaría cada nudo si la tela fuera rígida
    obj = (s, j, out) => {
      const v = nod[s][j];
      out[0] = M[o] * v[0] + M[o + 1] * v[1] + M[o + 2] * v[2] + M[o + 9];
      out[1] = M[o + 3] * v[0] + M[o + 4] * v[1] + M[o + 5] * v[2] + M[o + 10];
      out[2] = M[o + 6] * v[0] + M[o + 7] * v[1] + M[o + 8] * v[2] + M[o + 11];
    },
    q = [0, 0, 0];
  if (!T.listo || dt <= 0) {
    for (let s = 0; s < S; s++)
      for (let j = 0; j <= K; j++) {
        obj(s, j, q);
        const i = (s * N + j) * 3;
        x[i] = xp[i] = q[0];
        x[i + 1] = xp[i + 1] = q[1];
        x[i + 2] = xp[i + 2] = q[2];
      }
    T.listo = true;
  } else {
    const g = t.gravedad ?? 3,
      amort = Math.pow(t.amort ?? 0.9, dt * 60),
      vt = G.now || 0;
    for (let s = 0; s < S; s++)
      for (let j = 0; j <= K; j++) {
        const i = (s * N + j) * 3;
        obj(s, j, q);
        if (j === 0) {
          xp[i] = x[i];
          xp[i + 1] = x[i + 1];
          xp[i + 2] = x[i + 2];
          x[i] = q[0];
          x[i + 1] = q[1];
          x[i + 2] = q[2];
          continue;
        }
        const u = j / K,
          // viento: un vaivén lento que cambia por columna, más abajo más fuerte
          vw =
            (R.viento + 0.25) * u * (Math.sin(vt * 1.7 + s * 0.9 + j * 0.6) * 0.6 + Math.sin(vt * 3.1 + s * 2.3) * 0.4),
          kk = 1 - Math.exp(-(t.rig[j] ?? 2) * dt);
        for (let a = 0; a < 3; a++) {
          const v = (x[i + a] - xp[i + a]) * amort;
          xp[i + a] = x[i + a];
          const ac = (a === 1 ? -g : 0) + (a === 0 ? vw : a === 2 ? vw * 0.6 : 0) + E[a] * u;
          x[i + a] += v + ac * dt * dt + (q[a] - x[i + a]) * kk;
        }
      }
    // restricciones: largo de cada tramo, separación entre columnas, choques y suelo
    for (let it = 0; it < 3; it++) {
      for (let s = 0; s < S; s++)
        for (let j = 1; j <= K; j++) {
          const i = (s * N + j) * 3,
            a = (s * N + j - 1) * 3,
            L0 = Math.hypot(
              nod[s][j][0] - nod[s][j - 1][0],
              nod[s][j][1] - nod[s][j - 1][1],
              nod[s][j][2] - nod[s][j - 1][2]
            );
          rigLargo(x, a, i, L0, L0, j === 1 ? 0 : 0.5);
        }
      for (let s = 0; s < (t.cerrada ? S : S - 1); s++) {
        const s2 = (s + 1) % S;
        for (let j = 1; j <= K; j++) {
          const L0 = Math.hypot(
            nod[s][j][0] - nod[s2][j][0],
            nod[s][j][1] - nod[s2][j][1],
            nod[s][j][2] - nod[s2][j][2]
          );
          rigLargo(x, (s * N + j) * 3, (s2 * N + j) * 3, L0 * 0.7, L0 * (t.estira ?? 1.5), 0.5);
        }
      }
      for (let s = 0; s < S; s++)
        for (let j = 1; j <= K; j++) {
          const i = (s * N + j) * 3;
          for (const [A, B, r, gr] of C) if (!t.choca || t.choca.includes(gr)) rigFuera(x, i, A, B, r);
          const y0 = suelo + 0.02;
          if (x[i + 1] < y0) x[i + 1] = y0;
        }
    }
  }
  // un hueso por tramo: el giro que lleva del tramo en reposo al de ahora (mismo marco: dirección + lado)
  const pos = (s, j) => {
      const i = (s * N + j) * 3;
      return [x[i], x[i + 1], x[i + 2]];
    },
    cols = s => (t.cerrada ? (s + S) % S : clamp(s, 0, S - 1));
  for (let s = 0; s < S; s++)
    for (let j = 0; j < K; j++) {
      const a = pos(s, j),
        b = pos(s, j + 1),
        l0 = pos(cols(s - 1), j),
        l1 = pos(cols(s + 1), j),
        Fc = rigMarco(b, a, [l1[0] - l0[0], l1[1] - l0[1], l1[2] - l0[2]], RIG_MARCO),
        F0 = t.F0[s * K + j],
        k = (t.base + s * K + j) * 12,
        n0 = nod[s][j];
      // A = Fc·F0ᵀ (de la tela en reposo, en el modelo, a la de ahora, en el mundo)
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++)
          M[k + r * 3 + c] = Fc[r * 3] * F0[c * 3] + Fc[r * 3 + 1] * F0[c * 3 + 1] + Fc[r * 3 + 2] * F0[c * 3 + 2];
      M[k + 9] = a[0] - (M[k] * n0[0] + M[k + 1] * n0[1] + M[k + 2] * n0[2]);
      M[k + 10] = a[1] - (M[k + 3] * n0[0] + M[k + 4] * n0[1] + M[k + 5] * n0[2]);
      M[k + 11] = a[2] - (M[k + 6] * n0[0] + M[k + 7] * n0[1] + M[k + 8] * n0[2]);
    }
}
// que la distancia entre dos nudos quede entre min y max (fijo: cuánto se mueve el primero, 0 = nada)
function rigLargo(x, a, b, min, max, fijo) {
  const dx = x[b] - x[a],
    dy = x[b + 1] - x[a + 1],
    dz = x[b + 2] - x[a + 2],
    d = Math.hypot(dx, dy, dz) || 1e-6,
    L = d < min ? min : d > max ? max : d;
  if (L === d) return;
  const k = (d - L) / d;
  x[a] += dx * k * fijo;
  x[a + 1] += dy * k * fijo;
  x[a + 2] += dz * k * fijo;
  x[b] -= dx * k * (1 - fijo);
  x[b + 1] -= dy * k * (1 - fijo);
  x[b + 2] -= dz * k * (1 - fijo);
}
// saca un nudo de una cápsula A–B de radio r
function rigFuera(x, i, A, B, r) {
  const bx = B[0] - A[0],
    by = B[1] - A[1],
    bz = B[2] - A[2],
    l2 = bx * bx + by * by + bz * bz || 1e-9,
    u = clamp(((x[i] - A[0]) * bx + (x[i + 1] - A[1]) * by + (x[i + 2] - A[2]) * bz) / l2, 0, 1),
    cx = A[0] + bx * u,
    cy = A[1] + by * u,
    cz = A[2] + bz * u,
    dx = x[i] - cx,
    dy = x[i + 1] - cy,
    dz = x[i + 2] - cz,
    d = Math.hypot(dx, dy, dz);
  if (d >= r || d < 1e-6) return;
  const k = r / d;
  x[i] = cx + dx * k;
  x[i + 1] = cy + dy * k;
  x[i + 2] = cz + dz * k;
}

/* ---------------- escribir los splats ---------------- */
// corte (0..1): se deshace (los splats con su azar por debajo desaparecen y los del borde suben un poco)
function rigEstampar(R, e, vis = 1, capa = 0, corte = 0) {
  const p = protoDatos(e.proto),
    S = p.datos,
    n = p.n,
    Dd = G.D,
    M = R.M,
    { hu, pe } = R.D.piel,
    cp = capa * 65536,
    az = R.D.azar || (R.D.azar = Float32Array.from({ length: n }, (_, j) => hash(j, 77)));
  for (let j = 0; j < n; j++) {
    const o = j * 16,
      q = (e.i + j) * 16,
      h4 = j * 4;
    let a00, a01, a02, a10, a11, a12, a20, a21, a22, tx, ty, tz;
    const h0 = hu[h4] * 12;
    if (hu[h4 + 1] < 0) {
      a00 = M[h0];
      a01 = M[h0 + 1];
      a02 = M[h0 + 2];
      a10 = M[h0 + 3];
      a11 = M[h0 + 4];
      a12 = M[h0 + 5];
      a20 = M[h0 + 6];
      a21 = M[h0 + 7];
      a22 = M[h0 + 8];
      tx = M[h0 + 9];
      ty = M[h0 + 10];
      tz = M[h0 + 11];
    } else {
      a00 = a01 = a02 = a10 = a11 = a12 = a20 = a21 = a22 = tx = ty = tz = 0;
      for (let k = 0; k < 4; k++) {
        const hb = hu[h4 + k];
        if (hb < 0) break;
        const w = pe[h4 + k],
          b = hb * 12;
        a00 += M[b] * w;
        a01 += M[b + 1] * w;
        a02 += M[b + 2] * w;
        a10 += M[b + 3] * w;
        a11 += M[b + 4] * w;
        a12 += M[b + 5] * w;
        a20 += M[b + 6] * w;
        a21 += M[b + 7] * w;
        a22 += M[b + 8] * w;
        tx += M[b + 9] * w;
        ty += M[b + 10] * w;
        tz += M[b + 11] * w;
      }
    }
    const x = S[o],
      y = S[o + 1],
      z = S[o + 2];
    Dd[q] = a00 * x + a01 * y + a02 * z + tx;
    Dd[q + 1] = a10 * x + a11 * y + a12 * z + ty + (corte > 0 ? Math.max(0, corte + 0.08 - az[j]) * 3 : 0);
    Dd[q + 2] = a20 * x + a21 * y + a22 * z + tz;
    Dd[q + 3] = corte > az[j] ? 0 : S[o + 3] * vis;
    const xx = S[o + 4],
      xy = S[o + 5],
      xz = S[o + 6],
      yy = S[o + 8],
      yz = S[o + 9],
      zz = S[o + 10],
      b00 = a00 * xx + a01 * xy + a02 * xz,
      b01 = a00 * xy + a01 * yy + a02 * yz,
      b02 = a00 * xz + a01 * yz + a02 * zz,
      b10 = a10 * xx + a11 * xy + a12 * xz,
      b11 = a10 * xy + a11 * yy + a12 * yz,
      b12 = a10 * xz + a11 * yz + a12 * zz,
      b20 = a20 * xx + a21 * xy + a22 * xz,
      b21 = a20 * xy + a21 * yy + a22 * yz,
      b22 = a20 * xz + a21 * yz + a22 * zz;
    Dd[q + 4] = b00 * a00 + b01 * a01 + b02 * a02;
    Dd[q + 5] = b00 * a10 + b01 * a11 + b02 * a12;
    Dd[q + 6] = b00 * a20 + b01 * a21 + b02 * a22;
    Dd[q + 7] = S[o + 7];
    Dd[q + 8] = b10 * a10 + b11 * a11 + b12 * a12;
    Dd[q + 9] = b10 * a20 + b11 * a21 + b12 * a22;
    Dd[q + 10] = b20 * a20 + b21 * a21 + b22 * a22;
    Dd[q + 11] = S[o + 11] + cp;
    Dd[q + 12] = S[o + 12];
    Dd[q + 13] = Dd[q + 14] = Dd[q + 15] = 0;
  }
  espacioMarcar(e.i, n);
}
