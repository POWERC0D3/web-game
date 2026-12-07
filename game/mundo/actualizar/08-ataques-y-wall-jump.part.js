  /* ataques */
  updateAttacks(t, dt);
  updateFauna(t, dt);
  updateZone();
  /* chispas del choque del wall jump */
  for (let k = 0; k < 60; k++) {
    const o = (G.burst0 + k) * 16,
      b = BURST[k];
    if (b && b.life > 0) {
      b.life -= dt;
      b.vy -= 7 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      D[o] = b.x;
      D[o + 1] = b.y;
      D[o + 2] = b.z;
      D[o + 3] = 3 * clamp(b.life / 0.25, 0, 1);
    } else D[o + 3] = 0;
  }
  for (let k = BURST.length - 1; k >= 0; k--) if (BURST[k].life <= 0) BURST.splice(k, 1);
  markRange(G.burst0, G.burst0 + 60);
