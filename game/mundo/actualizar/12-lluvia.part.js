  /* lluvia */
  const rainOn = GFX.rain && WX.rain > 0.05;
  if (!rainOn) {
    if (!G.rainOff) {
      G.rainOff = 1;
      for (let k = 0; k < G.rain.length * 3; k++) D[(G.rain0 + k) * 16 + 3] = 0;
      markRange(G.rain0, G.rain0 + G.rain.length * 3);
    }
  } else {
    G.rainOff = 0;
    G.rain.forEach((r, k) => {
      const o = (G.rain0 + k * 3) * 16;
      if (r.sp > 0) {
        r.sp -= dt;
        const e = 1 - r.sp / 0.24;
        for (let s = 0; s < 3; s++) {
          const a = s * 2.1 + k * 0.7,
            q = o + s * 16,
            sp2 = 0.11 + (s % 2) * 0.05;
          D[q] = r.x + Math.cos(a) * e * sp2;
          D[q + 1] = r.y + e * (0.16 - e * 0.15);
          D[q + 2] = r.z + Math.sin(a) * e * sp2;
          D[q + 3] = r.sp > 0 ? 2.6 * (1 - e * 0.6) : 0;
        }
        if (r.sp <= 0) r.y = -99;
        return;
      }
      if (r.y < -6 || r.y === -99) {
        if (Math.random() > WX.rain) {
          r.y = -99;
          for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = 0;
          return;
        }
        for (let q = 0; q < 3; q++) D[o + q * 16 + 3] = q === 2 ? 1.1 : 0.55;
        // en un círculo que cubre toda la pantalla: centrado un poco por delante del personaje, hacia donde mira la cámara
        const a = Math.random() * TAU,
          rr = Math.sqrt(Math.random()) * 11,
          cx = RC.tx - Math.sin(RC.yaw) * 3.5,
          cz = RC.tz - Math.cos(RC.yaw) * 3.5;
        r.x = cx + Math.cos(a) * rr;
        r.z = cz + Math.sin(a) * rr;
        r.y = 3.5 + Math.random() * 3;
      }
      r.y -= r.v * dt;
      r.x += 0.9 * dt;
      r.z += 0.35 * dt;
      if (r.y < GY && r.y > GY - 0.3 && inIsland(r.x, r.z, 0.97)) {
        r.y = GY + 0.01;
        r.sp = 0.24;
        if (Math.random() < 0.45) dropRing(r.x, r.z);
        if (Math.random() < 0.1 && (inWater(r.x, r.z) || terrenoMojado(r.x, r.z))) ring(r.x, r.z, 0.6, 0.45, 0.6);
        if (Math.random() < 0.04) Snd.drop();
      }
      for (let s = 0; s < 3; s++) {
        const q = o + s * 16;
        D[q] = r.x - s * 0.012;
        D[q + 1] = r.y + s * 0.045;
        D[q + 2] = r.z - s * 0.005;
        D[q + 3] = s === 2 ? 2 : 1.3;
      }
    });
    markRange(G.rain0, G.rain0 + G.rain.length * 3);
  }
