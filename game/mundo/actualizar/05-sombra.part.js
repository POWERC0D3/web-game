  /* sombra bajo el personaje: ancla su posición y su altura al suelo */
  {
    const fy = groundAt(hero.x, hero.z, hero.y + 0.05),
      hgt = fy === null ? 9 : hero.y - fy,
      k = fy === null ? 0 : clamp(1 - hgt / 2.5, 0, 1);
    for (let n = 0; n < 14; n++) {
      const o = (G.shadow0 + n) * 16,
        a = (n / 14) * TAU * 2,
        r = (n < 7 ? 0.05 : 0.11) * (1 + hgt * 0.15);
      D[o] = hero.x + Math.cos(a) * r;
      D[o + 1] = (fy ?? -99) + 0.02;
      D[o + 2] = hero.z + Math.sin(a) * r * 0.8;
      D[o + 3] = 1.1 * k;
    }
    markRange(G.shadow0, G.shadow0 + 14);
  }
