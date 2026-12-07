// isla: coordina la ordenación repartida (ver parallel-sort.mjs). Habla con cada worker por su propio canal, así las tres
// fases van seguidas sin esperar a que el hilo principal termine su fotograma; al final junta el orden y lo devuelve.
let ports = [], slices = [], n = 0, job = 0, replies = 0, minAll = 0, maxAll = 0, hists = [], kept = 0, positions = [];

self.onmessage = ({ data: m }) => {
  if (m.type === 'ports') {
    ports = m.ports;
    n = ports.length;
    ports.forEach((p, w) => (p.onmessage = e => fromWorker(w, e.data)));
    return;
  }
  if (m.type === 'init') {
    // posiciones y alfa de todos los splats (x, y, z, a): cada worker se queda con su trozo
    const total = m.total, per = Math.ceil(total / n);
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
    replies = 0; minAll = Infinity; maxAll = -Infinity; hists = []; kept = 0; positions = [];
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
      ports[w].postMessage({ type: 'depth', job, view: m.view, cull: m.cull, useAlpha: m.useAlpha, segs, vals },
        segs ? [segs.buffer, vals.buffer] : []);
    }
  }
};

function fromWorker(w, m) {
  if (m.job !== job) return;
  if (m.type === 'depth') {
    if (m.min < minAll) minAll = m.min;
    if (m.max > maxAll) maxAll = m.max;
    if (++replies < n) return;
    replies = 0;
    for (const p of ports) p.postMessage({ type: 'hist', job, min: minAll, max: maxAll });
  } else if (m.type === 'hist') {
    hists[w] = m.hist;
    kept += m.kept;
    if (++replies < n) return;
    replies = 0;
    // dónde empieza cada tramo para cada worker: todo lo de tramos anteriores, más lo de workers anteriores en este tramo
    const offs = hists.map(() => new Uint32Array(65536));
    let acc = 0;
    for (let k = 0; k < 65536; k++)
      for (let x = 0; x < n; x++) {
        offs[x][k] = acc;
        acc += hists[x][k];
      }
    for (let x = 0; x < n; x++) ports[x].postMessage({ type: 'place', job, off: offs[x] }, [offs[x].buffer]);
  } else if (m.type === 'place') {
    positions[w] = m.pos;
    if (++replies < n) return;
    const order = new Int32Array(kept);
    for (let x = 0; x < n; x++) {
      const pos = positions[x], a = slices[x][0];
      for (let i = 0; i < pos.length; i++) if (pos[i] >= 0) order[pos[i]] = a + i;
    }
    self.postMessage({ type: 'done', job, order, drawn: kept }, [order.buffer]);
  }
}
