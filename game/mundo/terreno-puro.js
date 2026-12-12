/* ---- terreno: de los datos de una celda a sus splats (funciones puras) ----
   Estas funciones no miran nada de fuera: solo sus argumentos y las demás de este archivo. Así corren igual en el
   juego y en los hilos generadores (mundo/terreno.js las convierte en el código del worker con toString). No uses aquí
   nada del juego (G, PAL, rnd…): pásalo en la entrada.
   La entrada de tpCelda (ver terrenoEntrada en terreno.js):
   - x0, z0: la esquina de la celda en el mundo; N, paso: N×N cuadros de paso m (alturas en (N+1)² puntos);
   - alt, mat: alturas y materiales con 2 puntos de margen por lado ((N+5)², sacados de las celdas vecinas): así el
     borde de una celda sale igual que si las dos fueran una sola, sin costuras;
   - lat: separación de los splats del suelo; ix0, iz0: su primer índice en la rejilla del terreno (el azar va por
     índice, no por posición: cada punto es siempre el mismo, lo genere la celda que lo genere);
   - hierba: separación de las matas; hx0, hz0: su primer índice;
   - mats: los materiales (TER_MATS), pal: color empaquetado de cada índice de la paleta, sol: dirección del sol;
   - piezas: [{ d: datos del prototipo (16 por splat), n, A: matriz 3×3, pos }];
   - agua: la altura del agua en los (N+1)² puntos (NaN donde no hay) o null; aguaCol: los 7 tonos del agua (de hondo
     a espuma, empaquetados).
   Devuelve { datos: Float32Array (16 por splat, como G.D), n, suelo, agua, hierba, piezas }: los splats van en ese
   orden (primero los suelo del suelo, luego agua…). */

