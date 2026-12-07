  /* --- la luna del teseracto como sol: disco con cráteres y halo magenta --- */
  const moon0 = B.count();
  const moonA = [],
    moonB = [];
  {
    TMAP = TMAP || tmapOf();
    const Pt = k => P(TMAP[k]),
      MR = 4.4,
      Lmoon = norm([-0.55, 0.45, 0.7]);
    const craters = Array.from({ length: 16 }, () => {
      const a = rnd() * TAU,
        r = Math.sqrt(rnd()) * 0.9;
      return [Math.cos(a) * r, Math.sin(a) * r, 0.08 + rnd() * 0.18];
    });
    rig.own('moon', () => {
      // la luna es un disco plano de cara a la cámara (gira para mirarla siempre) pintado como una esfera:
      // así no tiene escalones de profundidad dentro y el contorno solo rodea su borde
      for (let k = 0, n = 6500; k < n; k++) {
        const y = 1 - (k + 0.5) / n,
          r = Math.sqrt(1 - y * y),
          a = k * 2.399963,
          nv = [r * Math.cos(a), r * Math.sin(a), y];
        const ill = nv[0] * Lmoon[0] + nv[1] * Lmoon[1] + nv[2] * Lmoon[2];
        let cr = 0;
        for (const [cx, cy, cs] of craters) {
          const d = Math.hypot(nv[0] - cx, nv[1] - cy) / cs;
          if (d < 1.15) cr = d > 0.8 ? Math.max(cr, 1) : Math.min(cr, -1);
        }
        const v = clamp(ill * 0.95 + 0.3 + cr * 0.16 + (hash(k, 1) - 0.5) * 0.14, 0, 1),
          rampA = [34, 32, 33, 26, 27, 15, 16, 17, 17, 18, 18, 19, 20],
          rampB = [0, 0, 11, 32, 12, 12, 13, 14, 14, 15, 25, 26, 16];
        const ia = rampA[Math.round(v * (rampA.length - 1))],
          ca = Pt(ia),
          BLUE = [0, 22, 23, 8, 15, 24, 42, 25, 52, 57, 58],
          cb = P(BLUE[Math.round(v * (BLUE.length - 1))]);
        moonA.push(ca[0] + ca[1] * 256 + ca[2] * 65536);
        moonB.push(cb[0] + cb[1] * 256 + cb[2] * 65536);
        B.disc(nv[0] * MR, nv[1] * MR, 0, [0, 0, 1], 0.16, 0.03, ca, 3, { em: true });
      }
      for (let n = 0; n < 3600; n++) {
        const a = rnd() * TAU,
          rr = MR * (1.0 + Math.pow(rnd(), 1.7) * 0.55),
          f = (rr - MR) / (MR * 0.55);
        const hA = Pt(f < 0.25 ? 27 : f < 0.55 ? 26 : f < 0.8 ? 25 : 24),
          hB = P(f < 0.25 ? 52 : f < 0.55 ? 42 : f < 0.8 ? 23 : 22);
        moonA.push(hA[0] + hA[1] * 256 + hA[2] * 65536);
        moonB.push(hB[0] + hB[1] * 256 + hB[2] * 65536);
        B.iso(Math.cos(a) * rr, Math.sin(a) * rr, -3.0, 0.12, hA, clamp(1.9 - f * 1.6, 0.25, 2), {
          em: true,
          nd: true
        });
      }
    });
  }

