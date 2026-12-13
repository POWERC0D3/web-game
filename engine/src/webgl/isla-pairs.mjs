// El orden recibido es de atrás hacia delante. Una celda sólo propone
// candidatos: la memoria pertenece a dos índices de splat, nunca a la celda.
function color(a, b, t) {
  let rgb = 0;
  for (let s = 0; s < 24; s += 8) rgb |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return rgb;
}
export function createSplatPairs() {
  let grid = new Int32Array(0),
    prior = new Int32Array(0),
    base = 0,
    end = 0,
    ranks = new Int32Array(0),
    tick = 0;
  const pairs = new Map(),
    tint = new Map();
  return function update(d, count, order, camera, w, h) {
    if (ranks.length !== count) {
      ranks = new Int32Array(count);
      base = end = 0;
      pairs.clear();
    }
    tick++;
    tint.clear();
    const cols = Math.ceil(w / 3),
      rows = Math.ceil(h / 3),
      v = camera.view,
      f = (camera.projection[5] * h) / 2;
    if (grid.length < cols * rows) {
      grid = new Int32Array(cols * rows);
      prior = new Int32Array(cols * rows);
    }
    grid.fill(0);
    // Cada orden ocupa un intervalo distinto. No barrer millones de índices ocultos.
    if (end + order.length >= 2147483647) {
      ranks.fill(0);
      base = end = 0;
      pairs.clear();
    }
    const start = end;
    end += order.length;
    const ortho = camera.ortho;
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i],
        k = id * 16;
      if (d[k + 3] < 1 || (d[k + 11] & 0xf000f) !== 0 || d[k + 12] === -72) continue;
      const old = ranks[id];
      ranks[id] = start + i + 1;
      const x = d[k],
        y = d[k + 1],
        z = d[k + 2],
        depth = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
      if (depth <= 0) continue;
      const scale = ortho ? f : f / depth;
      const u = Math.floor((w / 2 + scale * (v[0] * x + v[4] * y + v[8] * z + v[12])) / 3);
      const b = Math.floor((h / 2 + scale * (v[1] * x + v[5] * y + v[9] * z + v[13])) / 3);
      if (u < 0 || u >= cols || b < 0 || b >= rows) continue;
      const cell = b * cols + u,
        front = grid[cell] - 1;
      if (front < 0) {
        grid[cell] = id + 1;
        prior[cell] = old;
        continue;
      }
      if (prior[cell] <= base || old <= prior[cell]) continue;
      const j = front * 16;
      if (d[j + 7] === d[k + 7]) continue;
      // Sólo centros próximos dentro de la escala de ambos elipsoides.
      const dist = (x - d[j]) ** 2 + (y - d[j + 1]) ** 2 + (z - d[j + 2]) ** 2;
      if (dist > d[k + 4] + d[k + 8] + d[k + 10] + d[j + 4] + d[j + 8] + d[j + 10]) continue;
      const a = Math.min(front, id),
        c = Math.max(front, id),
        key = a * count + c;
      if (!pairs.has(key) && pairs.size < 8192)
        pairs.set(key, {
          a,
          c,
          ax: d[a * 16],
          ay: d[a * 16 + 1],
          az: d[a * 16 + 2],
          cx: d[c * 16],
          cy: d[c * 16 + 1],
          cz: d[c * 16 + 2],
          front: id,
          time: tick,
          flips: 0,
          ca: d[a * 16 + 7],
          cc: d[c * 16 + 7]
        });
    }
    for (const [key, p] of pairs) {
      const { a, c, ca, cc } = p;
      if (
        ranks[a] <= start ||
        ranks[c] <= start ||
        p.ax !== d[a * 16] ||
        p.ay !== d[a * 16 + 1] ||
        p.az !== d[a * 16 + 2] ||
        p.cx !== d[c * 16] ||
        p.cy !== d[c * 16 + 1] ||
        p.cz !== d[c * 16 + 2] ||
        ca !== d[a * 16 + 7] ||
        cc !== d[c * 16 + 7] ||
        tick - p.time > 8
      ) {
        pairs.delete(key);
        continue;
      }
      const front = ranks[a] > ranks[c] ? a : c;
      if (front !== p.front) {
        if (!p.active && tick - p.time > 4) p.flips = 0;
        if (++p.flips >= 3 && !p.active) {
          p.active = true;
          p.t = +(p.front === c);
        }
        p.front = front;
        p.time = tick;
      }
      if (!p.active || tint.has(a) || tint.has(c) || tint.size >= 512) continue;
      // Ambos reciben el mismo tono durante el cruce. Una vez estable
      // el de delante llega a su color y el de atrás recupera el suyo.
      const age = tick - p.time,
        target = age < 2 ? 0.5 : +(front === c);
      p.t += Math.max(-0.2, Math.min(0.2, target - p.t));
      const restore = Math.max(0, (age - 4) / 4);
      tint.set(a, color(ca, cc, p.t * (front === a ? 1 : 1 - restore)));
      tint.set(c, color(ca, cc, 1 - (1 - p.t) * (front === c ? 1 : 1 - restore)));
    }
    base = start;
    return tint;
  };
}
