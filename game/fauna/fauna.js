/* ---- fauna: paseos, saltitos, huidas y voces; solo se mueve la de las islas que tienes cerca ---- */
function creVoice(c, scared) {
  const d = Math.hypot(hero.x - c.pos[0], hero.z - c.pos[2]);
  if (d > 6) return;
  const v = 1 - d / 6,
    k = c.kind;
  if (k === 'pig' || k === 'boar') scared ? Snd.squeal(v, k === 'boar' ? 0.6 : 1) : Snd.oink(v, k === 'boar' ? 0.7 : 1);
  else if (k === 'piglet' || k === 'boarlet') scared ? Snd.squeal(v * 0.8, 1.4) : Snd.oink(v * 0.7, 1.6);
  else if (k === 'hen') Snd.cluck(v);
  else if (k === 'crow') Snd.caw(v);
  else if (k === 'frog') Snd.croak(v);
  else if (k === 'duck') Snd.quack(v);
}
function creSpot(c) {
  const [cx, cz, R] = c.b,
    [ix, iz, ir] = c.isl,
    gx = ix - ir * 0.5,
    gz = iz + ir * 0.35,
    land = c.kind !== 'duck' && c.kind !== 'turtle';
  for (let k = 0; k < 20; k++) {
    const a = Math.random() * TAU,
      d = Math.sqrt(Math.random()) * R,
      px = cx + Math.cos(a) * d,
      pz = cz + Math.sin(a) * d * 0.9;
    if (Math.hypot(px - gx, pz - gz) < 0.9) continue;
    if (land && c.kind !== 'pig' && c.kind !== 'piglet' && inLagoon(px, pz)) continue;
    if (!land && !inLagoon(px, pz)) continue;
    if (
      ISLET_COLL.some(q =>
        q.c
          ? Math.hypot(px - q.c[0], pz - q.c[1]) < q.c[2] + 0.12
          : px > q.box[0] - 0.1 && px < q.box[1] + 0.1 && pz > q.box[2] - 0.1 && pz < q.box[3] + 0.1
      )
    )
      continue;
    return [px, pz];
  }
  return null;
}
function updateFauna(t, dt) {
  const rig = G.rig;
  if (!rig || !CRE.length) return;
  dt = Math.min(dt, 0.05);
  const D = G.D,
    rows = G.stage.rows;
  DEAD_TIPS.forEach((d, k) => {
    if (Math.hypot(hero.x - d[0], hero.z - d[2]) > GFX.radius + 3) return;
    const w = 0.06 + WX.wind * 0.18;
    rig.set(
      'lan' + k,
      mul(rotM([1, 0, 0], Math.sin(t * 1.4 + k * 1.7) * w), rotM([0, 0, 1], Math.sin(t * 1.1 + k) * w * 0.7)),
      d,
      d
    );
  });
  // cascadas: franjas que bajan
  if (G_CASC.i1 > G_CASC.i0 && (G.fr & 1) === 0) {
    const [ix, iz, ir] = ISLETS.find(i => i[4] === 'agua');
    if (Math.hypot(hero.x - ix, hero.z - iz) < ir + GFX.radius + 3) {
      const C = [PACK[39], PACK[57], PACK[56], PACK[52], PACK[56]];
      for (let i = G_CASC.i0; i < G_CASC.i1; i++) {
        const o = i * 16,
          ph = (D[o + 1] * 3.1 + D[o] * 0.7 + t * 2.6) % 1;
        D[o + 7] = C[((ph < 0 ? ph + 1 : ph) * 5) | 0];
      }
      for (let r = G_CASC.i0 >> 9; r <= (G_CASC.i1 - 1) >> 9; r++) rows[r] = 1;
    }
  }

  // burbujas del barro
  if (Math.random() < dt * 4) {
    const pl = MUD.pools[(Math.random() * MUD.pools.length) | 0];
    if (Math.hypot(hero.x - pl[0], hero.z - pl[1]) < GFX.radius + 2) {
      const a = Math.random() * TAU,
        d = Math.random() * pl[2] * 0.7;
      fx(
        [pl[0] + Math.cos(a) * d * 1.2, MUD.y + 0.03, pl[1] + Math.sin(a) * d],
        [0, 0.12, 0],
        0.7,
        [19, 59, 17],
        0,
        0,
        0,
        2
      );
    }
  }
  for (const c of CRE) {
    const [ix, iz, ir, iy] = c.isl;
    if (c.init && Math.hypot(hero.x - ix, hero.z - iz) > ir + GFX.radius + 3) continue;
    c.init = true;
    const dh = Math.hypot(hero.x - c.pos[0], hero.z - c.pos[2]),
      scare = dh < 1.25 && Math.abs(hero.y - iy) < 1.3;
    let pitch = 0,
      roll = 0,
      lift = 0,
      flap = 0;
    c.t -= dt;
    if (c.kind === 'fish') {
      c.a += dt * c.w * (dh < 0.9 ? 2.4 : 1);
      const L = LAGOON,
        ca = Math.cos(c.a),
        sa = Math.sin(c.a),
        sg = Math.sign(c.w);
      c.pos = [L.x + ca * c.R, iy + 0.03 + Math.sin(t * 2 + c.ph) * 0.006, L.z + sa * c.R * 0.85];
      c.yaw = Math.atan2(-sa * sg, ca * 0.85 * sg) + Math.sin(t * 9 + c.ph) * 0.2;
    } else if (c.kind === 'jumper') {
      const L = LAGOON;
      if (c.st === 'wait') {
        c.pos = [L.x, iy - 0.4, L.z];
        if (c.t <= 0) {
          const a = Math.random() * TAU,
            e = Math.random() * 0.55,
            a2 = a + 0.6 + Math.random() * 0.8,
            e2 = 0.15 + Math.random() * 0.5;
          c.p0 = [L.x + Math.cos(a) * e * L.r, L.z + Math.sin(a) * e * L.r * 0.85];
          c.p1 = [L.x + Math.cos(a2) * e2 * L.r, L.z + Math.sin(a2) * e2 * L.r * 0.85];
          c.st = 'jump';
          c.j = 0;
          for (let k = 0; k < 10; k++)
            fx([c.p0[0], iy + 0.07, c.p0[1]], [rr(0.6), 1 + Math.random() * 1.4, rr(0.6)], 0.5, [57, 39, 56], 0, 6);
          if (dh < 7) Snd.plop((1 - dh / 7) * 0.8);
        }
      } else {
        c.j += dt / 0.85;
        const u = Math.min(1, c.j),
          hgt = 0.55 * 4 * u * (1 - u);
        c.pos = [lerp(c.p0[0], c.p1[0], u), iy + 0.02 + hgt, lerp(c.p0[1], c.p1[1], u)];
        c.yaw = Math.atan2(c.p1[0] - c.p0[0], c.p1[1] - c.p0[1]);
        const vh = Math.hypot(c.p1[0] - c.p0[0], c.p1[1] - c.p0[1]),
          vy = 0.55 * 4 * (1 - 2 * u);
        pitch = -Math.atan2(vy, vh);
        roll = Math.sin(t * 20) * 0.2;
        if (u >= 1) {
          c.st = 'wait';
          c.t = 2.5 + Math.random() * 5;
          for (let k = 0; k < 12; k++)
            fx([c.p1[0], iy + 0.07, c.p1[1]], [rr(0.7), 0.8 + Math.random() * 1.6, rr(0.7)], 0.5, [57, 39, 56], 0, 6);
          if (dh < 7) Snd.plop(1 - dh / 7);
        }
      }
    } else if (c.kind === 'fly') {
      const R = c.R * (scare ? 1.6 : 1),
        a = t * c.w + c.ph;
      c.pos = [
        c.c[0] + Math.cos(a) * R + Math.sin(t * 1.3 + c.ph) * 0.25,
        c.home[1] + Math.sin(t * 2.1 + c.ph) * 0.18,
        c.c[1] + Math.sin(a) * R * 0.8 + Math.cos(t * 1.1 + c.ph) * 0.2
      ];
      c.yaw = Math.atan2(-Math.sin(a) * Math.sign(c.w), Math.cos(a) * Math.sign(c.w));
      flap = 0.15 + 1.1 * Math.abs(Math.sin(t * 13 + c.ph));
    } else if (c.kind === 'crow' && c.st === 'fly') {
      c.fe += dt;
      c.fa += dt * 1.3;
      const R = c.fR,
        cx = ix,
        cz = iz;
      const up = Math.min(1, c.fe / 0.7, Math.max(0, c.ft - c.fe) / 0.9);
      c.pos = [cx + Math.cos(c.fa) * R, iy, cz + Math.sin(c.fa) * R * 0.9];
      lift = up * 1.4;
      c.yaw = Math.atan2(-Math.sin(c.fa), Math.cos(c.fa) * 0.9);
      roll = -0.3 * up;
      flap = 0.2 + 0.9 * Math.abs(Math.sin(t * 16)) * (0.4 + 0.6 * up);
      if (c.fe >= c.ft) {
        c.st = 'ground';
        c.tgt = null;
        c.t = 1 + Math.random() * 3;
      }
    } else {
      // los que andan por el suelo (o flotan en la laguna)
      if (c.kind === 'crow' && scare) {
        c.st = 'fly';
        c.fe = 0;
        c.ft = 4 + Math.random() * 3;
        c.fa = Math.atan2((c.pos[2] - iz) / 0.9, c.pos[0] - ix);
        c.fR = clamp(Math.hypot(c.pos[0] - ix, c.pos[2] - iz), 0.8, ir * 0.6);
        creVoice(c, true);
      }
      if (scare && c.kind !== 'turtle') {
        const ax = c.pos[0] - hero.x,
          az = c.pos[2] - hero.z,
          l = Math.hypot(ax, az) || 1;
        let tx = c.pos[0] + (ax / l) * 1.4,
          tz = c.pos[2] + (az / l) * 1.4;
        const [bx, bz, bR] = c.b,
          bd = Math.hypot(tx - bx, tz - bz);
        if (bd > bR) {
          tx = bx + ((tx - bx) / bd) * bR;
          tz = bz + ((tz - bz) / bd) * bR;
        }
        c.tgt = [tx, tz];
        if (!c.run) {
          c.run = 1;
          if (t - (c.sq || -9) > 2.5) {
            c.sq = t;
            creVoice(c, true);
          }
        }
      }
      if (c.follow && !scare) {
        const m = c.follow,
          md = Math.hypot(c.pos[0] - m.pos[0] - c.fo[0], c.pos[2] - m.pos[2] - c.fo[1]);
        if (md > 0.35) c.tgt = [m.pos[0] + c.fo[0], m.pos[2] + c.fo[1]];
      }
      if (!c.tgt && c.t <= 0) {
        c.tgt = creSpot(c);
        c.t = 1;
      }
      let moving = false;
      if (c.tgt) {
        const dx = c.tgt[0] - c.pos[0],
          dz = c.tgt[1] - c.pos[2],
          d = Math.hypot(dx, dz);
        if (d < 0.06) {
          c.tgt = null;
          c.run = 0;
          c.t = 1.5 + Math.random() * 5;
        } else {
          const want = Math.atan2(dx, dz);
          let da = ((want - c.yaw + Math.PI * 3) % TAU) - Math.PI;
          c.yaw += da * Math.min(1, dt * 7);
          const sp = c.sp * (c.run ? 2.6 : 1) * (c.follow && md0(c) > 0.8 ? 1.7 : 1);
          if (c.hopper) {
            c.hop += dt / (c.run ? 0.24 : 0.34);
            const fr = c.hop % 1;
            lift = Math.sin(fr * Math.PI) * (c.kind === 'frog' ? 0.14 : 0.09);
            pitch = -0.25 * Math.cos(fr * Math.PI);
            if (Math.abs(da) < 1.2) {
              const st = Math.min(d, sp * 1.7 * dt);
              c.pos[0] += Math.sin(c.yaw) * st;
              c.pos[2] += Math.cos(c.yaw) * st;
            }
            if (c.hop > 1 && !c.run && Math.random() < 0.5) {
              c.hop = 0;
              c.t = 0.2 + Math.random() * 0.6;
              c.tgt = c.tgt;
            }
          } else if (Math.abs(da) < 1.4) {
            const st = Math.min(d, sp * dt);
            c.pos[0] += Math.sin(c.yaw) * st;
            c.pos[2] += Math.cos(c.yaw) * st;
          }
          moving = true;
        }
      }
      const fl = c.kind === 'duck' || c.kind === 'turtle',
        gy = fl ? c.home[1] : iy - (c.kind !== 'crow' && inMud(c.pos[0], c.pos[2]) ? 0.03 : 0);
      c.pos[1] = gy;
      if (fl) {
        lift = Math.sin(t * 2.3 + c.ph) * 0.008;
        roll = Math.sin(t * 1.7 + c.ph) * 0.06;
        if (moving && Math.random() < dt * 3)
          fx(
            [c.pos[0] - Math.sin(c.yaw) * 0.1, iy + 0.065, c.pos[2] - Math.cos(c.yaw) * 0.1],
            [rr(0.1), 0.05, rr(0.1)],
            0.4,
            [39, 57],
            0
          );
      } else if (!c.hopper && moving) {
        const w = t * (c.run ? 22 : 13) + c.ph;
        lift = Math.abs(Math.sin(w)) * 0.014 * (c.kind === 'hen' ? 1.5 : 1);
        roll = Math.sin(w) * 0.06;
      } else if (!moving) {
        if (c.kind === 'hen') pitch = Math.sin(t * 9 + c.ph) > 0.55 ? 0.55 : 0;
        else if ((c.kind === 'pig' || c.kind === 'piglet' || c.kind === 'boarlet') && inMud(c.pos[0], c.pos[2])) {
          roll = Math.sin(t * 1.8 + c.ph) * 0.55;
          if (Math.random() < dt * 2)
            fx([c.pos[0], iy + 0.08, c.pos[2]], [rr(0.4), 0.6 + Math.random() * 0.5, rr(0.4)], 0.5, [16, 17, 20], 0, 6);
        } else if (c.kind === 'pig' || c.kind === 'boar') pitch = 0.12 + Math.sin(t * 5 + c.ph) * 0.08;
      }
      c.snd -= dt;
      if (c.snd <= 0) {
        c.snd = 3 + Math.random() * 8;
        if (dh < 6) creVoice(c, false);
      }
    }
    const A = mul(rotM([0, 1, 0], c.yaw), mul(rotM([1, 0, 0], pitch), rotM([0, 0, 1], roll))),
      p = [c.pos[0], c.pos[1] + lift, c.pos[2]];
    rig.set(c.tag, A, c.home, p);
    if (c.wing !== undefined)
      for (const sd of [-1, 1]) {
        const off = mv(A, [sd * c.wing, c.wy, 0]);
        rig.set(
          c.tag + (sd < 0 ? 'L' : 'R'),
          mul(A, rotM([0, 0, 1], sd * flap)),
          [c.home[0] + sd * c.wing, c.home[1] + c.wy, c.home[2]],
          [p[0] + off[0], p[1] + off[1], p[2] + off[2]]
        );
      }
  }
}
const md0 = c => (c.follow ? Math.hypot(c.pos[0] - c.follow.pos[0], c.pos[2] - c.follow.pos[2]) : 0);
