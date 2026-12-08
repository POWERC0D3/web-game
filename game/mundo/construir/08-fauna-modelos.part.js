  /* --- fauna de las islitas: cada bicho es una pieza del rig que se mueve entera (alas aparte) --- */
  CRE.length = 0;
  {
    const pinkM = { r: [63, 63, 63, 38] },
      blk = { r: [1, 2, 29, 2] },
      wht = { r: [38, 39, 39] };
    const at = (H, s) => (dx, dy, dz) => [H[0] + dx * s, H[1] + dy * s, H[2] + dz * s];
    const pig = (s, M, kind) => (H, tag) => {
      const A = at(H, s),
        o = { res: Math.max(0.015, 0.02 * s), tag };
      S.ball(A(0, 0.16, 0), [0.13 * s, 0.11 * s, 0.18 * s], M, o);
      S.ball(A(0, 0.19, 0.17), [0.09 * s, 0.085 * s, 0.08 * s], M, o);
      S.ball(
        A(0, 0.17, 0.245),
        [0.045 * s, 0.038 * s, 0.025 * s],
        kind === 'boar' || kind === 'boarlet' ? { r: [21, 59] } : { r: [63, 38] },
        o
      );
      for (const sx of [-1, 1]) {
        S.ball(A(sx * 0.06, 0.265, 0.15), [0.03 * s, 0.038 * s, 0.012 * s], M, o);
        for (const sz of [-1, 1]) S.box(A(sx * 0.07, 0.045, sz * 0.1), [0.026 * s, 0.045 * s, 0.026 * s], M, o);
      }
      rig.own(tag, () => {
        for (const sx of [-1, 1]) {
          B.iso(...A(sx * 0.042, 0.225, 0.235), 0.014 * s, P(29), 3, {});
          B.iso(...A(sx * 0.016, 0.17, 0.272), 0.01 * s, P(kind === 'pig' || kind === 'piglet' ? 26 : 1), 3, {});
        }
        if (kind === 'boar') {
          for (const sx of [-1, 1])
            for (let k = 0; k < 3; k++)
              B.iso(...A(sx * 0.045, 0.15 + k * 0.014, 0.25 + k * 0.008), 0.011 * s, P(38), 3, {});
          for (let k = 0; k < 12; k++)
            B.iso(
              ...A(0, 0.275 + Math.sin((k / 11) * Math.PI) * 0.02, -0.15 + k * 0.03),
              0.02 * s,
              P(k % 2 ? 1 : 20),
              3,
              {}
            );
        } else if (kind === 'boarlet') {
          for (const sx of [-0.05, 0, 0.05])
            for (let k = 0; k < 9; k++)
              B.iso(...A(sx, 0.265 - Math.abs(sx) * 0.4, -0.14 + k * 0.034), 0.016 * s, P(sx ? 60 : 38), 3, {});
        } else
          for (let k = 0; k < 7; k++) {
            const a = k * 1.2;
            B.iso(...A(Math.cos(a) * 0.022, 0.22 + Math.sin(a) * 0.022, -0.185 - k * 0.005), 0.012 * s, P(63), 3, {});
          }
      });
    };
    const hen = (H, tag) => {
      const A = at(H, 1),
        o = { res: 0.015, tag };
      S.ball(A(0, 0.1, 0), [0.065, 0.065, 0.085], wht, o);
      S.ball(A(0, 0.18, 0.06), [0.04, 0.045, 0.04], wht, o);
      S.ball(A(0, 0.15, -0.08), [0.028, 0.06, 0.03], wht, o);
      for (const sx of [-1, 1])
        S.tube([A(sx * 0.025, 0.05, 0), A(sx * 0.025, 0, 0.01)], 0.008, 0.008, { r: [47, 48] }, o);
      rig.own(tag, () => {
        for (let k = 0; k < 3; k++) B.iso(...A(0, 0.228 + k * 0.006, 0.045 + k * 0.016), 0.015, P(28), 3, {});
        B.iso(...A(0, 0.177, 0.105), 0.014, P(47), 3, {});
        B.iso(...A(0, 0.155, 0.094), 0.011, P(28), 3, {});
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.032, 0.192, 0.083), 0.009, P(29), 3, {});
      });
    };
    const crow = (H, tag) => {
      const A = at(H, 1),
        o = { res: 0.014, tag };
      S.ball(A(0, 0.09, 0), [0.05, 0.05, 0.085], blk, o);
      S.ball(A(0, 0.15, 0.065), [0.038, 0.038, 0.04], blk, o);
      S.box(A(0, 0.1, -0.1), [0.03, 0.008, 0.05], blk, o);
      for (const sx of [-1, 1])
        S.tube([A(sx * 0.018, 0.045, 0), A(sx * 0.018, 0, 0.012)], 0.006, 0.006, { r: [4, 5] }, o);
      for (const sd of [-1, 1])
        S.box(
          A(sd * 0.085, 0.1, -0.005),
          [0.05, 0.007, 0.055],
          { r: [1, 2, 53] },
          { res: 0.013, tag: tag + (sd < 0 ? 'L' : 'R') }
        );
      rig.own(tag, () => {
        for (let k = 0; k < 3; k++) B.iso(...A(0, 0.145, 0.1 + k * 0.014), 0.012 - k * 0.002, P(5), 3, {});
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.026, 0.16, 0.09), 0.008, P(50), 3, { em: true });
      });
    };
    const frog = (H, tag) => {
      const A = at(H, 1),
        o = { res: 0.014, tag },
        g = { r: [12, 13, 33] };
      S.ball(A(0, 0.05, 0), [0.07, 0.045, 0.075], g, o);
      for (const sx of [-1, 1]) {
        S.ball(A(sx * 0.035, 0.09, 0.045), [0.022, 0.022, 0.022], { r: [33, 49] }, o);
        S.box(A(sx * 0.065, 0.025, -0.035), [0.025, 0.02, 0.045], g, o);
        S.box(A(sx * 0.045, 0.02, 0.06), [0.014, 0.02, 0.014], g, o);
      }
      rig.own(tag, () => {
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.038, 0.1, 0.064), 0.011, P(29), 3, {});
        for (let x2 = -0.04; x2 <= 0.04; x2 += 0.01) B.iso(...A(x2, 0.045, 0.074), 0.006, P(26), 3, {});
        for (let k = 0; k < 5; k++) B.iso(...A((k - 2) * 0.022, 0.093, -0.02), 0.009, P(14), 3, {});
      });
    };
    const bunny = (H, tag) => {
      const A = at(H, 1),
        o = { res: 0.014, tag },
        g = { r: [55, 7, 58] };
      S.ball(A(0, 0.08, 0), [0.06, 0.065, 0.08], g, o);
      S.ball(A(0, 0.14, 0.065), [0.042, 0.042, 0.045], g, o);
      S.ball(A(0, 0.1, -0.08), [0.025, 0.025, 0.025], { r: [39] }, o);
      for (const sx of [-1, 1]) S.tube([A(sx * 0.016, 0.17, 0.055), A(sx * 0.026, 0.27, 0.035)], 0.015, 0.011, g, o);
      rig.own(tag, () => {
        for (const sx of [-1, 1]) {
          B.iso(...A(sx * 0.03, 0.15, 0.1), 0.009, P(29), 3, {});
          B.iso(...A(sx * 0.022, 0.22, 0.05), 0.008, P(63), 3, {});
        }
        B.iso(...A(0, 0.13, 0.11), 0.008, P(63), 3, {});
      });
    };
    const fly = (c1, c2) => (H, tag) => {
      const A = at(H, 1);
      rig.own(tag, () => {
        for (let k = 0; k < 5; k++) B.iso(...A(0, 0, -0.03 + k * 0.014), 0.008, P(29), 3, {});
      });
      for (const sd of [-1, 1])
        rig.own(tag + (sd < 0 ? 'L' : 'R'), () => {
          for (let q = 0; q < 26; q++) {
            const u = rnd(),
              v = rnd() - 0.4,
              lx = sd * (0.008 + u * 0.06),
              lz = v * 0.07 * (1 - u * 0.3);
            B.iso(...A(lx, 0, lz), 0.013, P(u > 0.7 ? c2 : c1), 2.4, { em: true });
          }
        });
    };
    const fish = (M, big) => (H, tag) => {
      const k = big ? 1.4 : 1,
        A = at(H, k),
        o = { res: 0.011 * k, tag };
      S.ball(A(0, 0, 0), [0.028, 0.034, 0.075], M, o);
      S.ball(A(0, 0, -0.085), [0.005, 0.03, 0.022], M, o);
      S.ball(A(0, 0.033, -0.01), [0.004, 0.014, 0.03], M, o);
      rig.own(tag, () => {
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.02, 0.01, 0.05), 0.007, P(29), 3, {});
        if (!big && M.r[0] === 46)
          for (const zz of [0.03, -0.02])
            for (let yy = -0.025; yy <= 0.025; yy += 0.01)
              for (const sx of [-1, 1]) B.iso(...A(sx * 0.024, yy, zz), 0.008, P(39), 3, {});
      });
    };
    const duck = (H, tag, mal) => {
      const A = at(H, 1),
        o = { res: 0.014, tag },
        M = mal ? { r: [59, 21, 60] } : wht;
      S.ball(A(0, 0.04, 0), [0.07, 0.05, 0.1], M, o);
      S.ball(A(0, 0.11, 0.07), [0.035, 0.038, 0.038], mal ? { r: [13, 14, 33] } : wht, o);
      S.ball(A(0, 0.1, 0.112), [0.02, 0.008, 0.024], { r: [47, 48] }, o);
      S.ball(A(0, 0.07, -0.1), [0.025, 0.03, 0.03], M, o);
      rig.own(tag, () => {
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.026, 0.12, 0.09), 0.008, P(29), 3, {});
      });
    };
    const turtle = (H, tag) => {
      const A = at(H, 1),
        o = { res: 0.016, tag };
      S.ball(A(0, 0.05, 0), [0.11, 0.06, 0.13], { r: [12, 13, 14] }, o);
      S.ball(A(0, 0.04, 0.15), [0.035, 0.032, 0.04], { r: [33, 14] }, o);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) S.box(A(sx * 0.1, 0.02, sz * 0.08), [0.04, 0.01, 0.025], { r: [14, 33] }, o);
      rig.own(tag, () => {
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU;
          B.iso(...A(Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.07), 0.018, P(k % 2 ? 47 : 59), 3, {});
        }
        B.iso(...A(0, 0.112, 0), 0.02, P(47), 3, {});
        for (const sx of [-1, 1]) B.iso(...A(sx * 0.02, 0.05, 0.18), 0.007, P(29), 3, {});
      });
    };
    const spotIn = (cx, cz, R, I, avoidWet) => {
      for (let k = 0; k < 60; k++) {
        const a = rnd() * TAU,
          d = Math.sqrt(rnd()) * R,
          px = cx + Math.cos(a) * d,
          pz = cz + Math.sin(a) * d * 0.9;
        const [gx, gz] = [I[0] - I[2] * 0.5, I[1] + I[2] * 0.35];
        if (Math.hypot(px - gx, pz - gz) < 0.9 || (avoidWet && (inLagoon(px, pz) || inMud(px, pz)))) continue;
        if (
          ISLET_COLL.some(c =>
            c.c
              ? Math.hypot(px - c.c[0], pz - c.c[1]) < c.c[2] + 0.15
              : px > c.box[0] - 0.1 && px < c.box[1] + 0.1 && pz > c.box[2] - 0.1 && pz < c.box[3] + 0.1
          )
        )
          continue;
        return [px, pz];
      }
      return [cx, cz];
    };
    const add = (kind, I, H, build, o = {}) => {
      const tag = 'cr' + CRE.length;
      build(H, tag);
      const c = {
        tag,
        kind,
        isl: I,
        home: H.slice(),
        pos: H.slice(),
        yaw: 0,
        tgt: null,
        t: rnd() * 3,
        st: 'ground',
        ph: rnd() * TAU,
        snd: 2 + rnd() * 8,
        hop: 0,
        ...o
      };
      CRE.push(c);
      return c;
    };
    for (const I of ISLETS) {
      const [x, z, r, y, th] = I,
        B0 = [x, z, r * 0.7];
      if (th === 'molino')
        for (let k = 0; k < 4; k++) {
          const [px, pz] = spotIn(x, z, r * 0.7, I, true);
          add('hen', I, [px, y, pz], hen, { b: B0, sp: 0.35 });
        }
      if (th === 'hueso')
        for (let k = 0; k < 3; k++) {
          const [px, pz] = spotIn(x, z, r * 0.65, I, true);
          add('crow', I, [px, y, pz], crow, { b: B0, sp: 0.5, hopper: true, wing: 0.035, wy: 0.1 });
        }
      if (th === 'pantano')
        for (let k = 0; k < 4; k++) {
          const [px, pz] = spotIn(x, z, r * 0.7, I, false);
          add('frog', I, [px, y, pz], frog, { b: B0, sp: 0.6, hopper: true });
        }
      if (th === 'circulo')
        for (let k = 0; k < 3; k++) {
          const [px, pz] = spotIn(x, z, r * 0.6, I, true);
          add('bunny', I, [px, y, pz], bunny, { b: B0, sp: 0.9, hopper: true });
        }
      if (th === 'mano')
        for (let k = 0; k < 5; k++) {
          const [px, pz] = spotIn(x, z, r * 0.6, I, true);
          add(
            'fly',
            I,
            [px, y + 0.5 + rnd() * 0.4, pz],
            fly(
              ...[
                [37, 51],
                [57, 34],
                [32, 47],
                [51, 36],
                [33, 57]
              ][k]
            ),
            { wing: 0.004, wy: 0, R: 0.6 + rnd() * 1.3, w: (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.4), c: [px, pz] }
          );
        }
      if (th === 'barro') {
        const [pcx, pcz, pR] = MUD.pen,
          PB = [pcx, pcz, pR * 0.82];
        const ma = add('pig', I, [pcx + 0.5, y, pcz + 0.2], pig(1, pinkM, 'pig'), { b: PB, sp: 0.4 });
        add('pig', I, [pcx - 0.6, y, pcz - 0.4], pig(1.05, pinkM, 'pig'), { b: PB, sp: 0.38 });
        for (let k = 0; k < 3; k++)
          add('piglet', I, [pcx + 0.5 + (k - 1) * 0.25, y, pcz - 0.15], pig(0.58, pinkM, 'piglet'), {
            b: PB,
            sp: 0.55,
            follow: ma,
            fo: [(k - 1) * 0.22, -0.35 - (k % 2) * 0.15]
          });
        const bo = add('boar', I, [x - 1.6, y, z + 0.6], pig(1.12, { r: [20, 21, 59, 21] }, 'boar'), {
          b: [x - 0.6, z + 0.6, r * 0.55],
          sp: 0.45
        });
        for (let k = 0; k < 2; k++)
          add('boarlet', I, [x - 1.6 + (k - 0.5) * 0.3, y, z + 0.3], pig(0.55, { r: [59, 21, 59] }, 'boarlet'), {
            b: [x - 0.6, z + 0.6, r * 0.55],
            sp: 0.6,
            follow: bo,
            fo: [(k - 0.5) * 0.3, -0.35]
          });
      }
      if (th === 'agua') {
        const L = LAGOON,
          LB = [L.x, L.z, L.r * 0.7];
        const FM = [{ r: [46, 47] }, { r: [34, 57] }, { r: [32, 48] }, { r: [46, 47] }, { r: [51, 37] }];
        for (let k = 0; k < 5; k++)
          add('fish', I, [L.x, y + 0.03, L.z], fish(FM[k], false), {
            R: L.r * (0.25 + k * 0.13),
            w: (k % 2 ? -1 : 1) * (0.6 + rnd() * 0.5),
            a: rnd() * TAU
          });
        for (let k = 0; k < 2; k++)
          add('jumper', I, [L.x, y - 0.3, L.z], fish({ r: [56, 57, 52] }, true), { st: 'wait', t: 1 + rnd() * 4 });
        for (let k = 0; k < 2; k++) {
          const a = rnd() * TAU;
          add(
            'duck',
            I,
            [L.x + Math.cos(a) * L.r * 0.4, y + 0.04, L.z + Math.sin(a) * L.r * 0.3],
            (H, tag) => duck(H, tag, k === 1),
            { b: LB, sp: 0.18 }
          );
        }
        add('turtle', I, [L.x - L.r * 0.3, y - 0.01, L.z + L.r * 0.2], turtle, { b: LB, sp: 0.12 });
      }
    }
  }
  await S.bakeAsync();

