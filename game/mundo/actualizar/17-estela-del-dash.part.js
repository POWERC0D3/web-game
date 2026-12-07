  /* estela del dash */
  if (hero.dashFx > 0)
    for (let n = 0; n < 4; n++) {
      const s = G.sparks.find(s => s.life <= 0);
      if (!s) break;
      s.x = hero.x + (Math.random() - 0.5) * 0.2;
      s.z = hero.z + (Math.random() - 0.5) * 0.2;
      s.y = hero.y + 0.1 + Math.random() * 0.35;
      s.vy = 0.2;
      s.life = 0.35 + Math.random() * 0.2;
    }
  if (G.millHub) rig.set('millmolino', rotM([0, 0, 1], t * 0.9), G.millHub, G.millHub);
  else {
    const [mx, mz, , my] = ISLETS[0];
    G.millHub = [mx + 0.35, my + 1.0, mz];
  }
