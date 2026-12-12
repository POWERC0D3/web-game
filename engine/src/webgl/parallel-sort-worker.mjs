// isla: un trozo de la ordenación de splats (ver parallel-sort.mjs y parallel-sort-coordinator.mjs). Guarda x, y, z y alfa de sus splats [start, end)
// y, por fases: profundidad + recorte + mínimo/máximo → recuento por tramos → sitio de cada splat en el orden final.
// Las cuentas son las mismas, en el mismo orden, que createDepthSorter en view.mjs (salvo con la clave fija por distancia, fija = 1).
// Por filas de 512 splats (las mismas que sube el juego) guarda la caja de sus splats vivos y cuántos hay: una fila sin
// vivos, fuera de la cámara o (en el tramo que aparece a tu alrededor) más allá del radio se salta entera sin mirar sus
// splats. Así ordenar cuesta según lo que hay cerca, no según el tamaño del búfer. Los saltos son conservadores: una
// fila solo se salta si ninguno de sus splats pasaría el recorte de uno en uno.
const ROW = 512;
let start = 0, len = 0, xyza = null, depth = null, cull = null, keys = null, owner = null, useAlpha = true;
let rows = 0, box = null, live = null, skip = null, keptHere = 0;
// isla: clave fija (fija = 1): el tramo sale de la distancia a la cámara, no del mínimo y el máximo de cada fotograma.
// Con los bits del número (float32) se tiene un logaritmo en base 2 por tramos rectos: 16 octavas (de 0,125 m a 8 km),
// 4.096 tramos por octava (2,4 mm a 10 m). Cada splat cae siempre en el mismo tramo para la misma distancia: al girar la
// cámara no cambian los límites de los tramos ni, por tanto, el orden de dos splats casi a la misma distancia
let fija = 0, distF = null, distI = null;
const FIJA_0 = 0x3e000000; // los bits de 0,125
const counts = new Uint32Array(65536);

