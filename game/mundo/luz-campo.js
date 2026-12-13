// Datos de luz fijos en el campo 13 de los splats de fondo (-71, tipo 0).
// Valor negativo reservado. Byte bajo = sombra. Byte alto = ganancia del prado, 128 neutro. Bit 16 = flor.
// El original conserva su color para comparar sin subir de nuevo los buffers.
function tpTono(sombra, verde, flor = false) {
  return -(
    1 +
    (flor ? 65536 : 0) +
    Math.round(255 * Math.min(1, sombra)) +
    256 * Math.round(Math.max(0, Math.min(255, 128 * verde)))
  );
}

// Sellos de contacto de piezas fijas. El radio de los sellos debe ser menor que el lado de una celda.
function campoSombras(vecinas) {
  const huellas = [];
  for (const c of vecinas)
    if (c)
      for (const p of c.piezas) {
        const s = p.escala || 1,
          nombre = p.proto;
        const sello = (r, profundidad, fuerza, h = 0) => {
          const x = p.x - (h * s * SOL_MAPA[0]) / SOL_MAPA[1],
            z = p.z - (h * s * SOL_MAPA[2]) / SOL_MAPA[1];
          huellas.push([x, z, r * s, profundidad * s, fuerza, p.giro || 0]);
        };
        if (PROTOS[nombre]?.cat === 'árbol') {
          const peral = nombre.startsWith('huer_peral_');
          sello(peral ? 1.52 : 0.87, peral ? 1.52 : 0.87, 0.96);
          const r = peral ? 3.2 : 1.55;
          sello(r, r, 0.78, peral ? 2.45 : 1.6);
        } else if (nombre === 'temp_peldano') sello(1.86, 0.68, 0.88);
        else if (nombre === 'temp_farol') sello(0.63, 0.63, 0.93);
        else if (nombre === 'huer_losa') sello(0.75, 0.66, 0.85);
        else if (PROTOS[nombre]?.cat === 'roca') sello(1.22, 1.12, 0.91);
      }
  return huellas;
}
// Pintar una vez en la celda, también para piezas de celdas vecinas. Rejilla de 8 muestras/m.
function tpSombras(x0, z0, lado, sellos) {
  if (!sellos?.length) return () => 0;
  const n = Math.round(lado * 8) + 1,
    datos = new Float32Array(n * n);
  for (const [x, z, rx, rz, f, a] of sellos) {
    const cx = (x - x0) * 8,
      cz = (z - z0) * 8,
      r = Math.max(rx, rz) * 8,
      co = Math.cos(a),
      si = Math.sin(a);
    for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(n - 1, cz + r); j++)
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(n - 1, cx + r); i++) {
        const dx = (i - cx) / 8,
          dz = (j - cz) / 8,
          u = (dx * co - dz * si) / rx,
          v = (dx * si + dz * co) / rz,
          k = Math.max(0, 1 - u * u - v * v),
          q = i + j * n;
        datos[q] = Math.max(datos[q], f * k * k);
      }
  }
  return (x, z) => datos[Math.round((x - x0) * 8) + Math.round((z - z0) * 8) * n];
}

