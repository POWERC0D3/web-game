  /* agua: corriente, destellos, anillos y reflejo del farolillo */
  const rings = G.rings.filter(r => t - r.t0 < r.life);
  G.rings = rings;
  const lx = hero.x,
    lz = hero.z,
    tw = calmaReloj(t); // reloj del agua (más lento con la imagen estable)
  // de día el agua usa sus azules suaves (AGUA_DIA); al atardecer sube un tono de los de siempre (esmeralda con la luz cálida) y
  // de noche vuelve a los oscuros. La cascada, igual
  const aguaDia = Math.round(2 * (1 - clamp(G.nightWas ?? 0, 0, 1)));
  if (aguaDia !== G.aguaDia) {
    G.aguaDia = aguaDia;
    for (const w of G.water) w.last = -1;
    G.falls.forEach((f, k) => {
      // los mismos tonos que el río, uno o dos por encima (la espuma que cae), nunca más
      const lv = [1, 2, 1, 2, 3][k % 5] + (aguaDia === 1 ? 1 : 0);
      G.D[(G.fall0 + k) * 16 + 7] = aguaDia === 2 ? AGUA_DIA[lv + 1] : PACK[WATER[lv]];
    });
  }
  if (G.fr % 2 === 0)
    for (const w of G.water) {
      const dx = w.x - hx,
        dz = w.z - hz;
      if (dx * dx + dz * dz > R1q && w.last >= 0) continue;
      let lv = (w.pud ? 2 : w.e > 0.72 ? 2 : w.s === 0 && w.e < 0.7 ? 0 : 1) + (aguaDia === 1 ? 1 : 0);
      if (!w.pud) {
        const fl = Math.sin(w.s * 7.5 - tw * 2.6 + w.h * 2 + Math.sin(w.x * 3 + w.z * 2) * 1.2);
        if (fl > 0.96) lv += 2;
        else if (fl > 0.78) lv += 1;
        // antes de caer el agua corre más y se llena de vetas de espuma, cada vez más cerca del borde
        if (w.f > 0) {
          const st = Math.sin(w.s * 16 - tw * 7 + w.h * 4 + w.x * 9);
          if (st > 1 - w.f * 1.5) lv += 1 + (w.f > 0.65 ? 1 : 0) + (w.f > 0.9 ? 1 : 0);
        }
      }
      const gl = Math.sin(w.x * 5.3 + tw * 1.7 + w.h) * Math.sin(w.z * 4.1 - tw * 1.3);
      if (gl > 0.9) lv += 1;
      for (const r of rings) {
        const age = t - r.t0,
          rad = age * r.sp,
          ax = w.x - r.x,
          az = w.z - r.z;
        if (ax > rad + 0.1 || ax < -rad - 0.1 || az > rad + 0.1 || az < -rad - 0.1) continue;
        const d = Math.hypot(ax, az);
        if (Math.abs(d - rad) < 0.05 + age * 0.015) lv += Math.ceil(r.amp * (1 - age / r.life) * 2);
      }
      const ld = Math.hypot(w.x - lx, w.z - lz);
      if (ld < 0.28) lv += 2;
      else if (ld < 0.55 && ((w.x * 31 + w.z * 17 + tw * 6) | 0) % 3 === 0) lv += 1;
      lv = lv > 6 ? 6 : lv;
      if (lv !== w.last) {
        w.last = lv;
        D[w.i * 16 + 7] = aguaDia === 2 ? AGUA_DIA[lv] : PACK[WATER[lv]];
        rows[w.i >> 9] = 1;
      }
    }
  // el agua de las celdas de terreno, igual (ver mundo/terreno-vivo.js)
  if (G.fr % 2 === 0 && TERRENOS.length) terAguaPaso(tw, rings, t);
