/* personaje (rig) con capa y cuerpo con física de muelle */
const sdt = Math.min(dt, 1 / 30),
  lf = hero.lf || 0,
  ls = hero.ls || 0,
  vy = hero.vy;
const wl = 0.35 + 0.65 * gust,
  wfx = 0.92 * Math.sin(hero.face) + 0.38 * Math.cos(hero.face),
  wsx = 0.92 * Math.cos(hero.face) - 0.38 * Math.sin(hero.face);
const flut = Math.sin(t * 7.3 + hero.phase * 0.5) * 0.06 + Math.sin(t * 11.1) * 0.03;
// el aire relativo empuja la capa: avanzar la levanta hacia atrás, el lateral la gira, caer la sube
const relF = lf + wfx * wl * 0.8,
  relS = ls - wsx * wl * 0.8;
spring(
  CP,
  'p1',
  clamp(0.26 + relF * 0.32 + Math.max(0, -vy) * 0.12 - Math.max(0, vy) * 0.06 + (hero.af || 0) * 0.012, -0.45, 1.45) +
    flut * (0.4 + Math.abs(relF) * 0.2) +
    POSE.cape,
  90,
  11,
  sdt
);
spring(CP, 'r1', clamp(-relS * 0.22 - (hero.as || 0) * 0.01, -0.7, 0.7) + POSE.capeR, 70, 9, sdt);
spring(CP, 'p2', clamp(0.08 + CP.p1 * 0.45 + relF * 0.12 + flut * 1.4, -0.4, 1.0), 55, 6, sdt);
// El bajo de la capa tarda en seguir un giro y vuelve al centro al detenerse.
const tela = GFX.capaMago && CH.id === 'mago';
const rumbo = hero.face + POSE.yaw;
const giro = pGira(rumbo - (CP.rumbo ?? rumbo));
CP.rumbo = rumbo;
if (tela) {
  CP.girov -= clamp(giro, -1.2, 1.2) * 2.4;
  spring(CP, 'giro', 0, 60, 10, sdt);
} else {
  CP.giro = CP.girov = 0;
}
spring(CP, 'r2', CP.r1 * 0.6 + clamp(CP.giro, -0.32, 0.32), 45, 5, sdt);
if (CH.id === 'mago') capaMago(tela);
spring(CP, 'lf', clamp(lf * 0.045 + (hero.af || 0) * 0.012, -0.25, 0.4), 60, 10, sdt);
spring(CP, 'ls', clamp(-(hero.as || 0) * 0.012 - ls * 0.02, -0.35, 0.35), 60, 10, sdt);
// POSE: los gestos de personalidad (saludo, aburrimiento) se suman a la animación (ver personajes/personalidad.js)
const Y = rotM([0, 1, 0], hero.face + POSE.yaw),
  squash = hero.land || 0;
const AN = CH.anim,
  mv01 = clamp(sp / 2, 0, 1),
  rs = (n, A, o, p) => rig.set(n + CH.sfx, A, o, p);
const bob =
  (hero.ground
    ? Math.abs(Math.sin(hero.phase)) * AN.bob * mv01 +
      Math.pow(Math.abs(Math.sin(hero.phase)), 2) * AN.hop * mv01 -
      squash * 0.03 * AN.squash
    : 0) +
  AN.float * POSE.flot * (0.6 + 0.4 * Math.sin(t * 2.2)) +
  POSE.dy;
const stretch =
  1 +
  (hero.ground
    ? -squash * 0.25 * AN.squash + Math.abs(Math.sin(hero.phase)) * 0.04 * AN.squash * mv01 * (AN.hop > 0 ? 1 : 0.4)
    : Math.min(0.12, Math.abs(vy) * 0.02) * AN.squash);
const fp = hero.flip > 0 ? 1 - hero.flip / 0.55 : 0,
  rp = hero.roll > 0 ? 1 - hero.roll / 0.45 : fp,
  ra = hero.roll > 0 ? TAU * rp * rp * (3 - 2 * rp) : fp > 0 ? -TAU * fp * fp * (3 - 2 * fp) : 0,
  RR = rotM([1, 0, 0], ra),
  rc = [0, 0.26, 0],
  rrc = mv(RR, rc),
  rof = mv(Y, [rc[0] - rrc[0], rc[1] - rrc[1], rc[2] - rrc[2]]),
  tuck = 1 - 0.18 * Math.sin(Math.PI * rp);
const sq = Math.max(0.6, stretch),
  sqx = tuck / Math.sqrt(sq),
  sway = AN.sway * Math.sin(hero.phase) * mv01;
