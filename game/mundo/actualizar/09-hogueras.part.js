  /* géiseres */
  {
    let id = G.gey0;
    for (let gk = 0; gk < GEYSERS.length; gk++) {
      const [gx, gz, gy] = GEYSERS[gk],
        near = ISL[gk + 1].st !== 'hidden'; // la hoguera vive y desaparece con su isla
      for (let n = 0; n < 160; n++, id++) {
        const o = id * 16;
        if (!near) {
          D[o + 3] = 0;
          continue;
        }
        if (n < 70) {
          // llamas: suben, se estrechan y pasan de naranja a amarillo a rojo oscuro
          const ph = (n * 0.618 + t * (1.4 + (n % 5) * 0.18)) % 1,
            a = n * 2.4 + t * 2,
            r = (0.05 + 0.13 * hash(n, 3)) * (1 - ph * 0.85),
            wob = Math.sin(t * 9 + n) * 0.025 * ph;
          D[o] = gx + Math.cos(a) * r + wob;
          D[o + 1] = gy + 0.07 + ph * (0.38 + 0.2 * hash(n, 9));
          D[o + 2] = gz + Math.sin(a) * r;
          D[o + 7] = PACK[ph < 0.25 ? 32 : ph < 0.55 ? 31 : ph < 0.8 ? 46 : 30];
          D[o + 3] = 2.2 * (1 - ph * 0.7);
        } else if (n < 130) {
          // chispas que suben muy alto (marcan la corriente caliente)
          const ph = (n * 0.37 + t * (0.18 + (n % 7) * 0.025)) % 1,
            a = n * 1.7 + t * 0.8,
            r = 0.05 + ph * 0.5 * hash(n, 5);
          D[o] = gx + Math.cos(a) * r + Math.sin(t * 3 + n) * 0.06 * ph;
          D[o + 1] = gy + 0.25 + ph * 5.5;
          D[o + 2] = gz + Math.sin(a) * r;
          D[o + 3] = (ph < 0.85 ? 1.7 : (1.7 * (1 - ph)) / 0.15) * (0.6 + 0.4 * Math.sin(t * 14 + n * 3));
        } else {
          // humo caliente
          const ph = (n * 0.618 + t * 0.12) % 1,
            a = n * 2.4,
            r = 0.08 + ph * 0.7;
          D[o] = gx + Math.cos(a) * r * 0.5 + Math.sin(t * 0.7 + n) * 0.2 * ph;
          D[o + 1] = gy + 0.6 + ph * 4;
          D[o + 2] = gz + Math.sin(a) * r * 0.5;
          D[o + 3] = 0.5 * Math.sin(ph * Math.PI) * (1 - 0.5 * ph);
        }
      }
    }
    markRange(G.gey0, id);
  }
