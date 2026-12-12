// isla: la ordenación de splats repartida entre varios workers (uno por núcleo libre), fuera del hilo principal.
// Mismo resultado que createDepthSorter (view.mjs) para un mundo sin instancias, splats que se muevan solos ni huesos:
//   1. cada worker calcula la profundidad y el recorte de su trozo, y su mínimo y máximo
//   2. con el mínimo y el máximo de todos, cada uno cuenta cuántos de sus splats caen en cada uno de los 65.536 tramos
//   3. el coordinador suma los recuentos: cada worker recibe dónde empieza cada tramo para él y coloca sus splats
//   4. el coordinador junta el orden (order[sitio] = splat) y lo manda aquí.
// Las fases las lleva el coordinador (parallel-sort-coordinator.mjs) hablando con cada worker por su canal, sin pasar
// por aquí: el hilo principal solo manda la cámara y lo que ha cambiado, y recibe el orden hecho uno o dos fotogramas
// después (como ya pasaba al reutilizar el orden). Las posiciones viajan una vez al empezar; luego, solo las filas
// de 512 splats que el juego marca como cambiadas.
const ROW = 512;

export function parallelSortWorkers() {
  if (typeof Worker !== 'function' || typeof MessageChannel !== 'function' || typeof navigator === 'undefined') return 0;
  const cores = navigator.hardwareConcurrency || 4;
  return Math.max(2, Math.min(12, cores - 2)); // deja libres el hilo principal y el del navegador; más de 12 no compensa
}

export function createParallelSorter(count = parallelSortWorkers()) {
  const workers = [];
  let coordinator;
  try {
    coordinator = new Worker(new URL('./parallel-sort-coordinator.mjs', import.meta.url), { type: 'module' });
    const url = new URL('./parallel-sort-worker.mjs', import.meta.url), ports = [];
    for (let w = 0; w < count; w++) {
      const worker = new Worker(url, { type: 'module' }), ch = new MessageChannel();
      worker.postMessage({ type: 'port', port: ch.port2 }, [ch.port2]);
      ports.push(ch.port1);
      workers.push(worker);
    }
    coordinator.postMessage({ type: 'ports', ports }, ports);
  } catch (error) {
    coordinator?.terminate();
    for (const w of workers) w.terminate();
    return null;
  }
  let data = null, total = 0, dirty = null, anyDirty = false, job = 0, busy = false, failed = false, ready = null, started = 0;
  const stats = { workers: count, jobs: 0, lastMs: 0, mirados: 0 };
  coordinator.onmessage = ({ data: m }) => {
    if (m.type !== 'done' || m.job !== job) return;
    ready = { order: m.order, drawn: m.drawn, job };
    busy = false;
    stats.jobs++;
    stats.lastMs = performance.now() - started;
    stats.mirados = m.mirados || 0;
    stats.fases = m.fases;
  };
  const fail = () => { failed = true; busy = false; };
  coordinator.onerror = fail;
  for (const w of workers) w.onerror = fail;

  function init(world) {
    data = world.data;
    total = world.count;
    const xyza = new Float32Array(total * 4);
    for (let i = 0, s = 0, o = 0; i < total; i++, s += 16, o += 4) {
      xyza[o] = data[s]; xyza[o + 1] = data[s + 1]; xyza[o + 2] = data[s + 2]; xyza[o + 3] = data[s + 3];
    }
    coordinator.postMessage({ type: 'init', total, xyza }, [xyza.buffer]);
    dirty = new Uint8Array(Math.ceil(total / ROW) + 1);
    anyDirty = false;
  }
  // las filas cambiadas, ya copiadas: [inicio, cuántos, …] y los valores x, y, z, alfa seguidos
  function updates() {
    const segs = [];
    let size = 0;
    for (let r = 0; r < dirty.length; r++) {
      if (!dirty[r]) continue;
      const s = r * ROW, e = Math.min(total, s + ROW);
      if (e <= s) continue;
      if (segs.length && segs[segs.length - 2] + segs[segs.length - 1] === s) segs[segs.length - 1] += e - s;
      else segs.push(s, e - s);
      size += e - s;
    }
    const vals = new Float32Array(size * 4);
    for (let k = 0, v = 0; k < segs.length; k += 2)
      for (let i = segs[k], end = segs[k] + segs[k + 1], s = i * 16; i < end; i++, s += 16, v += 4) {
        vals[v] = data[s]; vals[v + 1] = data[s + 1]; vals[v + 2] = data[s + 2]; vals[v + 3] = data[s + 3];
      }
    dirty.fill(0);
    anyDirty = false;
    return { segs: Int32Array.from(segs), vals };
  }

  return {
    stats,
    get busy() { return busy; },
    get failed() { return failed; },
    // cada fotograma: qué filas han cambiado (aunque no se ordene en este)
    note(world, changedRows, isNew) {
      if (!dirty || world.data !== data || world.count !== total || isNew) {
        // otro mundo (o el mismo rehecho): lo que estuviera en marcha ya no vale; se empieza de cero en el siguiente start
        data = null; ready = null; job++; busy = false;
        return;
      }
      if (changedRows) for (const r of changedRows) if (r < dirty.length) { dirty[r] = 1; anyDirty = true; }
    },
    // el último orden terminado, una sola vez
    take() { const r = ready; ready = null; return r; },
    // olvidar lo que tienen los workers (y lo que esté en marcha): el siguiente start manda todo otra vez
    reset() { data = null; ready = null; job++; busy = false; },
    // fija (isla): 1 = clave fija por distancia a la cámara (ver parallel-sort-worker.mjs); 0 = la de siempre
    start(world, view, cull, useAlpha, fija = 0) {
      if (busy || failed) return false;
      if (world.data !== data || world.count !== total) init(world);
      busy = true;
      job++;
      started = performance.now();
      const v = [view[2], view[6], view[10], view[14], view[0], view[4], view[8], view[12], view[1], view[5], view[9], view[13]];
      const c = cull ? { tx: cull.tx, ty: cull.ty, mg: cull.mg, hx: cull.hx, hz: cull.hz, r2: cull.r2, ranges: cull.ranges, islets: cull.islets, main: cull.main } : null;
      const u = anyDirty ? updates() : null;
      coordinator.postMessage({ type: 'job', job, view: v, cull: c, useAlpha, fija, segs: u?.segs, vals: u?.vals },
        u ? [u.segs.buffer, u.vals.buffer] : []);
      return true;
    },
    dispose() { coordinator.terminate(); for (const x of workers) x.terminate(); }
  };
}