// los mensajes llegan por el canal del coordinador (parallel-sort-coordinator.mjs) y las respuestas vuelven por él
let port = null;
self.onmessage = ({ data: m }) => {
  if (m.type === 'port') {
    port = m.port;
    port.onmessage = e => handle(e.data);
  }
};
// la caja (mín x, y, z, máx x, y, z) de los splats vivos de la fila r y cuántos son
function rowCalc(r) {
  const a = r * ROW, b = Math.min(len, a + ROW), o6 = r * 6;
  let n = 0, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = a, o = a * 4; i < b; i++, o += 4) {
    if (xyza[o + 3] <= 0) continue;
    const x = xyza[o], y = xyza[o + 1], z = xyza[o + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
    n++;
  }
  live[r] = n;
  box[o6] = x0; box[o6 + 1] = y0; box[o6 + 2] = z0; box[o6 + 3] = x1; box[o6 + 4] = y1; box[o6 + 5] = z1;
}
function handle(m) {
  if (m.type === 'init') {
    start = m.start;
    len = m.end - m.start;
    xyza = m.xyza;
    depth = new Float32Array(len);
    cull = new Uint8Array(len);
    keys = new Uint16Array(len);
    distF = new Float32Array(len);
    distI = new Int32Array(distF.buffer);
    owner = new Uint8Array(len);
    rows = Math.ceil(len / ROW);
    box = new Float32Array(rows * 6);
    live = new Uint32Array(rows);
    skip = new Uint8Array(rows);
    for (let r = 0; r < rows; r++) rowCalc(r);
    return;
  }
  if (m.type === 'depth') {
    // cambios de posición o alfa desde la última vez: tramos [splat inicial, cuántos] y sus valores seguidos
    if (m.segs) {
      const seg = m.segs, val = m.vals;
      for (let s = 0, v = 0; s < seg.length; s += 2) {
        const a = seg[s] - start;
        xyza.set(val.subarray(v, v + seg[s + 1] * 4), a * 4);
        v += seg[s + 1] * 4;
        for (let r = (a / ROW) | 0, re = ((a + seg[s + 1] - 1) / ROW) | 0; r <= re; r++) rowCalc(r);
      }
    }
    useAlpha = m.useAlpha;
    fija = m.fija || 0;
    const [m2, m6, m10, m14, m0, m4, m8, m12, m1, m5, m9, m13] = m.view;
    const cl = m.cull;
    // qué filas se saltan enteras
    let mirados = 0;
    if (!useAlpha) skip.fill(0);
    else {
      const tx = cl ? cl.tx : 0, ty = cl ? cl.ty : 0, mg = cl ? cl.mg : 0, isl = cl ? cl.islets || [] : [],
        rad = cl && cl.r2 > 0 ? Math.sqrt(cl.r2) : 0, ranges = cl ? cl.ranges : [];
      for (let r = 0; r < rows; r++) {
        skip[r] = 0;
        if (!live[r]) { skip[r] = 1; continue; }
        if (!cl) continue;
        const o6 = r * 6, x0 = box[o6], y0 = box[o6 + 1], z0 = box[o6 + 2], x1 = box[o6 + 3], y1 = box[o6 + 4], z1 = box[o6 + 5];
        const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5, ex = (x1 - x0) * 0.5, ey = (y1 - y0) * 0.5, ez = (z1 - z0) * 0.5;
        // cámara: dz = −profundidad; un splat se recorta si dz < 0,05 o si se sale por los lados (|x| > dz·tx + mg, igual en y)
        const dzc = -(m2 * cx + m6 * cy + m10 * cz + m14), edz = Math.abs(m2) * ex + Math.abs(m6) * ey + Math.abs(m10) * ez;
        if (dzc + edz < 0.05) { skip[r] = 1; continue; }
        const xc = m0 * cx + m4 * cy + m8 * cz + m12, exx = Math.abs(m0) * ex + Math.abs(m4) * ey + Math.abs(m8) * ez;
        if (Math.abs(xc) - exx - (dzc + edz) * tx > mg) { skip[r] = 1; continue; }
        const yc = m1 * cx + m5 * cy + m9 * cz + m13, eyy = Math.abs(m1) * ex + Math.abs(m5) * ey + Math.abs(m9) * ez;
        if (Math.abs(yc) - eyy - (dzc + edz) * ty > mg) { skip[r] = 1; continue; }
        // radio: solo filas enteras dentro del tramo que aparece a tu alrededor, y sin tocar una islita que se vea entera
        if (!rad) continue;
        const ga = start + r * ROW, gb = start + Math.min(len, (r + 1) * ROW);
        let dentro = false;
        for (let q = 0; q < ranges.length; q++) if (ga >= ranges[q][0] && gb <= ranges[q][1]) { dentro = true; break; }
        if (!dentro) continue;
        const dx = Math.max(x0 - cl.hx, 0, cl.hx - x1), dz = Math.max(z0 - cl.hz, 0, cl.hz - z1);
        if (dx * dx + dz * dz <= rad * rad) continue;
        let entera = false;
        for (let k = 0; k < isl.length; k++) {
          if (isl[k][4] < 0) continue; // (-1: aparece a tu alrededor, con radio; -2: oculta)
          const ix = Math.max(x0 - isl[k][0], 0, isl[k][0] - x1), iz = Math.max(z0 - isl[k][1], 0, isl[k][1] - z1);
          if (ix * ix + iz * iz < isl[k][3]) { entera = true; break; }
        }
        const mn = cl.main;
        if (!entera && mn && mn[3] > 0 && mn[0] >= 0) { // la isla principal, si se ve entera
          const ix = Math.max(x0 - mn[1], 0, mn[1] - x1) / mn[3], iz = Math.max(z0 - mn[2], 0, mn[2] - z1) / (mn[3] * 0.9);
          if (ix * ix + iz * iz < 1) entera = true;
        }
        if (!entera) skip[r] = 1;
      }
    }
    let min = Infinity, max = -Infinity;
    for (let r = 0; r < rows; r++) {
      if (skip[r]) continue;
      const b = Math.min(len, (r + 1) * ROW);
      mirados += b - r * ROW;
      for (let i = r * ROW, o = i * 4; i < b; i++, o += 4) {
        const z = depth[i] = m2 * xyza[o] + m6 * xyza[o + 1] + m10 * xyza[o + 2] + m14;
        if (fija === 2) continue;
        if (z < min) min = z;
        if (z > max) max = z;
      }
      if (fija && (fija !== 2 || !cl))
        for (let i = r * ROW, o = i * 4; i < b; i++, o += 4) {
          const x = xyza[o], y = xyza[o + 1], zz = xyza[o + 2], vx = m0 * x + m4 * y + m8 * zz + m12, vy = m1 * x + m5 * y + m9 * zz + m13, vz = depth[i];
          distF[i] = Math.sqrt(vx * vx + vy * vy + vz * vz);
        }
    }
    if (cl) {
      const { tx, ty, mg, hx, hz, r2, ranges } = cl, isl = cl.islets || [], main = cl.main;
      for (let r = 0; r < rows; r++) {
        if (skip[r]) continue;
        for (let i = r * ROW, b = Math.min(len, i + ROW), o = i * 4; i < b; i++, o += 4) {
          const x = xyza[o], y = xyza[o + 1], z = xyza[o + 2], dz = -depth[i];
          const vx = m0 * x + m4 * y + m8 * z + m12, vy = m1 * x + m5 * y + m9 * z + m13;
          cull[i] = dz < 0.05 || Math.abs(vx) > dz * tx + mg || Math.abs(vy) > dz * ty + mg ? 1 : 0;
          if (fija === 2 && !cull[i]) distF[i] = Math.sqrt(vx * vx + vy * vy + dz * dz);
        }
      }
      const nI = isl.length, IX = new Float64Array(nI), IZ = new Float64Array(nI), IR = new Float64Array(nI), IS = new Float64Array(nI);
      for (let k = 0; k < nI; k++) { IX[k] = isl[k][0]; IZ[k] = isl[k][1]; IR[k] = isl[k][3]; IS[k] = isl[k][4]; }
      const hasMain = !!(main && main[3] > 0), ms = hasMain ? main[0] : 0, mcx = hasMain ? main[1] : 0, mcz = hasMain ? main[2] : 0,
        mrx = hasMain ? 1 / main[3] : 0, mrz = hasMain ? 1 / (main[3] * 0.9) : 0;
      const end = start + len;
      for (let r = 0; r < ranges.length; r++) {
        const a = Math.max(start, ranges[r][0]), b = Math.min(end, ranges[r][1]);
        for (let gi = a; gi < b; gi++) {
          const i = gi - start;
          if (skip[(i / ROW) | 0]) { gi = start + (((i / ROW) | 0) + 1) * ROW - 1; continue; } // (al final de la fila)
          if (cull[i]) continue;
          let seen = false;
          for (let q = 0; q < r; q++) if (gi >= ranges[q][0] && gi < ranges[q][1]) { seen = true; break; }
          if (seen) continue;
          const o = i * 4, x = xyza[o], z = xyza[o + 2];
          let who = r === 0 ? owner[i] : 0;
          if (who === 0) {
            who = 255;
            for (let k = 0; k < nI; k++) { const ix = x - IX[k], iz = z - IZ[k]; if (ix * ix + iz * iz < IR[k]) { who = k + 1; break; } }
            if (who === 255 && hasMain) { const qx = (x - mcx) * mrx, qz = (z - mcz) * mrz; if (qx * qx + qz * qz < 1) who = 254; }
            if (r === 0) owner[i] = who;
          }
          const st = who === 255 ? -1 : who === 254 ? ms : IS[who - 1];
          if (st < -1.5) cull[i] = 1;
          else if (st < 0 && r2 > 0) { const ex = x - hx, ez = z - hz; if (ex * ex + ez * ez > r2) cull[i] = 1; }
        }
      }
    } else for (let r = 0; r < rows; r++) if (!skip[r]) cull.fill(0, r * ROW, Math.min(len, (r + 1) * ROW));
    // La clave fija no necesita los extremos globales. Contar sin otra ida y vuelta.
    if (fija === 2) return handle({ type: 'hist', job: m.job, mirados });
    port.postMessage({ type: 'depth', job: m.job, min, max, mirados });
    return;
  }
  if (m.type === 'hist') {
    const min = m.min, scale = 65535 / (m.max - min || 1);
    counts.fill(0);
    let kept = 0, first = 65535, last = 0;
    for (let r = 0; r < rows; r++) {
      if (skip[r]) continue;
      for (let i = r * ROW, b = Math.min(len, i + ROW); i < b; i++) {
        if (useAlpha && xyza[i * 4 + 3] <= 0 || cull[i]) continue;
        if (fija) {
          const k = (distI[i] - FIJA_0) >> 11; // (de lejos a cerca: los tramos van al revés)
          const key = 65535 - (k < 0 ? 0 : k > 65535 ? 65535 : k);
          counts[keys[i] = key]++;
          if (key < first) first = key;
          if (key > last) last = key;
        } else counts[keys[i] = (depth[i] - min) * scale | 0]++;
        kept++;
      }
    }
    if (fija !== 2) { first = 0; last = 65535; }
    const hist = counts.slice(first, last + 1);
    keptHere = kept;
    port.postMessage({ type: 'hist', job: m.job, hist, kept, first, mirados: m.mirados }, [hist.buffer]);
    return;
  }
  if (m.type === 'place') {
    // off[b] = dónde empieza en el orden final el primer splat de este trozo que cae en el tramo b
    // se devuelven solo los que se dibujan, por parejas [splat, sitio]: el coste va según lo que se ve, no según el búfer
    const off = m.off, pos = new Int32Array(keptHere * 2);
    let p = 0;
    for (let r = 0; r < rows; r++) {
      if (skip[r]) continue;
      for (let i = r * ROW, b = Math.min(len, i + ROW); i < b; i++) {
        if (useAlpha && xyza[i * 4 + 3] <= 0 || cull[i]) continue;
        pos[p++] = start + i;
        pos[p++] = off[keys[i] - (m.first || 0)]++;
      }
    }
    port.postMessage({ type: 'place', job: m.job, pos }, [pos.buffer]);
  }
}