const YB = mul(
    Y,
    mul(
      RR,
      mul(
        rotM([1, 0, 0], CP.lf * AN.lean * (1 - Math.sin(Math.PI * rp)) + POSE.pitch),
        mul(rotM([0, 0, 1], CP.ls * AN.lean + sway + POSE.roll), [
          sqx * POSE.sx,
          0,
          0,
          0,
          tuck * sq * POSE.sy,
          0,
          0,
          0,
          sqx * POSE.sx
        ])
      )
    )
  ),
  pof = pMundo(POSE.ox, POSE.oz),
  HP = [hero.x + rof[0] + pof[0], hero.y + bob + rof[1] - 0.05 * Math.sin(Math.PI * rp), hero.z + rof[2] + pof[1]];
rs('hero', YB, [0, 0, 0], HP);
rs('face', YB, [0, 0, 0], HP);
// falda del traje y punta del gorro: muelles propios
const stepW = hero.ground ? Math.sin(hero.phase * 2) * clamp(sp / 2.5, 0, 1) : 0;
spring(
  CP,
  'sk',
  clamp(lf * 0.06 + (hero.af || 0) * 0.008 - vy * 0.03, -0.3, 0.45) + stepW * 0.05 + POSE.skirt,
  80,
  8,
  sdt
);
spring(
  CP,
  'sr',
  clamp(-ls * 0.06 - (hero.as || 0) * 0.008, -0.35, 0.35) + Math.sin(hero.phase) * 0.06 * clamp(sp / 2, 0, 1),
  80,
  8,
  sdt
);
spring(
  CP,
  'hp',
  clamp(
    -0.1 - lf * 0.12 - Math.max(0, -vy) * 0.1 + Math.max(0, vy) * 0.08 + squash * 0.5 - wfx * wl * 0.15,
    -1.0,
    0.5
  ) +
    stepW * 0.12 +
    flut * 0.5 +
    POSE.hood,
  50,
  4.5,
  sdt
);
spring(CP, 'hr', clamp(ls * 0.15 + wsx * wl * 0.1, -0.6, 0.6) + POSE.hoodR, 45, 4, sdt);
const sk = [0, 0.245, 0],
  skw = mv(YB, sk);
rs('skirt', mul(YB, mul(rotM([1, 0, 0], CP.sk), rotM([0, 0, 1], CP.sr))), sk, [
  HP[0] + skw[0],
  HP[1] + skw[1],
  HP[2] + skw[2]
]);
const hd = [0, 0.51, -0.04],
  hdw = mv(YB, hd);
