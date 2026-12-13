  /* estela del dash */
  dashEstela(hero);
  if (G.millHub) rig.set('millmolino', rotM([0, 0, 1], t * 0.9), G.millHub, G.millHub);
  else {
    const [mx, mz, , my] = ISLETS[0];
    G.millHub = [mx + 0.35, my + 1.0, mz];
  }
