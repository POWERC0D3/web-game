// isla: un trozo de la ordenación de splats (ver parallel-sort.mjs y parallel-sort-coordinator.mjs). Guarda x, y, z y alfa de sus splats [start, end)
// y, por fases: profundidad + recorte + mínimo/máximo → recuento por tramos → sitio de cada splat en el orden final.
// Las cuentas son las mismas, en el mismo orden, que createDepthSorter en view.mjs, para que el resultado sea idéntico.
let start = 0, len = 0, xyza = null, depth = null, cull = null, keys = null, owner = null, useAlpha = true;
const counts = new Uint32Array(65536);

// los mensajes llegan por el canal del coordinador (parallel-sort-coordinator.mjs) y las respuestas vuelven por él
let port = null;
self.onmessage = ({ data: m }) => {
  if (m.type === 'port') {
    port = m.port;
    port.onmessage = e => handle(e.data);
  }
};
function handle(m) {
  if (m.type === 'init') {
    start = m.start;
    len = m.end - m.start;
    xyza = m.xyza;
    depth = new Float32Array(len);
    cull = new Uint8Array(len);
    keys = new Uint16Array(len);
    owner = new Uint8Array(len);
    return;
  }
  if (m.type === 'depth') {
    // cambios de posición o alfa desde la última vez: tramos [splat inicial, cuántos] y sus valores seguidos
    if (m.segs) {
      const seg = m.segs, val = m.vals;
      for (let s = 0, v = 0; s < seg.length; s += 2) {
        xyza.set(val.subarray(v, v + seg[s + 1] * 4), (seg[s] - start) * 4);
        v += seg[s + 1] * 4;
      }
    }
    useAlpha = m.useAlpha;
    const [m2, m6, m10, m14, m0, m4, m8, m12, m1, m5, m9, m13] = m.view;
    let min = Infinity, max = -Infinity;
    for (let i = 0, o = 0; i < len; i++, o += 4) {
      depth[i] = m2 * xyza[o] + m6 * xyza[o + 1] + m10 * xyza[o + 2] + m14;
      const z = depth[i];
      if (z < min) min = z;
      if (z > max) max = z;
    }
    const cl = m.cull;
    if (cl) {
      const { tx, ty, mg, hx, hz, r2, ranges } = cl, isl = cl.islets || [], main = cl.main;
      for (let i = 0, o = 0; i < len; i++, o += 4) {
        const x = xyza[o], y = xyza[o + 1], z = xyza[o + 2], dz = -depth[i];
        cull[i] = dz < 0.05 || Math.abs(m0 * x + m4 * y + m8 * z + m12) > dz * tx + mg || Math.abs(m1 * x + m5 * y + m9 * z + m13) > dz * ty + mg ? 1 : 0;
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
    } else cull.fill(0);
    port.postMessage({ type: 'depth', job: m.job, min, max });
    return;
  }
  if (m.type === 'hist') {
    const min = m.min, scale = 65535 / (m.max - min || 1);
    counts.fill(0);
    let kept = 0;
    for (let i = 0; i < len; i++) {
      if (useAlpha && xyza[i * 4 + 3] <= 0 || cull[i]) continue;
      counts[keys[i] = (depth[i] - min) * scale | 0]++;
      kept++;
    }
    const hist = counts.slice();
    port.postMessage({ type: 'hist', job: m.job, hist, kept }, [hist.buffer]);
    return;
  }
  if (m.type === 'place') {
    // off[b] = dónde empieza en el orden final el primer splat de este trozo que cae en el tramo b
    const off = m.off, pos = new Int32Array(len);
    for (let i = 0; i < len; i++) {
      if (useAlpha && xyza[i * 4 + 3] <= 0 || cull[i]) { pos[i] = -1; continue; }
      pos[i] = off[keys[i]]++;
    }
    port.postMessage({ type: 'place', job: m.job, pos }, [pos.buffer]);
  }
}