rs('hood', mul(YB, mul(rotM([1, 0, 0], CP.hp * (AN.stiff ? 0.4 : 1)), rotM([0, 0, 1], CP.hr))), hd, [
  HP[0] + hdw[0],
  HP[1] + hdw[1],
  HP[2] + hdw[2]
]);
// planeador
const FLARE_Q = -0.45;
hero.glideK = lerp(hero.glideK || 0, hero.gliding ? 1 : 0, 1 - Math.exp(-14 * dt));
spring(CP, 'gr', clamp(-ls * 0.1 - (hero.as || 0) * 0.012, -0.5, 0.5), 40, 6, sdt);
// al frenar con S (como un ala delta) la vela levanta el morro
const flareK = hero.gliding ? hero.flare || 0 : 0;
spring(CP, 'gq', clamp(-vy * 0.06 + lf * 0.02, -0.3, 0.3) + flareK * FLARE_Q, 35, 5, sdt);
spring(
  CP,
  'gt',
  clamp(0.25 + lf * 0.08 + Math.max(0, -vy) * 0.06, 0, 0.9) +
    Math.sin(t * 13) * 0.05 * hero.glideK +
    Math.sin(t * 19) * 0.18 * (hero.inflate || 0),
  70,
  6,
  sdt
);
// al subir con el aire caliente de una hoguera, la vela se hincha y respira
hero.inflate = lerp(
  hero.inflate || 0,
  hero.gliding && G.now - (hero.liftT ?? -9) < 0.15 ? 1 : 0,
  1 - Math.exp(-(hero.gliding ? 6 : 10) * dt)
);
if (hero.glideK > 0.02) {
  G.glHidden = 0;
  const gp = [0, 0.42, 0],
    gw = mv(YB, gp),
    k = hero.glideK,
    sway = Math.sin(t * 2.3) * 0.04,
    inf = hero.inflate,
    br = Math.sin(t * 7.5) * 0.07 * inf;
  const sx = k * (1 + 0.1 * inf - br * 0.4),
    sy = (0.3 + 0.7 * k) * (1 + 0.55 * inf + br),
    sz = k * (1 + 0.14 * inf - br * 0.3);
  const GA = mul(YB, mul(mul(rotM([0, 0, 1], CP.gr + sway), rotM([1, 0, 0], CP.gq)), [sx, 0, 0, 0, sy, 0, 0, 0, sz])),
    gpos = [HP[0] + gw[0], HP[1] + gw[1] + Math.sin(t * 9) * 0.008 + 0.06 * inf, HP[2] + gw[2]];
  rig.set('glider', GA, gp, gpos);
  const GG = GLIDE_GEO,
    wv = 0.5 + 0.5 * Math.min(1, (Math.hypot(hero.vx, hero.vz) + Math.abs(hero.vy)) / 4);
  const W = p => {
    const d = mv(GA, [p[0] - gp[0], p[1] - gp[1], p[2] - gp[2]]);
    return [gpos[0] + d[0], gpos[1] + d[1], gpos[2] + d[2]];
  };
  for (let c = 0; c < GG.N; c++) {
    const u = -1 + ((c + 0.5) * 2) / GG.N,
      [ax, ay] = GG.arc(u),
      L = [ax, ay, GG.z(0)],
      H = [ax, ay, GG.z(GG.hv)];
    const fA = mul(GA, rotM([1, 0, 0], (Math.sin(t * 11 + c * 0.9) * 0.025 + Math.sin(t * 23 + c * 2.1) * 0.012) * wv)),
      Lw = W(L);
    rig.set('gc' + c, fA, L, Lw);
    const hw = mv(fA, [H[0] - L[0], H[1] - L[1], H[2] - L[2]]);
    rig.set(
      'gt' + c,
      mul(
        fA,
        rotM([1, 0, 0], CP.gt * 0.55 + (Math.sin(t * 17 + c * 1.3) * 0.09 + Math.sin(t * 29 + c * 0.7) * 0.04) * wv)
      ),
      H,
      [Lw[0] + hw[0], Lw[1] + hw[1], Lw[2] + hw[2]]
    );
  }
  for (const sd of [-1, 1]) {
    let P0 = W(GG.tail(sd)),
      Rk = GA;
    const nm = 'gs' + (sd < 0 ? 'L' : 'R');
    for (let k = 0; k < GG.SEG; k++) {
      const ph = t * 15 - k * 1.4 + (sd > 0 ? 1.7 : 0),
        b = GG.tail(sd),
        S0 = [b[0], b[1], b[2] - k * GG.SL];
      Rk = mul(
        Rk,
        mul(rotM([0, 1, 0], Math.sin(ph) * (0.25 + k * 0.15) * wv), rotM([0, 0, 1], Math.sin(ph * 0.7 + 1) * 0.35 * wv))
      );
      rig.set(nm + k, Rk, S0, P0);
      const st = mv(Rk, [0, 0, -GG.SL]);
      P0 = [P0[0] + st[0], P0[1] + st[1], P0[2] + st[2]];
    }
  }
} else {
  const Z = [0.001, 0, 0, 0, 0.001, 0, 0, 0, 0.001],
    far = [hero.x, -200, hero.z],
    gp0 = [0, 0.42, 0];
  if (!G.glHidden) {
    G.glHidden = 1;
    rig.set('glider', Z, gp0, far);
    for (let c = 0; c < GLIDE_GEO.N; c++) {
      rig.set('gc' + c, Z, gp0, far);
      rig.set('gt' + c, Z, gp0, far);
    }
    for (const n of ['gsL', 'gsR']) for (let k = 0; k < GLIDE_GEO.SEG; k++) rig.set(n + k, Z, gp0, far);
  }
}
const swg = hero.ground ? Math.sin(hero.phase) * 0.75 * clamp(sp / 2, 0, 1) : -0.5;
for (const [nm, x, sg] of [
  ['legL', -0.05, 1],
  ['legR', 0.05, -1]
]) {
  const hip = [x, 0.12, 0],
    hp = mv(YB, hip);
  const pl = sg > 0 ? POSE.legL : POSE.legR;
  rs(
    nm,
    mul(YB, rotM([1, 0, 0], (hero.ground ? swg * sg : swg * (sg > 0 ? 1 : 0.4)) * (AN.stiff ? 0.55 : 1) + pl)),
    hip,
    [HP[0] + hp[0], HP[1] + hp[1], HP[2] + hp[2]]
  );
}
const c1 = [0, 0.385, -0.125],
  c2 = [0, 0.235, -0.14];
const CS = [POSE.capeS, 0, 0, 0, 1, 0, 0, 0, 1],
  R1m = mul(YB, mul(rotM([1, 0, 0], CP.p1), mul(rotM([0, 0, 1], CP.r1), CS))),
  w1 = mv(YB, c1);
const P1 = [HP[0] + w1[0], HP[1] + w1[1], HP[2] + w1[2]];
rs('cape1', R1m, c1, P1);
const d12 = mv(R1m, [c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]]);
rs('cape2', mul(R1m, mul(rotM([1, 0, 0], CP.p2), rotM([0, 0, 1], CP.r2))), c2, [
  P1[0] + d12[0],
  P1[1] + d12[1],
  P1[2] + d12[2]
]);
