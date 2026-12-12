// modelos de vóxeles (rejilla de -5 a 4); cada función devuelve un color o nada
const VOX = (() => {
  const M = {},
    hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const make = fn => {
    const L = [],
      S = new Set();
    for (let x = -5; x < 5; x++)
      for (let y = -5; y < 5; y++)
        for (let z = -5; z < 5; z++) {
          const c = fn(x + 0.5, y + 0.5, z + 0.5);
          if (c) {
            L.push([x, y, z, hx(c)]);
            S.add(x + ',' + y + ',' + z);
          }
        }
    return L.map(([x, y, z, c]) => ({
      x: x + 0.5,
      y: y + 0.5,
      z: z + 0.5,
      c,
      f: [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ].filter(([a, b, d]) => !S.has(x + a + ',' + (y + b) + ',' + (z + d)))
    }));
  };
  const R = (x, y, z) => Math.hypot(x, y, z);
  M.red = make((x, y, z) => {
    const d = R(x, y, z);
    if (d < 3.1) return y > 1.2 && x < 0.5 ? '#ff9a86' : y < -1.4 ? '#b81d3c' : '#ff3b5c';
    if (
      Math.abs(y) < 0.6 &&
      ((Math.abs(z) < 0.6 && Math.abs(x) < 4.6) || (Math.abs(x) < 0.6 && Math.abs(z) < 4.6)) &&
      d < 4.6
    )
      return d > 3.9 ? '#fff0c8' : '#ff8a3a';
  });
  M.blue = make((x, y, z) => {
    const d = R(x, y, z);
    if (d < 2.3) return y > 0.8 && x < 0.5 ? '#b8c4ff' : '#4a5cff';
    const rr = Math.hypot(x, z);
    if (Math.abs(rr - 3.7) < 0.62 && Math.abs(y - 0.35 * x) < 0.62) return Math.atan2(z, x) > 0 ? '#2ec8ff' : '#9ff0ff';
  });
  M.purple = make((x, y, z) => {
    const d = R(x, y, z);
    if (d < 3.3) return y > 1.3 && x < 0.6 ? '#f0c8ff' : y < -1.2 ? '#5a2280' : '#a84af0';
    const rr = Math.hypot(x, z);
    if (Math.abs(rr - 4.3) < 0.55 && Math.abs(y + 0.4 * z) < 0.6) return Math.atan2(z, x) > 1 ? '#ffffff' : '#ff50d8';
  });
  M.slash = make((x, y, z) => {
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x),
      aa = Math.abs(a) / 1.95;
    if (aa > 1 || Math.abs(z) > 0.7) return;
    if (r > 2.2 && r < 4.4 - 1.5 * aa) return aa > 0.7 ? '#5ee6ff' : aa > 0.35 ? '#c8f8ff' : '#ffffff';
  });
  M.vortex = make((x, y, z) => {
    if (y < -4.2 || y > 4) return;
    const Rr = 0.7 + (y + 4.2) * 0.42,
      rr = Math.hypot(x, z);
    if (Math.abs(rr - Rr) > 0.6) return;
    const a = (((Math.atan2(z, x) + y * 0.95) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (a > 4.4) return;
    return y > 1.5 ? '#ffffff' : y > -1 ? '#d8c0ff' : '#9a7ce0';
  });
  M.dash = make((x, y, z) => {
    if (Math.abs(z) > 0.9 || Math.abs(y) > 3.3) return;
    for (const [c0, col] of [
      [3.6, '#ffcc55'],
      [0.6, '#ff9a3a'],
      [-2.4, '#c8642a']
    ])
      if (Math.abs(x - (c0 - Math.abs(y) * 0.95)) < 0.75) return col;
  });
  M.roll = make((x, y, z) => {
    if (Math.abs(z) > 0.8) return;
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x);
    if (Math.hypot(x - 2.2, y - 2.6) < 1.25 && y > 1.9) return '#ffffff';
    if (Math.abs(r - 3.1) < 0.7 && !(a > 0.45 && a < 1.15)) return a < -1.5 ? '#2ab8a0' : '#5ee6ff';
  });
  // retratos de personajes (figuritas de vóxeles)
  const fig = (body, head, extra) =>
    make((x, y, z) => {
      const e = extra && extra(x, y, z);
      if (e) return e;
      const h = head(x, y, z);
      if (h) return h;
      return body(x, y, z);
    });
  const elip = (x, y, z, cx, cy, cz, rx, ry, rz) =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1;
  M.char_mago = fig(
    (x, y, z) => {
      if (y < 0.5 && Math.hypot(x, z) < 2.6 - (y + 4) * 0.25) return y < -2 ? '#2d47b0' : '#4f75e0';
      if (z < -1.4 && z > -2.2 && y < 0.5 && y > -3.5 && Math.abs(x) < 1.8) return '#9a2235';
    },
    (x, y, z) => {
      if (elip(x, y, z, 0, 2.2, 0, 2, 1.8, 1.9))
        return z > 1.3 && y < 2.6 && y > 1.6 && Math.abs(x) < 1.2
          ? Math.abs(Math.abs(x) - 0.6) < 0.35 && y > 1.9 && y < 2.4
            ? '#ffe94a'
            : '#0c0914'
          : '#2d47b0';
      if (Math.hypot(x, z + 0.8 + (y - 3) * 0.6) < 1.1 - (y - 3) * 0.3 && y > 3 && y < 4.6) return '#4f75e0';
    }
  );
  M.char_kitsune = fig(
    (x, y, z) => {
      if (y < 0.4 && Math.hypot(x, z) < 2.4 - (y + 4) * 0.22) return '#e8e2ff';
      if (elip(x, y, z, 0, -1.6, -2.8, 0.9, 0.9, 1.6)) return z < -3.6 ? '#f8823a' : '#ffffff';
    },
    (x, y, z) => {
      if (elip(x, y, z, 0, 1.9, 0.2, 1.9, 1.7, 1.8))
        return z > 1.4 && Math.abs(Math.abs(x) - 0.7) < 0.35 && y > 1.9 && y < 2.4 ? '#5ee6ff' : '#ffffff';
      for (const sx of [-1, 1])
        if (Math.abs(x - sx * 1.1) < 0.9 - (y - 3.2) * 0.45 && y > 3.2 && y < 4.8 && Math.abs(z) < 0.5)
          return y > 4 ? '#f8823a' : '#ffa83e';
    }
  );
  M.char_caballero = fig(
    (x, y, z) => {
      if (y < 0.6 && Math.abs(x) < 2.2 && Math.abs(z) < 1.8) return y < -3 ? '#3e375c' : '#857ea6';
      if (z < -1.8 && z > -2.4 && y < 0.4 && y > -3 && Math.abs(x) < 1.7) return '#9a2235';
    },
    (x, y, z) => {
      if (Math.abs(x) < 1.8 && y > 0.6 && y < 3.6 && Math.abs(z) < 1.8)
        return z > 1.2 && y > 1.8 && y < 2.4 ? (Math.abs(x) < 1.2 ? '#ffc04a' : '#0c0914') : '#6a628c';
      if (Math.abs(x) < 0.4 && y > 3.6 && y < 4.8 && z < 0.5 - (y - 3.6) * 0.8 && z > -0.5 - (y - 3.6) * 0.8)
        return '#d84348';
    }
  );
  M.char_seta = fig(
    (x, y, z) => {
      if (y < 0.8 && Math.hypot(x, z) < 1.9) return '#ffc070';
    },
    (x, y, z) => {
      if (elip(x, y, z, 0, 1.6, 0.3, 1.6, 1.3, 1.5))
        return z > 1.3 && Math.abs(Math.abs(x) - 0.6) < 0.35 && y > 1.4 && y < 2 ? '#0c0914' : '#ffc070';
      if (elip(x, y, z, 0, 3.4, 0, 3.6, 1.6, 3.6) && y > 2.6) {
        const d = Math.sin(x * 1.7) * Math.sin(z * 1.9) * Math.sin(y * 2.1);
        return d > 0.45 ? '#ffffff' : '#c4204a';
      }
    }
  );
  M.char_bruja = fig(
    (x, y, z) => {
      if (y < 0.6 && Math.hypot(x, z) < 2.6 - (y + 4.5) * 0.3) return y < -2 ? '#15121f' : '#221d33';
    },
    (x, y, z) => {
      if (elip(x, y, z, 0, 1.6, 0.2, 1.6, 1.5, 1.5))
        return z > 1.2 && Math.abs(Math.abs(x) - 0.6) < 0.3 && y > 1.5 && y < 2 ? '#ff50d8' : '#15121f';
      if (y > 2.8 && y < 3.3 && Math.hypot(x, z) < 3.1)
        return Math.hypot(x, z) < 1.6 && y > 3.1 ? '#ffc04a' : '#4a0c3a';
      const cx = (y - 3.3) * 0.35,
        cz = -(y - 3.3) * 0.25;
      if (y > 3.3 && y < 6 && Math.hypot(x - cx, z - cz) < 1.5 - (y - 3.3) * 0.5) return '#6a2a8a';
    }
  );
  M.char_rana = fig(
    (x, y, z) => {
      if (y < 0.4 && Math.hypot(x, z) < 2.6 - (y + 4) * 0.22) return '#ffcc55';
      if (z < -1.8 && z > -3 && y < 0.2 && y > -2.4 && Math.abs(x) < 1.3) return '#9a5a32';
    },
    (x, y, z) => {
      for (const sx of [-1, 1]) {
        if (elip(x, y, z, sx * 1.1, 3.1, 0.9, 0.75, 0.75, 0.75))
          return z > 1.4 && Math.abs(x - sx * 1.1) < 0.35 ? '#0c0914' : '#ffffff';
      }
      if (elip(x, y, z, 0, 1.8, 0.3, 2.2, 1.5, 1.9)) return z > 1.5 && y < 1.5 && y > 1.1 ? '#15121f' : '#24c55a';
      if (elip(x, y, z, 0, 2.3, -0.8, 2.2, 1.4, 1.6) && z < -0.3) return '#ffcc55';
    }
  );
  M.blink = make((x, y, z) => {
    const d = Math.abs(x) + Math.abs(y) * 0.8 + Math.abs(z);
    if (d < 3.6) return y > 0.5 ? '#f0c8ff' : d > 2.6 ? '#a84af0' : '#d890ff';
  });
  M.comet = make((x, y, z) => {
    const d = R(x - 1.6, y + 1.6, z);
    if (d < 1.9) return d < 1.1 ? '#fff4c0' : '#ffcc55';
    const t = -(x - 1.6) * 0.7 + (y + 1.6) * 0.7,
      q = Math.hypot((x - 1.6) * 0.7 + (y + 1.6) * 0.7, z);
    if (t > 0.5 && t < 5.2 && q < 1.6 - t * 0.28) return t < 2.4 ? '#ff9a3a' : '#e0503a';
  });
  M.ascend = make((x, y, z) => {
    if (Math.abs(z) > 0.8) return;
    if (y > 0.5 && Math.abs(x) < (4.2 - y) * 0.95 && y < 4.2) return '#ffffff';
    if (y <= 0.5 && y > -3.2 && Math.abs(x) < 0.9) return '#c8f8ff';
    if (y < -3 && Math.abs(Math.hypot(x, z * 3) - 2.6) < 0.6) return '#9ff0ff';
  });
  M.shadow = make((x, y, z) => {
    const d = R(x, y * 0.85, z),
      d2 = R(x - 1.3, y * 0.85 - 0.6, z - 0.6);
    if (d < 3.3 && d2 > 2.6) return y > 0.8 ? '#7a6aa8' : '#3a2e5c';
  });
  M.backflip = make((x, y, z) => {
    if (Math.abs(z) > 0.8) return;
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x);
    if (Math.hypot(x + 2.2, y - 2.6) < 1.25 && y > 1.9) return '#ffffff';
    if (Math.abs(r - 3.1) < 0.7 && !(a > 2.0 && a < 2.7)) return a > 0 ? '#ffd98a' : '#e0a040';
  });
  M.bolt = make((x, y, z) => {
    if (Math.abs(z) > 0.7) return;
    const pts = [
      [-1.2, 4],
      [1.4, 0.8],
      [-0.6, 0.6],
      [1.6, -4]
    ];
    for (let k = 0; k < 3; k++) {
      const [ax, ay] = pts[k],
        [bx, by] = pts[k + 1],
        dx = bx - ax,
        dy = by - ay,
        u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      if (Math.hypot(x - ax - dx * u, y - ay - dy * u) < 0.85) return k === 1 ? '#ffffff' : '#9ff0ff';
    }
  });
  M.arcane = make((x, y, z) => {
    for (const [cx, cy, cz, rr2] of [
      [-2.2, -1, 0, 1.5],
      [1.9, -1.4, 0.6, 1.4],
      [0, 2, -0.4, 1.7]
    ]) {
      const d = R(x - cx, y - cy, z - cz);
      if (d < rr2) return d < rr2 * 0.55 ? '#ffffff' : '#ff50d8';
    }
  });
  M.barrier = make((x, y, z) => {
    const d = R(x, y, z);
    if (Math.abs(d - 3.6) < 0.5 && y > -1.5) {
      const a = Math.atan2(z, x),
        h = (Math.floor(a * 2.2) + Math.floor(y * 0.9)) % 2;
      return h ? '#5ee6ff' : '#c8f8ff';
    }
    if (y < -1.5 && y > -2.4 && Math.hypot(x, z) < 3.4) return '#2a5a8a';
  });
  M.frost = make((x, y, z) => {
    if (Math.abs(z) > 0.7) return;
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x),
      arm = Math.abs(((((a / (Math.PI / 3)) % 1) + 1) % 1) - 0.5) * 2;
    if (r < 4.4 && (1 - arm) * r < 0.75) return r > 3 ? '#ffffff' : '#9ff0ff';
    if (r < 1.2) return '#ffffff';
    if (r > 2 && r < 3.2 && Math.abs(((((a / (Math.PI / 3) + 0.5) % 1) + 1) % 1) - 0.5) < 0.12) return '#c8f8ff';
  });
  M.meteor = make((x, y, z) => {
    const d = R(x + 0.8, y + 0.8, z);
    if (d < 2.4) return d > 1.8 ? '#5a4a6a' : '#7a6a8a';
    const t = (x + 0.8) * 0.7 + (y + 0.8) * 0.7,
      q = Math.hypot(-(x + 0.8) * 0.7 + (y + 0.8) * 0.7, z);
    if (t > 1.5 && t < 6 && q < 2.4 - t * 0.35) return t < 3 ? '#ffcc55' : '#ff7a3a';
  });
  M.geyser = make((x, y, z) => {
    const r = Math.hypot(x, z);
    if (y < -3.4 && r < 3) return '#3a5a7a';
    if (r < 1.3 - (y + 3.5) * 0.05 && y < 3.6) return r < 0.6 ? '#ffffff' : '#5ee6ff';
    if (y > 2.4 && Math.abs(r - (y - 1.5)) < 0.5) return '#c8f8ff';
  });
  M.storm = make((x, y, z) => {
    const c = R(x * 0.7, (y - 2) * 1.4, z);
    if (c < 2.9) return y > 2.6 ? '#b8b0d8' : '#6a6290';
    if (Math.abs(z) < 0.6 && y < 0.5 && y > -4.5) {
      const px = 0.6 * Math.sin(y * 1.6);
      if (Math.abs(x - px) < 0.6) return '#ffe680';
    }
  });
  M.phoenix = make((x, y, z) => {
    if (Math.abs(z) > 0.7 && !(Math.abs(x) < 1 && Math.abs(z) < 1.2)) return;
    const ax = Math.abs(x);
    if (R(x, y, z) < 1.2) return '#ffcc55';
    if (ax > 0.8 && ax < 4.6 && y > -0.5 + (ax - 0.8) * 0.1 && y < 0.5 + Math.sin(ax * 0.9) * 2.2)
      return y > 1.2 ? '#ffcc55' : ax > 3 ? '#e0503a' : '#ff9a3a';
    if (y < -1 && y > -4 && Math.abs(x) < 0.6 - (y + 1) * 0.15) return '#ff7a3a';
  });
  M.grapple = make((x, y, z) => {
    if (Math.abs(z) > 0.7) return;
    const t = (x + 4) / 8,
      cy = Math.sin(t * Math.PI) * 1.6 - 1.8 + Math.sin(t * 12) * 0.35;
    if (t >= 0 && t <= 1 && Math.abs(y - cy) < 0.6)
      return t > 0.85 ? '#ffcc55' : Math.floor(t * 9) % 2 ? '#3cdb6e' : '#24c55a';
    if (R(x - 3.6, y - 1.8, z) < 0.9) return '#ffd98a';
    if (y > 1 && Math.abs(x + 2.5) < 0.5 && y < 2.4 && t < 0.3) return '#3cdb6e';
  });
  M.dragon = make((x, y, z) => {
    const t = (x + 3.5) / 7.5;
    if (t < 0 || t > 1) return;
    const r = 0.4 + t * 2.6,
      q = Math.hypot(y, z);
    if (q < r * (0.8 + 0.2 * Math.sin(x * 3 + z)))
      return q < r * 0.35 ? '#fff4c0' : q < r * 0.65 ? '#ffcc55' : '#ff7a3a';
  });
  M.boomerang = make((x, y, z) => {
    if (Math.abs(z) > 0.6) return;
    for (const a of [0.35, 2.45]) {
      const dx = Math.cos(a),
        dy = Math.sin(a),
        u = x * dx + y * dy,
        v = -x * dy + y * dx;
      if (u > -0.6 && u < 4 && Math.abs(v - u * u * 0.06) < 0.85 - u * 0.12) return u > 3 ? '#ffffff' : '#5ee6ff';
    }
    if (R(x, y, 0) < 1) return '#2ec8ff';
  });
  M.stars = make((x, y, z) => {
    if (Math.abs(z) > 0.7) return;
    for (const [cx, cy, r] of [
      [-2, 1.5, 1.4],
      [1.8, 2.2, 1.1],
      [0.6, -1.8, 1.6]
    ]) {
      const a = Math.atan2(y - cy, x - cx),
        rr = Math.hypot(x - cx, y - cy),
        star = r * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3));
      if (rr < star) return rr < r * 0.35 ? '#ffffff' : '#ffe94a';
    }
  });
  M.singularity = make((x, y, z) => {
    const d = R(x, y, z);
    if (d < 2) return '#0c0914';
    const rr = Math.hypot(x, z);
    if (Math.abs(y + x * 0.25) < 0.55 && rr > 2.2 && rr < 4.6) {
      const a = Math.atan2(z, x);
      return Math.sin(a * 3 + rr) > 0 ? '#b04eff' : '#ff50d8';
    }
    if (d < 2.6) return '#6a2a8a';
  });
  M.fireball = make((x, y, z) => {
    const d = R(x - 1.2, y - 0.6, z);
    if (d < 2.2) return d < 1.1 ? '#fff4c0' : d < 1.7 ? '#ffcc55' : '#ff7a3a';
    const t = -(x - 1.2) * 0.8 - (y - 0.6) * 0.6;
    if (t > 1.6 && t < 5.4 && Math.hypot((x - 1.2) * 0.6 - (y - 0.6) * 0.8, z) < 1.9 - t * 0.33)
      return t < 3 ? '#ff7a3a' : '#c4204a';
  });
  M.roots = make((x, y, z) => {
    if (y < -3.2) return Math.hypot(x, z) < 4 ? '#45281a' : undefined;
    for (const [cx, cz, h] of [
      [-2, 0.5, 3.4],
      [0.6, -1, 4.4],
      [2.4, 1.2, 2.6]
    ]) {
      const yy = y + 3.2,
        ox = cx + Math.sin(yy * 1.1) * 0.5;
      if (yy > 0 && yy < h && Math.hypot(x - ox, z - cz) < 0.8 - yy * 0.13) return yy > h - 1 ? '#3cdb6e' : '#9a5a32';
    }
  });
  M.frostnova = make((x, y, z) => {
    const rr = Math.hypot(x, z);
    if (Math.abs(y) < 0.6 && rr > 2.8 && rr < 4.4) {
      const a = Math.atan2(z, x);
      return Math.cos(a * 8) > 0.3 ? '#ffffff' : '#9ff0ff';
    }
    if (Math.abs(y) < 0.6 && rr < 1.2) return '#5ee6ff';
    if (rr < 0.6 && Math.abs(y) < 2.4) return '#c8f8ff';
  });
  M.leafstorm = make((x, y, z) => {
    if (y < -4 || y > 4) return;
    const R2 = 0.6 + (y + 4) * 0.4,
      rr = Math.hypot(x, z);
    if (Math.abs(rr - R2) > 0.55) return;
    const a = (((Math.atan2(z, x) + y * 1.1) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (a > 3.6) return;
    return a < 1.2 ? '#ffcc55' : a < 2.4 ? '#3cdb6e' : '#24c55a';
  });
  M.char_golem = fig(
    (x, y, z) => {
      if (y < 0.6 && Math.abs(x) < 2.6 && Math.abs(z) < 2) {
        const crack = Math.abs(Math.sin(x * 2.3 + y * 1.7)) < 0.18 && z > 1.4;
        return crack ? '#ffaf2e' : y < -2 ? '#221d33' : '#3e375c';
      }
    },
    (x, y, z) => {
      if (Math.abs(x) < 1.6 && y > 0.6 && y < 2.8 && Math.abs(z) < 1.5)
        return z > 1 && y > 1.4 && y < 2 && Math.abs(Math.abs(x) - 0.6) < 0.35 ? '#ffaf2e' : '#2f2847';
      for (const sx of [-1, 1])
        if (Math.abs(x - sx * 1.1) < 0.45 && y > 2.8 && y < 3.8 + 0 && Math.abs(z) < 0.45) return '#524a73';
    }
  );
  M.char_polilla = fig(
    (x, y, z) => {
      if (y < 0.4 && Math.hypot(x, z) < 2.2 - (y + 4) * 0.16) return '#d8cdff';
      if (z < -0.9 && z > -1.7) {
        const ax = Math.abs(x);
        if (elip(ax, y, 0, 2.4, 0.2, 0, 1.6, 1.7, 9) || elip(ax, y, 0, 1.8, -2.2, 0, 1.1, 1.1, 9))
          return Math.hypot(ax - 2.5, y - 0.3) < 0.6 ? '#ff4fd8' : y > -1.2 ? '#b88ae8' : '#8a5fd0';
      }
    },
    (x, y, z) => {
      if (elip(x, y, z, 0, 1.9, 0.2, 1.7, 1.6, 1.6))
        return z > 1.2 && Math.abs(Math.abs(x) - 0.7) < 0.45 && y > 1.6 && y < 2.4 ? '#0c0914' : '#ffffff';
      for (const sx of [-1, 1]) {
        const t = y - 3.2;
        if (t > 0 && t < 1.8 && Math.abs(x - sx * (0.7 + t * 0.6)) < 0.35 && Math.abs(z) < 0.4)
          return t > 1.3 ? '#ffd98a' : '#857ea6';
      }
    }
  );
  return M;
})();
function drawVox(ctx, model, ang, tilt = -0.42) {
  const W = ctx.canvas.width,
    sc = W / 11.5,
    cx = W / 2,
    cy = W / 2 + W * 0.02,
    ca = Math.cos(ang),
    sa = Math.sin(ang),
    ct = Math.cos(tilt),
    st = Math.sin(tilt);
  const rot = (x, y, z) => {
    const x1 = x * ca + z * sa,
      z1 = -x * sa + z * ca;
    return [x1, y * ct - z1 * st, y * st + z1 * ct];
  };
  const L = [-0.45, 0.75, -0.5],
    ll = Math.hypot(...L);
  ctx.clearRect(0, 0, W, W);
  const items = model
    .map(v => {
      const r = rot(v.x, v.y, v.z);
      return { v, z: r[2] };
    })
    .sort((a, b) => b.z - a.z);
  for (const { v } of items)
    for (const n of v.f) {
      const rn = rot(n[0], n[1], n[2]);
      if (rn[2] > 0.02) continue;
      const u = n[0] ? [0, 1, 0] : [1, 0, 0],
        w = n[2] ? [0, 1, 0] : [0, 0, 1],
        c = [v.x + n[0] * 0.5, v.y + n[1] * 0.5, v.z + n[2] * 0.5];
      const u2 = n[1] ? [1, 0, 0] : u,
        w2 = n[1] ? [0, 0, 1] : w;
      const corner = (a, b) => {
        const r = rot(
          c[0] + (u2[0] * a + w2[0] * b) * 0.5,
          c[1] + (u2[1] * a + w2[1] * b) * 0.5,
          c[2] + (u2[2] * a + w2[2] * b) * 0.5
        );
        return [cx + r[0] * sc, cy - r[1] * sc];
      };
      const b = 0.42 + 0.58 * Math.max(0, (rn[0] * L[0] + rn[1] * L[1] + rn[2] * L[2]) / ll),
        col = v.c;
      ctx.fillStyle = `rgb(${Math.min(255, col[0] * b) | 0},${Math.min(255, col[1] * b) | 0},${Math.min(255, col[2] * b) | 0})`;
      const p1 = corner(-1, -1),
        p2 = corner(1, -1),
        p3 = corner(1, 1),
        p4 = corner(-1, 1);
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.lineTo(p4[0], p4[1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = Math.max(1, W / 180);
      ctx.stroke();
    }
}

// Lumbre: una vista siempre sale del modelo de vóxeles, nunca de girar el
// fotograma previo. En las tarjetas, 26 píxeles de arte se muestran a 52.
const VOX_HOJAS = new Map(),
  VOX_ULTIMO = new WeakMap();
function voxIndice(ang, n) {
  return ((Math.round((ang * n) / TAU) % n) + n) % n;
}
function voxLienzo(lado) {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  return c.getContext('2d', { willReadFrequently: true });
}
// Una única silueta rodea la proyección completa. Alfa binaria para evitar
// bordes borrosos. Nunca se amplía el contorno recién añadido.
function voxRecortar(datos, n) {
  for (let i = 3; i < datos.length; i += 4) datos[i] = datos[i] >= 128 ? 255 : 0;
  for (let i = 3; i < datos.length; i += 4) {
    if (datos[i]) continue;
    const x = (i >> 2) % n;
    if (
      (x > 0 && datos[i - 4] === 255) ||
      (x < n - 1 && datos[i + 4] === 255) ||
      datos[i - 4 * n] === 255 ||
      datos[i + 4 * n] === 255
    ) {
      datos[i - 3] = 21;
      datos[i - 2] = 22;
      datos[i - 1] = 43;
      datos[i] = 1;
    }
  }
  for (let i = 3; i < datos.length; i += 4) if (datos[i] === 1) datos[i] = 255;
}
function voxVista(ctx, model, ang, tilt = -0.42) {
  if (!LUMBRE.on) {
    VOX_ULTIMO.delete(ctx);
    drawVox(ctx, model, ang, tilt);
    return;
  }
  const tarjeta = ctx.canvas.width === 104,
    lado = tarjeta ? 26 : 75,
    pasos = tarjeta ? 80 : 144;
  const indice = voxIndice(ang, pasos),
    prev = VOX_ULTIMO.get(ctx);
  if (prev?.model === model && prev.indice === indice && prev.tilt === tilt) return;
  // Solo las tarjetas reutilizan la vuelta entera. La vista ampliada
  // conserva un fotograma. Ambas usan la misma rejilla de píxeles al volver.
  let hoja = VOX_HOJAS.get(model);
  if (tarjeta && (!hoja || hoja.tilt !== tilt)) {
    if (VOX_HOJAS.size >= 40) VOX_HOJAS.delete(VOX_HOJAS.keys().next().value);
    const atlas = document.createElement('canvas');
    atlas.width = 10 * lado;
    atlas.height = 8 * lado;
    hoja = { tilt, ctx: atlas.getContext('2d'), listos: new Uint8Array(pasos) };
    VOX_HOJAS.set(model, hoja);
  }
  const x = tarjeta ? (indice % 10) * lado : 0,
    y = tarjeta ? Math.floor(indice / 10) * lado : 0;
  const tmp = prev?.tmp ?? voxLienzo(lado);
  if (!tarjeta || !hoja.listos[indice]) {
    drawVox(tmp, model, (indice * TAU) / pasos, tilt);
    const img = tmp.getImageData(0, 0, lado, lado);
    voxRecortar(img.data, lado);
    if (tarjeta) {
      hoja.ctx.putImageData(img, x, y);
      hoja.listos[indice] = 1;
    } else tmp.putImageData(img, 0, 0);
  }
  const W = ctx.canvas.width;
  ctx.clearRect(0, 0, W, W);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tarjeta ? hoja.ctx.canvas : tmp.canvas, x, y, lado, lado, 0, 0, W, W);
  VOX_ULTIMO.set(ctx, { model, indice, tilt, tmp });
}
