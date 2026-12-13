/* bioma bajo los pies, altura del suelo y colisiones con muros, columnas y objetos */
function biomeAt(x, z) {
  for (const [ix, iz, r, iy, th] of ISLETS)
    if (Math.hypot(x - ix, z - iz) < r * 1.05 && !ISLA_PROPIA.bloqueados.has(th)) return ISLE_NAME[th];
  if (!inIsland(x, z, 1.0)) return 'Cielo abierto';
  if (inChapel(x, z, 0.3)) return 'Capilla en ruinas';
  if (Math.hypot(x - TESS_O[0], z - TESS_O[2]) < 2.2) return 'Santuario';
  if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 0.6) return 'Estanque';
  if (river(x, z).e < 1.7) return 'Ribera del río';
  if (TREES.some(([a, b, sc]) => Math.hypot(x - a, z - b) < 1.4 * sc)) return 'Pinar';
  return 'Prado';
}
// el suelo: el del sitio y, si hay alguna entidad más alta debajo (encima de una roca…), esa
function groundAt(x, z, y) {
  const b = sueloSitio(x, z, y),
    e = ENTS.size ? entSuelo(x, z, y) : null;
  const suelo = e === null ? b : b === null ? e : Math.max(b, e);
  if (ZONA.actual !== 'huerto') return suelo;
  const mano = manoPiso(ARTE.mapas.huerto.apoyo, x, z);
  return mano !== null && mano <= y + 0.36 ? Math.max(mano, suelo ?? -Infinity) : suelo;
}
function sueloSitio(x, z, y) {
  if (enPrueba(x, z)) return sueloPrueba(x, z, y);
  const T = TERRENOS.length ? terrenoEn(x, z) : null;
  if (T) return terrenoSuelo(T, x, z, y);
  if (TERRENOS.length && terrenoEsperando(x, z)) return y; // (sus datos aún se leen: se espera ahí, sin caer)
  let top = null;
  for (const c of COLL) {
    if (c.top > 8 || y < c.top - 0.35) continue;
    const inside = c.c
      ? Math.hypot(x - c.c[0], z - c.c[1]) < c.c[2] * 0.9
      : x > c.box[0] && x < c.box[1] && z > c.box[2] && z < c.box[3];
    if (inside && (top === null || c.top > top)) top = c.top;
  }
  if (top !== null) return top;
  if (inIsland(x, z, 0.985)) {
    const f = inChapel(x, z)
      ? GY + 0.05
      : inWater(x, z)
        ? Math.hypot(x - POND[0], z - POND[1]) < POND[2] * 0.75
          ? GY - 0.34
          : GY - 0.17
        : GY;
    if (y > f - 0.35) return f;
  }
  for (const [ix, iz, r, iy, th] of ISLETS)
    if (Math.hypot(x - ix, z - iz) < r * 0.93 && y > iy - 0.35 && !ISLA_PROPIA.bloqueados.has(th))
      return iy - (th === 'agua' && inLagoon(x, z) ? 0.17 : th === 'barro' && inMud(x, z) ? 0.05 : 0);
  return null;
}
function collide(nx, nz) {
  [nx, nz] = chocarSitio(nx, nz);
  if (ZONA.actual === 'huerto' && ARTE.mapas.huerto.apoyo) {
    const alto = (x, z) => (manoPiso(ARTE.mapas.huerto.apoyo, x, z) ?? -Infinity) > hero.y + 0.36;
    if (alto(nx, nz) && !alto(hero.x, hero.z)) {
      if (!alto(hero.x, nz)) nx = hero.x;
      else if (!alto(nx, hero.z)) nz = hero.z;
      else return [hero.x, hero.z];
    }
  }
  return ENTS.size ? entChocar(nx, nz, hero.y) : [nx, nz];
}
function chocarSitio(nx, nz) {
  if (enPrueba(nx, nz)) return chocarPrueba(nx, nz);
  const T = TERRENOS.length ? terrenoEn(nx, nz) : null;
  if (T) return terrenoChocar(T, nx, nz);
  const r = 0.14;
  for (const c of COLL) {
    if (hero.y >= c.top - 0.04) continue; // por encima del objeto: no choca (y puedes estar de pie encima)
    if (c.c) {
      const dx = nx - c.c[0],
        dz = nz - c.c[1],
        d = Math.hypot(dx, dz),
        m = c.c[2] + r;
      if (d < m && d > 1e-4) {
        nx = c.c[0] + (dx / d) * m;
        nz = c.c[1] + (dz / d) * m;
      }
    } else {
      const [x0, x1, z0, z1] = c.box;
      if (nx > x0 - r && nx < x1 + r && nz > z0 - r && nz < z1 + r) {
        const p = [nx - (x0 - r), x1 + r - nx, nz - (z0 - r), z1 + r - nz],
          m = Math.min(...p);
        if (m === p[0]) nx = x0 - r;
        else if (m === p[1]) nx = x1 + r;
        else if (m === p[2]) nz = z0 - r;
        else nz = z1 + r;
      }
    }
  }
  return [nx, nz];
}
