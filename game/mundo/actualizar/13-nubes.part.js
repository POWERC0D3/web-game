  /* nubes */
  if (!GFX.clouds) {
    if (!G.cloudOff) {
      G.cloudOff = 1;
      for (const c of G.clouds) for (const [i] of c.ids) D[i * 16 + 3] = 0;
      markRange(G.clouds[0].ids[0][0], G.mote0);
    }
  } else if (G.fr % 3 === 0 || G.cloudOff) {
    const was = G.cloudOff;
    G.cloudOff = 0;
    for (const c of G.clouds) {
      c.x += c.sp * dt * 3;
      if (c.x > 13) c.x -= 26;
      for (const [i, ox, oy, oz] of c.ids) {
        const o = i * 16;
        D[o] = c.x + ox + Math.sin(t * 0.3 + oz * 2) * 0.1;
        D[o + 1] = oy + Math.sin(t * 0.4 + ox) * 0.05;
        D[o + 2] = c.z + oz;
        if (was) D[o + 3] = G.base[o + 3];
      }
    }
    markRange(G.clouds[0].ids[0][0], G.mote0);
  }
