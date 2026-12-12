// isla: coordina la ordenación repartida (ver parallel-sort.mjs). Habla con cada worker por su propio canal, así las tres
// fases van seguidas sin esperar a que el hilo principal termine su fotograma; al final junta el orden y lo devuelve.
// mirados: splats que han mirado los workers (los de filas saltadas no cuentan); fases: ms desde el encargo al acabar
// cada fase (profundidad, recuento, colocar, juntar), para ver dónde se va el tiempo
let ports = [], slices = [], n = 0, job = 0, replies = 0, minAll = 0, maxAll = 0, hists = [], kept = 0, positions = [], mirados = 0, t0 = 0, fases = [];

self.onmessage = ({ data: m }) => {
  if (m.type === 'ports') {
    ports = m.ports;
    n = ports.length;
    ports.forEach((p, w) => (p.onmessage = e => fromWorker(w, e.data)));
    return;
  }
  if (m.type === 'init') {
    // posiciones y alfa de todos los splats (x, y, z, a): cada worker se queda con su trozo, cortado en filas de 512
    const total = m.total, per = Math.ceil(total / n / 512) * 512;
    slices = [];
    for (let w = 0; w < n; w++) {
      const a = Math.min(total, w * per), b = Math.min(total, a + per), xyza = m.xyza.slice(a * 4, b * 4);
      slices.push([a, b]);
      ports[w].postMessage({ type: 'init', start: a, end: b, xyza }, [xyza.buffer]);
    }
    return;
  }
  if (m.type === 'job') {
    job = m.job;
    t0 = performance.now(); fases = [];
    replies = 0; minAll = Infinity; maxAll = -Infinity; hists = []; kept = 0; positions = []; mirados = 0;
    // los cambios ([inicio, cuántos, …] + valores seguidos) se reparten entre los trozos a los que tocan
    const parts = slices.map(() => ({ segs: [], vals: [] }));
    if (m.segs)
      for (let k = 0, v = 0; k < m.segs.length; k += 2) {
        const s = m.segs[k], e = s + m.segs[k + 1];
        for (let w = 0; w < n; w++) {
          const a = Math.max(s, slices[w][0]), b = Math.min(e, slices[w][1]);
          if (b <= a) continue;
          parts[w].segs.push(a, b - a);
          parts[w].vals.push(m.vals.subarray(v + (a - s) * 4, v + (b - s) * 4));
        }
        v += m.segs[k + 1] * 4;
      }
    for (let w = 0; w < n; w++) {
      const p = parts[w];
      let segs, vals;
      if (p.segs.length) {
        segs = Int32Array.from(p.segs);
        vals = new Float32Array(p.vals.reduce((t, x) => t + x.length, 0));
        let o = 0;
        for (const x of p.vals) { vals.set(x, o); o += x.length; }
      }
      ports[w].postMessage({ type: 'depth', job, view: m.view, cull: m.cull, useAlpha: m.useAlpha, fija: m.fija, segs, vals },
        segs ? [segs.buffer, vals.buffer] : []);
    }
  }
};

function fromWorker(w, m) {
  if (m.job !== job) return;
  if (m.type === 'depth') {
    if (m.min < minAll) minAll = m.min;
    if (m.max > maxAll) maxAll = m.max;
    mirados += m.mirados || 0;
    if (++replies < n) return;
    replies = 0;
    fases.push(performance.now() - t0);
    for (const p of ports) p.postMessage({ type: 'hist', job, min: minAll, max: maxAll });
  } else if (m.type === 'hist') {
    hists[w] = m;
    mirados += m.mirados || 0;
    kept += m.kept;
    if (++replies < n) return;
    replies = 0;
    fases.push(performance.now() - t0);
    // dónde empieza cada tramo para cada worker: todo lo de tramos anteriores, más lo de workers anteriores en este tramo.
    // Se recorre cada array seguido (no a saltos entre workers) y cada worker recibe lo suyo en cuanto está
    const run = new Uint32Array(65536);
    for (let x = 0; x < n; x++) { const { hist, first } = hists[x]; for (let k = 0; k < hist.length; k++) run[first+k] += hist[k]; }
    for (let k = 0, acc = 0; k < 65536; k++) { const t = run[k]; run[k] = acc; acc += t; }
    for (let x = 0; x < n; x++) {
      const { hist: off, first } = hists[x];
      for (let k = 0; k < off.length; k++) { const count = off[k]; off[k] = run[first+k]; run[first+k] += count; }
      ports[x].postMessage({ type: 'place', job, off, first }, [off.buffer]);
    }
  } else if (m.type === 'place') {
    positions[w] = m.pos;
    if (++replies < n) return;
    fases.push(performance.now() - t0);
    const order = new Int32Array(kept);
    for (let x = 0; x < n; x++) {
      const pos = positions[x];
      for (let i = 0; i < pos.length; i += 2) order[pos[i + 1]] = pos[i];
    }
    self.postMessage({ type: 'done', job, order, drawn: kept, mirados, fases: [...fases, performance.now() - t0] }, [order.buffer]);
  }
}
