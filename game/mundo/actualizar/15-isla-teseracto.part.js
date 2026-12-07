  /* isla del teseracto: rotura, rayos, polvo, cometas y teseracto 4D (solo si está cerca) */
  {
    const TI = G.TI,
      O = TESS_O,
      near = Math.hypot(O[0] - hx, O[2] - hz) < R1 + 4;
    if (near) {
      const tt = t % 12; // solo el dado: gira, se deshace en alambre y se vuelve a reconstruir (sin explosión ni teseracto)
      const wire = smooth(3.6, 5.4, tt) - smooth(7.4, 9.2, tt),
        shrink = 0,
        burst = 0,
        bt = 0,
        brk = 0,
        tess = 0;
      G.tAng = (G.tAng || 0) + dt * (0.45 + wire * 2.4);
      const DCw = add3(TI.DC, O),
        A = scaleM(rotM([0.3, 1, 0.2], G.tAng), 1);
      if (!G.millHub) {
        const [mx, mz, , my] = ISLETS[0];
        G.millHub = [mx + 0.35, my + 1.0, mz - 0.3 + 0.3];
      }
      rig.set('Tdie', A, DCw, [DCw[0], DCw[1] + Math.sin(tt * 1.3) * 0.05, DCw[2]]);
      for (const id of TI.faceIds) {
        const o = id * 16,
          d = hash(id, 77) > wire ? 3 : 0;
        if (D[o + 3] !== d) {
          D[o + 3] = d;
          rows[id >> 9] = 1;
        }
      }
      if (brk > 0 || G.tBrk > 0) {
        G.tBrk = brk;
        for (const c of TI.chunks) {
          const e = brk,
            ang = c.orbit * e * (1 + tt * 0.06);
          const p0 = [
              c.c[0] + c.dir[0] * c.dist * e * 0.8,
              c.c[1] + c.dir[1] * c.dist * e * 0.7 + Math.sin(tt * 0.9 + c.spin) * 0.12 * e,
              c.c[2] + c.dir[2] * c.dist * e * 0.55
            ],
            ca = Math.cos(ang),
            sa = Math.sin(ang);
          rig.set(c.tag, K.M.mul(rotM([0, 1, 0], -ang), rotM(c.ax, c.spin * e * (1.2 + tt * 0.08))), add3(c.c, O), [
            p0[0] * ca - p0[2] * sa + O[0],
            p0[1] + O[1],
            p0[0] * sa + p0[2] * ca + O[2]
          ]);
        }
      }
      const vis = tess > 0.01,
        rot4 = v => {
          let [x, y, z, w] = v;
          const r = (a, b, an) => {
            const c = Math.cos(an),
              s = Math.sin(an);
            return [a * c - b * s, a * s + b * c];
          };
          [x, w] = r(x, w, tt * 0.7);
          [y, w] = r(y, w, tt * 0.43);
          [z, w] = r(z, w, Math.sin(tt * 0.5) * 0.8);
          [x, z] = r(x, z, tt * 0.3);
          return [x, y, z, w];
        };
      const sc = 0.5 * tess,
        proj = TI.TV.map(v => {
          const q = rot4(v),
            s = 2.6 / (3.2 - q[3]);
          return [O[0] + q[0] * s * sc, O[1] + 1.75 + q[1] * s * sc, O[2] + q[2] * s * sc];
        });
      let id = TI.tess0;
      for (const [a, b] of TI.TE)
        for (let s = 0; s < TI.EPN; s++) {
          const u = s / (TI.EPN - 1),
            o = id * 16;
          D[o] = lerp(proj[a][0], proj[b][0], u);
          D[o + 1] = lerp(proj[a][1], proj[b][1], u);
          D[o + 2] = lerp(proj[a][2], proj[b][2], u);
          D[o + 3] = vis ? 3 : 0;
          id++;
        }
      for (const f of TI.innerFaces) {
        const [p00, p01, p10, p11] = f.map(i => proj[i]);
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 9; j++) {
            const u = (i + 0.5) / 9,
              v = (j + 0.5) / 9,
              o = id * 16;
            for (let k = 0; k < 3; k++) D[o + k] = lerp(lerp(p00[k], p01[k], v), lerp(p10[k], p11[k], v), u);
            D[o + 3] = vis ? 1.2 : 0;
            id++;
          }
      }
      id = TI.ray0;
      for (const [dx, dy, dz, len] of TI.rays)
        for (let s = 0; s < 26; s++) {
          const o = id * 16,
            f = s / 25,
            rr = (0.15 + f * len * 3.2) * (0.3 + bt * 0.9);
          D[o] = DCw[0] + dx * rr;
          D[o + 1] = DCw[1] + dy * rr;
          D[o + 2] = DCw[2] + dz * rr;
          D[o + 3] = burst > 0.02 && f < burst * 0.8 && ((id / 26) | 0) % 3 === 0 ? 3 : 0;
          id++;
        }
      const dAmt = 0.06 + 0.1 * brk;
      for (const [r, a0, y0, spd, ph] of TI.dust) {
        const o = id * 16,
          a = a0 + tt * spd * (1.4 / r),
          rr = r * 0.55 * (0.7 + 0.5 * brk);
        D[o] = O[0] + Math.cos(a) * rr;
        D[o + 1] = O[1] + 0.2 + y0 * (0.5 + brk) + Math.sin(tt * spd + ph * 9) * 0.15;
        D[o + 2] = O[2] + Math.sin(a) * rr * 0.9;
        D[o + 3] = hash(id, 1) < dAmt ? 3 : 0;
        id++;
      }
      for (const [r, a0, inc, spd, dir] of TI.comets)
        for (let s = 0; s < 34; s++) {
          const o = id * 16,
            a = a0 + dir * (tt * spd - s * 0.022),
            x = Math.cos(a) * r * 0.55,
            z = Math.sin(a) * r * 0.55;
          D[o] = O[0] + x;
          D[o + 1] = O[1] + 0.9 + z * Math.sin(inc) * 0.6;
          D[o + 2] = O[2] + z * Math.cos(inc);
          D[o + 3] = 0;
          id++;
        }
      markRange(TI.tess0, id);
    }
  }