// La luz de la copa se evalúa al plantar el árbol, no al construir el prototipo.
// Se usa la normal de cada volumen de hojas, no el giro aleatorio de cada hojita.
function tpCopa(p, D, inicio, sol) {
  const A = p.A,
    S = p.d,
    inv = 1 / Math.hypot(A[0], A[2]),
    sx = (A[0] * sol[0] + A[6] * sol[2]) * inv,
    sz = (A[2] * sol[0] + A[8] * sol[2]) * inv;
  for (let i = 0; i < p.n; i++) {
    const o = i * 16,
      col = S[o + 7];
    if (!p.hojas.includes(col)) continue;
    const x = S[o],
      y = S[o + 1],
      z = S[o + 2];
    // Campo continuo de normales. En una unión contribuyen ambos lóbulos
    // incluso si cambia cuál es el más cercano.
    let nx = 0,
      ny = 0,
      nz = 0,
      suma = 0;
    for (const c of p.copa) {
      const dx = (x - c[0]) / c[3],
        dy = (y - c[1]) / c[4],
        dz = (z - c[2]) / c[5];
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= 3.24) continue;
      const t = (1 - d / 3.24) / (0.45 + d);
      const w = t * t * t;
      nx += w * dx;
      ny += w * dy;
      nz += w * dz;
      suma += w;
    }
    if (!suma) continue;
    const l = (nx * sx + ny * sol[1] + nz * sz) / Math.sqrt(nx * nx + ny * ny + nz * nz + 0.085 * suma * suma);
    const moteado = tpMancha(x + 0.51 * y, z + 0.33 * y, 0.35, 105);
    const k = Math.max(0, Math.min(p.hojas.length - 1, 3.6 + 2.9 * l + 1.55 * (moteado - 0.5) + (0.65 * ny) / suma));
    const a = Math.floor(k),
      f = k - a,
      bajo = p.hojas[a],
      alto = p.hojas[Math.ceil(k)];
    // Interpolar el albedo antes de la cuantización final de la paleta.
    let rgb = 0;
    for (let b = 0; b <= 16; b += 8) {
      rgb |= Math.round(((bajo >> b) & 255) * (1 - f) + ((alto >> b) & 255) * f) << b;
    }
    D[(inicio + i) * 16 + 7] = rgb;
    D[(inicio + i) * 16 + 13] = -73; // máscara de copa para la pasada de paleta
  }
}

// Isla inicial. Proyección desde el sol de los splats estáticos sobre el plano del suelo.
// El filtro corto suaviza la sombra sin añadir una pasada al render.
function campoIsla(D, B) {
  const n = 256,
    mask = new Float32Array(n * n);
  for (let i = 0; i < G.grassStart; i++) {
    const o = i * 16,
      h = D[o + 1] - GY;
    if (h < 0.08 || h > 8 || D[o + 3] < 1 || D[o + 12] === -72 || Math.abs(D[o]) > 12 || Math.abs(D[o + 2]) > 12)
      continue;
    const tipo = D[o + 11] % 16;
    if (tipo !== 0 && tipo !== 14) continue;
    const x = Math.round(128 + 10 * (D[o] - (h * SOL_MAPA[0]) / SOL_MAPA[1])),
      z = Math.round(128 + 10 * (D[o + 2] - (h * SOL_MAPA[2]) / SOL_MAPA[1]));
    if (x >= 0 && x < n && z >= 0 && z < n) mask[x + n * z] = 1;
  }
  const tmp = new Float32Array(n * n);
  for (const paso of [1, n]) {
    for (let j = 2 * n; j < mask.length - 2 * n; j++)
      tmp[j] = (mask[j - 2 * paso] + 4 * mask[j - paso] + 6 * mask[j] + 4 * mask[j + paso] + mask[j + 2 * paso]) / 16;
    mask.set(tmp);
  }
  const verdes = new Set(PACK.slice(9, 15));
  for (let i = 0; i < G.staticEnd; i++) {
    const o = i * 16,
      x = D[o],
      z = D[o + 2],
      h = D[o + 1] - GY;
    if (D[o + 12] !== -71 || Math.abs(x) > 11.8 || Math.abs(z) > 11.8 || h < -0.16 || h > 0.6) continue;
    const sombra = mask[128 + Math.round(10 * x) + (128 + Math.round(10 * z)) * n];
    let verde = 1;
    if (i >= G.grassStart && verdes.has(D[o + 7])) {
      const v = tpMancha(x, z, 1.6, 27),
        f = Math.sqrt(D[o + 14]);
      verde = (31 + 40 * v + 22 * f) / Math.max(1, (D[o + 7] >> 8) & 255);
    }
    D[o + 13] = B[o + 13] = tpTono(sombra, verde, i >= G.grassStart && !verdes.has(D[o + 7]));
  }
}