// azar fijo de tres enteros, en [0, 1)
function tpAzar(i, j, k) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// ruido de valor suave: el azar en una rejilla de lado t, mezclado entre sus esquinas
function tpMancha(x, z, t, k) {
  const gx = x / t,
    gz = z / t,
    ix = Math.floor(gx),
    iz = Math.floor(gz),
    fx = gx - ix,
    fz = gz - iz,
    sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz),
    a = tpAzar(ix, iz, k),
    b = tpAzar(ix + 1, iz, k),
    c = tpAzar(ix, iz + 1, k),
    d = tpAzar(ix + 1, iz + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
// copia n splats de S (16 números cada uno) a D desde el splat q0: p' = A·p + pos y Σ' = A·Σ·Aᵀ (A: 3×3 por filas;
// vis multiplica el alpha; capa va en los bits 16–19 del tipo)
function splatsCopiar(S, n, D, q0, A, pos, vis, capa) {
  const [a00, a01, a02, a10, a11, a12, a20, a21, a22] = A,
    [px, py, pz] = pos;
  for (let j = 0; j < n; j++) {
    const o = j * 16,
      q = (q0 + j) * 16,
      x = S[o],
      y = S[o + 1],
      z = S[o + 2];
    D[q] = a00 * x + a01 * y + a02 * z + px;
    D[q + 1] = a10 * x + a11 * y + a12 * z + py;
    D[q + 2] = a20 * x + a21 * y + a22 * z + pz;
    D[q + 3] = S[o + 3] * vis;
    const xx = S[o + 4],
      xy = S[o + 5],
      xz = S[o + 6],
      yy = S[o + 8],
      yz = S[o + 9],
      zz = S[o + 10],
      // B = A·Σ
      b00 = a00 * xx + a01 * xy + a02 * xz,
      b01 = a00 * xy + a01 * yy + a02 * yz,
      b02 = a00 * xz + a01 * yz + a02 * zz,
      b10 = a10 * xx + a11 * xy + a12 * xz,
      b11 = a10 * xy + a11 * yy + a12 * yz,
      b12 = a10 * xz + a11 * yz + a12 * zz,
      b20 = a20 * xx + a21 * xy + a22 * xz,
      b21 = a20 * xy + a21 * yy + a22 * yz,
      b22 = a20 * xz + a21 * yz + a22 * zz;
    // Σ' = B·Aᵀ
    D[q + 4] = b00 * a00 + b01 * a01 + b02 * a02;
    D[q + 5] = b00 * a10 + b01 * a11 + b02 * a12;
    D[q + 6] = b00 * a20 + b01 * a21 + b02 * a22;
    D[q + 7] = S[o + 7];
    D[q + 8] = b10 * a10 + b11 * a11 + b12 * a12;
    D[q + 9] = b10 * a20 + b11 * a21 + b12 * a22;
    D[q + 10] = b20 * a20 + b21 * a21 + b22 * a22;
    D[q + 11] = S[o + 11] + capa; // (la capa, en los bits 16–19: ver visual/capas.js)
    D[q + 12] = S[o + 12]; // (la marca del prototipo: agua…)
    D[q + 13] = D[q + 14] = D[q + 15] = 0;
  }
}
// cuántos splats saldrán como mucho de una celda (para reservar la salida)
function tpMaximo(e) {
  const k = Math.round((e.N * e.paso) / e.lat),
    h = Math.round((e.N * e.paso) / e.hierba);
  let n = k * k * (e.agua ? 2 : 1) + h * h * 4;
  for (const p of e.piezas) n += p.n;
  return n;
}
function tpCelda(e) {
  const { x0, z0, N, paso, alt, mat, lat, mats, pal, sol } = e,
    M = N + 5, // lado de la rejilla con margen
    lado = N * paso,
    D = new Float32Array(tpMaximo(e) * 16),
    sombra = tpSombras(x0, z0, lado, e.sombras);
  // normales en cada punto (con margen 1: el último punto de cada lado no tiene vecino fuera)
  const NX = new Float32Array(M * M),
    NY = new Float32Array(M * M),
    NZ = new Float32Array(M * M);
  for (let b = 1; b < M - 1; b++)
    for (let a = 1; a < M - 1; a++) {
      const k = a + b * M,
        gx = (alt[k + 1] - alt[k - 1]) / (2 * paso),
        gz = (alt[k + M] - alt[k - M]) / (2 * paso),
        l = Math.sqrt(gx * gx + 1 + gz * gz);
      NX[k] = -gx / l;
      NY[k] = 1 / l;
      NZ[k] = -gz / l;
    }
  // la altura, la normal y el material en un punto (u, v en cuadros desde la esquina; de -1 a N + 1)
  const sitio = (u, v) => {
    const iu = Math.min(N, Math.max(-1, Math.floor(u))),
      iv = Math.min(N, Math.max(-1, Math.floor(v))),
      fu = u - iu,
      fv = v - iv,
      k = iu + 2 + (iv + 2) * M,
      w00 = (1 - fu) * (1 - fv),
      w10 = fu * (1 - fv),
      w01 = (1 - fu) * fv,
      w11 = fu * fv,
      h = alt[k] * w00 + alt[k + 1] * w10 + alt[k + M] * w01 + alt[k + M + 1] * w11;
    let nx = NX[k] * w00 + NX[k + 1] * w10 + NX[k + M] * w01 + NX[k + M + 1] * w11,
      ny = NY[k] * w00 + NY[k + 1] * w10 + NY[k + M] * w01 + NY[k + M + 1] * w11,
      nz = NZ[k] * w00 + NZ[k + 1] * w10 + NZ[k + M] * w01 + NZ[k + M + 1] * w11;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    return [h, nx / l, ny / l, nz / l];
  };
  // el material: el del punto más cercano, buscado un poco fuera de sitio (bordes desiguales entre materiales)
  const materialEn = (u, v, i, j) => {
    const a = Math.round(u + (tpAzar(i, j, 11) - 0.5) * 1.1),
      b = Math.round(v + (tpAzar(i, j, 12) - 0.5) * 1.1);
    return mats[mat[Math.min(N + 2, Math.max(-2, a)) + 2 + (Math.min(N + 2, Math.max(-2, b)) + 2) * M]] || mats[0];
  };
  const luz = (nx, ny, nz) => Math.max(0, nx * sol[0] + ny * sol[1] + nz * sol[2]);
  // la altura del agua en (u, v): bilineal entre las esquinas de su cuadro que tienen agua (NaN si ninguna)
  const AG = e.agua,
    P = N + 1,
    aguaEn = (u, v) => {
      if (!AG) return NaN;
      const iu = Math.min(N - 1, Math.max(0, Math.floor(u))),
        iv = Math.min(N - 1, Math.max(0, Math.floor(v))),
        fu = Math.min(1, Math.max(0, u - iu)),
        fv = Math.min(1, Math.max(0, v - iv)),
        k = iu + iv * P,
        a = [AG[k], AG[k + 1], AG[k + P], AG[k + P + 1]],
        w = [(1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv];
      let s = 0,
        sw = 0;
      for (let q = 0; q < 4; q++)
        if (a[q] === a[q]) {
          s += a[q] * w[q];
          sw += w[q];
        }
      return sw > 1e-6 ? s / sw : NaN;
    };
  let n = 0;
  const splat = (x, y, z, xx, xy, xz, yy, yz, zz, color, alfa, w14, w15) => {
    const o = n++ * 16;
    D[o] = x;
    D[o + 1] = y;
    D[o + 2] = z;
    D[o + 3] = alfa;
    D[o + 4] = xx;
    D[o + 5] = xy;
    D[o + 6] = xz;
    D[o + 7] = color;
    D[o + 8] = yy;
    D[o + 9] = yz;
    D[o + 10] = zz;
    D[o + 11] = 0;
    D[o + 12] = -71; // fondo (ver visual/estilo.js)
    D[o + 13] = 0;
    D[o + 14] = w14;
    D[o + 15] = w15 || 0;
  };

  /* suelo: un disco por punto de la rejilla (lat), un poco fuera de sitio. Tumbado según la normal y estirado cuesta
     abajo (1/ny), para que en las cuestas no queden huecos entre filas */
  const K = Math.round(lado / lat),
    r = lat * 0.55,
    t = 0.026;
  for (let j = 0; j < K; j++)
    for (let i = 0; i < K; i++) {
      const gi = e.ix0 + i,
        gj = e.iz0 + j,
        x = x0 + (i + 0.5 + (tpAzar(gi, gj, 1) - 0.5) * 0.7) * lat,
        z = z0 + (j + 0.5 + (tpAzar(gi, gj, 2) - 0.5) * 0.7) * lat,
        u = (x - x0) / paso,
        v = (z - z0) / paso,
        [h, nx, ny, nz] = sitio(u, v),
        m = materialEn(u, v, gi, gj);
      if (m.nada) continue; // (vacío: el borde de una isla flotante, sin suelo)
      const l =
          0.25 +
          0.45 * luz(nx, ny, nz) +
          (tpMancha(x, z, 0.7, 3) - 0.5) * 0.3 +
          (tpAzar(gi, gj, 4) - 0.5) * 0.12 +
          (m.luz || 0),
        rampa = m.suelo,
        color = pal[rampa[Math.min(rampa.length - 1, Math.max(0, Math.floor(l * rampa.length)))]];
      // ejes del disco: n (grosor t), s cuesta abajo (r/ny, hasta 3r) y w = n × s (r)
      const gl = Math.hypot(nx, nz);
      let sx = 1,
        sy = 0,
        sz = 0;
      if (gl > 1e-4) {
        // cuesta abajo, dentro del plano del suelo: s = (nx·ny, -(nx² + nz²), nz·ny) / |…|
        sx = nx * ny;
        sy = -(gl * gl);
        sz = nz * ny;
        const sl = Math.hypot(sx, sy, sz);
        sx /= sl;
        sy /= sl;
        sz /= sl;
      }
      const wx = ny * sz - nz * sy,
        wy = nz * sx - nx * sz,
        wz = nx * sy - ny * sx,
        rs = Math.min(3 * r, r / Math.max(ny, 0.05)),
        A = rs * rs,
        B = r * r,
        C = t * t;
      splat(
        x,
        h - t * 0.5,
        z,
        A * sx * sx + B * wx * wx + C * nx * nx,
        A * sx * sy + B * wx * wy + C * nx * ny,
        A * sx * sz + B * wx * wz + C * nx * nz,
        A * sy * sy + B * wy * wy + C * ny * ny,
        A * sy * sz + B * wy * wz + C * ny * nz,
        A * sz * sz + B * wz * wz + C * nz * nz,
        color,
        3,
        0
      );
      const osc = sombra(x, z);
      if (osc > 0) D[(n - 1) * 16 + 13] = tpTono(osc, 1);
    }
  const suelo = n;

  /* agua: discos planos en la superficie, en la misma rejilla que el suelo, donde el agua queda por encima de él. Con
     la marca -72 (reflejos y cáusticas, como el río) y, en el campo 15, su tono de partida según lo hondo (0 hondo, 2
     orilla): el juego lo anima cada fotograma cerca del personaje (terAguaPaso) */
  if (AG)
    for (let j = 0; j < K; j++)
      for (let i = 0; i < K; i++) {
        const gi = e.ix0 + i,
          gj = e.iz0 + j,
          x = x0 + (i + 0.5 + (tpAzar(gi, gj, 51) - 0.5) * 0.4) * lat,
          z = z0 + (j + 0.5 + (tpAzar(gi, gj, 52) - 0.5) * 0.4) * lat,
          u = (x - x0) / paso,
          v = (z - z0) / paso,
          L = aguaEn(u, v);
        if (!(L === L)) continue;
        const d = L - sitio(u, v)[0];
        if (d < 0.005) continue;
        const lv = d > 0.22 ? 0 : d > 0.09 ? 1 : 2,
          ra = lat * 0.6;
        splat(x, L, z, ra * ra, 0, 0, 0.006 * 0.006, 0, ra * ra, e.aguaCol[lv], 2.8, 0, lv);
        D[(n - 1) * 16 + 12] = -72;
      }
  const agua = n - suelo;

  /* hierba: una mata por casilla de la rejilla de hierba (si el material la tiene), de 3 o 4 splats en columna que
     se aclaran hacia arriba; alguna con flor. En el campo 14, cuánto la mueve el viento (f², como la de la isla); en el
     15, la altura de su pie menos 0,15 (el shader solo la aparta si el personaje no va por encima) */
  const KH = Math.round(lado / e.hierba);
  for (let j = 0; j < KH; j++)
    for (let i = 0; i < KH; i++) {
      const gi = e.hx0 + i,
        gj = e.hz0 + j,
        x = x0 + (i + tpAzar(gi, gj, 21)) * e.hierba,
        z = z0 + (j + tpAzar(gi, gj, 22)) * e.hierba,
        u = (x - x0) / paso,
        v = (z - z0) / paso,
        m = materialEn(u, v, gi, gj);
      if (!m.hierba || m.nada) continue;
      const [h, nx, ny, nz] = sitio(u, v);
      if (aguaEn(u, v) > h - 0.02) continue; // (no bajo el agua)
      if (tpAzar(gi, gj, 23) > m.hierba * Math.min(1, Math.max(0, (ny - 0.6) * 4))) continue;
      const a = tpAzar(gi, gj, 24),
        alto = (m.alto || 1) * (0.1 + a * 0.2 + (tpAzar(gi, gj, 25) < 0.08 ? 0.12 : 0)),
        segs = alto > 0.22 ? 4 : 3,
        flor = tpAzar(gi, gj, 26) < (m.flores || 0),
        rampa = m.hierbaRampa,
        osc = sombra(x, z),
        // La mata comparte con el terreno su normal y un tono estable en coordenadas del mundo.
        mancha = tpMancha(x, z, 1.9, 19) * 0.74 + tpMancha(x, z, 0.54, 39) * 0.26,
        tono = 0.16 + 0.38 * luz(nx, ny, nz) + 0.62 * (mancha - 0.5);
      for (let s = 0; s < segs; s++) {
        const f = (s + 1) / segs,
          arriba = s === segs - 1,
          ci = Math.min(rampa.length - 1, Math.floor(f * 3.2 + tpAzar(gi + s, gj, 27) * 1.4)),
          color =
            arriba && flor ? pal[m.florRampa[Math.floor(tpAzar(gi, gj, 28) * m.florRampa.length)]] : pal[rampa[ci]],
          rf = 0.034 * (m.florTam || 1),
          rb = 0.03 * (m.brizna || 1), // (brizna: grosor de la hierba de ese material, 1 = 3 cm)
          rr = arriba && flor ? rf * rf : rb * rb;
        splat(
          x + (tpAzar(gi, gj, 30 + s) - 0.5) * 0.02 * f,
          h - 0.02 + alto * f,
          z + (tpAzar(gi, gj, 40 + s) - 0.5) * 0.02 * f,
          rr,
          0,
          0,
          arriba && flor && m.florTam ? rr * 0.3 : rr, // (las flores grandes, como copas: más anchas que altas)
          0,
          rr,
          color,
          2.6,
          f * f,
          h - 0.15
        );
        const idx = Math.min(rampa.length - 1, Math.max(0, Math.floor((tono + f * 0.26) * rampa.length))),
          verde = arriba && flor ? 1 : ((pal[rampa[idx]] >> 8) & 255) / Math.max(1, (color >> 8) & 255);
        D[(n - 1) * 16 + 13] = tpTono(osc, verde, arriba && flor);
      }
    }
  const hierba = n - suelo - agua;

  // piezas: copias de prototipos (pinos, rocas…), tal cual las entidades
  for (const p of e.piezas) {
    splatsCopiar(p.d, p.n, D, n, p.A, p.pos, 1, 0);
    if (p.copa) tpCopa(p, D, n, sol);
    n += p.n;
  }
  // Coste del modelo visual que ha llegado realmente al búfer, incluso al cambiar de variante.
  const modelos = e.piezas.map(p => [p.proto, p.n]);
  return { datos: D.slice(0, n * 16), n, suelo, agua, hierba, piezas: n - suelo - agua - hierba, modelos };
}
