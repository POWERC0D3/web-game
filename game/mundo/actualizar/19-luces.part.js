  /* luces */
  if (G.lit && G.litOn !== GFX.lights) {
    G.litOn = GFX.lights;
    for (const l of Object.values(G.lamps)) l.off = !GFX.lights;
    G.lamp.off = !GFX.lights || (G.nightWas ?? 0) < 0.15;
    G.lit.touch();
    G.litH && G.litH.touch();
  }
  if (G.litH && GFX.lights) {
    const Lh = G.lamp,
      fl = ESTILO.calma.on ? 1 : FL.v;
    Lh.p = ESTILO.calma.on ? calmaLuzHeroe(handPos(0.34)) : handPos(0.34);
    const moved = Math.hypot(Lh.p[0] - (G.lpx ?? 1e9), Lh.p[1] - (G.lpy ?? 0), Lh.p[2] - (G.lpz ?? 0)) > 0.03;
    G.lfc = (G.lfc || 0) + 1;
    if (moved || (G.lfc % 3 === 0 && (Math.abs(fl - (G.lfl ?? 0)) > 0.04 || G.lnw !== G.nightWas))) {
      const nw = G.nightWas ?? 0;
      Lh.off = nw < 0.15;
      Lh.s = 0.95 * (0.6 + 0.48 * fl) * nw;
      Lh.r = 1.15 * (0.88 + 0.16 * fl);
      G.lfl = fl;
      G.lnw = G.nightWas;
      G.lpx = Lh.p[0];
      G.lpy = Lh.p[1];
      G.lpz = Lh.p[2];
      G.litH.touch();
    }
  }
  function markRange(a, b) {
    for (let r = a >> 9; r <= (b - 1) >> 9; r++) rows[r] = 1;
  }
