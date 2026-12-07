  /* chispas mágicas en el borde donde el mundo aparece */
  if (sp > 0.3 && R1 < 99)
    for (let n = 0; n < 2; n++) {
      const s = G.sparks.find(s => s.life <= 0);
      if (!s) break;
      const a = Math.atan2(hero.vz, hero.vx) + (Math.random() - 0.5) * 2.2,
        r = Math.min(R1, 30) - BAND * 0.5 + (Math.random() - 0.5) * 1.2;
      s.x = hx + Math.cos(a) * r;
      s.z = hz + Math.sin(a) * r;
      if (!inIsland(s.x, s.z)) continue;
      s.y = GY - 0.6 - Math.random() * 0.6;
      s.vy = 0.5 + Math.random() * 0.6;
      s.life = 0.7 + Math.random() * 0.6;
    }
  G.sparks.forEach((s, k) => {
    const o = (G.spark0 + k) * 16;
    if (s.life > 0) {
      s.life -= dt;
      s.y = Math.min(GY + 0.35, s.y + s.vy * dt);
      D[o] = s.x;
      D[o + 1] = s.y;
      D[o + 2] = s.z;
      D[o + 3] = s.life > 0 ? 3 : 0;
    } else D[o + 3] = 0;
  });
  markRange(G.spark0, G.spark0 + G.sparks.length);

  G.fr = (G.fr || 0) + 1;
