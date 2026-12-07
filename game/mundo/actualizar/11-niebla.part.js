  /* niebla baja que el personaje arrastra un poco */
  const hvx = hero.vx,
    hvz = hero.vz,
    dec = Math.exp(-0.45 * dt);
  G.mist.forEach((m, k) => {
    const o = (G.mist0 + k) * 16,
      px = m.x + m.dx,
      pz = m.z + m.dz,
      ddx = px - hx,
      ddz = pz - hz,
      d = Math.hypot(ddx, ddz);
    if (d < 0.75 && Math.abs(m.y - hero.y - 0.25) < 0.5) {
      const f = ((0.75 - d) / 0.75) * dt;
      m.dx += ((ddx / (d + 1e-3)) * 0.9 + hvx * 0.55) * f;
      m.dz += ((ddz / (d + 1e-3)) * 0.9 + hvz * 0.55) * f;
      m.dy += 0.25 * f;
    }
    m.dx *= dec;
    m.dz *= dec;
    m.dy *= dec;
    D[o] = m.x + m.dx + Math.sin(t * 0.3 + m.h) * 0.08;
    D[o + 1] = m.y + m.dy + Math.sin(t * 0.5 + m.h) * 0.03;
    D[o + 2] = m.z + m.dz;
    D[o + 3] =
      Math.hypot(m.x - hx, m.z - hz) < R1 && GFX.clouds ? m.a * (1 + Math.min(1.5, Math.hypot(m.dx, m.dz) * 2)) : 0;
  });
  markRange(G.mist0, G.mist0 + G.mist.length);
